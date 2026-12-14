'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  EntityItem,
  PaidFromType,
  TransactionType,
} from '@/lib/types/house';
import {
  Plus,
  ImagePlus,
  BellRing,
  Mic,
  MicOff,
  ChevronDown,
  Search,
  FolderPlus,
  Pencil,
  Trash2,
  ListChecks,
  History,
  Check,
  X,
} from 'lucide-react';
import { MobilePickerModal } from '../MobilePickerModal';

const RECENT_ADMIN_TITLES_KEY = 'house_admin_recent_titles_v1';

type OptionField = 'category' | 'paidFrom' | 'type';

interface SelectOption {
  value: string;
  label: string;
  subLabel?: string;
}

interface QuickTransactionFormProps {
  editingTxId: string | null;
  entities: EntityItem[];
  categories: string[];
  extraTypes?: string[];
  extraPaidFrom?: string[];
  txTitle: string;
  txAmount: string;
  txType: TransactionType;
  txCategory: string;
  txEntityId: string;
  txPaidFrom: PaidFromType;
  txDate: string;
  txNotes: string;
  receiptUrl: string | null;
  uploadingReceipt: boolean;
  reminderEnabled: boolean;
  remindAt: string;
  savingTx: boolean;
  onChangeTitle: (v: string) => void;
  onChangeAmount: (v: string) => void;
  onChangeType: (v: TransactionType) => void;
  onChangeCategory: (v: string) => void;
  onAddCategory?: (newCat: string) => Promise<void> | void;
  onAddOption?: (field: OptionField, newValue: string) => Promise<void> | void;
  onRenameOption?: (
    field: OptionField,
    oldValue: string,
    newValue: string,
  ) => Promise<void> | void;
  onDeleteOption?: (field: OptionField, value: string) => Promise<void> | void;
  onChangeEntityId: (v: string) => void;
  onChangePaidFrom: (v: PaidFromType) => void;
  onChangeDate: (v: string) => void;
  onChangeNotes: (v: string) => void;
  onReceiptFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearReceipt: () => void;
  onChangeReminderEnabled: (v: boolean) => void;
  onChangeRemindAt: (v: string) => void;
  onCancelEdit: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function resolveSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function VoiceMicButton({
  onTranscript,
  compact = false,
}: {
  onTranscript: (text: string) => void;
  compact?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const toggleVoice = () => {
    const Ctor = resolveSpeechRecognitionCtor();
    if (!Ctor) {
      alert('المتصفح لا يدعم الإملاء الصوتي المجاني هنا، جرّب Chrome أو Edge.');
      return;
    }

    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const rec = new Ctor();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) onTranscript(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <button
      type='button'
      onClick={toggleVoice}
      title={listening ? 'إيقاف الميكروفون' : 'إدخال صوتي'}
      className={`inline-flex items-center justify-center rounded-lg border transition cursor-pointer shrink-0 ${
        compact ? 'w-6 h-6' : 'w-7 h-7'
      } ${
        listening
          ? 'bg-rose-600/30 border-rose-400 text-rose-200 animate-pulse'
          : 'bg-white/5 hover:bg-white/10 border-[var(--border-soft)] text-blue-300'
      }`}
    >
      {listening ? (
        <MicOff className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      ) : (
        <Mic className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      )}
    </button>
  );
}

function CompactSelect({
  value,
  onChange,
  options,
  placeholder = 'اختر...',
  searchPlaceholder = 'بحث...',
}: {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subLabel && o.subLabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  return (
    <div ref={wrapRef} className='relative'>
      <button
        type='button'
        onClick={() => setOpen((p) => !p)}
        className='w-full item-mid px-2.5 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-between gap-2 text-right cursor-pointer'
      >
        <span className='truncate'>
          {selected ? (
            selected.label
          ) : (
            <span className='text-[var(--text-muted)]'>{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className='absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[#0b101d] border border-[var(--border-soft)] shadow-2xl p-1.5 space-y-1.5'>
          <div className='flex items-center gap-1 bg-white/5 rounded-lg px-2 py-1 border border-[var(--border-soft)]'>
            <Search className='w-3.5 h-3.5 text-[var(--text-muted)] shrink-0' />
            <input
              type='text'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className='w-full bg-transparent text-xs outline-none min-w-0'
            />
            <VoiceMicButton
              compact
              onTranscript={(spoken) =>
                setQuery((prev) => (prev ? `${prev} ${spoken}` : spoken))
              }
            />
          </div>

          <div className='max-h-52 overflow-y-auto space-y-0.5 pr-0.5'>
            {filtered.length === 0 ? (
              <div className='text-[11px] text-[var(--text-muted)] text-center py-3'>
                لا توجد نتائج مطابقة
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type='button'
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 text-right cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600/30 text-blue-200 border border-blue-400/30'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <span className='truncate'>
                      {opt.label}
                      {opt.subLabel && (
                        <span className='text-[10px] text-[var(--text-muted)] mr-1.5'>
                          ({opt.subLabel})
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check className='w-3.5 h-3.5 text-blue-300 shrink-0' />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function QuickTransactionForm(props: QuickTransactionFormProps) {
  const {
    editingTxId,
    entities,
    categories,
    extraTypes,
    extraPaidFrom,
    txTitle,
    txAmount,
    txType,
    txCategory,
    txEntityId,
    txPaidFrom,
    txDate,
    txNotes,
    receiptUrl,
    uploadingReceipt,
    reminderEnabled,
    remindAt,
    savingTx,
    onChangeTitle,
    onChangeAmount,
    onChangeType,
    onChangeCategory,
    onAddCategory,
    onAddOption,
    onRenameOption,
    onDeleteOption,
    onChangeEntityId,
    onChangePaidFrom,
    onChangeDate,
    onChangeNotes,
    onReceiptFile,
    onClearReceipt,
    onChangeReminderEnabled,
    onChangeRemindAt,
    onCancelEdit,
    onSubmit,
  } = props;
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [recentTitles, setRecentTitles] = useState<string[]>([]);
  const [pastedItems, setPastedItems] = useState<string[]>([]);

  const [activeField, setActiveField] = useState<OptionField | null>(null);
  const [actionMode, setActionMode] = useState<'add' | 'edit' | null>(null);
  const [fieldInput, setFieldInput] = useState('');
  const [busyField, setBusyField] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(RECENT_ADMIN_TITLES_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentTitles(parsed.slice(0, 12));
        }
      } catch {
        // ignore storage errors
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const parseListText = (raw: string) => {
    const parts = raw
      .split(/\r?\n|,|،|•|-+/g)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (parts.length > 1) {
      setPastedItems(Array.from(new Set(parts)));
    }
  };

  const handleCreateCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    setAddingCategory(true);
    try {
      if (onAddCategory) {
        await onAddCategory(clean);
      }
      onChangeCategory(clean);
      setNewCategoryName('');
      setShowAddCategory(false);
    } finally {
      setAddingCategory(false);
    }
  };

  const openAddBox = (field: OptionField) => {
    setShowAddCategory(false);
    setActiveField(field);
    setActionMode('add');
    setFieldInput('');
  };

  const openEditBox = (field: OptionField, currentValue: string) => {
    setShowAddCategory(false);
    setActiveField(field);
    setActionMode('edit');
    setFieldInput(currentValue);
  };

  const closeFieldBox = () => {
    setActiveField(null);
    setActionMode(null);
    setFieldInput('');
  };

  const applyValueByField = (field: OptionField, val: string) => {
    if (field === 'category') onChangeCategory(val);
    if (field === 'paidFrom') onChangePaidFrom(val as PaidFromType);
    if (field === 'type') onChangeType(val as TransactionType);
  };

  const handleSaveFieldAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeField || !actionMode) return;
    const clean = fieldInput.trim();
    if (!clean) return;

    setBusyField(true);
    try {
      if (actionMode === 'add') {
        if (activeField === 'category' && onAddCategory) {
          await onAddCategory(clean);
        } else if (onAddOption) {
          await onAddOption(activeField, clean);
        }
        applyValueByField(activeField, clean);
      } else if (actionMode === 'edit' && onRenameOption) {
        const currentVal =
          activeField === 'category'
            ? txCategory
            : activeField === 'paidFrom'
              ? txPaidFrom
              : txType;
        if (currentVal && currentVal !== clean) {
          await onRenameOption(activeField, currentVal, clean);
          applyValueByField(activeField, clean);
        }
      }
      closeFieldBox();
    } finally {
      setBusyField(false);
    }
  };

  const handleDeleteFieldValue = async (
    field: OptionField,
    currentValue: string,
    fallbackValue: string,
  ) => {
    if (!currentValue || !onDeleteOption) return;
    setBusyField(true);
    try {
      await onDeleteOption(field, currentValue);
      applyValueByField(field, fallbackValue);
      if (activeField === field) closeFieldBox();
    } finally {
      setBusyField(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    const clean = txTitle.trim();
    if (clean) {
      setRecentTitles((prev) => {
        const next = [clean, ...prev.filter((x) => x !== clean)].slice(0, 12);
        try {
          localStorage.setItem(RECENT_ADMIN_TITLES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setPastedItems((prev) => prev.filter((item) => item !== clean));
    }
    onSubmit(e);
  };
  // ==============
  // ==============
  // ==============
  // ==============
  // ==============
  // ==============
  // ==============
  // ==============
  const typeOptions: SelectOption[] = useMemo(() => {
    const base: SelectOption[] = [
      { value: 'expense', label: 'مصروف بيت', subLabel: 'خارج من البيت' },
      { value: 'income', label: 'دخل / إيداع', subLabel: 'داخل للبيت' },
      { value: 'charge', label: 'تزويد حساب / قسط (+)', subLabel: 'أدمن' },
      {
        value: 'payment',
        label: 'تنقيص حساب / سداد قسط (-)',
        subLabel: 'أدمن',
      },
    ];

    const knownValues = new Set(base.map((item) => item.value));
    const merged = [...base];

    [...(extraTypes ?? []), txType].forEach((val) => {
      const clean = (val || '').trim();
      if (clean && !knownValues.has(clean)) {
        knownValues.add(clean);
        merged.push({ value: clean, label: clean, subLabel: 'مخصص' });
      }
    });

    return merged;
  }, [extraTypes, txType]);

  const entityOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'بدون طرف خارجي (بند عام)' },
      ...entities.map((ent) => ({
        value: ent.id,
        label: ent.name,
        subLabel: ent.type === 'craftsman' ? 'صنايعي' : 'شركة',
      })),
    ],
    [entities],
  );

  const categoryOptions: SelectOption[] = useMemo(() => {
    const base =
      categories.includes(txCategory) || !txCategory
        ? categories
        : [txCategory, ...categories];
    return Array.from(new Set(base)).map((c) => ({ value: c, label: c }));
  }, [categories, txCategory]);

  const paidFromOptions: SelectOption[] = useMemo(() => {
    const base: SelectOption[] = [
      { value: 'house_budget', label: 'من ميزانية البيت' },
      { value: 'personal_pocket', label: 'دفع شخصي / من الجيب' },
    ];

    const knownValues = new Set(base.map((item) => item.value));
    const merged = [...base];

    [...(extraPaidFrom ?? []), txPaidFrom].forEach((val) => {
      const clean = (val || '').trim();
      if (clean && !knownValues.has(clean)) {
        knownValues.add(clean);
        merged.push({ value: clean, label: clean, subLabel: 'مخصص' });
      }
    });

    return merged;
  }, [extraPaidFrom, txPaidFrom]);
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  const dateInputType = txDate.includes('T') ? 'datetime-local' : 'date';

  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    if (editingTxId) {
      setIsExpanded(true);
    }
  }, [editingTxId]);

  const hasDraftSummary =
    txTitle.trim().length > 0 || txAmount.trim().length > 0;

  return (
    <section className='card-mid p-3 sm:p-4 space-y-3'>
      {/* هيدر قابل للضغط للفتح والغلق */}
      <div className='flex items-center justify-between gap-2'>
        <button
          type='button'
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className='flex-1 min-w-0 flex items-center justify-between gap-2 text-right cursor-pointer group'
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <Plus className='w-4 h-4 shrink-0 text-blue-300' />
            <h2 className='text-xs sm:text-sm font-bold text-blue-300 truncate'>
              {editingTxId
                ? 'تعديل حركة / بند'
                : 'إضافة بند أو تزويد/تنقيص حساب'}
            </h2>
            {!isExpanded && hasDraftSummary && (
              <span className='text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-400/20 px-2 py-0.5 rounded-lg truncate max-w-[140px]'>
                {txTitle.trim() || `${txAmount} ج.م`}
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

        {editingTxId && (
          <button
            type='button'
            onClick={onCancelEdit}
            className='text-xs text-rose-300 underline cursor-pointer shrink-0'
          >
            إلغاء التعديل
          </button>
        )}
      </div>

      {isExpanded && (
        <form onSubmit={handleFormSubmit} className='space-y-3 pt-0.5'>
          {/* اسم البند + فويس + لصق لستة */}
          <div className='space-y-1.5'>
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-2 focus-within:border-blue-400'>
              <input
                type='text'
                required
                placeholder='البند (بيت، صنايعي، شركة ماتريال) أو الصق لستة طلبات...'
                value={txTitle}
                onChange={(e) => onChangeTitle(e.target.value)}
                onPaste={(e) => {
                  const text = e.clipboardData.getData('text');
                  if (
                    text &&
                    (text.includes('\n') ||
                      text.includes(',') ||
                      text.includes('،'))
                  ) {
                    parseListText(text);
                  }
                }}
                className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0'
              />

              {txTitle.trim().length > 0 && (
                <button
                  type='button'
                  onClick={() => onChangeTitle('')}
                  title='مسح النص'
                  aria-label='مسح النص'
                  className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 transition shrink-0 cursor-pointer'
                >
                  <X className='w-3.5 h-3.5' />
                </button>
              )}

              <VoiceMicButton
                onTranscript={(spoken) =>
                  onChangeTitle(txTitle ? `${txTitle} ${spoken}` : spoken)
                }
              />
            </div>

            {pastedItems.length > 0 && (
              <div className='item-mid p-2 rounded-xl space-y-1.5'>
                <div className='flex items-center justify-between text-[11px] text-amber-300'>
                  <span className='inline-flex items-center gap-1 font-semibold'>
                    <ListChecks className='w-3.5 h-3.5' />
                    عناصر من اللستة المنسوخة:
                  </span>
                  <button
                    type='button'
                    onClick={() => setPastedItems([])}
                    className='text-[10px] text-[var(--text-muted)] hover:text-white cursor-pointer'
                  >
                    إخفاء
                  </button>
                </div>
                <div className='flex flex-wrap gap-1.5 max-h-24 overflow-y-auto'>
                  {pastedItems.map((item) => (
                    <button
                      key={item}
                      type='button'
                      onClick={() => onChangeTitle(item)}
                      className='px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/25 text-[11px] cursor-pointer'
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {recentTitles.length > 0 && (
              <div className='flex items-center gap-1.5 overflow-x-auto pb-1'>
                <span className='inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] shrink-0'>
                  <History className='w-3 h-3 text-blue-300' />
                  سابق:
                </span>
                {recentTitles.map((item) => (
                  <button
                    key={item}
                    type='button'
                    onClick={() => onChangeTitle(item)}
                    className='px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 border border-[var(--border-soft)] text-[11px] text-slate-200 whitespace-nowrap shrink-0 cursor-pointer'
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5'>
            <input
              type='number'
              step='0.01'
              min='0'
              required
              placeholder='المبلغ (ج.م)'
              value={txAmount}
              onChange={(e) => onChangeAmount(e.target.value)}
              className='item-mid px-3 py-2 rounded-xl text-xs sm:text-sm outline-none focus:border-blue-400'
            />

            <div className='space-y-1'>
              <MobilePickerModal
                title='اختر نوع العملية'
                value={txType}
                onChange={(v) => onChangeType(v as TransactionType)}
                options={typeOptions}
                searchPlaceholder='ابحث في نوع العملية...'
                onAddOption={
                  onAddOption ? (val) => onAddOption('type', val) : undefined
                }
                onEditOption={
                  onRenameOption
                    ? (opt, nextLabel) =>
                        onRenameOption('type', opt.value, nextLabel)
                    : undefined
                }
                onDeleteOption={
                  onDeleteOption
                    ? (opt) => onDeleteOption('type', opt.value)
                    : undefined
                }
              />
              {(onAddOption || onRenameOption || onDeleteOption) && (
                <div className='flex items-center justify-end gap-1'>
                  {onAddOption && (
                    <button
                      type='button'
                      onClick={() => openAddBox('type')}
                      title='إضافة نوع عملية'
                      className='px-2 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/15 text-emerald-300 text-[11px] inline-flex items-center gap-1 cursor-pointer'
                    >
                      <Plus className='w-3 h-3' />
                      <span>إضافة</span>
                    </button>
                  )}
                  {onRenameOption && txType && (
                    <button
                      type='button'
                      onClick={() => openEditBox('type', txType)}
                      title='تعديل نوع العملية'
                      className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>
                  )}
                  {onDeleteOption && txType && (
                    <button
                      type='button'
                      disabled={busyField}
                      onClick={() =>
                        handleDeleteFieldValue('type', txType, 'expense')
                      }
                      title='حذف نوع العملية'
                      className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                    >
                      <Trash2 className='w-3 h-3' />
                    </button>
                  )}
                </div>
              )}
            </div>

            <MobilePickerModal
              title='اختر الطرف الخارجي'
              value={txEntityId}
              onChange={onChangeEntityId}
              options={entityOptions}
              placeholder='بدون طرف خارجي (بند عام)'
              searchPlaceholder='ابحث عن طرف...'
            />

            <div className='space-y-1'>
              <div className='flex items-center gap-1.5'>
                <div className='flex-1 min-w-0'>
                  <MobilePickerModal
                    title='اختر التصنيف'
                    value={txCategory}
                    onChange={onChangeCategory}
                    options={categoryOptions}
                    placeholder='التصنيف'
                    searchPlaceholder='ابحث في التصنيفات...'
                  />
                </div>
                <button
                  type='button'
                  onClick={() => {
                    closeFieldBox();
                    setShowAddCategory((p) => !p);
                  }}
                  title='إضافة تصنيف جديد'
                  className='item-mid px-2.5 py-2 rounded-xl text-xs text-emerald-300 hover:bg-emerald-500/15 inline-flex items-center gap-1 shrink-0 cursor-pointer'
                >
                  <FolderPlus className='w-4 h-4' />
                  <span className='text-[11px] font-semibold'>جديد</span>
                </button>
              </div>

              {(onRenameOption || onDeleteOption) && txCategory && (
                <div className='flex items-center justify-end gap-1'>
                  {onRenameOption && (
                    <button
                      type='button'
                      onClick={() => openEditBox('category', txCategory)}
                      title='تعديل التصنيف'
                      className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>
                  )}
                  {onDeleteOption && (
                    <button
                      type='button'
                      disabled={busyField}
                      onClick={() =>
                        handleDeleteFieldValue('category', txCategory, 'عام')
                      }
                      title='حذف التصنيف'
                      className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                    >
                      <Trash2 className='w-3 h-3' />
                    </button>
                  )}
                </div>
              )}

              {showAddCategory && (
                <div className='item-mid p-2 rounded-xl flex items-center gap-1.5'>
                  <input
                    type='text'
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder='اسم التصنيف الجديد...'
                    className='w-full bg-transparent text-xs outline-none min-w-0'
                  />
                  <VoiceMicButton
                    compact
                    onTranscript={(spoken) =>
                      setNewCategoryName((prev) =>
                        prev ? `${prev} ${spoken}` : spoken,
                      )
                    }
                  />
                  <button
                    type='button'
                    disabled={addingCategory}
                    onClick={handleCreateCategory}
                    className='px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer'
                  >
                    {addingCategory ? '...' : 'إضافة'}
                  </button>
                </div>
              )}
            </div>

            <div className='space-y-1'>
              <MobilePickerModal
                title='اختر مصدر الدفع'
                value={txPaidFrom}
                onChange={(v) => onChangePaidFrom(v as PaidFromType)}
                options={paidFromOptions}
                searchPlaceholder='ابحث في مصدر الدفع...'
                onAddOption={
                  onAddOption
                    ? (val) => onAddOption('paidFrom', val)
                    : undefined
                }
                onEditOption={
                  onRenameOption
                    ? (opt, nextLabel) =>
                        onRenameOption('paidFrom', opt.value, nextLabel)
                    : undefined
                }
                onDeleteOption={
                  onDeleteOption
                    ? (opt) => onDeleteOption('paidFrom', opt.value)
                    : undefined
                }
              />
              {(onAddOption || onRenameOption || onDeleteOption) && (
                <div className='flex items-center justify-end gap-1'>
                  {onAddOption && (
                    <button
                      type='button'
                      onClick={() => openAddBox('paidFrom')}
                      title='إضافة مصدر دفع'
                      className='px-2 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/15 text-emerald-300 text-[11px] inline-flex items-center gap-1 cursor-pointer'
                    >
                      <Plus className='w-3 h-3' />
                      <span>إضافة</span>
                    </button>
                  )}
                  {onRenameOption && txPaidFrom && (
                    <button
                      type='button'
                      onClick={() => openEditBox('paidFrom', txPaidFrom)}
                      title='تعديل مصدر الدفع'
                      className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>
                  )}
                  {onDeleteOption && txPaidFrom && (
                    <button
                      type='button'
                      disabled={busyField}
                      onClick={() =>
                        handleDeleteFieldValue(
                          'paidFrom',
                          txPaidFrom,
                          'house_budget',
                        )
                      }
                      title='حذف مصدر الدفع'
                      className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                    >
                      <Trash2 className='w-3 h-3' />
                    </button>
                  )}
                </div>
              )}
            </div>

            <input
              type={dateInputType}
              value={txDate}
              onChange={(e) => onChangeDate(e.target.value)}
              className='item-mid px-3 py-2 rounded-xl text-xs sm:text-sm outline-none focus:border-blue-400'
            />

            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-2 sm:col-span-2 focus-within:border-blue-400'>
              <input
                type='text'
                placeholder='ملاحظة مختصرة (اختياري)'
                value={txNotes}
                onChange={(e) => onChangeNotes(e.target.value)}
                className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0'
              />
              {txNotes.trim().length > 0 && (
                <button
                  type='button'
                  onClick={() => onChangeNotes('')}
                  title='مسح الملاحظة'
                  aria-label='مسح الملاحظة'
                  className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 transition shrink-0 cursor-pointer'
                >
                  <X className='w-3.5 h-3.5' />
                </button>
              )}
              <VoiceMicButton
                onTranscript={(spoken) =>
                  onChangeNotes(txNotes ? `${txNotes} ${spoken}` : spoken)
                }
              />
            </div>

            {activeField && actionMode && (
              <div className='item-mid p-2 rounded-xl flex items-center gap-1.5 sm:col-span-2 lg:col-span-4'>
                <input
                  type='text'
                  value={fieldInput}
                  onChange={(e) => setFieldInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveFieldAction(e);
                    }
                  }}
                  placeholder={
                    actionMode === 'add'
                      ? 'اكتب القيمة الجديدة...'
                      : 'اكتب الاسم الجديد...'
                  }
                  autoFocus
                  className='w-full bg-transparent text-xs outline-none min-w-0'
                />
                <button
                  type='button'
                  disabled={busyField || !fieldInput.trim()}
                  onClick={(e) => void handleSaveFieldAction(e)}
                  className='px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-[11px] font-semibold shrink-0 cursor-pointer'
                >
                  {busyField ? '...' : 'حفظ'}
                </button>
                <button
                  type='button'
                  onClick={closeFieldBox}
                  className='px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-semibold shrink-0 cursor-pointer'
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>

          <div className='grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-0.5'>
            <div className='item-mid p-2.5 rounded-xl flex items-center justify-between gap-2'>
              <div className='flex items-center gap-2 text-xs min-w-0'>
                <ImagePlus className='w-4 h-4 text-emerald-400 shrink-0' />
                <span className='truncate'>
                  {uploadingReceipt
                    ? 'جاري ضغط ورفع الإيصال...'
                    : receiptUrl
                      ? 'تم إرفاق صورة الإيصال'
                      : 'إرفاق صورة إيصال / فاتورة (اختياري)'}
                </span>
              </div>

              <div className='flex items-center gap-2 shrink-0'>
                {receiptUrl && (
                  <button
                    type='button'
                    onClick={onClearReceipt}
                    className='text-[11px] text-rose-300 underline cursor-pointer'
                  >
                    إزالة
                  </button>
                )}
                <label className='px-2.5 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer'>
                  اختر صورة
                  <input
                    type='file'
                    accept='image/*'
                    onChange={onReceiptFile}
                    disabled={uploadingReceipt}
                    className='hidden'
                  />
                </label>
              </div>
            </div>

            <div className='item-mid p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2'>
              <label className='flex items-center gap-2 text-xs font-semibold cursor-pointer'>
                <input
                  type='checkbox'
                  checked={reminderEnabled}
                  onChange={(e) => onChangeReminderEnabled(e.target.checked)}
                  className='accent-purple-500 w-4 h-4'
                />
                <BellRing className='w-4 h-4 text-purple-400' />
                <span>تذكير عبر تليجرام؟</span>
              </label>

              {reminderEnabled && (
                <input
                  type='datetime-local'
                  required={reminderEnabled}
                  value={remindAt}
                  onChange={(e) => onChangeRemindAt(e.target.value)}
                  className='px-2.5 py-1 rounded-lg bg-[#0d1322] border border-[var(--border-soft)] text-xs outline-none'
                />
              )}
            </div>
          </div>

          <div className='flex justify-end'>
            <button
              type='submit'
              disabled={savingTx || uploadingReceipt}
              className='w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer'
            >
              {savingTx
                ? 'جاري الحفظ...'
                : editingTxId
                  ? 'حفظ التعديل'
                  : 'تسجيل الحركة'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
