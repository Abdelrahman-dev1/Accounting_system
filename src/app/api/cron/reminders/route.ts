import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const DEFAULT_APP_BASE_URL = "https://eng-ammar-accounts.vercel.app";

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

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const expectedSecret = process.env.CRON_SECRET?.trim();

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();

  if (!supabaseUrl || !serviceRoleKey || !botToken) {
    return NextResponse.json(
      { error: "Missing server environment variables" },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const nowIso = new Date().toISOString();

  const { data: dueReminders, error: remError } = await supabase
    .from("reminders")
    .select("*")
    .eq("is_sent", false)
    .lte("remind_at", nowIso)
    .order("remind_at", { ascending: true })
    .limit(20);

  if (remError) {
    return NextResponse.json({ error: remError.message }, { status: 500 });
  }

  if (!dueReminders || dueReminders.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, skipped: 0 });
  }

  const familyIds = Array.from(
    new Set(dueReminders.map((r) => r.family_id).filter(Boolean))
  );

  const { data: families, error: famError } = await supabase
    .from("families")
    .select("id, name, telegram_chat_id")
    .in("id", familyIds);

  if (famError) {
    return NextResponse.json({ error: famError.message }, { status: 500 });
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
  let skippedCount = 0;
  const failures: Array<{ id: string; reason: string }> = [];

  for (const rem of dueReminders) {
    const fam = familyMap.get(rem.family_id);
    const chatId = fam?.telegram_chat_id?.trim() || fallbackChatId;

    if (!chatId) {
      skippedCount += 1;
      failures.push({ id: rem.id, reason: "Missing telegram_chat_id" });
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
      `📌 البند: ${rem.title || "تذكير مالي"}\n` +
      `💰 المبلغ: ${amountText} ج.م` +
      linkLine;

    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            disable_web_page_preview: false,
          }),
        }
      );

      const tgPayload = await tgRes.json().catch(() => null);

      if (!tgRes.ok || !tgPayload?.ok) {
        skippedCount += 1;
        failures.push({
          id: rem.id,
          reason: tgPayload?.description || `Telegram HTTP ${tgRes.status}`,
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
        failures.push({ id: rem.id, reason: updateErr.message });
        continue;
      }

      if (updatedRows && updatedRows.length > 0) {
        sentCount += 1;
      }
    } catch (err) {
      skippedCount += 1;
      failures.push({
        id: rem.id,
        reason: err instanceof Error ? err.message : "Network error",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    sent: sentCount,
    skipped: skippedCount,
    failures,
  });
}
