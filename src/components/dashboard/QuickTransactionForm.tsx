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
  FolderPlus,
  ListChecks,
  History,
  X,
  Pencil,
  Trash2,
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
  onRenameCategory?: (oldName: string, newName: string) => Promise<void> | void;
  onDeleteCategory?: (categoryName: string) => Promise<void> | void;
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
    onChangeEntityId,
    onChangePaidFrom,
    onChangeDate,
    onChangeNotes,
    onReceiptFile,
    onClearReceipt,
    onChangeReminderEnabled,
    onChangeRemindAt,
    onCancelEdit,
    onRenameCategory,
    onDeleteCategory,
    onSubmit,
  } = props;

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [recentTitles, setRecentTitles] = useState<string[]>([]);
  const [pastedItems, setPastedItems] = useState<string[]>([]);
  // ========
  // ========
  // ========
  // ========
  // ========
  const [editingCategory, setEditingCategory] = useState(false);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [updatingCategory, setUpdatingCategory] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(false);
  // ========
  // ========
  // ========
  // ========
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

  const handleRemoveRecentTitle = (titleToRemove: string) => {
    setRecentTitles((prev) => {
      const updated = prev.filter((item) => item !== titleToRemove);
      try {
        localStorage.setItem(RECENT_ADMIN_TITLES_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
  };

  const parseListText = (raw: string) => {
    const parts = raw
      .split(/\r?\n|,|،|•|-+/g)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (parts.length > 1) {
      setPastedItems(Array.from(new Set(parts)));
    }
  };
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========

  // ===========
  // ===========
  // ===========
  const handleRenameCategory = async (oldName: string, rawNewName: string) => {
    const cleanOld = oldName.trim();
    const cleanNew = rawNewName.trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) {
      setEditingCategory(false);
      return;
    }

    setUpdatingCategory(true);
    try {
      if (onRenameCategory) {
        await onRenameCategory(cleanOld, cleanNew);
      }
      if (txCategory === cleanOld) {
        onChangeCategory(cleanNew);
      }
      setEditingCategory(false);
      setEditCategoryName('');
    } finally {
      setUpdatingCategory(false);
    }
  };

  const handleDeleteCategory = async (categoryName: string) => {
    const cleanName = categoryName.trim();
    if (!cleanName) return;

    const ok = window.confirm(
      `هل أنت متأكد من حذف التصنيف "${cleanName}"؟ سيتم تحويل الحركات المرتبطة به إلى "عام".`,
    );
    if (!ok) return;

    setDeletingCategory(true);
    try {
      if (onDeleteCategory) {
        await onDeleteCategory(cleanName);
      }
      if (txCategory === cleanName) {
        onChangeCategory('');
      }
      if (editingCategory) {
        setEditingCategory(false);
      }
    } finally {
      setDeletingCategory(false);
    }
  };
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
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
      setEditingCategory(false);
    } finally {
      setAddingCategory(false);
    }
  };
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========
  // ===========

  const [formWarning, setFormWarning] = useState<string | null>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    const cleanTitle = txTitle.trim();
    const missingFields: string[] = [];

    if (!cleanTitle) {
      missingFields.push('البند / الوصف');
    }
    if (!txType) {
      missingFields.push('نوع العملية');
    }
    if (!txPaidFrom) {
      missingFields.push('مصدر الدفع');
    }

    if (missingFields.length > 0) {
      e.preventDefault();
      setFormWarning(`من فضلك حدد أولاً: ${missingFields.join('، ')}.`);
      return;
    }

    setFormWarning(null);

    setRecentTitles((prev) => {
      const next = [cleanTitle, ...prev.filter((x) => x !== cleanTitle)].slice(
        0,
        12,
      );
      try {
        localStorage.setItem(RECENT_ADMIN_TITLES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    setPastedItems((prev) => prev.filter((item) => item !== cleanTitle));
    onSubmit(e);
  };
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  const typeOptions: SelectOption[] = useMemo(() => {
    const base: SelectOption[] = [
      {
        value: 'expense',
        label: 'خارج — مصروف بيت',
        subLabel: 'أكل، فواتير، دروس، طلبات البيت',
      },
      {
        value: 'work_expense',
        label: 'خارج — مصروف شغل',
        subLabel: 'خامات، بنزين، صيانة، عدة، تنفيذ',
      },
      {
        value: 'income',
        label: 'داخل — إيداع / دخل بيت',
        subLabel: 'مرتب، إيراد بيت، إيداع للبيت',
      },
      {
        value: 'work_income',
        label: 'داخل — عهدة / دخل شغل',
        subLabel: 'عهدة شغل، دفعة عميل، تمويل شغل',
      },
      {
        value: 'charge',
        label: 'قسط / حساب (+) تزويد (أدمن)',
        subLabel: 'تسجيل أو زيادة التزام / قسط / طرف',
      },
      {
        value: 'payment',
        label: 'قسط / حساب (-) سداد (أدمن)',
        subLabel: 'سداد جزء أو كل التزام / قسط / طرف',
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
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============
  // =============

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
  // ===============
  // ===============
  // ===============
  // ===============
  // ===============
  const paidFromOptions: SelectOption[] = useMemo(() => {
    const base: SelectOption[] = [
      {
        value: 'house_budget',
        label: 'من ميزانية البيت',
        subLabel: 'حساب البيت الأساسي',
      },
      {
        value: 'personal_pocket',
        label: 'دفع شخصي / من الجيب',
        subLabel: 'جيب خاص / تعويض',
      },
      {
        value: 'work_custody',
        label: 'عهدة الشغل',
        subLabel: 'مصاريف من عهدة الشغل',
      },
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
  // ===============
  // ===============
  // ===============
  // ===============
  // ===============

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
                placeholder='مثال: كهرباء البيت، أسمنت، سباك، أو الصق لستة...'
                title='أدخل البند (بيت، صنايعي، شركة ماتريال، عهدة شغل) أو الصق قائمة طلبات'
                value={txTitle}
                onChange={(e) => {
                  if (formWarning) setFormWarning(null);
                  onChangeTitle(e.target.value);
                }}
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
                className='w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none text-ellipsis placeholder:text-[11px] sm:placeholder:text-xs md:placeholder:text-sm placeholder:text-gray-400'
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
                  <div
                    key={item}
                    className='inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--border-soft)] text-[11px] text-slate-200 whitespace-nowrap shrink-0 overflow-hidden transition-colors'
                  >
                    <button
                      type='button'
                      onClick={() => onChangeTitle(item)}
                      className='pr-2 pl-1 py-0.5 hover:text-white cursor-pointer'
                    >
                      {item}
                    </button>

                    <button
                      type='button'
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveRecentTitle(item);
                      }}
                      title='حذف من السجل'
                      aria-label={`حذف ${item}`}
                      className='pl-1.5 pr-1 py-0.5 text-slate-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer transition-colors'
                    >
                      <X className='w-3 h-3' />
                    </button>
                  </div>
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
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}

            <MobilePickerModal
              title='اختر نوع العملية'
              value={txType}
              onChange={(v) => {
                if (formWarning) setFormWarning(null);
                onChangeType(v as TransactionType);
              }}
              options={typeOptions}
              placeholder='النوع: خارج/داخل/قسط (بيت، شغل)'
              searchPlaceholder='ابحث في نوع العملية...'
            />

            <MobilePickerModal
              title='اختر الطرف الخارجي'
              value={txEntityId}
              onChange={(v) => {
                if (formWarning) setFormWarning(null);
                onChangeEntityId(v);
              }}
              options={entityOptions}
              placeholder='الطرف: صنايعي، مورد، عميل، أو بند عام...'
              searchPlaceholder='ابحث عن طرف...'
            />
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            {/* ============ */}
            <div className='space-y-1'>
              <div className='flex items-center gap-1.5'>
                <div className='flex-1 min-w-0'>
                  <MobilePickerModal
                    title='اختر التصنيف'
                    value={txCategory}
                    onChange={(v) => {
                      if (formWarning) setFormWarning(null);
                      onChangeCategory(v);
                    }}
                    options={categoryOptions}
                    placeholder='التصنيف'
                    searchPlaceholder='ابحث في التصنيفات...'
                  />
                </div>

                <button
                  type='button'
                  onClick={() => {
                    setShowAddCategory((p) => !p);
                    setEditingCategory(false);
                  }}
                  title='إضافة تصنيف جديد'
                  className='item-mid px-2.5 py-2 rounded-xl text-xs text-emerald-300 hover:bg-emerald-500/15 inline-flex items-center gap-1 shrink-0 cursor-pointer'
                >
                  <FolderPlus className='w-4 h-4' />
                  <span className='text-[11px] font-semibold'>جديد</span>
                </button>

                <button
                  type='button'
                  disabled={!txCategory || updatingCategory}
                  onClick={() => {
                    if (!txCategory) return;
                    setEditingCategory((p) => !p);
                    setEditCategoryName(txCategory);
                    setShowAddCategory(false);
                  }}
                  title='تعديل التصنيف المحدد'
                  className='item-mid px-2 py-2 rounded-xl text-xs text-sky-300 hover:bg-sky-500/15 disabled:opacity-35 disabled:pointer-events-none inline-flex items-center shrink-0 cursor-pointer'
                >
                  <Pencil className='w-3.5 h-3.5' />
                </button>

                <button
                  type='button'
                  disabled={!txCategory || deletingCategory}
                  onClick={() => {
                    if (!txCategory) return;
                    handleDeleteCategory(txCategory);
                  }}
                  title='حذف التصنيف المحدد'
                  className='item-mid px-2 py-2 rounded-xl text-xs text-rose-300 hover:bg-rose-500/15 disabled:opacity-35 disabled:pointer-events-none inline-flex items-center shrink-0 cursor-pointer'
                >
                  <Trash2 className='w-3.5 h-3.5' />
                </button>
              </div>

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

              {editingCategory && txCategory && (
                <div className='item-mid p-2 rounded-xl flex items-center gap-1.5'>
                  <input
                    type='text'
                    value={editCategoryName}
                    onChange={(e) => setEditCategoryName(e.target.value)}
                    placeholder='الاسم الجديد للتصنيف...'
                    className='w-full bg-transparent text-xs outline-none min-w-0'
                  />
                  <button
                    type='button'
                    disabled={updatingCategory}
                    onClick={() =>
                      handleRenameCategory(txCategory, editCategoryName)
                    }
                    className='px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer'
                  >
                    {updatingCategory ? '...' : 'حفظ'}
                  </button>
                  <button
                    type='button'
                    onClick={() => setEditingCategory(false)}
                    className='px-2 py-1 rounded-lg bg-white/5 text-slate-300 text-[11px] shrink-0 cursor-pointer'
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            {/* ================= */}
            <MobilePickerModal
              title='اختر مصدر الدفع'
              value={txPaidFrom}
              onChange={(v) => {
                if (formWarning) setFormWarning(null);
                onChangePaidFrom(v as PaidFromType);
              }}
              options={paidFromOptions}
              placeholder='المصدر: ميزانية البيت، جيب، عهدة...'
              searchPlaceholder='ابحث في مصدر الدفع...'
            />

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
          </div>
          {/* ========= */}
          {/* ========= */}
          {/* ========= */}
          {/* ========= */}
          {/* ========= */}
          {/* ========= */}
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
          {/* ========= */}
          {/* ========= */}
          {/* ========= */}
          {/* ========= */}

          <div className='flex flex-col gap-2.5'>
            {formWarning && (
              <div
                role='alert'
                className='w-full rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs sm:text-sm font-medium text-amber-200 flex items-center justify-between gap-2'
              >
                <span className='min-w-0'>{formWarning}</span>
                <button
                  type='button'
                  onClick={() => setFormWarning(null)}
                  className='text-[11px] text-amber-300/80 hover:text-amber-100 shrink-0 cursor-pointer'
                >
                  إخفاء
                </button>
              </div>
            )}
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
          </div>
        </form>
      )}
    </section>
  );
}
