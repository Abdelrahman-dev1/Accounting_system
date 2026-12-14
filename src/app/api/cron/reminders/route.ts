import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

// export const runtime = "nodejs";
// export const dynamic = "force-dynamic";

const DEFAULT_APP_BASE_URL = "https://eng-ammar-accounts.vercel.app";
const TELEGRAM_TIMEOUT_MS = 10_000;
const BATCH_LIMIT = 20;

type FailureStage = "chat_id" | "telegram_api" | "network" | "db_update";

interface ReminderFailure {
  id: string;
  familyId: string;
  stage: FailureStage;
  reason: string;
}

interface ReminderResult {
  id: string;
  title: string;
  familyId: string;
  chatId: string | null;
  status: "sent" | "failed";
  stage?: FailureStage;
  reason?: string;
}

function getAppBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!envUrl) return DEFAULT_APP_BASE_URL;
  return envUrl.endsWith("/") ? envUrl.slice(0, -1) : envUrl;
}

function normalizeTargetUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  const baseUrl = getAppBaseUrl();
  return `${baseUrl}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

function isValidCronSecret(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader) return false;
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) return false;

  const provided = authHeader.slice(prefix.length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

function maskChatId(chatId: string): string {
  if (chatId.length <= 4) return "****";
  return `${chatId.slice(0, 2)}***${chatId.slice(-2)}`;
}

function isValidTelegramChatId(chatId: string): boolean {
  return /^-?\d{4,20}$/.test(chatId);
}

export async function GET(request: Request) {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization");
  const expectedSecret = process.env.CRON_SECRET?.trim();

  if (!expectedSecret) {
    return NextResponse.json(
      {
        ok: false,
        stage: "config",
        error: "CRON_SECRET is not configured on server",
      },
      { status: 500 }
    );
  }

  if (!isValidCronSecret(authHeader, expectedSecret)) {
    return NextResponse.json(
      {
        ok: false,
        stage: "auth",
        error: "Unauthorized: invalid or missing Bearer token",
      },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();

  const missingEnv: string[] = [];
  if (!supabaseUrl) missingEnv.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!serviceRoleKey) missingEnv.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!botToken) missingEnv.push("TELEGRAM_BOT_TOKEN");

  if (missingEnv.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        stage: "env",
        error: "Missing required server environment variables",
        missingEnv,
      },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl!, serviceRoleKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const nowIso = new Date().toISOString();

  const { data: dueReminders, error: remError } = await supabase
    .from("reminders")
    .select("*")
    .eq("is_sent", false)
    .lte("remind_at", nowIso)
    .order("remind_at", { ascending: true })
    .limit(BATCH_LIMIT);

  if (remError) {
    return NextResponse.json(
      {
        ok: false,
        stage: "db_reminders_query",
        error: remError.message,
        code: remError.code || null,
        details: remError.details || null,
        nowIso,
      },
      { status: 500 }
    );
  }

  if (!dueReminders || dueReminders.length === 0) {
    return NextResponse.json({
      ok: true,
      nowIso,
      durationMs: Date.now() - startedAt,
      summary: {
        dueFound: 0,
        sent: 0,
        failed: 0,
      },
      sent: 0,
      skipped: 0,
      failures: [],
      results: [],
    });
  }

  const familyIds = Array.from(
    new Set(dueReminders.map((r) => r.family_id).filter(Boolean))
  );

  const { data: families, error: famError } = await supabase
    .from("families")
    .select("id, name, telegram_chat_id")
    .in("id", familyIds);

  if (famError) {
    return NextResponse.json(
      {
        ok: false,
        stage: "db_families_query",
        error: famError.message,
        code: famError.code || null,
        nowIso,
      },
      { status: 500 }
    );
  }

  const familyMap = new Map<
    string,
    { name: string; telegram_chat_id: string | null }
  >();

  (families || []).forEach((f) => {
    familyMap.set(f.id, {
      name: f.name,
      telegram_chat_id: f.telegram_chat_id,
    });
  });

  const fallbackChatId = process.env.TELEGRAM_CHAT_ID?.trim() || null;

  let sentCount = 0;
  const failures: ReminderFailure[] = [];
  const results: ReminderResult[] = [];

  for (const rem of dueReminders) {
    const remId = String(rem.id);
    const familyId = String(rem.family_id || "");
    const title = String(rem.title || "تذكير مالي");
    const fam = familyMap.get(familyId);
    const rawChatId = fam?.telegram_chat_id?.trim() || fallbackChatId || "";

    if (!rawChatId) {
      const failure: ReminderFailure = {
        id: remId,
        familyId,
        stage: "chat_id",
        reason: "Missing telegram_chat_id in both families and TELEGRAM_CHAT_ID",
      };
      failures.push(failure);
      results.push({
        id: remId,
        title,
        familyId,
        chatId: null,
        status: "failed",
        stage: "chat_id",
        reason: failure.reason,
      });
      continue;
    }

    if (!isValidTelegramChatId(rawChatId)) {
      const failure: ReminderFailure = {
        id: remId,
        familyId,
        stage: "chat_id",
        reason: `Invalid telegram_chat_id format (${maskChatId(rawChatId)})`,
      };
      failures.push(failure);
      results.push({
        id: remId,
        title,
        familyId,
        chatId: maskChatId(rawChatId),
        status: "failed",
        stage: "chat_id",
        reason: failure.reason,
      });
      continue;
    }

    const amountNum = Number(rem.amount ?? 0);
    const amountText = Number.isFinite(amountNum)
      ? amountNum.toLocaleString("ar-EG")
      : "0";
    const fullUrl = normalizeTargetUrl(rem.target_url);
    const linkLine = fullUrl ? `\n🔗 الرابط المباشر: ${fullUrl}` : "";

    const text =
      `🔔 تذكير من ${fam?.name || "حساب البيت"}\n` +
      `📌 البند: ${title}\n` +
      `💰 المبلغ: ${amountText} ج.م` +
      linkLine;

    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: rawChatId,
            text,
            disable_web_page_preview: false,
          }),
          signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
        }
      );

      const tgPayload = await tgRes.json().catch(() => null);

      if (!tgRes.ok || !tgPayload?.ok) {
        const reason =
          tgPayload?.description ||
          `Telegram API rejected message (HTTP ${tgRes.status})`;
        const failure: ReminderFailure = {
          id: remId,
          familyId,
          stage: "telegram_api",
          reason,
        };
        failures.push(failure);
        results.push({
          id: remId,
          title,
          familyId,
          chatId: maskChatId(rawChatId),
          status: "failed",
          stage: "telegram_api",
          reason,
        });
        continue;
      }

      const { data: updatedRows, error: updateErr } = await supabase
        .from("reminders")
        .update({ is_sent: true })
        .eq("id", rem.id)
        .eq("is_sent", false)
        .select("id");

      if (updateErr) {
        const failure: ReminderFailure = {
          id: remId,
          familyId,
          stage: "db_update",
          reason: updateErr.message,
        };
        failures.push(failure);
        results.push({
          id: remId,
          title,
          familyId,
          chatId: maskChatId(rawChatId),
          status: "failed",
          stage: "db_update",
          reason: updateErr.message,
        });
        continue;
      }

      if (!updatedRows || updatedRows.length === 0) {
        const reason = "Row was not updated (already sent or id mismatch)";
        const failure: ReminderFailure = {
          id: remId,
          familyId,
          stage: "db_update",
          reason,
        };
        failures.push(failure);
        results.push({
          id: remId,
          title,
          familyId,
          chatId: maskChatId(rawChatId),
          status: "failed",
          stage: "db_update",
          reason,
        });
        continue;
      }

      sentCount += 1;
      results.push({
        id: remId,
        title,
        familyId,
        chatId: maskChatId(rawChatId),
        status: "sent",
      });
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : "Unexpected network or timeout error";
      const failure: ReminderFailure = {
        id: remId,
        familyId,
        stage: "network",
        reason,
      };
      failures.push(failure);
      results.push({
        id: remId,
        title,
        familyId,
        chatId: maskChatId(rawChatId),
        status: "failed",
        stage: "network",
        reason,
      });
    }
  }

  const failedCount = failures.length;

  return NextResponse.json({
    ok: failedCount === 0,
    nowIso,
    durationMs: Date.now() - startedAt,
    summary: {
      dueFound: dueReminders.length,
      sent: sentCount,
      failed: failedCount,
    },
    sent: sentCount,
    skipped: failedCount,
    failures,
    results,
  });
}
