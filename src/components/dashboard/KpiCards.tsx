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
} from 'lucide-react';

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
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  onWipeTransactions?: () => Promise<void> | void;
  formatMoney: (val: number) => string;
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
  hasActiveFilters = false,
  onResetFilters,
  onWipeTransactions,
  formatMoney,
}: KpiCardsProps) {
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [resettingData, setResettingData] = useState(false);

  const analytics = useMemo(() => {
    let fromBudget = 0;
    let fromPocket = 0;
    let receiptsCount = 0;
    let expenseCount = 0;
    let incomeCount = 0;
    let chargeCount = 0;
    let paymentCount = 0;

    const categoryTotals = new Map<string, number>();
    const entityTotals = new Map<string, number>();

    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.receipt_url) receiptsCount += 1;

      if (tx.type === 'expense') {
        expenseCount += 1;
        const cat = (tx.category || 'عام').trim();
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt);
      } else if (tx.type === 'income') {
        incomeCount += 1;
      } else if (tx.type === 'charge') {
        chargeCount += 1;
        if (tx.entity_id) {
          entityTotals.set(
            tx.entity_id,
            (entityTotals.get(tx.entity_id) || 0) + amt,
          );
        }
      } else if (tx.type === 'payment') {
        paymentCount += 1;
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

    let topCategoryName = '—';
    let topCategoryAmount = 0;
    for (const [cat, sum] of categoryTotals.entries()) {
      if (sum > topCategoryAmount) {
        topCategoryAmount = sum;
        topCategoryName = cat;
      }
    }

    const paymentRatio =
      totalCharges > 0
        ? Math.min(100, Math.round((totalPayments / totalCharges) * 100))
        : 0;

    const totalAllOutflow =
      totalHouseExpenses + totalPersonalPocket + totalPayments;

    return {
      fromBudget: fromBudget || totalHouseExpenses,
      fromPocket: fromPocket || totalPersonalPocket,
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
    };
  }, [
    transactions,
    totalHouseExpenses,
    totalPersonalPocket,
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
    <div className='space-y-2'>
      {/* شريط تحكم سريع فوق البوكسات */}
      {(onResetFilters || onWipeTransactions) && (
        <div className='flex items-center justify-between gap-2 flex-wrap px-0.5'>
          <span className='text-[11px] font-semibold text-[var(--text-muted)]'>
            ملخص وتحليلات الحساب
          </span>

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
        </div>
      )}

      {/* البوكسات الثمانية المضغوطة */}
      <section className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2'>
        {/* 1. صافي السيولة */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-blue-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-blue-300 font-semibold'>
            <span className='truncate'>صافي السيولة</span>
            <Wallet className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p
            className={`text-sm sm:text-base font-bold leading-tight ${
              netCash < 0 ? 'text-rose-300' : 'text-white'
            }`}
          >
            {formatMoney(netCash)}
          </p>
          <div className='text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1'>
            <span>دخل: {formatMoney(totalIncome)}</span>
            <span>({analytics.incomeCount} عملية)</span>
          </div>
        </div>

        {/* 2. مصاريف البيت المباشرة */}
        <div className='card-mid p-2.5 sm:p-3 border-r-[3px] border-r-rose-500 space-y-1'>
          <div className='flex items-center justify-between text-[11px] text-rose-300 font-semibold'>
            <span className='truncate'>مصاريف البيت</span>
            <ArrowUpRight className='w-3.5 h-3.5 shrink-0' />
          </div>
          <p className='text-sm sm:text-base font-bold leading-tight'>
            {formatMoney(totalHouseExpenses)}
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
            {formatMoney(remainingObligations)}
          </p>
          <div className='text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1'>
            <span>التزامات: {formatMoney(totalCharges)}</span>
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
            {formatMoney(totalPayments)}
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
            {formatMoney(totalPersonalPocket)}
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
            {transactions.length ||
              analytics.expenseCount +
                analytics.incomeCount +
                analytics.chargeCount +
                analytics.paymentCount}{' '}
            حركة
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
