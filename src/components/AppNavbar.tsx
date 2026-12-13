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

  const navLinkClass = (
    href: string,
    accent: 'blue' | 'emerald' | 'purple' | 'rose',
  ) => {
    const active = pathname === href;
    const palette = {
      blue: active
        ? 'bg-blue-600 text-white border-blue-400/50'
        : 'bg-blue-500/10 text-blue-200 border-blue-400/20 hover:bg-blue-500/20',
      emerald: active
        ? 'bg-emerald-600 text-white border-emerald-400/50'
        : 'bg-emerald-500/10 text-emerald-200 border-emerald-400/20 hover:bg-emerald-500/20',
      purple: active
        ? 'bg-purple-600 text-white border-purple-400/50'
        : 'bg-purple-500/10 text-purple-200 border-purple-400/20 hover:bg-purple-500/20',
      rose: active
        ? 'bg-rose-600 text-white border-rose-400/50'
        : 'bg-rose-500/10 text-rose-200 border-rose-400/20 hover:bg-rose-500/20',
    };

    return `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${palette[accent]}`;
  };

  return (
    <header className='sticky top-0 z-30 backdrop-blur-md bg-[#0d1322]/85 border-b border-[var(--border-soft)]'>
      <div className='max-w-6xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2'>
        {/* الروابط الأساسية */}
        <nav className='flex flex-wrap items-center gap-1.5'>
          <Link href='/' className={navLinkClass('/', 'blue')}>
            <Home className='w-3.5 h-3.5' />
            <span>الترحيبية</span>
          </Link>

          {isAuthed && (
            <>
              <Link
                href='/profile'
                className={navLinkClass('/profile', 'emerald')}
              >
                <UserCircle2 className='w-3.5 h-3.5' />
                <span>البروفايل</span>
              </Link>

              <Link
                href='/transactions'
                className={navLinkClass('/transactions', 'purple')}
              >
                <PlusCircle className='w-3.5 h-3.5' />
                <span>تسجيل العمليات</span>
              </Link>

              {role === 'admin' && (
                <Link
                  href='/dashboard'
                  className={navLinkClass('/dashboard', 'rose')}
                >
                  <LayoutDashboard className='w-3.5 h-3.5' />
                  <span>الداش بورد</span>
                </Link>
              )}
            </>
          )}
        </nav>

        {/* حالة الحساب */}
        <div className='flex items-center gap-2'>
          {isAuthed ? (
            <>
              <span className='hidden sm:inline text-xs text-[var(--text-muted)]'>
                {userName} • {role === 'admin' ? 'أدمن' : 'فرد أسرة'}
              </span>
              <button
                type='button'
                onClick={handleSignOut}
                className='inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/25 text-xs font-semibold cursor-pointer'
              >
                <LogOut className='w-3.5 h-3.5' />
                <span>خروج</span>
              </button>
            </>
          ) : (
            <Link href='/login' className={navLinkClass('/login', 'blue')}>
              <LogIn className='w-3.5 h-3.5' />
              <span>دخول</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
