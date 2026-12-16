import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function extractCloudinaryPublicId(receiptUrl: string): string | null {
  try {
    const parsed = new URL(receiptUrl);
    if (!parsed.hostname.includes('res.cloudinary.com')) {
      return null;
    }

    const parts = parsed.pathname.split('/').filter(Boolean);
    const uploadIndex = parts.findIndex((part) => part === 'upload');
    if (uploadIndex === -1 || uploadIndex + 1 >= parts.length) {
      return null;
    }

    let remaining = parts.slice(uploadIndex + 1);

    while (
      remaining.length > 0 &&
      !remaining[0].startsWith('v') &&
      (remaining[0].includes(',') || remaining[0].includes('_'))
    ) {
      remaining = remaining.slice(1);
    }

    if (remaining.length > 0 && /^v\d+$/.test(remaining[0])) {
      remaining = remaining.slice(1);
    }

    if (remaining.length === 0) {
      return null;
    }

    const lastIdx = remaining.length - 1;
    remaining[lastIdx] = remaining[lastIdx].replace(/\.[^/.]+$/, '');

    return decodeURIComponent(remaining.join('/'));
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'إعدادات Supabase في السيرفر غير مكتملة.' },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!token) {
      return NextResponse.json(
        { error: 'يجب تسجيل الدخول أولاً لحذف الإيصال.' },
        { status: 401 }
      );
    }

    const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const userSupabase = anonKey
      ? createClient(supabaseUrl, anonKey, {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: { persistSession: false },
      })
      : null;

    const { data: userData, error: userError } =
      await adminSupabase.auth.getUser(token);

    const user = userData?.user;
    if (userError || !user) {
      return NextResponse.json(
        { error: 'جلسة المستخدم غير صالحة.' },
        { status: 401 }
      );
    }

    const userEmail = (user.email || '').trim().toLowerCase();

    const keyRaw = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    const keyTrimmed = keyRaw.trim();
    const keyPrefix = keyTrimmed ? `${keyTrimmed.slice(0, 12)}...` : 'EMPTY';

    // 1. البحث أولاً عبر user_id باستخدام adminSupabase
    let { data: currentMember, error: memberError } = await adminSupabase
      .from('family_members')
      .select('id, family_id, role, user_id, email')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    // fallback لو adminSupabase رجّع 42501
    if (memberError?.code === '42501' && userSupabase) {
      const fallbackById = await userSupabase
        .from('family_members')
        .select('id, family_id, role, user_id, email')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();

      currentMember = fallbackById.data;
      memberError = fallbackById.error;
    }

    // 2. لو لم يُعثر عليه عبر user_id، نبحث عبر email
    if (!currentMember && userEmail) {
      const targetClient =
        memberError?.code === '42501' && userSupabase
          ? userSupabase
          : adminSupabase;

      const emailLookup = await targetClient
        .from('family_members')
        .select('id, family_id, role, user_id, email')
        .ilike('email', userEmail)
        .limit(1)
        .maybeSingle();

      if (emailLookup.error) {
        return NextResponse.json(
          {
            error: `Root cause (email) -> ${emailLookup.error.message} | code=${emailLookup.error.code || 'none'} | keyLen=${keyTrimmed.length} | hasQuotes=${keyRaw !== keyTrimmed} | keyPrefix=${keyPrefix}`,
          },
          { status: 500 }
        );
      }

      currentMember = emailLookup.data;
      if (currentMember) {
        memberError = null;
      }
    }

    if (memberError) {
      return NextResponse.json(
        {
          error: `Root cause -> ${memberError.message} | code=${memberError.code || 'none'} | keyLen=${keyTrimmed.length} | hasQuotes=${keyRaw !== keyTrimmed} | keyPrefix=${keyPrefix}`,
        },
        { status: 500 }
      );
    }

    if (!currentMember) {
      return NextResponse.json(
        {
          error: `تعذر التحقق من عضويتك في العائلة (auth user: ${user.id} | email: ${userEmail || 'غير متوفر'}).`,
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const txId = typeof body?.txId === 'string' ? body.txId.trim() : '';

    if (!txId) {
      return NextResponse.json(
        { error: 'معرف الحركة (txId) مطلوب.' },
        { status: 400 }
      );
    }

    const { data: txRow, error: txError } = await adminSupabase
      .from('transactions')
      .select('id, family_id, member_id, receipt_url')
      .eq('id', txId)
      .single();

    if (txError || !txRow) {
      return NextResponse.json(
        { error: 'الحركة غير موجودة.' },
        { status: 404 }
      );
    }

    const sameFamily = txRow.family_id === currentMember.family_id;
    const isAdminOrOwner =
      currentMember.role === 'admin' || txRow.member_id === currentMember.id;

    if (!sameFamily || !isAdminOrOwner) {
      return NextResponse.json(
        { error: 'ليس لديك صلاحية حذف إيصال هذه الحركة.' },
        { status: 403 }
      );
    }

    const targetReceiptUrl =
      typeof body?.receiptUrl === 'string' && body.receiptUrl.trim()
        ? body.receiptUrl.trim()
        : txRow.receipt_url;

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const publicId = targetReceiptUrl
      ? extractCloudinaryPublicId(targetReceiptUrl)
      : null;

    if (publicId) {
      if (!cloudName || !apiKey || !apiSecret) {
        return NextResponse.json(
          { error: 'إعدادات Cloudinary السرية غير مكتملة في السيرفر.' },
          { status: 500 }
        );
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const signaturePayload = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto
        .createHash('sha1')
        .update(signaturePayload)
        .digest('hex');

      const formData = new FormData();
      formData.append('public_id', publicId);
      formData.append('api_key', apiKey);
      formData.append('timestamp', String(timestamp));
      formData.append('signature', signature);

      const cloudRes = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const cloudData = await cloudRes.json().catch(() => ({}));

      if (!cloudRes.ok) {
        return NextResponse.json(
          {
            error:
              cloudData?.error?.message || 'فشل حذف صورة الإيصال من Cloudinary.',
          },
          { status: 500 }
        );
      }

      if (cloudData?.result !== 'ok' && cloudData?.result !== 'not found') {
        return NextResponse.json(
          { error: 'لم يتم تأكيد حذف الملف من Cloudinary.' },
          { status: 500 }
        );
      }
    }

    const { data: updatedTx, error: updateError } = await adminSupabase
      .from('transactions')
      .update({
        receipt_url: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', txId)
      .select('id, receipt_url')
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: `فشل تحديث السجل في قاعدة البيانات: ${updateError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      transaction: updatedTx,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء حذف الإيصال.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
