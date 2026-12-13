import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const PRIMARY_ADMIN_EMAIL = "abdo.ashraf.work1@gmail.com";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.redirect(`${origin}/login?error=no_email`);
  }

  const normalizedEmail = user.email.toLowerCase();
  const isPrimaryAdmin = normalizedEmail === PRIMARY_ADMIN_EMAIL;
  const fullName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    normalizedEmail.split("@")[0];
  const avatarUrl = user.user_metadata?.avatar_url ?? null;

  // البحث عن عضوية حالية بالإيميل أو user_id
  const { data: existingRows } = await supabase
    .from("family_members")
    .select("id, family_id, role")
    .or(`user_id.eq.${user.id},email.eq.${normalizedEmail}`)
    .limit(1);

  if (existingRows && existingRows.length > 0) {
    const current = existingRows[0];
    const effectiveRole = current.role === "admin" || isPrimaryAdmin ? "admin" : "member";

    await supabase
      .from("family_members")
      .update({
        user_id: user.id,
        full_name: fullName,
        avatar_url: avatarUrl,
      })
      .eq("id", current.id);

    return NextResponse.redirect(
      effectiveRole === "admin" ? `${origin}/dashboard` : `${origin}/member`
    );
  }

  // مستخدم جديد لأول مرة: إما الأدمن الأساسي ينشئ حساب البيت، أو فرد أسرة ينضم لحساب البيت
  if (isPrimaryAdmin) {
    const { data: createdFamily } = await supabase
      .from("families")
      .insert({
        name: "حساب البيت",
        owner_id: user.id,
      })
      .select("id")
      .single();

    if (createdFamily) {
      await supabase.from("family_members").insert({
        family_id: createdFamily.id,
        user_id: user.id,
        email: normalizedEmail,
        full_name: fullName,
        role: "admin",
        avatar_url: avatarUrl,
      });
    }

    return NextResponse.redirect(`${origin}/dashboard`);
  }

  // ربط فرد الأسرة / الزوجة بأول حساب أسرة متاح كـ member فقط
  const { data: mainFamily } = await supabase
    .from("families")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .single();

  if (mainFamily) {
    await supabase.from("family_members").insert({
      family_id: mainFamily.id,
      user_id: user.id,
      email: normalizedEmail,
      full_name: fullName,
      role: "member",
      avatar_url: avatarUrl,
    });
  }

  return NextResponse.redirect(`${origin}/member`);
}
