'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type { MemberRole } from '@/lib/types/house';
import {
  LockKeyhole,
  ShieldCheck,
  ArrowRight,
  Mail,
  KeyRound,
  User,
} from 'lucide-react';

type AuthMode = 'signin' | 'signup';

const PRIMARY_ADMIN_EMAIL = 'abdo.ashraf.work1@gmail.com';

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const ensureMembershipAndRedirect = async (
    userId: string,
    userEmail: string,
    metaName?: string | null,
    metaAvatar?: string | null,
  ) => {
    const supabase = createClient();
    const normalizedEmail = userEmail.toLowerCase().trim();
    const isPrimaryAdmin = normalizedEmail === PRIMARY_ADMIN_EMAIL;
    const resolvedName =
      fullName.trim() || metaName || normalizedEmail.split('@')[0];

    const { data: existingRows } = await supabase
      .from('family_members')
      .select('id, family_id, role')
      .or(`user_id.eq.${userId},email.eq.${normalizedEmail}`)
      .limit(1);

    let effectiveRole: MemberRole = isPrimaryAdmin ? 'admin' : 'member';

    if (existingRows && existingRows.length > 0) {
      const current = existingRows[0];
      effectiveRole =
        current.role === 'admin' || isPrimaryAdmin ? 'admin' : 'member';

      await supabase
        .from('family_members')
        .update({
          user_id: userId,
          full_name: resolvedName,
          avatar_url: metaAvatar ?? null,
        })
        .eq('id', current.id);
    } else if (isPrimaryAdmin) {
      const { data: createdFamily } = await supabase
        .from('families')
        .insert({
          name: 'حساب البيت',
          owner_id: userId,
        })
        .select('id')
        .single();

      if (createdFamily) {
        await supabase.from('family_members').insert({
          family_id: createdFamily.id,
          user_id: userId,
          email: normalizedEmail,
          full_name: resolvedName,
          role: 'admin',
          avatar_url: metaAvatar ?? null,
        });
      }
      effectiveRole = 'admin';
    } else {
      const { data: mainFamily } = await supabase
        .from('families')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (mainFamily) {
        await supabase.from('family_members').insert({
          family_id: mainFamily.id,
          user_id: userId,
          email: normalizedEmail,
          full_name: resolvedName,
          role: 'member',
          avatar_url: metaAvatar ?? null,
        });
      }
      effectiveRole = 'member';
    }

    window.location.href =
      effectiveRole === 'admin' ? '/dashboard' : '/profile';
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const supabase = createClient();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setErrorMsg('تعذر بدء تسجيل الدخول بحساب Google، حاول مرة أخرى.');
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();

    if (mode === 'signin') {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.user || !data.user.email) {
        setErrorMsg('تأكد من صحة البريد الإلكتروني وكلمة المرور.');
        setLoading(false);
        return;
      }

      await ensureMembershipAndRedirect(
        data.user.id,
        data.user.email,
        data.user.user_metadata?.full_name || data.user.user_metadata?.name,
        data.user.user_metadata?.avatar_url,
      );
      return;
    }

    // وضع إنشاء حساب جديد (Sign Up)
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: fullName.trim() || cleanEmail.split('@')[0],
        },
      },
    });

    if (error) {
      setErrorMsg(error.message || 'تعذر إنشاء الحساب، جرّب كلمة مرور أقوى.');
      setLoading(false);
      return;
    }

    if (data.session && data.user && data.user.email) {
      await ensureMembershipAndRedirect(
        data.user.id,
        data.user.email,
        fullName.trim() || data.user.user_metadata?.full_name,
        data.user.user_metadata?.avatar_url,
      );
      return;
    }

    setInfoMsg(
      'تم إنشاء الحساب بنجاح. إذا كان تفعيل البريد مطلوباً في Supabase، راجع بريدك ثم سجّل دخولك.',
    );
    setLoading(false);
  };

  return (
    <main className='min-h-screen flex items-center justify-center p-4'>
      <div className='card-mid w-full max-w-md p-6 sm:p-7 space-y-5 relative overflow-hidden'>
        {/* الشريط العلوي */}
        <div className='flex items-center justify-between'>
          <Link
            href='/'
            className='inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-white transition'
          >
            <ArrowRight className='w-3.5 h-3.5' />
            <span>الرئيسية</span>
          </Link>
          <span className='text-[11px] px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-200 border border-purple-400/25 font-semibold'>
            Google + Email
          </span>
        </div>

        {/* أيقونة القفل الكبيرة بالأنيميشن الحيوي */}
        <div className='flex flex-col items-center text-center space-y-2.5'>
          <div className='relative flex items-center justify-center'>
            <span className='absolute w-20 h-20 rounded-2xl bg-blue-500/20 animate-ping [animation-duration:2.8s]' />
            <span className='absolute w-20 h-20 rounded-2xl bg-gradient-to-tr from-rose-500/25 via-purple-500/25 to-blue-500/25 blur-md' />
            <div className='relative w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600/90 via-indigo-600/90 to-purple-600/90 border border-blue-300/30 flex items-center justify-center shadow-[0_8px_24px_rgba(37,99,235,0.35)] animate-bounce [animation-duration:3.2s]'>
              <LockKeyhole className='w-8 h-8 text-white' />
            </div>
          </div>

          <div className='space-y-1'>
            <h1 className='text-xl font-bold tracking-tight'>
              Accounting system
            </h1>
            <p className='text-xs text-[var(--text-muted)] leading-relaxed'>
              سجّل دخولك أو أنشئ حساباً جديداً للوصول إلى حساب البيت والأسرة
            </p>
          </div>
        </div>


        
        {/* زر الدخول بحساب Google */}
        <button
          type='button'
          onClick={handleGoogleLogin}
          disabled={loading}
          className='w-full py-2.5 px-4 rounded-xl bg-purple-600/85 hover:bg-purple-600 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition cursor-pointer'
        >
          <svg
            className='w-4 h-4 shrink-0'
            viewBox='0 0 24 24'
            aria-hidden='true'
          >
            <path
              fill='#ffffff'
              d='M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.21 0-.42-.04-.83-.23-1.24z'
            />
            <path
              fill='#e2e8f0'
              d='M12.17 21.5c2.65 0 4.88-.88 6.5-2.38l-3.17-2.48c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.39v2.55c1.61 3.2 4.92 5.42 8.78 5.42z'
            />
            <path
              fill='#cbd5e1'
              d='M6.66 13.53c-.2-.59-.31-1.22-.31-1.88s.11-1.29.31-1.88V7.22H3.39A9.81 9.81 0 0 0 2.35 11.65c0 1.58.38 3.08 1.04 4.43l3.27-2.55z'
            />
            <path
              fill='#ffffff'
              d='M12.17 5.72c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.78 14.82 1.8 12.17 1.8 8.31 1.8 5 4.02 3.39 7.22l3.27 2.55c.78-2.32 2.95-4.05 5.51-4.05z'
            />
          </svg>
          <span>
            {loading
              ? 'جاري التحويل إلى Google...'
              : 'المتابعة باستخدام حساب Gmail'}
          </span>
        </button>



        {/* فاصل */}
        <div className='flex items-center gap-2 text-[11px] text-[var(--text-muted)]'>
          <div className='h-px flex-1 bg-[var(--border-soft)]' />
          <span>أو</span>
          <div className='h-px flex-1 bg-[var(--border-soft)]' />
        </div>



        {/* تبديل بين تسجيل الدخول وإنشاء حساب */}
        <div className='grid grid-cols-2 gap-1.5 p-1 rounded-xl item-mid'>
          <button
            type='button'
            onClick={() => {
              setMode('signin');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'signin'
                ? 'bg-blue-600 text-white shadow'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type='button'
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'signup'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            إنشاء حساب جديد
          </button>
        </div>

        {errorMsg && (
          <div className='p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs text-center'>
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className='p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs text-center'>
            {infoMsg}
          </div>
        )}

        {/* فورم الإيميل والباسورد */}
        <form onSubmit={handleEmailAuth} className='space-y-3'>
          {mode === 'signup' && (
            <div className='relative'>
              <User className='w-4 h-4 text-[var(--text-muted)] absolute right-3 top-3' />
              <input
                type='text'
                required
                placeholder='الاسم الكامل'
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className='item-mid w-full pr-9 pl-3 py-2.5 rounded-xl text-xs outline-none focus:border-blue-400'
              />
            </div>
          )}

          <div className='relative'>
            <Mail className='w-4 h-4 text-[var(--text-muted)] absolute right-3 top-3' />
            <input
              type='email'
              required
              placeholder='البريد الإلكتروني'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className='item-mid w-full pr-9 pl-3 py-2.5 rounded-xl text-xs outline-none focus:border-blue-400'
            />
          </div>

          <div className='relative'>
            <KeyRound className='w-4 h-4 text-[var(--text-muted)] absolute right-3 top-3' />
            <input
              type='password'
              required
              minLength={6}
              placeholder='كلمة المرور (6 أحرف على الأقل)'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className='item-mid w-full pr-9 pl-3 py-2.5 rounded-xl text-xs outline-none focus:border-blue-400'
            />
          </div>

          <button
            type='submit'
            disabled={loading}
            className={`w-full py-2.5 px-4 rounded-xl text-white font-semibold text-xs sm:text-sm transition disabled:opacity-60 cursor-pointer ${
              mode === 'signin'
                ? 'bg-blue-600 hover:bg-blue-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {loading
              ? 'جاري التنفيذ...'
              : mode === 'signin'
                ? 'دخول بالبريد وكلمة المرور'
                : 'إنشاء حساب جديد'}
          </button>
        </form>

        {/* فاصل */}
        {/* <div className='flex items-center gap-2 text-[11px] text-[var(--text-muted)]'>
          <div className='h-px flex-1 bg-[var(--border-soft)]' />
          <span>أو</span>
          <div className='h-px flex-1 bg-[var(--border-soft)]' />
        </div> */}

        {/* زر الدخول بحساب Google */}
        {/* <button
          type='button'
          onClick={handleGoogleLogin}
          disabled={loading}
          className='w-full py-2.5 px-4 rounded-xl bg-purple-600/85 hover:bg-purple-600 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition cursor-pointer'
        >
          <svg
            className='w-4 h-4 shrink-0'
            viewBox='0 0 24 24'
            aria-hidden='true'
          >
            <path
              fill='#ffffff'
              d='M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.21 0-.42-.04-.83-.23-1.24z'
            />
            <path
              fill='#e2e8f0'
              d='M12.17 21.5c2.65 0 4.88-.88 6.5-2.38l-3.17-2.48c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.39v2.55c1.61 3.2 4.92 5.42 8.78 5.42z'
            />
            <path
              fill='#cbd5e1'
              d='M6.66 13.53c-.2-.59-.31-1.22-.31-1.88s.11-1.29.31-1.88V7.22H3.39A9.81 9.81 0 0 0 2.35 11.65c0 1.58.38 3.08 1.04 4.43l3.27-2.55z'
            />
            <path
              fill='#ffffff'
              d='M12.17 5.72c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.78 14.82 1.8 12.17 1.8 8.31 1.8 5 4.02 3.39 7.22l3.27 2.55c.78-2.32 2.95-4.05 5.51-4.05z'
            />
          </svg>
          <span>
            {loading
              ? 'جاري التحويل إلى Google...'
              : 'المتابعة باستخدام حساب Gmail'}
          </span>
        </button> */}

        {/* سطر الأمان */}
        <div className='flex items-center justify-center gap-2 text-xs text-[var(--text-muted)] pt-1'>
          <ShieldCheck className='w-4 h-4 text-emerald-400 shrink-0' />
          <span>جلسة مشفرة وعزل كامل لبيانات كل أسرة</span>
        </div>
      </div>
    </main>
  );
}
