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
  Briefcase,
  TrendingUp,
} from 'lucide-react';

export type AccountScopeTab = 'home' | 'work';

export type KpiQuickFilterKey =
  | 'all'
  | 'house_expense'
  | 'work_expense'
  | 'house_income'
  | 'work_income'
  | 'charge'
  | 'payment'
  | 'personal_pocket'
  | 'house_budget'
  | 'work_custody'
  | 'top_category'
  | 'with_receipt'
  | 'with_notes'
  | 'with_entity';

export interface KpiTxRow {
  id?: string;
  title?: string | null;
  amount: number | string;
  type:
    | 'expense'
    | 'work_expense'
    | 'income'
    | 'work_income'
    | 'charge'
    | 'payment'
    | string;
  category?: string | null;
  paid_from?:
    | 'house_budget'
    | 'personal_pocket'
    | 'work_custody'
    | string
    | null;
  entity_id?: string | null;
  member_id?: string | null;
  receipt_url?: string | null;
  notes?: string | null;
  transaction_date?: string | null;
}

interface KpiCardsProps {
  netCash: number;
  totalIncome: number;
  totalHouseExpenses: number;
  totalPersonalPocket: number;
  remainingObligations: number;
  totalCharges: number;
  totalPayments: number;
  totalWorkIncome?: number;
  totalWorkExpenses?: number;
  totalWorkCustody?: number;
  totalHouseBudgetOutflow?: number;
  entitiesCount: number;
  membersCount: number;
  transactions?: KpiTxRow[];
  activeTab?: AccountScopeTab;
  onTabChange?: (tab: AccountScopeTab) => void;
  activeQuickFilter?: KpiQuickFilterKey;
  onSelectQuickFilter?: (filter: KpiQuickFilterKey) => void;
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
  totalWorkIncome,
  totalWorkExpenses,
  totalWorkCustody,
  totalHouseBudgetOutflow,
  entitiesCount,
  membersCount,
  transactions = [],
  activeTab = 'home',
  onTabChange,
  activeQuickFilter = 'all',
  onSelectQuickFilter,
  hasActiveFilters = false,
  onResetFilters,
  onWipeTransactions,
  formatMoney,
}: KpiCardsProps) {
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [resettingData, setResettingData] = useState(false);

  const analytics = useMemo(() => {
    let houseExpenseTotal = 0;
    let houseExpenseCount = 0;
    let workExpenseTotal = 0;
    let workExpenseCount = 0;
    let houseIncomeTotal = 0;
    let incomeCount = 0;
    let workIncomeTotal = 0;
    let workIncomeCount = 0;
    let chargeCount = 0;
    let paymentCount = 0;

    let budgetOutflowTotal = 0;
    let budgetOutflowCount = 0;
    let pocketOutflowTotal = 0;
    let pocketTxCount = 0;
    let custodyOutflowTotal = 0;
    let custodyTxCount = 0;

    let receiptsCount = 0;
    let notesCount = 0;
    let linkedEntityTxCount = 0;

    const categoryTotals = new Map<string, number>();
    const activeEntities = new Set<string>();

    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.receipt_url) receiptsCount += 1;
      if ((tx.notes || '').trim().length > 0) notesCount += 1;
      if (tx.entity_id) {
        linkedEntityTxCount += 1;
        activeEntities.add(tx.entity_id);
      }

      if (tx.type === 'expense') {
        houseExpenseTotal += amt;
        houseExpenseCount += 1;
        const cat = (tx.category || 'عام').trim();
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt);
      } else if (tx.type === 'work_expense') {
        workExpenseTotal += amt;
        workExpenseCount += 1;
        const cat = (tx.category || 'شغل').trim();
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt);
      } else if (tx.type === 'income') {
        houseIncomeTotal += amt;
        incomeCount += 1;
      } else if (tx.type === 'work_income') {
        workIncomeTotal += amt;
        workIncomeCount += 1;
      } else if (tx.type === 'charge') {
        chargeCount += 1;
      } else if (tx.type === 'payment') {
        paymentCount += 1;
      }

      const isOutflowType =
        tx.type === 'expense' ||
        tx.type === 'work_expense' ||
        tx.type === 'payment';

      if (tx.paid_from === 'personal_pocket') {
        pocketTxCount += 1;
        if (isOutflowType || tx.type === 'expense') {
          pocketOutflowTotal += amt;
        }
      } else if (tx.paid_from === 'work_custody') {
        custodyTxCount += 1;
        if (isOutflowType || tx.type === 'work_expense') {
          custodyOutflowTotal += amt;
        }
      } else {
        if (isOutflowType || tx.type === 'expense') {
          budgetOutflowTotal += amt;
          budgetOutflowCount += 1;
        }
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

    const resolvedHouseExpenses =
      totalHouseExpenses > 0 ? totalHouseExpenses : houseExpenseTotal;
    const resolvedWorkExpenses =
      totalWorkExpenses !== undefined ? totalWorkExpenses : workExpenseTotal;
    const resolvedHouseIncome =
      totalIncome > 0 ? totalIncome : houseIncomeTotal;
    const resolvedWorkIncome =
      totalWorkIncome !== undefined ? totalWorkIncome : workIncomeTotal;
    const resolvedPocket =
      totalPersonalPocket > 0 ? totalPersonalPocket : pocketOutflowTotal;
    const resolvedBudgetOutflow =
      totalHouseBudgetOutflow !== undefined
        ? totalHouseBudgetOutflow
        : budgetOutflowTotal;
    const resolvedCustodyUsed =
      totalWorkCustody !== undefined ? totalWorkCustody : custodyOutflowTotal;

    const paymentRatio =
      totalCharges > 0
        ? Math.min(100, Math.round((totalPayments / totalCharges) * 100))
        : 0;

    const totalAllOutflow =
      resolvedHouseExpenses +
      resolvedWorkExpenses +
      resolvedPocket +
      resolvedCustodyUsed +
      totalPayments;

    const workNet = resolvedWorkIncome - resolvedWorkExpenses;
    const cashSurplusOrDeficit = resolvedHouseIncome - resolvedHouseExpenses;

    return {
      houseExpenseTotal: resolvedHouseExpenses,
      houseExpenseCount,
      workExpenseTotal: resolvedWorkExpenses,
      workExpenseCount,
      houseIncomeTotal: resolvedHouseIncome,
      incomeCount,
      workIncomeTotal: resolvedWorkIncome,
      workIncomeCount,
      chargeCount,
      paymentCount,
      budgetOutflowTotal: resolvedBudgetOutflow,
      budgetOutflowCount,
      pocketOutflowTotal: resolvedPocket,
      pocketTxCount,
      custodyOutflowTotal: resolvedCustodyUsed,
      custodyTxCount,
      receiptsCount,
      notesCount,
      linkedEntityTxCount,
      activeEntitiesCount: activeEntities.size,
      topCategoryName,
      topCategoryAmount,
      categoriesCount: categoryTotals.size,
      paymentRatio,
      totalAllOutflow,
      workNet,
      cashSurplusOrDeficit,
    };
  }, [
    transactions,
    totalHouseExpenses,
    totalWorkExpenses,
    totalIncome,
    totalWorkIncome,
    totalPersonalPocket,
    totalHouseBudgetOutflow,
    totalWorkCustody,
    totalCharges,
    totalPayments,
  ]);

  const handleBoxClick = (key: KpiQuickFilterKey) => {
    if (!onSelectQuickFilter) return;
    onSelectQuickFilter(activeQuickFilter === key ? 'all' : key);
  };

  const getBoxClass = (key: KpiQuickFilterKey, accentBorder: string) => {
    const isSelected = activeQuickFilter === key && key !== 'all';
    return `card-mid p-2.5 sm:p-3 text-right border-r-[3px] ${accentBorder} space-y-1 transition ${
      onSelectQuickFilter ? 'cursor-pointer hover:bg-white/[0.04]' : ''
    } ${isSelected ? 'ring-2 ring-blue-400/80 bg-blue-500/[0.07]' : ''}`;
  };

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
      {/* شريط التبويبات والتحكم */}
      <div className='flex items-center justify-between gap-2 flex-wrap px-0.5'>
        <div className='flex items-center gap-1.5 flex-wrap'>
          {onTabChange ? (
            <>
              <button
                type='button'
                onClick={() => onTabChange('home')}
                className={`px-3 py-1 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'home'
                    ? 'bg-blue-600 text-white border-blue-400/50'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border-[var(--border-soft)]'
                }`}
              >
                حساب البيت والسيولة
              </button>
              <button
                type='button'
                onClick={() => onTabChange('work')}
                className={`px-3 py-1 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'work'
                    ? 'bg-purple-600 text-white border-purple-400/50'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border-[var(--border-soft)]'
                }`}
              >
                الشغل والأطراف والأقساط
              </button>
            </>
          ) : (
            <span className='text-[11px] font-semibold text-[var(--text-muted)]'>
              ملخص وتحليلات الحساب
            </span>
          )}

          {activeQuickFilter !== 'all' && (
            <button
              type='button'
              onClick={() => onSelectQuickFilter?.('all')}
              className='px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer'
            >
              <span>فلتر بوكس نشط</span>
              <X className='w-3 h-3' />
            </button>
          )}
        </div>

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

      {/* البوكسات التحليلية الثمانية المتفاعلة */}
      {activeTab === 'home' ? (
        <section className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 items-stretch'>
          {/* 1. صافي السيولة والدخل */}
          <button
            type='button'
            onClick={() => handleBoxClick('house_income')}
            className={`${getBoxClass('house_income', 'border-r-blue-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-blue-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>صافي السيولة</span>
              <Wallet className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p
              className={`text-sm sm:text-base font-bold leading-tight break-words ${
                netCash < 0 ? 'text-rose-300' : 'text-white'
              }`}
            >
              {formatMoney(netCash)}
            </p>
            <div className='text-[10px] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-1 min-w-0'>
              <span className='break-words leading-snug'>
                دخل البيت: {formatMoney(analytics.houseIncomeTotal)}
              </span>
              <span className='shrink-0'>({analytics.incomeCount})</span>
            </div>
            <p className='text-[9.5px] text-blue-200/75 break-words leading-snug'>
              معادلة: دخل البيت − مصاريف البيت − سداد الالتزامات
            </p>
          </button>

          {/* 2. مصاريف البيت المباشرة */}
          <button
            type='button'
            onClick={() => handleBoxClick('house_expense')}
            className={`${getBoxClass('house_expense', 'border-r-rose-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-rose-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>مصاريف البيت</span>
              <ArrowUpRight className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.houseExpenseTotal)}
            </p>
            <div className='text-[10px] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-1 min-w-0'>
              <span className='shrink-0'>
                {analytics.houseExpenseCount} حركة
              </span>
              <span className='break-words leading-snug'>
                أعلى: {analytics.topCategoryName}
              </span>
            </div>
            <p className='text-[9.5px] text-rose-200/75 break-words leading-snug'>
              خارج من البيت (أكل، فواتير، دروس، طلبات الأسرة)
            </p>
          </button>

          {/* 3. ميزانية البيت vs الجيب الخاص */}
          <button
            type='button'
            onClick={() => handleBoxClick('personal_pocket')}
            className={`${getBoxClass('personal_pocket', 'border-r-amber-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-amber-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                الجيب الخاص / الميزانية
              </span>
              <PiggyBank className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.pocketOutflowTotal)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              ميزانية: {formatMoney(analytics.budgetOutflowTotal)} (
              {analytics.pocketTxCount} جيب)
            </p>
            <p className='text-[9.5px] text-amber-200/75 break-words leading-snug'>
              توضيح: المنصرف الشخصي مقابل المنصرف من ميزانية البيت
            </p>
          </button>

          {/* 4. فائض أو عجز دخل البيت مقابل مصاريفه */}
          <button
            type='button'
            onClick={() => handleBoxClick('house_budget')}
            className={`${getBoxClass('house_budget', 'border-r-emerald-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-emerald-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                ميزان دخل ومصاريف البيت
              </span>
              <TrendingUp className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p
              className={`text-sm sm:text-base font-bold leading-tight break-words ${
                analytics.cashSurplusOrDeficit < 0
                  ? 'text-rose-300'
                  : 'text-emerald-200'
              }`}
            >
              {formatMoney(analytics.cashSurplusOrDeficit)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              {analytics.cashSurplusOrDeficit >= 0
                ? 'فائض تشغيل منزلي'
                : 'عجز / صرف أعلى من الدخل'}
            </p>
            <p className='text-[9.5px] text-emerald-200/75 break-words leading-snug'>
              معادلة: إجمالي دخل البيت − إجمالي مصاريف البيت
            </p>
          </button>

          {/* 5. أعلى تصنيف صرف */}
          <button
            type='button'
            onClick={() => handleBoxClick('top_category')}
            className={`${getBoxClass('top_category', 'border-r-cyan-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-cyan-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>أعلى تصنيف صرف</span>
              <Layers className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {analytics.topCategoryName}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              {formatMoney(analytics.topCategoryAmount)} •{' '}
              {analytics.categoriesCount} تصنيفات
            </p>
            <p className='text-[9.5px] text-cyan-200/75 break-words leading-snug'>
              اضغط لفلترة الحركات على أعلى تصنيف مسجل
            </p>
          </button>

          {/* 6. الإيصالات والملاحظات */}
          <button
            type='button'
            onClick={() => handleBoxClick('with_receipt')}
            className={`${getBoxClass('with_receipt', 'border-r-indigo-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-indigo-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                الإيصالات والملاحظات
              </span>
              <Receipt className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {transactions.length} حركة
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              إيصالات: {analytics.receiptsCount} | ملاحظات:{' '}
              {analytics.notesCount}
            </p>
            <p className='text-[9.5px] text-indigo-200/75 break-words leading-snug'>
              اضغط لعرض الحركات المرفق بها صورة إيصال
            </p>
          </button>

          {/* 7. إجمالي المنصرف الكلي */}
          <button
            type='button'
            onClick={() => handleBoxClick('all')}
            className={`${getBoxClass('all', 'border-r-teal-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-teal-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                إجمالي المنصرف والروابط
              </span>
              <Activity className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.totalAllOutflow)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              أطراف: {entitiesCount} ({analytics.linkedEntityTxCount} حركة) |
              أفراد: {membersCount}
            </p>
            <p className='text-[9.5px] text-teal-200/75 break-words leading-snug'>
              مجموع كل المصروفات والسداد عبر كل المصادر
            </p>
          </button>

          {/* 8. ملخص عهدة ومصاريف الشغل السريع */}
          <button
            type='button'
            onClick={() => handleBoxClick('work_expense')}
            className={`${getBoxClass('work_expense', 'border-r-purple-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-purple-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                مصاريف وعهدة الشغل
              </span>
              <Briefcase className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.workExpenseTotal)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              عهدة/دخل شغل: {formatMoney(analytics.workIncomeTotal)} (
              {analytics.workExpenseCount} مصروف)
            </p>
            <p className='text-[9.5px] text-purple-200/75 break-words leading-snug'>
              معادلة صافي الشغل: {formatMoney(analytics.workNet)}
            </p>
          </button>
        </section>
      ) : (
        // ===============
        // ===============
        // ===============
        // ===============
        // ===============
        // ===============
        // ===============
        <section className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 items-stretch'>
          {/* 1. صافي الشغل (عهدة/دخل شغل - مصاريف شغل) */}
          <button
            type='button'
            onClick={() => handleBoxClick('work_income')}
            className={`${getBoxClass('work_income', 'border-r-purple-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-purple-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>صافي حساب الشغل</span>
              <Briefcase className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p
              className={`text-sm sm:text-base font-bold leading-tight break-words ${
                analytics.workNet < 0 ? 'text-rose-300' : 'text-emerald-200'
              }`}
            >
              {formatMoney(analytics.workNet)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              {analytics.workNet >= 0
                ? 'فائض / متبقي عهدة شغل'
                : 'صرف شغل أعلى من العهدة'}
            </p>
            <p className='text-[9.5px] text-purple-200/75 break-words leading-snug'>
              معادلة: دخل/عهدة الشغل − مصاريف الشغل
            </p>
          </button>

          {/* 2. دخل / عهدة شغل (داخل للشغل) */}
          <button
            type='button'
            onClick={() => handleBoxClick('work_income')}
            className={`${getBoxClass('work_income', 'border-r-emerald-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-emerald-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>دخل / عهدة شغل</span>
              <ArrowDownLeft className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.workIncomeTotal)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              {analytics.workIncomeCount} حركة عهدة / دفعة شغل
            </p>
            <p className='text-[9.5px] text-emerald-200/75 break-words leading-snug'>
              مفصول عن دخل البيت لعدم خلط الحسابات
            </p>
          </button>

          {/* 3. مصاريف شغل مباشرة (خارج للشغل) */}
          <button
            type='button'
            onClick={() => handleBoxClick('work_expense')}
            className={`${getBoxClass('work_expense', 'border-r-rose-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-rose-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                مصاريف شغل مباشرة
              </span>
              <ArrowUpRight className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.workExpenseTotal)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              {analytics.workExpenseCount} حركة خامات / بنزين / تنفيذ
            </p>
            <p className='text-[9.5px] text-rose-200/75 break-words leading-snug'>
              صرف شغل مباشر دون تغيير حساب قسط/طرف
            </p>
          </button>

          {/* 4. عهدة الشغل المستخدمة */}
          <button
            type='button'
            onClick={() => handleBoxClick('work_custody')}
            className={`${getBoxClass('work_custody', 'border-r-amber-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-amber-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>منصرف عهدة الشغل</span>
              <PiggyBank className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(analytics.custodyOutflowTotal)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              {analytics.custodyTxCount} حركة بمصدر عهدة الشغل
            </p>
            <p className='text-[9.5px] text-amber-200/75 break-words leading-snug'>
              متبقي العهدة:{' '}
              {formatMoney(
                analytics.workIncomeTotal - analytics.custodyOutflowTotal,
              )}
            </p>
          </button>

          {/* 5. متبقي الأقساط والالتزامات */}
          <button
            type='button'
            onClick={() => handleBoxClick('charge')}
            className={`${getBoxClass('charge', 'border-r-blue-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-blue-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                متبقي الأقساط/الأطراف
              </span>
              <ArrowDownLeft className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(remainingObligations)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              تزويد/أقساط: {formatMoney(totalCharges)} ({analytics.chargeCount})
            </p>
            <p className='text-[9.5px] text-blue-200/75 break-words leading-snug'>
              معادلة: إجمالي التزويد/الأقساط − إجمالي السداد
            </p>
          </button>

          {/* 6. المدفوع للأطراف ونسبة السداد */}
          <button
            type='button'
            onClick={() => handleBoxClick('payment')}
            className={`${getBoxClass('payment', 'border-r-teal-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-teal-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>المدفوع للأطراف</span>
              <Wrench className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(totalPayments)}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              نسبة السداد: {analytics.paymentRatio}% ({analytics.paymentCount}{' '}
              سداد)
            </p>
            <p className='text-[9.5px] text-teal-200/75 break-words leading-snug'>
              تنقيص حساب / سداد قسط أو دفعة لطرف
            </p>
          </button>

          {/* 7. الأطراف النشطة والروابط */}
          <button
            type='button'
            onClick={() => handleBoxClick('with_entity')}
            className={`${getBoxClass('with_entity', 'border-r-cyan-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-cyan-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                الأطراف والحركات المرتبطة
              </span>
              <Layers className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {entitiesCount} طرف
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              حركات مرتبطة: {analytics.linkedEntityTxCount} | نشط:{' '}
              {analytics.activeEntitiesCount}
            </p>
            <p className='text-[9.5px] text-cyan-200/75 break-words leading-snug'>
              اضغط لفلترة الحركات المرتبطة بطرف خارجي
            </p>
          </button>

          {/* 8. إجمالي حركة الشغل والأطراف */}
          <button
            type='button'
            onClick={() => handleBoxClick('all')}
            className={`${getBoxClass('all', 'border-r-indigo-500')} text-start min-w-0 flex flex-col justify-between gap-1`}
          >
            <div className='flex items-start justify-between gap-1.5 text-[11px] text-indigo-300 font-semibold min-w-0'>
              <span className='break-words leading-snug'>
                إجمالي حجم الشغل والالتزامات
              </span>
              <Activity className='w-3.5 h-3.5 shrink-0 mt-0.5' />
            </div>
            <p className='text-sm sm:text-base font-bold leading-tight break-words'>
              {formatMoney(
                analytics.workIncomeTotal +
                  analytics.workExpenseTotal +
                  totalCharges,
              )}
            </p>
            <p className='text-[10px] text-[var(--text-muted)] break-words leading-snug'>
              إيصالات: {analytics.receiptsCount} | ملاحظات:{' '}
              {analytics.notesCount}
            </p>
            <p className='text-[9.5px] text-indigo-200/75 break-words leading-snug'>
              عهدة شغل + مصاريف شغل + التزامات مسجلة
            </p>
          </button>
        </section>
      )}
      {/* =============== */}
      {/* =============== */}
      {/* =============== */}
      {/* =============== */}
      {/* =============== */}
      {/* =============== */}
      {/* =============== */}
      {/* مودال تأكيد البدء من جديد */}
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
