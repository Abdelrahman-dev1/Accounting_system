'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type {
  EntityItem,
  FamilyMember,
  PaidFromType,
  TransactionItem,
  TransactionType,
} from '@/lib/types/house';
import {
  Search,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  Trash2,
  PlusCircle,
  Pencil,
  CopyPlus,
  Layers,
  Receipt,
  Percent,
  SlidersHorizontal,
  X,
  Check,
  Clock,
} from 'lucide-react';

type TimePreset = 'all' | 'today' | 'week' | 'month' | 'year';
type BoxFilter =
  | 'all'
  | 'house_expense'
  | 'work_expense'
  | 'personal_expense'
  | 'income'
  | 'work_income'
  | 'obligations'
  | 'top_category'
  | 'with_receipt';

const PAGE_SIZE = 12;

function startDateForPreset(
  preset: TimePreset,
  todayIso: string,
): string | null {
  if (preset === 'all' || !todayIso) return null;

  const [y, m, d] = todayIso.split('-').map(Number);
  const dateObj = new Date(Date.UTC(y, m - 1, d));

  if (preset === 'week') {
    dateObj.setUTCDate(dateObj.getUTCDate() - 7);
  } else if (preset === 'month') {
    dateObj.setUTCMonth(dateObj.getUTCMonth() - 1);
  } else if (preset === 'year') {
    dateObj.setUTCFullYear(dateObj.getUTCFullYear() - 1);
  }

  return dateObj.toISOString().slice(0, 10);
}

function formatTxDateAndTime(tx: TransactionItem): string {
  const datePart = tx.transaction_date || '';
  if (!tx.created_at) return datePart;

  const parsed = new Date(tx.created_at);
  if (Number.isNaN(parsed.getTime())) return datePart;

  const timePart = parsed.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return datePart ? `${datePart} • ${timePart}` : timePart;
}
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
const TYPE_META: Record<TransactionType, { label: string; cls: string }> = {
  expense: {
    label: 'مصروف بيت (خارج من البيت)',
    cls: 'bg-rose-500/15 text-rose-200 border border-rose-400/25',
  },
  work_expense: {
    label: 'مصروف شغل (خارج للشغل)',
    cls: 'bg-orange-500/15 text-orange-200 border border-rose-400/25',
  },
  income: {
    label: 'دخل / إيداع (داخل للبيت)',
    cls: 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/25',
  },
  work_income: {
    label: 'دخل / عهدة شغل (داخل للشغل)',
    cls: 'bg-teal-500/15 text-teal-200 border border-teal-400/25',
  },
  charge: {
    label: 'تزويد حساب / قسط (+)',
    cls: 'bg-purple-500/15 text-purple-200 border border-purple-400/25',
  },
  payment: {
    label: 'تنقيص حساب / سداد قسط (-)',
    cls: 'bg-blue-500/15 text-blue-200 border border-blue-400/25',
  },
  '': {
    label: 'غير محدد',
    cls: 'bg-white/10 text-slate-300 border border-white/15',
  },
};

const PAID_FROM_BADGE: Record<PaidFromType, string> = {
  house_budget: 'ميزانية البيت',
  personal_pocket: 'جيب خاص',
  work_custody: 'عهدة الشغل',
  '': 'غير محدد',
};
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============

export default function ProfilePage() {
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<FamilyMember | null>(null);
  const [entities, setEntities] = useState<EntityItem[]>([]);
  const [myTransactions, setMyTransactions] = useState<TransactionItem[]>([]);
  const [familyTotalAll, setFamilyTotalAll] = useState<number>(0);

  const [timePreset, setTimePreset] = useState<TimePreset>('month');
  const [boxFilter, setBoxFilter] = useState<BoxFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [paidFromFilter, setPaidFromFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const listRef = useRef<HTMLDivElement | null>(null);
  const [scrollPercent, setScrollPercent] = useState<number>(0);

  const [modalTx, setModalTx] = useState<TransactionItem | null>(null);
  const [modalMode, setModalMode] = useState<'edit' | 'duplicate'>('edit');
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editCategory, setEditCategory] = useState('');
  const [editPaidFrom, setEditPaidFrom] =
    useState<PaidFromType>('house_budget');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingModal, setSavingModal] = useState(false);

  const loadMyProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      window.location.href = '/login';
      return;
    }

    const { data: memberRow } = await supabase
      .from('family_members')
      .select('*')
      .or(`user_id.eq.${user.id},email.eq.${user.email.toLowerCase()}`)
      .limit(1)
      .maybeSingle();

    if (!memberRow) {
      setLoading(false);
      return;
    }

    const currentMember = memberRow as FamilyMember;
    setMe(currentMember);

    const [txRes, entRes, famTxRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('family_id', currentMember.family_id)
        .eq('member_id', currentMember.id)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('entities')
        .select('*')
        .eq('family_id', currentMember.family_id),
      supabase
        .from('transactions')
        .select('amount,type')
        .eq('family_id', currentMember.family_id),
    ]);

    if (txRes.data) setMyTransactions(txRes.data as TransactionItem[]);
    if (entRes.data) setEntities(entRes.data as EntityItem[]);
    if (famTxRes.data) {
      const sumFam = (
        famTxRes.data as Array<{ amount: number | string; type: string }>
      )
        .filter((r) => r.type !== 'income' && r.type !== 'work_income')
        .reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
      setFamilyTotalAll(sumFam);
    }

    setLoading(false);
  }, [supabase]);

  const [todayIso, setTodayIso] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setTodayIso((prev) => prev || new Date().toISOString().slice(0, 10));
      void loadMyProfile();
    }, 0);
    return () => clearTimeout(t);
  }, [loadMyProfile]);

  const timeScopedTx = useMemo(() => {
    const minDate = startDateForPreset(timePreset, todayIso);
    if (!minDate) return myTransactions;
    return myTransactions.filter((tx) => tx.transaction_date >= minDate);
  }, [myTransactions, timePreset, todayIso]);

  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    for (const tx of timeScopedTx) {
      if (tx.category) set.add(tx.category);
    }
    return Array.from(set);
  }, [timeScopedTx]);

  const stats = useMemo(() => {
    let houseExpense = 0;
    let workExpense = 0;
    let personalExpense = 0;
    let income = 0;
    let workIncome = 0;
    let charges = 0;
    let payments = 0;
    let receiptsCount = 0;

    const catMap = new Map<string, number>();

    for (const tx of timeScopedTx) {
      const amt = Number(tx.amount) || 0;
      if (tx.receipt_url) receiptsCount += 1;

      if (tx.type === 'income') {
        income += amt;
      } else if (tx.type === 'work_income') {
        workIncome += amt;
      } else if (tx.type === 'expense') {
        houseExpense += amt;
        if (tx.paid_from === 'personal_pocket') personalExpense += amt;
        const cat = tx.category || 'عام';
        catMap.set(cat, (catMap.get(cat) || 0) + amt);
      } else if (tx.type === 'work_expense') {
        workExpense += amt;
        if (tx.paid_from === 'personal_pocket') personalExpense += amt;
        const cat = tx.category || 'شغل';
        catMap.set(cat, (catMap.get(cat) || 0) + amt);
      } else if (tx.type === 'charge') {
        charges += amt;
      } else if (tx.type === 'payment') {
        payments += amt;
      }
    }

    let topCategory = '—';
    let topCategoryVal = 0;
    for (const [cat, val] of catMap.entries()) {
      if (val > topCategoryVal) {
        topCategoryVal = val;
        topCategory = cat;
      }
    }

    const totalOutflow = houseExpense + workExpense + payments;
    const shareOfFamily =
      familyTotalAll > 0
        ? Math.min(100, Math.round((totalOutflow / familyTotalAll) * 100))
        : 0;
    const avgTx =
      timeScopedTx.length > 0
        ? Math.round(totalOutflow / timeScopedTx.length)
        : 0;

    return {
      totalAll: totalOutflow + charges,
      totalOutflow,
      houseExpense,
      workExpense,
      personalExpense,
      income,
      workIncome,
      netObligations: Math.max(0, charges - payments),
      topCategory,
      topCategoryVal,
      receiptsCount,
      shareOfFamily,
      avgTx,
    };
  }, [timeScopedTx, familyTotalAll]);

  const filteredTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return timeScopedTx.filter((tx) => {
      if (
        boxFilter === 'house_expense' &&
        !(tx.type === 'expense' && tx.paid_from !== 'personal_pocket')
      ) {
        return false;
      }
      if (boxFilter === 'work_expense' && tx.type !== 'work_expense') {
        return false;
      }
      if (
        boxFilter === 'personal_expense' &&
        !(
          (tx.type === 'expense' || tx.type === 'work_expense') &&
          tx.paid_from === 'personal_pocket'
        )
      ) {
        return false;
      }
      if (boxFilter === 'income' && tx.type !== 'income') {
        return false;
      }
      if (boxFilter === 'work_income' && tx.type !== 'work_income') {
        return false;
      }
      if (
        boxFilter === 'obligations' &&
        !(tx.type === 'charge' || tx.type === 'payment')
      ) {
        return false;
      }
      if (
        boxFilter === 'top_category' &&
        stats.topCategory !== '—' &&
        tx.category !== stats.topCategory
      ) {
        return false;
      }
      if (boxFilter === 'with_receipt' && !tx.receipt_url) {
        return false;
      }

      if (categoryFilter !== 'all' && tx.category !== categoryFilter) {
        return false;
      }

      if (typeFilter !== 'all' && tx.type !== typeFilter) {
        return false;
      }

      if (paidFromFilter !== 'all' && tx.paid_from !== paidFromFilter) {
        return false;
      }

      if (q) {
        const entityName =
          entities.find((e) => e.id === tx.entity_id)?.name.toLowerCase() || '';
        const match =
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.notes || '').toLowerCase().includes(q) ||
          String(tx.amount).includes(q) ||
          entityName.includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [
    timeScopedTx,
    boxFilter,
    categoryFilter,
    typeFilter,
    paidFromFilter,
    searchQuery,
    entities,
    stats.topCategory,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTx.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedTx = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTx.slice(start, start + PAGE_SIZE);
  }, [filteredTx, safePage]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollPercent(0);
      return;
    }
    setScrollPercent(Math.round((el.scrollTop / maxScroll) * 100));
  };

  const handleSliderChange = (nextPercent: number) => {
    setScrollPercent(nextPercent);
    const el = listRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll > 0) {
      el.scrollTop = (nextPercent / 100) * maxScroll;
    }
  };

  const toggleBox = (nextBox: BoxFilter) => {
    setPage(1);
    setScrollPercent(0);
    if (listRef.current) listRef.current.scrollTop = 0;
    setBoxFilter((prev) => (prev === nextBox ? 'all' : nextBox));
  };

  const openTxModal = (tx: TransactionItem, mode: 'edit' | 'duplicate') => {
    setModalTx(tx);
    setModalMode(mode);
    setEditTitle(tx.title);
    setEditAmount(String(tx.amount));
    setEditType(tx.type);
    setEditCategory(tx.category || 'عام');
    setEditPaidFrom((tx.paid_from as PaidFromType) || 'house_budget');
    setEditDate(
      mode === 'duplicate' && todayIso ? todayIso : tx.transaction_date,
    );
    setEditNotes(tx.notes || '');
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me || !modalTx) return;
    const numericAmount = Number(editAmount);
    if (
      !editTitle.trim() ||
      Number.isNaN(numericAmount) ||
      numericAmount <= 0
    ) {
      return;
    }

    setSavingModal(true);

    if (modalMode === 'edit') {
      const payload = {
        title: editTitle.trim(),
        amount: numericAmount,
        type: editType,
        category: editCategory.trim() || 'عام',
        paid_from: editPaidFrom,
        transaction_date: editDate,
        notes: editNotes.trim() || null,
      };

      const { data, error } = await supabase
        .from('transactions')
        .update(payload)
        .eq('id', modalTx.id)
        .eq('member_id', me.id)
        .select('*')
        .single();

      if (!error && data) {
        setMyTransactions((prev) =>
          prev.map((item) =>
            item.id === modalTx.id ? (data as TransactionItem) : item,
          ),
        );
      }
    } else {
      const newPayload = {
        family_id: me.family_id,
        member_id: me.id,
        entity_id: modalTx.entity_id || null,
        title: editTitle.trim(),
        amount: numericAmount,
        type: editType,
        category: editCategory.trim() || 'عام',
        paid_from: editPaidFrom,
        transaction_date: editDate || todayIso,
        notes: editNotes.trim() || null,
      };

      const { data, error } = await supabase
        .from('transactions')
        .insert(newPayload)
        .select('*')
        .single();

      if (!error && data) {
        setMyTransactions((prev) => [data as TransactionItem, ...prev]);
        setPage(1);
        setScrollPercent(0);
        if (listRef.current) listRef.current.scrollTop = 0;
      }
    }

    setSavingModal(false);
    setModalTx(null);
  };

  const handleDelete = async (id: string) => {
    if (!me) return;
    await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('member_id', me.id);
    setMyTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]'>
        جاري تحميل البروفايل الشخصي...
      </div>
    );
  }

  return (
    <main className='min-h-screen p-2.5 sm:p-5 max-w-5xl mx-auto space-y-3 sm:space-y-4'>
      {/* رأس البروفايل */}
      <section className='card-mid p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5'>
        <div className='min-w-0'>
          <div className='flex items-center gap-2 flex-wrap'>
            <h1 className='text-base sm:text-lg font-bold truncate'>
              {me?.full_name}
            </h1>
            <span className='text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/25 font-semibold'>
              {me?.role === 'admin' ? 'أدمن الأسرة' : 'فرد أسرة'}
            </span>
          </div>
          <p className='text-[11px] text-[var(--text-muted)] mt-0.5 truncate'>
            {me?.email} • تحليلات وحركات حسابك للأسرة
          </p>
        </div>

        <Link
          href='/transactions'
          className='inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shrink-0'
        >
          <PlusCircle className='w-3.5 h-3.5' />
          <span>حركة جديدة</span>
        </Link>
      </section>

      {/* فلاتر الوقت */}
      <section className='card-mid p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-1.5 text-xs font-semibold text-blue-200'>
          <CalendarDays className='w-3.5 h-3.5 text-blue-400' />
          <span>الفترة:</span>
        </div>
        <div className='flex flex-wrap items-center gap-1'>
          {(
            [
              ['today', 'اليوم'],
              ['week', 'الأسبوع'],
              ['month', 'الشهر'],
              ['year', 'السنة'],
              ['all', 'الكل'],
            ] as [TimePreset, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type='button'
              onClick={() => {
                setTimePreset(key);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                timePreset === key
                  ? 'bg-blue-600 text-white border-blue-400/50'
                  : 'item-mid text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* بوكسات التحليلات المصغرة والتفاعلية */}
      <section className='grid grid-cols-2 lg:grid-cols-4 gap-2'>
        <button
          type='button'
          onClick={() => toggleBox('house_expense')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-rose-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'house_expense' ? 'ring-2 ring-rose-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-rose-300 font-semibold'>
            <span className='truncate'>مصاريف البيت</span>
            <ArrowUpRight className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.houseExpense.toLocaleString('ar-EG')} ج.م
          </p>
          <p className='text-[10px] text-[var(--text-muted)]'>
            {boxFilter === 'house_expense'
              ? 'مفعل • اضغط للإلغاء'
              : 'خارج من البيت'}
          </p>
        </button>

        <button
          type='button'
          onClick={() => toggleBox('work_expense')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-orange-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'work_expense' ? 'ring-2 ring-orange-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-orange-300 font-semibold'>
            <span className='truncate'>مصاريف الشغل</span>
            <ArrowUpRight className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.workExpense.toLocaleString('ar-EG')} ج.م
          </p>
          <p className='text-[10px] text-[var(--text-muted)]'>
            {boxFilter === 'work_expense'
              ? 'مفعل • اضغط للإلغاء'
              : 'خارج للشغل'}
          </p>
        </button>

        <button
          type='button'
          onClick={() => toggleBox('income')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-emerald-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'income' ? 'ring-2 ring-emerald-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-emerald-300 font-semibold'>
            <span className='truncate'>إيداعاتك / دخل البيت</span>
            <ArrowDownLeft className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.income.toLocaleString('ar-EG')} ج.م
          </p>
          <p className='text-[10px] text-[var(--text-muted)]'>
            {boxFilter === 'income' ? 'مفعل • اضغط للإلغاء' : 'داخل للبيت'}
          </p>
        </button>

        <button
          type='button'
          onClick={() => toggleBox('work_income')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-teal-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'work_income' ? 'ring-2 ring-teal-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-teal-300 font-semibold'>
            <span className='truncate'>عهدة / دخل شغل</span>
            <ArrowDownLeft className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.workIncome.toLocaleString('ar-EG')} ج.م
          </p>
          <p className='text-[10px] text-[var(--text-muted)]'>
            {boxFilter === 'work_income' ? 'مفعل • اضغط للإلغاء' : 'داخل للشغل'}
          </p>
        </button>

        <button
          type='button'
          onClick={() => toggleBox('personal_expense')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-purple-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'personal_expense' ? 'ring-2 ring-purple-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-purple-300 font-semibold'>
            <span className='truncate'>من جيبك الخاص</span>
            <Wallet className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.personalExpense.toLocaleString('ar-EG')} ج.م
          </p>
          <p className='text-[10px] text-[var(--text-muted)]'>
            {boxFilter === 'personal_expense'
              ? 'مفعل • اضغط للإلغاء'
              : 'دفع شخصي / جيب'}
          </p>
        </button>

        <button
          type='button'
          onClick={() => toggleBox('obligations')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-blue-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'obligations' ? 'ring-2 ring-blue-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-blue-300 font-semibold'>
            <span className='truncate'>أقساط وأطراف</span>
            <Wallet className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.netObligations.toLocaleString('ar-EG')} ج.م
          </p>
          <p className='text-[10px] text-[var(--text-muted)]'>
            {boxFilter === 'obligations'
              ? 'مفعل • اضغط للإلغاء'
              : 'تزويد وسداد أطراف'}
          </p>
        </button>

        <button
          type='button'
          onClick={() => toggleBox('top_category')}
          className={`card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-cyan-500 transition cursor-pointer space-y-0.5 ${
            boxFilter === 'top_category' ? 'ring-2 ring-cyan-400' : ''
          }`}
        >
          <div className='flex items-center justify-between text-[11px] text-cyan-300 font-semibold'>
            <span className='truncate'>أعلى تصنيف ليك</span>
            <Layers className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold truncate'>
            {stats.topCategory}
          </p>
          <p className='text-[10px] text-[var(--text-muted)] truncate'>
            {stats.topCategoryVal.toLocaleString('ar-EG')} ج.م
          </p>
        </button>

        <div className='card-mid p-2.5 sm:p-3 text-right border-r-[3px] border-r-amber-500 space-y-0.5'>
          <div className='flex items-center justify-between text-[11px] text-amber-300 font-semibold'>
            <span className='truncate'>مساهمتك في الأسرة</span>
            <Percent className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold'>
            {stats.shareOfFamily}%
          </p>
          <p className='text-[10px] text-[var(--text-muted)] truncate'>
            إيصالاتك: {stats.receiptsCount} • متوسط:{' '}
            {stats.avgTx.toLocaleString('ar-EG')}
          </p>
        </div>
      </section>

      {/* منطقة السجلات: سكرول داخلي + سلايدر سكرول للمنطقة */}
      <section className='card-mid p-3 sm:p-4 space-y-2.5'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex items-center gap-2 flex-wrap'>
            <h2 className='text-xs sm:text-sm font-bold text-blue-200'>
              سجل عملياتك ({filteredTx.length})
            </h2>
            {(boxFilter !== 'all' ||
              categoryFilter !== 'all' ||
              typeFilter !== 'all' ||
              paidFromFilter !== 'all' ||
              searchQuery.trim() !== '') && (
              <button
                type='button'
                onClick={() => {
                  setBoxFilter('all');
                  setCategoryFilter('all');
                  setTypeFilter('all');
                  setPaidFromFilter('all');
                  setSearchQuery('');
                  setPage(1);
                }}
                className='text-[11px] px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 cursor-pointer'
              >
                مسح الفلاتر
              </button>
            )}
          </div>

          <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 w-full sm:w-72 focus-within:border-blue-400'>
            <Search className='w-3.5 h-3.5 text-[var(--text-muted)] shrink-0' />
            <input
              type='text'
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder='ابحث في بنودك، تصنيفاتك، أو المبلغ...'
              className='w-full bg-transparent text-xs outline-none min-w-0'
            />
            {searchQuery.trim().length > 0 && (
              <button
                type='button'
                onClick={() => {
                  setSearchQuery('');
                  setPage(1);
                }}
                aria-label='مسح البحث'
                className='p-0.5 rounded text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0'
              >
                <X className='w-3.5 h-3.5' />
              </button>
            )}
          </div>
        </div>

        {/* فلاتر سريعة للنوع ومصدر الدفع والتصنيف */}
        <div className='grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs'>
          <div className='flex items-center gap-1.5 overflow-x-auto pb-0.5'>
            {(
              [
                ['all', 'كل الأنواع'],
                ['expense', 'مصروف بيت'],
                ['work_expense', 'مصروف شغل'],
                ['income', 'دخل بيت'],
                ['work_income', 'عهدة شغل'],
                ['charge', 'تزويد'],
                ['payment', 'سداد'],
              ] as [string, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type='button'
                onClick={() => {
                  setTypeFilter(k);
                  setPage(1);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === k
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'item-mid text-[var(--text-muted)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className='flex items-center gap-1.5 overflow-x-auto pb-0.5'>
            {(
              [
                ['all', 'كل المصادر'],
                ['house_budget', 'ميزانية البيت'],
                ['personal_pocket', 'جيب خاص'],
                ['work_custody', 'عهدة الشغل'],
              ] as [string, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type='button'
                onClick={() => {
                  setPaidFromFilter(k);
                  setPage(1);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  paidFromFilter === k
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'item-mid text-[var(--text-muted)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className='flex items-center gap-1.5 overflow-x-auto pb-0.5'>
            <button
              type='button'
              onClick={() => {
                setCategoryFilter('all');
                setPage(1);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-purple-600 text-white font-semibold'
                  : 'item-mid text-[var(--text-muted)]'
              }`}
            >
              كل التصنيفات
            </button>
            {categoriesList.map((cat) => (
              <button
                key={cat}
                type='button'
                onClick={() => {
                  setCategoryFilter(cat);
                  setPage(1);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-purple-600 text-white font-semibold'
                    : 'item-mid text-[var(--text-muted)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* شريط سلايدر للتحكم في سكرول المنطقة نفسها */}
        {pagedTx.length > 0 && (
          <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-[11px]'>
            <span className='text-[var(--text-muted)] shrink-0'>
              سكرول القائمة:
            </span>
            <input
              type='range'
              min={0}
              max={100}
              value={scrollPercent}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              aria-label='سكرول قائمة العمليات'
              className='w-full accent-blue-500 cursor-pointer'
            />
            <span className='text-blue-300 font-semibold w-9 text-left shrink-0'>
              {scrollPercent}%
            </span>
          </div>
        )}

        {/* منطقة السجلات القابلة للسكرول داخل السكشن */}
        <div
          ref={listRef}
          onScroll={handleListScroll}
          className='max-h-[340px] sm:max-h-[380px] overflow-y-auto space-y-2 pr-0.5'
        >
          {pagedTx.length === 0 ? (
            <p className='text-xs text-[var(--text-muted)] text-center py-6'>
              لا توجد عمليات مطابقة للفلتر أو البحث الحالي.
            </p>
          ) : (
            pagedTx.map((tx) => {
              const meta = TYPE_META[tx.type] ?? {
                label: tx.type,
                cls: 'bg-slate-500/15 text-slate-300 border border-slate-400/25',
              };
              const paidLabel = PAID_FROM_BADGE[tx.paid_from] || tx.paid_from;

              return (
                <div
                  key={tx.id}
                  className='item-mid p-2.5 sm:p-3 rounded-xl flex items-start sm:items-center justify-between gap-2'
                >
                  <div className='space-y-1 min-w-0'>
                    <div className='flex items-center gap-1.5 flex-wrap'>
                      <span className='text-xs sm:text-sm font-bold truncate'>
                        {tx.title}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                      <span className='text-[10px] px-2 py-0.5 rounded-full bg-blue-500/12 text-blue-200'>
                        {tx.category}
                      </span>
                      {paidLabel && (
                        <span className='text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/20'>
                          {paidLabel}
                        </span>
                      )}
                    </div>
                    <p className='text-[11px] text-[var(--text-muted)] flex items-center gap-1 flex-wrap'>
                      <Clock className='w-3 h-3 text-blue-300/80 shrink-0' />
                      <span>{formatTxDateAndTime(tx)}</span>
                      {tx.notes ? <span>• {tx.notes}</span> : null}
                    </p>
                  </div>

                  <div className='flex items-center gap-1.5 sm:gap-2 shrink-0'>
                    <span className='text-xs sm:text-sm font-bold'>
                      {Number(tx.amount).toLocaleString('ar-EG')} ج.م
                    </span>

                    <button
                      type='button'
                      onClick={() => openTxModal(tx, 'edit')}
                      title='تعديل السجل'
                      aria-label='تعديل السجل'
                      className='p-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-200 cursor-pointer'
                    >
                      <Pencil className='w-3.5 h-3.5' />
                    </button>

                    <button
                      type='button'
                      onClick={() => openTxModal(tx, 'duplicate')}
                      title='إعادة استخدام / تسجيل كحركة جديدة'
                      aria-label='إعادة استخدام / تسجيل كحركة جديدة'
                      className='p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 cursor-pointer'
                    >
                      <CopyPlus className='w-3.5 h-3.5' />
                    </button>

                    <button
                      type='button'
                      onClick={() => handleDelete(tx.id)}
                      title='حذف'
                      aria-label='حذف'
                      className='p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer'
                    >
                      <Trash2 className='w-3.5 h-3.5' />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {filteredTx.length > PAGE_SIZE && (
          <div className='pt-2 border-t border-[var(--border-soft)] flex items-center justify-between text-xs'>
            <span className='text-[var(--text-muted)]'>
              صفحة {safePage} من {totalPages}
            </span>
            <div className='flex items-center gap-1.5'>
              <button
                type='button'
                disabled={safePage <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  setScrollPercent(0);
                  if (listRef.current) listRef.current.scrollTop = 0;
                }}
                className='item-mid px-2.5 py-1.5 rounded-lg disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer'
              >
                <ChevronRight className='w-3.5 h-3.5' />
                <span>السابق</span>
              </button>
              <button
                type='button'
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  setScrollPercent(0);
                  if (listRef.current) listRef.current.scrollTop = 0;
                }}
                className='item-mid px-2.5 py-1.5 rounded-lg disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer'
              >
                <span>التالي</span>
                <ChevronLeft className='w-3.5 h-3.5' />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* مودال التعديل أو إعادة التسجيل كحركة جديدة */}
      {modalTx && (
        <div
          className='fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4'
          onClick={() => setModalTx(null)}
        >
          <form
            onSubmit={handleSaveModal}
            onClick={(e) => e.stopPropagation()}
            className='w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#0b101d] border border-[var(--border-soft)] shadow-2xl p-4 space-y-3'
          >
            <div className='flex items-center justify-between gap-2'>
              <h3 className='text-sm font-bold text-blue-300'>
                {modalMode === 'edit'
                  ? 'تعديل سجل سابق'
                  : 'إعادة استخدام / تسجيل كحركة جديدة'}
              </h3>
              <button
                type='button'
                onClick={() => setModalTx(null)}
                aria-label='إغلاق'
                className='p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            <div className='flex gap-1.5 bg-white/5 p-1 rounded-xl text-xs'>
              <button
                type='button'
                onClick={() => setModalMode('edit')}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  modalMode === 'edit'
                    ? 'bg-blue-600 text-white'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                تعديل السجل نفسه
              </button>
              <button
                type='button'
                onClick={() => {
                  setModalMode('duplicate');
                  if (todayIso) setEditDate(todayIso);
                }}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  modalMode === 'duplicate'
                    ? 'bg-emerald-600 text-white'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                حفظ كحركة جديدة
              </button>
            </div>

            <div className='space-y-2 text-xs'>
              <input
                type='text'
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder='اسم البند'
                className='item-mid w-full px-3 py-2 rounded-xl outline-none'
              />

              <div className='grid grid-cols-2 gap-2'>
                <input
                  type='number'
                  step='0.01'
                  min='0.01'
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder='المبلغ'
                  className='item-mid px-3 py-2 rounded-xl outline-none'
                />
                <input
                  type='date'
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className='item-mid px-3 py-2 rounded-xl outline-none'
                />
              </div>

              <div className='grid grid-cols-2 gap-2'>
                <select
                  value={editType}
                  onChange={(e) =>
                    setEditType(e.target.value as TransactionType)
                  }
                  className='item-mid px-3 py-2 rounded-xl outline-none'
                >
                  <option value='expense'>مصروف بيت (خارج من البيت)</option>
                  <option value='work_expense'>مصروف شغل (خارج للشغل)</option>
                  <option value='income'>دخل / إيداع (داخل للبيت)</option>
                  <option value='work_income'>
                    دخل / عهدة شغل (داخل للشغل)
                  </option>
                  <option value='charge'>تزويد حساب / قسط (+)</option>
                  <option value='payment'>تنقيص حساب / سداد قسط (-)</option>
                </select>

                <select
                  value={editPaidFrom}
                  onChange={(e) =>
                    setEditPaidFrom(e.target.value as PaidFromType)
                  }
                  className='item-mid px-3 py-2 rounded-xl outline-none'
                >
                  <option value='house_budget'>من ميزانية البيت</option>
                  <option value='personal_pocket'>دفع شخصي / من الجيب</option>
                  <option value='work_custody'>عهدة الشغل</option>
                </select>
              </div>

              <input
                type='text'
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                placeholder='التصنيف'
                className='item-mid w-full px-3 py-2 rounded-xl outline-none'
              />

              <input
                type='text'
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder='ملاحظة (اختياري)'
                className='item-mid w-full px-3 py-2 rounded-xl outline-none'
              />
            </div>

            <div className='flex items-center justify-end gap-2 pt-1'>
              <button
                type='button'
                onClick={() => setModalTx(null)}
                className='px-3 py-2 rounded-xl bg-white/5 text-xs font-semibold cursor-pointer'
              >
                إلغاء
              </button>
              <button
                type='submit'
                disabled={savingModal}
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  modalMode === 'edit'
                    ? 'bg-blue-600 hover:bg-blue-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Check className='w-3.5 h-3.5' />
                <span>
                  {savingModal
                    ? 'جاري الحفظ...'
                    : modalMode === 'edit'
                      ? 'حفظ التعديل'
                      : 'إضافة كحركة جديدة'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
