'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  EntityItem,
  FamilyMember,
  PaidFromType,
  TransactionItem,
  TransactionType,
} from '@/lib/types/house';
import { getLightReceiptUrl } from '@/lib/receiptPreview';
import { MobilePickerModal } from '../MobilePickerModal';
import {
  Filter,
  Search,
  Pencil,
  X,
  ChevronDown,
  Trash2,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Clock,
  CopyPlus,
  ArrowUpToLine,
  ArrowDownToLine,
  Check,
  Receipt,
  Users,
} from 'lucide-react';

const TYPE_LABELS: Record<TransactionType, { label: string; color: string }> = {
  expense: {
    label: 'مصروف بيت (خارج من البيت)',
    color: 'bg-rose-500/15 text-rose-200 border border-rose-400/25',
  },
  work_expense: {
    label: 'مصروف شغل (خارج للشغل)',
    color: 'bg-orange-500/15 text-orange-200 border border-orange-400/25',
  },
  income: {
    label: 'دخل / إيداع (داخل للبيت)',
    color: 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/25',
  },
  work_income: {
    label: 'دخل / عهدة شغل (داخل للشغل)',
    color: 'bg-teal-500/15 text-teal-200 border border-teal-400/25',
  },
  charge: {
    label: 'تزويد حساب / قسط (+)',
    color: 'bg-purple-500/15 text-purple-200 border border-purple-400/25',
  },
  payment: {
    label: 'تنقيص حساب / سداد قسط (-)',
    color: 'bg-blue-500/15 text-blue-200 border border-blue-400/25',
  },
};

const PAID_FROM_LABELS: Record<PaidFromType, string> = {
  house_budget: 'ميزانية البيت',
  personal_pocket: 'جيب خاص',
  work_custody: 'عهدة الشغل',
};

const DEFAULT_TYPE_BADGE = {
  label: 'حركة عامة',
  color: 'bg-slate-500/15 text-slate-300 border border-slate-400/25',
};
type LedgerTimePreset = 'all' | 'today' | 'week' | 'month' | 'year';

function computePresetDateFrom(
  preset: LedgerTimePreset,
  todayIso: string,
): string {
  if (preset === 'all' || !todayIso) return '';
  if (preset === 'today') return todayIso;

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

interface TransactionsLedgerProps {
  totalFilteredCount: number;
  pagedTransactions: TransactionItem[];
  members: FamilyMember[];
  entities: EntityItem[];
  categories: string[];
  extraTypes?: string[];
  extraPaidFrom?: string[];
  searchQuery: string;
  filterMember: string;
  filterEntity: string;
  filterType: string;
  filterPaidFrom?: string;
  filterCategory: string;
  minAmount?: string;
  maxAmount?: string;
  attachmentFilter?: string;
  dateFrom: string;
  dateTo: string;
  page: number;
  totalPages: number;
  formatMoney: (val: number) => string;
  onChangeSearch: (v: string) => void;
  onChangeMember: (v: string) => void;
  onChangeEntity: (v: string) => void;
  onChangeType: (v: string) => void;
  onChangePaidFrom?: (v: string) => void;
  onChangeCategory: (v: string) => void;
  onChangeMinAmount?: (v: string) => void;
  onChangeMaxAmount?: (v: string) => void;
  onChangeAttachmentFilter?: (v: string) => void;
  onChangeDateFrom: (v: string) => void;
  onChangeDateTo: (v: string) => void;
  onResetFilters: () => void;
  onPageChange: (nextPage: number) => void;
  onEdit: (tx: TransactionItem) => void;
  onDelete: (id: string) => void;
  onDuplicateAsNew?: (draft: {
    title: string;
    amount: number;
    type: TransactionType;
    category: string;
    paid_from: PaidFromType;
    entity_id: string | null;
    member_id: string | null;
    transaction_date: string;
    notes: string | null;
  }) => Promise<void> | void;
}

export default function TransactionsLedger(props: TransactionsLedgerProps) {
  const {
    totalFilteredCount,
    pagedTransactions,
    members,
    entities,
    categories,
    extraTypes = [],
    extraPaidFrom = [],
    searchQuery,
    filterMember,
    filterEntity,
    filterType,
    filterPaidFrom = 'all',
    filterCategory,
    minAmount = '',
    maxAmount = '',
    attachmentFilter = 'all',
    dateFrom,
    dateTo,
    page,
    totalPages,
    formatMoney,
    onChangeSearch,
    onChangeMember,
    onChangeEntity,
    onChangeType,
    onChangePaidFrom,
    onChangeCategory,
    onChangeMinAmount,
    onChangeMaxAmount,
    onChangeAttachmentFilter,
    onChangeDateFrom,
    onChangeDateTo,
    onResetFilters,
    onPageChange,
    onEdit,
    onDelete,
    onDuplicateAsNew,
  } = props;

  const [isExpanded, setIsExpanded] = useState(true);
  const [boxHeight, setBoxHeight] = useState<number>(380);
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);

  // مودال إعادة الاستخدام / تسجيل حركة جديدة من سجل قديم
  const [dupSourceTx, setDupSourceTx] = useState<TransactionItem | null>(null);
  const [dupTitle, setDupTitle] = useState('');
  const [dupAmount, setDupAmount] = useState('');
  const [dupType, setDupType] = useState<TransactionType>('expense');
  const [dupCategory, setDupCategory] = useState('');
  const [dupPaidFrom, setDupPaidFrom] = useState<PaidFromType>('house_budget');
  const [dupEntityId, setDupEntityId] = useState<string>('');
  const [dupMemberId, setDupMemberId] = useState<string>('');
  const [dupDate, setDupDate] = useState('');
  const [dupNotes, setDupNotes] = useState('');
  const [savingDup, setSavingDup] = useState(false);

  const [todayIso, setTodayIso] = useState('');
  const activeTimePreset = useMemo<LedgerTimePreset | null>(() => {
    if (!dateFrom && !dateTo) return 'all';
    if (!todayIso || dateTo) return null;
    if (dateFrom === todayIso) return 'today';
    if (dateFrom === computePresetDateFrom('week', todayIso)) return 'week';
    if (dateFrom === computePresetDateFrom('month', todayIso)) return 'month';
    if (dateFrom === computePresetDateFrom('year', todayIso)) return 'year';
    return null;
  }, [dateFrom, dateTo, todayIso]);

  const applyTimePreset = (preset: LedgerTimePreset) => {
    const baseToday = todayIso || new Date().toISOString().slice(0, 10);
    if (!todayIso) setTodayIso(baseToday);
    onChangeDateTo('');
    onChangeDateFrom(computePresetDateFrom(preset, baseToday));
    onPageChange(1);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setTodayIso((prev) => prev || new Date().toISOString().slice(0, 10));
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const typeFilterOptions = useMemo(() => {
    const base = [
      { value: 'all', label: 'كل أنواع الحركات' },
      { value: 'expense', label: 'مصروف بيت (خارج من البيت)' },
      { value: 'work_expense', label: 'مصروف شغل (خارج للشغل)' },
      { value: 'income', label: 'دخل / إيداع (داخل للبيت)' },
      { value: 'work_income', label: 'دخل / عهدة شغل (داخل للشغل)' },
      { value: 'charge', label: 'تزويد حساب / قسط (+)' },
      { value: 'payment', label: 'تنقيص حساب / سداد قسط (-)' },
    ];
    const seen = new Set(base.map((x) => x.value));
    for (const raw of extraTypes) {
      const clean = (raw || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        base.push({ value: clean, label: clean });
      }
    }
    return base;
  }, [extraTypes]);

  const paidFromFilterOptions = useMemo(() => {
    const base = [
      { value: 'all', label: 'كل مصادر الدفع' },
      { value: 'house_budget', label: 'من ميزانية البيت' },
      { value: 'personal_pocket', label: 'دفع شخصي / من الجيب' },
      { value: 'work_custody', label: 'عهدة الشغل' },
    ];
    const seen = new Set(base.map((x) => x.value));
    for (const raw of extraPaidFrom) {
      const clean = (raw || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        base.push({ value: clean, label: clean });
      }
    }
    return base;
  }, [extraPaidFrom]);

  const dupTypeOptions = useMemo(() => {
    const base = [
      { value: 'expense', label: 'مصروف بيت (خارج من البيت)' },
      { value: 'work_expense', label: 'مصروف شغل (خارج للشغل)' },
      { value: 'income', label: 'دخل / إيداع (داخل للبيت)' },
      { value: 'work_income', label: 'دخل / عهدة شغل (داخل للشغل)' },
      { value: 'charge', label: 'تزويد حساب / قسط (+)' },
      { value: 'payment', label: 'تنقيص حساب / سداد قسط (-)' },
    ];
    const seen = new Set(base.map((x) => x.value));
    for (const raw of extraTypes) {
      const clean = (raw || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        base.push({ value: clean, label: clean });
      }
    }
    return base;
  }, [extraTypes]);

  const dupPaidFromOptions = useMemo(() => {
    const base = [
      { value: 'house_budget', label: 'من ميزانية البيت' },
      { value: 'personal_pocket', label: 'دفع شخصي / من الجيب' },
      { value: 'work_custody', label: 'عهدة الشغل' },
    ];
    const seen = new Set(base.map((x) => x.value));
    for (const raw of extraPaidFrom) {
      const clean = (raw || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        base.push({ value: clean, label: clean });
      }
    }
    return base;
  }, [extraPaidFrom]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    filterMember !== 'all' ||
    filterEntity !== 'all' ||
    filterType !== 'all' ||
    filterPaidFrom !== 'all' ||
    filterCategory !== 'all' ||
    minAmount.trim() !== '' ||
    maxAmount.trim() !== '' ||
    attachmentFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const pageSummary = useMemo(() => {
    let sumAmount = 0;
    let receipts = 0;
    let withEntity = 0;
    for (const tx of pagedTransactions) {
      sumAmount += Number(tx.amount) || 0;
      if (tx.receipt_url) receipts += 1;
      if (tx.entity_id) withEntity += 1;
    }
    return { sumAmount, receipts, withEntity };
  }, [pagedTransactions]);

  const scrollToTop = useCallback(() => {
    scrollBoxRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToBottom = useCallback(() => {
    const el = scrollBoxRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  const openDuplicateModal = (tx: TransactionItem) => {
    setDupSourceTx(tx);
    setDupTitle(tx.title);
    setDupAmount(String(tx.amount));
    setDupType(tx.type);
    setDupCategory(tx.category || 'عام');
    setDupPaidFrom((tx.paid_from as PaidFromType) || 'house_budget');
    setDupEntityId(tx.entity_id || '');
    setDupMemberId(tx.member_id || '');
    setDupDate(todayIso || tx.transaction_date);
    setDupNotes(tx.notes || '');
  };

  const handleConfirmDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dupSourceTx) return;
    const numericAmount = Number(dupAmount);
    if (!dupTitle.trim() || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return;
    }

    setSavingDup(true);
    try {
      if (onDuplicateAsNew) {
        await onDuplicateAsNew({
          title: dupTitle.trim(),
          amount: numericAmount,
          type: dupType,
          category: dupCategory.trim() || 'عام',
          paid_from: dupPaidFrom,
          entity_id: dupEntityId || null,
          member_id: dupMemberId || null,
          transaction_date: dupDate || todayIso || dupSourceTx.transaction_date,
          notes: dupNotes.trim() || null,
        });
      } else {
        onEdit({
          ...dupSourceTx,
          id: '',
          title: dupTitle.trim(),
          amount: numericAmount,
          type: dupType,
          category: dupCategory.trim() || 'عام',
          paid_from: dupPaidFrom,
          entity_id: dupEntityId || null,
          member_id: dupMemberId || dupSourceTx.member_id,
          transaction_date: dupDate || todayIso || dupSourceTx.transaction_date,
          notes: dupNotes.trim() || null,
        });
      }
    } finally {
      setSavingDup(false);
      setDupSourceTx(null);
    }
  };

  return (
    <section className='card-mid p-3.5 sm:p-4 space-y-3'>
      {/* هيدر قابل للطي + زر إعادة الضبط */}
      <div className='flex items-center justify-between gap-2'>
        <button
          type='button'
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className='flex-1 min-w-0 flex items-center justify-between gap-2 text-right cursor-pointer group'
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <Filter className='w-4 h-4 text-blue-300 shrink-0' />
            <h2 className='text-xs sm:text-sm font-bold text-blue-300 truncate'>
              الفلترة المتقدمة وسجل الحركات ({totalFilteredCount})
            </h2>
            {!isExpanded && hasActiveFilters && (
              <span className='text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25 shrink-0'>
                فلاتر مفعّلة
              </span>
            )}
          </div>

          <span className='inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] group-hover:text-white transition shrink-0'>
            <span className='hidden xs:inline'>
              {isExpanded ? 'إخفاء' : 'فتح'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {isExpanded && (
          <button
            type='button'
            onClick={onResetFilters}
            className='text-xs px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-200 font-semibold cursor-pointer shrink-0'
          >
            إعادة ضبط
          </button>
        )}
      </div>

      {isExpanded && (
        <>
          <div className='item-mid px-2.5 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2'>
            <span className='text-[11px] font-semibold text-blue-200'>
              فلترة سريعة بالوقت:
            </span>
            <div className='flex flex-wrap items-center gap-1'>
              {(
                [
                  ['today', 'اليوم'],
                  ['week', 'الأسبوع'],
                  ['month', 'الشهر'],
                  ['year', 'السنة'],
                  ['all', 'الكل'],
                ] as [LedgerTimePreset, string][]
              ).map(([presetKey, presetLabel]) => {
                const isSelected = activeTimePreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type='button'
                    onClick={() => applyTimePreset(presetKey)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-400/50'
                        : 'bg-white/5 hover:bg-white/10 text-[var(--text-muted)] hover:text-white border-[var(--border-soft)]'
                    }`}
                  >
                    {presetLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5'>
            {/* بحث شامل + مسح */}
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-2 focus-within:border-blue-400'>
              <Search className='w-4 h-4 text-[var(--text-muted)] shrink-0' />
              <input
                type='text'
                placeholder='بحث بالبند، الملاحظة، الاسم، أو المبلغ...'
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                className='w-full bg-transparent text-xs outline-none min-w-0'
              />
              {searchQuery.trim().length > 0 && (
                <button
                  type='button'
                  onClick={() => onChangeSearch('')}
                  aria-label='مسح البحث'
                  className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0'
                >
                  <X className='w-3.5 h-3.5' />
                </button>
              )}
            </div>

            {/* أفراد الأسرة */}
            <MobilePickerModal
              title='اختر فرد الأسرة'
              value={filterMember}
              onChange={onChangeMember}
              options={[
                { value: 'all', label: 'كل أفراد الأسرة' },
                ...members.map((m) => ({ value: m.id, label: m.full_name })),
              ]}
              searchPlaceholder='ابحث عن فرد...'
            />

            {/* الصنايعية والشركات */}
            <MobilePickerModal
              title='اختر الطرف / الشركة'
              value={filterEntity}
              onChange={onChangeEntity}
              options={[
                { value: 'all', label: 'كل الصنايعية والشركات' },
                ...entities.map((ent) => ({ value: ent.id, label: ent.name })),
              ]}
              searchPlaceholder='ابحث عن طرف...'
            />

            {/* أنواع الحركات */}
            <MobilePickerModal
              title='اختر نوع الحركة'
              value={filterType}
              onChange={onChangeType}
              options={typeFilterOptions}
              searchPlaceholder='ابحث في النوع...'
            />

            {/* مصدر الدفع */}
            {onChangePaidFrom && (
              <MobilePickerModal
                title='اختر مصدر الدفع'
                value={filterPaidFrom}
                onChange={onChangePaidFrom}
                options={paidFromFilterOptions}
                searchPlaceholder='ابحث في مصدر الدفع...'
              />
            )}

            {/* التصنيفات */}
            <MobilePickerModal
              title='اختر التصنيف'
              value={filterCategory}
              onChange={onChangeCategory}
              options={[
                { value: 'all', label: 'كل التصنيفات' },
                ...categories.map((cat) => ({ value: cat, label: cat })),
              ]}
              searchPlaceholder='ابحث في التصنيف...'
            />

            {/* فلترة السعر: من مبلغ - إلى مبلغ */}
            <div className='grid grid-cols-2 gap-1.5'>
              <input
                type='number'
                step='0.01'
                min='0'
                value={minAmount}
                onChange={(e) => onChangeMinAmount?.(e.target.value)}
                placeholder='من مبلغ'
                aria-label='من مبلغ'
                className='item-mid px-2.5 py-2 rounded-xl text-xs outline-none focus:border-blue-400'
              />
              <input
                type='number'
                step='0.01'
                min='0'
                value={maxAmount}
                onChange={(e) => onChangeMaxAmount?.(e.target.value)}
                placeholder='إلى مبلغ'
                aria-label='إلى مبلغ'
                className='item-mid px-2.5 py-2 rounded-xl text-xs outline-none focus:border-blue-400'
              />
            </div>

            {/* فلترة المرفقات والملاحظات والروابط */}
            {onChangeAttachmentFilter && (
              <MobilePickerModal
                title='فلترة حسب الإيصال / الملاحظة'
                value={attachmentFilter}
                onChange={onChangeAttachmentFilter}
                options={[
                  { value: 'all', label: 'كل الحركات (مرفقات وغيرها)' },
                  { value: 'with_receipt', label: 'بإيصال مرفق فقط' },
                  { value: 'without_receipt', label: 'بدون إيصال' },
                  { value: 'with_notes', label: 'بملاحظة مكتوبة' },
                  { value: 'linked_entity', label: 'مرتبطة بطرف خارجي' },
                ]}
                searchPlaceholder='اختر حالة المرفق...'
              />
            )}

            {/* من تاريخ */}
            <input
              type='date'
              value={dateFrom}
              onChange={(e) => onChangeDateFrom(e.target.value)}
              aria-label='من تاريخ'
              className='item-mid px-3 py-2 rounded-xl text-xs outline-none'
            />

            {/* إلى تاريخ */}
            <input
              type='date'
              value={dateTo}
              onChange={(e) => onChangeDateTo(e.target.value)}
              aria-label='إلى تاريخ'
              className='item-mid px-3 py-2 rounded-xl text-xs outline-none'
            />
          </div>

          {/* شريط ملخص الصفحة الحالية + أزرار تحكم السكرول داخل الصندوق */}
          {pagedTransactions.length > 0 && (
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px]'>
              <div className='flex items-center gap-2.5 flex-wrap text-[var(--text-muted)]'>
                <span>
                  معروض بالصفحة:{' '}
                  <strong className='text-white'>
                    {pagedTransactions.length}
                  </strong>
                </span>
                <span>
                  إجمالي الصفحة:{' '}
                  <strong className='text-blue-300'>
                    {formatMoney(pageSummary.sumAmount)}
                  </strong>
                </span>
                <span className='inline-flex items-center gap-1'>
                  <Receipt className='w-3 h-3 text-emerald-400' />
                  <span>{pageSummary.receipts} إيصال</span>
                </span>
                <span className='inline-flex items-center gap-1'>
                  <Users className='w-3 h-3 text-purple-400' />
                  <span>{pageSummary.withEntity} طرف</span>
                </span>
              </div>

              <div className='flex items-center gap-2'>
                <label className='hidden sm:flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]'>
                  <span>ارتفاع الصندوق</span>
                  <input
                    type='range'
                    min={220}
                    max={640}
                    step={20}
                    value={boxHeight}
                    onChange={(e) => setBoxHeight(Number(e.target.value))}
                    className='w-20 accent-blue-500 cursor-pointer'
                  />
                </label>

                <button
                  type='button'
                  onClick={scrollToTop}
                  title='أعلى الصندوق'
                  aria-label='أعلى الصندوق'
                  className='p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer'
                >
                  <ArrowUpToLine className='w-3.5 h-3.5' />
                </button>
                <button
                  type='button'
                  onClick={scrollToBottom}
                  title='أسفل الصندوق'
                  aria-label='أسفل الصندوق'
                  className='p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer'
                >
                  <ArrowDownToLine className='w-3.5 h-3.5' />
                </button>
              </div>
            </div>
          )}

          {/* صندوق سجلات محكوم بالسكرول الرأسي الداخلي */}
          <div
            ref={scrollBoxRef}
            style={{ maxHeight: `${boxHeight}px` }}
            className='space-y-2 overflow-y-auto pr-0.5 rounded-xl border border-[var(--border-soft)]/60 p-2 bg-black/15'
          >
            {pagedTransactions.length === 0 ? (
              <p className='text-xs text-[var(--text-muted)] text-center py-6'>
                لا توجد حركات مطابقة للفلاتر الحالية.
              </p>
            ) : (
              pagedTransactions.map((tx) => {
                const memberName =
                  members.find((m) => m.id === tx.member_id)?.full_name ||
                  'عضو';
                const entityName = entities.find(
                  (e) => e.id === tx.entity_id,
                )?.name;
                const badge = TYPE_LABELS[tx.type] ?? {
                  ...DEFAULT_TYPE_BADGE,
                  label: tx.type || DEFAULT_TYPE_BADGE.label,
                };
                const paidFromText =
                  PAID_FROM_LABELS[tx.paid_from] || tx.paid_from;
                const previewSrc = getLightReceiptUrl(tx.receipt_url);

                return (
                  <div
                    key={tx.id}
                    className='item-mid p-3 rounded-xl flex flex-wrap items-center justify-between gap-2'
                  >
                    <div className='space-y-1 min-w-0'>
                      <div className='flex items-center gap-2 flex-wrap'>
                        <span className='font-bold text-sm'>{tx.title}</span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                        <span className='text-[11px] px-2 py-0.5 rounded-full bg-blue-500/12 text-blue-200'>
                          {tx.category}
                        </span>
                        {paidFromText && (
                          <span className='text-[11px] px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-200 border border-amber-400/20'>
                            {paidFromText}
                          </span>
                        )}
                        {entityName && (
                          <span className='text-[11px] px-2 py-0.5 rounded-full bg-purple-500/12 text-purple-200 font-medium'>
                            {entityName}
                          </span>
                        )}
                      </div>

                      <p className='text-xs text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap'>
                        <span>بواسطة: {memberName}</span>
                        <span className='inline-flex items-center gap-1 text-blue-200/80'>
                          <Clock className='w-3 h-3 shrink-0' />
                          <span>{formatTxDateAndTime(tx)}</span>
                        </span>
                        {tx.notes ? <span>• {tx.notes}</span> : null}
                      </p>

                      {previewSrc && tx.receipt_url && (
                        <a
                          href={tx.receipt_url}
                          target='_blank'
                          rel='noreferrer'
                          className='inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:underline pt-0.5'
                        >
                          <ExternalLink className='w-3 h-3' />
                          <span>عرض صورة الإيصال</span>
                        </a>
                      )}
                    </div>

                    <div className='flex items-center gap-2.5 shrink-0'>
                      <span className='font-bold text-sm'>
                        {formatMoney(Number(tx.amount))}
                      </span>
                      <div className='flex items-center gap-1'>
                        <button
                          type='button'
                          onClick={() => onEdit(tx)}
                          title='تعديل السجل'
                          aria-label='تعديل السجل'
                          className='p-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-200 cursor-pointer'
                        >
                          <Pencil className='w-3.5 h-3.5' />
                        </button>

                        <button
                          type='button'
                          onClick={() => openDuplicateModal(tx)}
                          title='إعادة استخدام / تسجيل كحركة جديدة'
                          aria-label='إعادة استخدام / تسجيل كحركة جديدة'
                          className='p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 cursor-pointer'
                        >
                          <CopyPlus className='w-3.5 h-3.5' />
                        </button>

                        <button
                          type='button'
                          onClick={() => onDelete(tx.id)}
                          title='حذف'
                          aria-label='حذف'
                          className='p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer'
                        >
                          <Trash2 className='w-3.5 h-3.5' />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {totalFilteredCount > 0 && (
            <div className='pt-2 flex items-center justify-between text-xs'>
              <span className='text-[var(--text-muted)]'>
                صفحة {page} من {totalPages}
              </span>
              <div className='flex items-center gap-1.5'>
                <button
                  type='button'
                  disabled={page <= 1}
                  onClick={() => {
                    onPageChange(Math.max(1, page - 1));
                    scrollToTop();
                  }}
                  className='item-mid px-2.5 py-1.5 rounded-lg disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer'
                >
                  <ChevronRight className='w-3.5 h-3.5' />
                  <span>السابق</span>
                </button>
                <button
                  type='button'
                  disabled={page >= totalPages}
                  onClick={() => {
                    onPageChange(Math.min(totalPages, page + 1));
                    scrollToTop();
                  }}
                  className='item-mid px-2.5 py-1.5 rounded-lg disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer'
                >
                  <span>التالي</span>
                  <ChevronLeft className='w-3.5 h-3.5' />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* مودال إعادة استخدام البند أو التعديل وتسجيله كحركة جديدة */}
      {dupSourceTx && (
        <div
          className='fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4'
          onClick={() => setDupSourceTx(null)}
        >
          <form
            onSubmit={handleConfirmDuplicate}
            onClick={(e) => e.stopPropagation()}
            className='w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#0b101d] border border-[var(--border-soft)] shadow-2xl p-4 space-y-3'
          >
            <div className='flex items-center justify-between gap-2'>
              <h3 className='text-sm font-bold text-emerald-300'>
                إعادة استخدام / تسجيل كحركة جديدة
              </h3>
              <button
                type='button'
                onClick={() => setDupSourceTx(null)}
                aria-label='إغلاق'
                className='p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            <div className='space-y-2 text-xs'>
              <input
                type='text'
                required
                value={dupTitle}
                onChange={(e) => setDupTitle(e.target.value)}
                placeholder='اسم البند'
                className='item-mid w-full px-3 py-2 rounded-xl outline-none'
              />

              <div className='grid grid-cols-2 gap-2'>
                <input
                  type='number'
                  step='0.01'
                  min='0.01'
                  required
                  value={dupAmount}
                  onChange={(e) => setDupAmount(e.target.value)}
                  placeholder='المبلغ'
                  className='item-mid px-3 py-2 rounded-xl outline-none'
                />
                <input
                  type='date'
                  required
                  value={dupDate}
                  onChange={(e) => setDupDate(e.target.value)}
                  className='item-mid px-3 py-2 rounded-xl outline-none'
                />
              </div>

              <div className='grid grid-cols-2 gap-2'>
                <MobilePickerModal
                  title='نوع الحركة'
                  value={dupType}
                  onChange={(v) => setDupType(v as TransactionType)}
                  options={dupTypeOptions}
                  searchPlaceholder='ابحث في النوع...'
                />

                <MobilePickerModal
                  title='مصدر الدفع'
                  value={dupPaidFrom}
                  onChange={(v) => setDupPaidFrom(v as PaidFromType)}
                  options={dupPaidFromOptions}
                  searchPlaceholder='ابحث في المصدر...'
                />
              </div>

              <div className='grid grid-cols-2 gap-2'>
                <MobilePickerModal
                  title='فرد الأسرة'
                  value={dupMemberId || 'none'}
                  onChange={(v) => setDupMemberId(v === 'none' ? '' : v)}
                  options={[
                    { value: 'none', label: 'بدون تحديد فرد' },
                    ...members.map((m) => ({
                      value: m.id,
                      label: m.full_name,
                    })),
                  ]}
                  searchPlaceholder='ابحث عن فرد...'
                />

                <MobilePickerModal
                  title='الطرف / الشركة'
                  value={dupEntityId || 'none'}
                  onChange={(v) => setDupEntityId(v === 'none' ? '' : v)}
                  options={[
                    { value: 'none', label: 'بدون طرف خارجي' },
                    ...entities.map((ent) => ({
                      value: ent.id,
                      label: ent.name,
                    })),
                  ]}
                  searchPlaceholder='ابحث عن طرف...'
                />
              </div>

              <input
                type='text'
                value={dupCategory}
                onChange={(e) => setDupCategory(e.target.value)}
                placeholder='التصنيف'
                className='item-mid w-full px-3 py-2 rounded-xl outline-none'
              />

              <input
                type='text'
                value={dupNotes}
                onChange={(e) => setDupNotes(e.target.value)}
                placeholder='ملاحظة (اختياري)'
                className='item-mid w-full px-3 py-2 rounded-xl outline-none'
              />
            </div>

            <div className='flex items-center justify-end gap-2 pt-1'>
              <button
                type='button'
                onClick={() => setDupSourceTx(null)}
                className='px-3 py-2 rounded-xl bg-white/5 text-xs font-semibold cursor-pointer'
              >
                إلغاء
              </button>
              <button
                type='submit'
                disabled={savingDup}
                className='px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer'
              >
                <Check className='w-3.5 h-3.5' />
                <span>{savingDup ? 'جاري الحفظ...' : 'تسجيل كحركة جديدة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
