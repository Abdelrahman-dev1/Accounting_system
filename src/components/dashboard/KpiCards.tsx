'use client';

import { useMemo, useState } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Wrench,
  PiggyBank,
  Layers,
  Receipt,
  Activity,
  RotateCcw,
  Trash2,
  AlertTriangle,
  X,
  Home,
  Hammer,
} from 'lucide-react';

export type AccountScopeTab = 'home' | 'work';

export interface KpiTxRow {
  id?: string;
  title?: string | null;
  amount: number | string;
  type: 'expense' | 'income' | 'charge' | 'payment' | string;
  category?: string | null;
  paid_from?: 'house_budget' | 'personal_pocket' | string | null;
  entity_id?: string | null;
  member_id?: string | null;
  receipt_url?: string | null;
  scope?: AccountScopeTab | string | null;
}

interface KpiCardsProps {
  netCash: number;
  totalIncome: number;
  totalHouseExpenses: number;
  totalPersonalPocket: number;
  remainingObligations: number;
  totalCharges: number;
  totalPayments: number;
  entitiesCount: number;
  membersCount: number;
  transactions?: KpiTxRow[];
  activeTab?: AccountScopeTab;
  onTabChange?: (tab: AccountScopeTab) => void;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  onWipeTransactions?: () => Promise<void> | void;
  formatMoney: (val: number) => string;
}

function isWorkTransaction(tx: KpiTxRow): boolean {
  if (tx.scope === 'work') return true;
  if (tx.scope === 'home') return false;
  // fallback ذكي لو الصفحة الأب لسه مش ممررة scope: الالتزامات/الدفعات للأطراف غالبًا شغل/أقساط
  return tx.type === 'charge' || tx.type === 'payment';
}

export default function KpiCards({
  netCash,
  totalIncome,
  totalHouseExpenses,
  totalPersonalPocket,
  remainingObligations,
  totalCharges,
  totalPayments,
  entitiesCount,
  membersCount,
  transactions = [],
  activeTab: controlledTab,
  onTabChange,
  hasActiveFilters = false,
  onResetFilters,
  onWipeTransactions,
  formatMoney,
}: KpiCardsProps) {
  const [internalTab, setInternalTab] = useState<AccountScopeTab>('home');
  const activeTab = controlledTab ?? internalTab;

  const handleSelectTab = (tab: AccountScopeTab) => {
    if (!controlledTab) {
      setInternalTab(tab);
    }
    onTabChange?.(tab);
  };

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [resettingData, setResettingData] = useState(false);

  const scopedTransactions = useMemo(() => {
    if (!transactions.length) return [];
    return transactions.filter((tx) =>
      activeTab === 'work' ? isWorkTransaction(tx) : !isWorkTransaction(tx),
    );
  }, [transactions, activeTab]);

  const analytics = useMemo(() => {
    const sourceRows = transactions.length > 0 ? scopedTransactions : [];

    let incomeSum = 0;
    let expenseSum = 0;
    let chargeSum = 0;
    let paymentSum = 0;
    let fromBudget = 0;
    let fromPocket = 0;
    let receiptsCount = 0;
    let expenseCount = 0;
    let incomeCount = 0;
    let chargeCount = 0;
    let paymentCount = 0;

    const categoryTotals = new Map<string, number>();
    const entityTotals = new Map<string, number>();

    for (const tx of sourceRows) {
      const amt = Number(tx.amount) || 0;
      if (tx.receipt_url) receiptsCount += 1;

      if (tx.type === 'expense') {
        expenseCount += 1;
        expenseSum += amt;
        const cat = (tx.category || 'عام').trim();
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt);
      } else if (tx.type === 'income') {
        incomeCount += 1;
        incomeSum += amt;
      } else if (tx.type === 'charge') {
        chargeCount += 1;
        chargeSum += amt;
        if (tx.entity_id) {
          entityTotals.set(
            tx.entity_id,
            (entityTotals.get(tx.entity_id) || 0) + amt,
          );
        }
      } else if (tx.type === 'payment') {
        paymentCount += 1;
        paymentSum += amt;
        if (tx.entity_id) {
          entityTotals.set(
            tx.entity_id,
            (entityTotals.get(tx.entity_id) || 0) + amt,
          );
        }
      }

      if (tx.paid_from === 'personal_pocket') {
        fromPocket += amt;
      } else {
        fromBudget += amt;
      }
    }

    const useScopedTotals = transactions.length > 0;

    const effectiveIncome = useScopedTotals ? incomeSum : totalIncome;
    const effectiveHouseExpenses = useScopedTotals
      ? activeTab === 'home'
        ? expenseSum
        : 0
      : totalHouseExpenses;
    const effectiveCharges = useScopedTotals ? chargeSum : totalCharges;
    const effectivePayments = useScopedTotals ? paymentSum : totalPayments;
    const effectiveRemaining = useScopedTotals
      ? Math.max(0, chargeSum - paymentSum)
      : remainingObligations;
    const effectivePocket = useScopedTotals ? fromPocket : totalPersonalPocket;
    const effectiveBudget = useScopedTotals ? fromBudget : totalHouseExpenses;
    const effectiveNetCash = useScopedTotals
      ? effectiveIncome -
        (activeTab === 'home' ? expenseSum : 0) -
        paymentSum -
        fromPocket
      : netCash;

    let topCategoryName = '—';
    let topCategoryAmount = 0;
    for (const [cat, sum] of categoryTotals.entries()) {
      if (sum > topCategoryAmount) {
        topCategoryAmount = sum;
        topCategoryName = cat;
      }
    }

    const paymentRatio =
      effectiveCharges > 0
        ? Math.min(
            100,
            Math.round((effectivePayments / effectiveCharges) * 100),
          )
        : 0;

    const totalAllOutflow =
      effectiveHouseExpenses + effectivePocket + effectivePayments;

    return {
      effectiveNetCash,
      effectiveIncome,
      effectiveHouseExpenses,
      effectiveRemaining,
      effectiveCharges,
      effectivePayments,
      effectivePocket,
      fromBudget: effectiveBudget,
      receiptsCount,
      expenseCount,
      incomeCount,
      chargeCount,
      paymentCount,
      topCategoryName,
      topCategoryAmount,
      paymentRatio,
      totalAllOutflow,
      linkedEntitiesTxCount: entityTotals.size,
      totalRowsCount: sourceRows.length,
    };
  }, [
    transactions,
    scopedTransactions,
    activeTab,
    netCash,
    totalIncome,
    totalHouseExpenses,
    totalPersonalPocket,
    remainingObligations,
    totalCharges,
    totalPayments,
  ]);

  const handleConfirmWipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmWord.trim() !== 'تصفير' || !onWipeTransactions) return;

    setResettingData(true);
    try {
      await onWipeTransactions();
      setConfirmWord('');
      setResetModalOpen(false);
    } finally {
      setResettingData(false);
    }
  };

  return (
    <div className='space-y-2.5'>
      {/* تبويبان: حساب البيت | حساب الشغل */}
      <div className='flex items-center justify-between gap-2 flex-wrap'>
        <div
          role='tablist'
          aria-label='اختيار الحساب'
          className='inline-flex items-center p-1 rounded-2xl bg-white/5 border border-[var(--border-soft)] gap-1'
        >
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'home'}
            onClick={() => handleSelectTab('home')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'home'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Home className='w-3.5 h-3.5' />
            <span>حساب البيت</span>
          </button>

          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'work'}
            onClick={() => handleSelectTab('work')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'work'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Hammer className='w-3.5 h-3.5' />
            <span>حساب الشغل</span>
          </button>
        </div>

        {/* شريط تحكم سريع */}
        {(onResetFilters || onWipeTransactions) && (
          <div className='flex items-center gap-1.5 flex-wrap'>
            {onResetFilters && (
              <button
                type='button'
                onClick={onResetFilters}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  hasActiveFilters
                    ? 'bg-blue-500/20 hover:bg-blue-500/30 text-blue-200 border-blue-400/35'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border-[var(--border-soft)]'
                }`}
              >
                <RotateCcw className='w-3 h-3' />
                <span>تصفير الفلاتر</span>
              </button>
            )}

            {onWipeTransactions && (
              <button
                type='button'
                onClick={() => {
                  setConfirmWord('');
                  setResetModalOpen(true);
                }}
                className='px-2.5 py-1 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/25 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer'
              >
                <Trash2 className='w-3 h-3' />
                <span>بدء من جديد</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* البوكسات الثمانية المضغوطة */}
      <section className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2'>
        {/* 1. صافي السيولة */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-blue-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-blue-300 font-semibold'>
            <span className='truncate'>
              {activeTab === 'home' ? 'صافي سيولة البيت' : 'صافي سيولة الشغل'}
            </span>
            <Wallet className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p
            className={`text-sm sm:text-base font-bold leading-tight ${
              analytics.effectiveNetCash < 0 ? 'text-rose-300' : 'text-white'
            }`}
          >
            {formatMoney(analytics.effectiveNetCash)}
          </p>
          <div className='text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1'>
            <span>دخل: {formatMoney(analytics.effectiveIncome)}</span>
            <span>({analytics.incomeCount} عملية)</span>
          </div>
        </div>

        {/* 2. مصاريف البيت المباشرة */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-rose-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-rose-300 font-semibold'>
            <span className='truncate'>
              {activeTab === 'home' ? 'مصاريف البيت' : 'مصروفات الشغل المباشرة'}
            </span>
            <ArrowUpRight className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {formatMoney(analytics.effectiveHouseExpenses)}
          </p>
          <div className='text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1'>
            <span>{analytics.expenseCount} مصروف</span>
            <span>أعلى: {analytics.topCategoryName}</span>
          </div>
        </div>

        {/* 3. المتبقي للأقساط والصنايعية */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-purple-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-purple-300 font-semibold'>
            <span className='truncate'>متبقي الأقساط/الأطراف</span>
            <ArrowDownLeft className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {formatMoney(analytics.effectiveRemaining)}
          </p>
          <div className='text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1'>
            <span>التزامات: {formatMoney(analytics.effectiveCharges)}</span>
            <span>({analytics.chargeCount})</span>
          </div>
        </div>

        {/* 4. المدفوع للأطراف */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-emerald-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-emerald-300 font-semibold'>
            <span className='truncate'>المدفوع للأطراف</span>
            <Wrench className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {formatMoney(analytics.effectivePayments)}
          </p>
          <div className='text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1'>
            <span>نسبة السداد: {analytics.paymentRatio}%</span>
            <span>({analytics.paymentCount} سداد)</span>
          </div>
        </div>

        {/* 5. مصدر الدفع: ميزانية البيت vs الجيب الخاص */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-amber-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-amber-300 font-semibold'>
            <span className='truncate'>الجيب الخاص / التعويض</span>
            <PiggyBank className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {formatMoney(analytics.effectivePocket)}
          </p>
          <p className='text-[10px] text-[var(--text-muted)] truncate'>
            من الميزانية: {formatMoney(analytics.fromBudget)}
          </p>
        </div>

        {/* 6. أعلى تصنيف إنفاق */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-cyan-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-cyan-300 font-semibold'>
            <span className='truncate'>أعلى تصنيف صرف</span>
            <Layers className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight truncate'>
            {analytics.topCategoryName}
          </p>
          <p className='text-[10px] text-[var(--text-muted)] truncate'>
            قيمة التصنيف: {formatMoney(analytics.topCategoryAmount)}
          </p>
        </div>

        {/* 7. إجمالي الحركات والإيصالات */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-indigo-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-indigo-300 font-semibold'>
            <span className='truncate'>الإيصالات والحركات</span>
            <Receipt className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {analytics.totalRowsCount} حركة
          </p>
          <p className='text-[10px] text-[var(--text-muted)] truncate'>
            إيصالات مرفقة: {analytics.receiptsCount}
          </p>
        </div>

        {/* 8. إجمالي الخروج والأطراف والأفراد */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-teal-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-teal-300 font-semibold'>
            <span className='truncate'>إجمالي المنصرف والأسرة</span>
            <Activity className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {formatMoney(analytics.totalAllOutflow)}
          </p>
          <p className='text-[10px] text-[var(--text-muted)] truncate'>
            أطراف: {entitiesCount} | أفراد: {membersCount}
          </p>
        </div>
      </section>

      {/* مودال تأكيد البدء من جديد وتصفير السجلات */}
      {resetModalOpen && (
        <div
          className='fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4'
          onClick={() => setResetModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmWipe}
            onClick={(e) => e.stopPropagation()}
            className='w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[#0b101d] border border-rose-500/30 shadow-2xl p-4 space-y-3'
          >
            <div className='flex items-center justify-between gap-2'>
              <div className='flex items-center gap-1.5 text-rose-300 font-bold text-sm'>
                <AlertTriangle className='w-4 h-4 shrink-0' />
                <span>تأكيد البدء من جديد</span>
              </div>
              <button
                type='button'
                onClick={() => setResetModalOpen(false)}
                aria-label='إغلاق'
                className='p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            <p className='text-xs text-[var(--text-muted)] leading-relaxed'>
              سيتم مسح الحركات المسجلة لتبدأ من جديد وتصفير أرقام البوكسات (مع
              الإبقاء على أفراد الأسرة والأطراف). اكتب{' '}
              <strong className='text-rose-200'>تصفير</strong> للتأكيد:
            </p>

            <input
              type='text'
              value={confirmWord}
              onChange={(e) => setConfirmWord(e.target.value)}
              placeholder='اكتب: تصفير'
              className='item-mid w-full px-3 py-2 rounded-xl text-xs outline-none focus:border-rose-400'
            />

            <div className='flex items-center justify-end gap-2 pt-1'>
              <button
                type='button'
                onClick={() => setResetModalOpen(false)}
                className='px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer'
              >
                إلغاء
              </button>
              <button
                type='submit'
                disabled={resettingData || confirmWord.trim() !== 'تصفير'}
                className='px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer'
              >
                {resettingData ? 'جاري التصفير...' : 'تأكيد التصفير'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
