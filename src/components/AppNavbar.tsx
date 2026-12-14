'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { MemberRole } from '@/lib/types/house';
import {
  Home,
  UserCircle2,
  PlusCircle,
  LayoutDashboard,
  LogIn,
  LogOut,
} from 'lucide-react';

function toFirstName(rawName: string): string {
  const cleaned = rawName.trim();
  if (!cleaned) return '';
  return cleaned.split(/\s+/)[0] ?? cleaned;
}

export default function AppNavbar() {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);

  const [isAuthed, setIsAuthed] = useState(false);
  const [role, setRole] = useState<MemberRole | null>(null);
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    let active = true;

    const resolveUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user || !user.email) {
        setIsAuthed(false);
        setRole(null);
        setUserName('');
        return;
      }

      setIsAuthed(true);
      const fallbackName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email.split('@')[0];
      setUserName(toFirstName(fallbackName));

      const { data: memberRow } = await supabase
        .from('family_members')
        .select('role, full_name')
        .or(`user_id.eq.${user.id},email.eq.${user.email.toLowerCase()}`)
        .limit(1)
        .maybeSingle();

      if (!active) return;
      if (memberRow?.full_name) setUserName(toFirstName(memberRow.full_name));
      setRole((memberRow?.role as MemberRole) ?? 'member');
    };

    void resolveUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void resolveUser();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/login';
  };

  const navLinkClass = (href: string) => {
    const isActive = pathname === href;
    return [
      'flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all text-center min-w-0',
      isActive
        ? 'bg-blue-600 text-white border-blue-400/60 shadow-sm shadow-blue-950/60'
        : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.09] hover:text-white',
    ].join(' ');
  };

  const mobileGridCols = !isAuthed
    ? 'grid-cols-1'
    : role === 'admin'
      ? 'grid-cols-2'
      : 'grid-cols-3';

  return (
    <header className='sticky top-0 z-30 backdrop-blur-md bg-[#0b1120]/95 border-b border-white/10'>
      <div className='max-w-6xl mx-auto px-2.5 sm:px-5 py-2 flex flex-col gap-2'>
        {/* السطر الأول: معلومات الحساب + زر الدخول / الخروج */}
        <div className='flex items-center justify-between gap-2 min-w-0'>
          {isAuthed ? (
            <div className='flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] sm:text-xs text-slate-300 min-w-0'>
              <span className='font-bold text-white truncate'>{userName}</span>
              <span className='text-slate-500 shrink-0'>•</span>
              <span className='text-emerald-300 font-medium shrink-0'>
                {role === 'admin' ? 'أدمن' : 'فرد أسرة'}
              </span>
            </div>
          ) : (
            <span className='text-[11px] sm:text-xs font-semibold text-slate-300 px-1 truncate'>
              أهلاً بك في التطبيق
            </span>
          )}

          {isAuthed ? (
            <button
              type='button'
              onClick={handleSignOut}
              title='تسجيل الخروج'
              className='inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 border border-rose-400/25 text-[11px] sm:text-xs font-semibold transition cursor-pointer shrink-0'
            >
              <LogOut className='w-3.5 h-3.5 shrink-0' />
              <span>خروج</span>
            </button>
          ) : (
            <Link
              href='/login'
              className={`${navLinkClass('/login')} px-3 py-1 shrink-0`}
            >
              <LogIn className='w-3.5 h-3.5 shrink-0' />
              <span>دخول</span>
            </Link>
          )}
        </div>

        {/* السطر الثاني: روابط التنقل منظمة على سطور مريحة */}
        <nav
          aria-label='القائمة الرئيسية'
          className={`grid ${mobileGridCols} sm:flex sm:flex-wrap sm:items-center gap-1.5 sm:gap-2`}
        >
          <Link href='/' className={navLinkClass('/')}>
            <Home className='w-3.5 h-3.5 shrink-0' />
            <span className='truncate'>الترحيبية</span>
          </Link>

          {isAuthed && (
            <>
              <Link href='/profile' className={navLinkClass('/profile')}>
                <UserCircle2 className='w-3.5 h-3.5 shrink-0' />
                <span className='truncate'>البروفايل</span>
              </Link>

              <Link
                href='/transactions'
                className={navLinkClass('/transactions')}
              >
                <PlusCircle className='w-3.5 h-3.5 shrink-0' />
                <span className='truncate'>تسجيل العمليات</span>
              </Link>

              {role === 'admin' && (
                <Link href='/dashboard' className={navLinkClass('/dashboard')}>
                  <LayoutDashboard className='w-3.5 h-3.5 shrink-0' />
                  <span className='truncate'>الداش بورد</span>
                </Link>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
