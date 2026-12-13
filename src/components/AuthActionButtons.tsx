'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type { MemberRole } from '@/lib/types/house';
import { ArrowLeft } from 'lucide-react';

const ADMIN_EMAIL = 'abdo.ashraf.work1@gmail.com';

export default function AuthActionButtons() {
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState<
    'loading' | 'guest' | 'admin' | 'member'
  >('loading');

  useEffect(() => {
    let active = true;

    const resolveRole = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user || !user.email) {
        setStatus('guest');
        return;
      }

      const normalizedEmail = user.email.toLowerCase();
      if (normalizedEmail === ADMIN_EMAIL) {
        setStatus('admin');
        return;
      }

      const { data: memberRow } = await supabase
        .from('family_members')
        .select('role')
        .or(`user_id.eq.${user.id},email.eq.${normalizedEmail}`)
        .limit(1)
        .maybeSingle();

      if (!active) return;
      const role = (memberRow?.role as MemberRole | undefined) ?? 'member';
      setStatus(role === 'admin' ? 'admin' : 'member');
    };

    void resolveRole();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void resolveRole();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  if (status === 'loading') {
    return (
      <div className='inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600/50 text-white/80 text-sm font-semibold'>
        <span>جاري التحقق...</span>
      </div>
    );
  }

  if (status === 'admin') {
    return (
      <Link
        href='/dashboard'
        className='inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-[0_0_16px_rgba(37,99,235,0.35)] transition'
      >
        <span>الدخول إلى لوحة التحكم</span>
        <ArrowLeft className='w-4 h-4' />
      </Link>
    );
  }

  if (status === 'member') {
    return (
      <Link
        href='/profile'
        className='inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition'
      >
        <span>الدخول إلى البروفايل</span>
        <ArrowLeft className='w-4 h-4' />
      </Link>
    );
  }

  return (
    <Link
      href='/login'
      className='inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-[0_0_16px_rgba(37,99,235,0.35)] transition'
    >
      <span>تسجيل الدخول</span>
      <ArrowLeft className='w-4 h-4' />
    </Link>
  );
}
