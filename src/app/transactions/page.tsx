'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { uploadReceiptToCloudinary } from '@/lib/cloudinary';
import type {
  EntityItem,
  FamilyMember,
  PaidFromType,
  TransactionType,
} from '@/lib/types/house';
import {
  PlusCircle,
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

type OptionField = 'category' | 'type' | 'paidFrom';

const DEFAULT_CATEGORIES = [
  'أكل وطلبات',
  'فواتير وخدمات',
  'مواصلات',
  'صنايعية وصيانة',
  'أقساط وشركات',
  'عام',
];

const BUILTIN_TYPES = new Set<string>([
  'expense',
  'income',
  'charge',
  'payment',
]);
const BUILTIN_PAID_FROM = new Set<string>(['house_budget', 'personal_pocket']);

const RECENT_TITLES_KEY = 'house_recent_titles_v1';
const CUSTOM_TYPES_KEY = 'house_custom_tx_types_v1';
const CUSTOM_PAID_FROM_KEY = 'house_custom_paid_from_v1';
const CUSTOM_OPTIONS_SYNC_EVENT = 'house_custom_options_synced';

function readCustomList(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(
          new Set(parsed.map((x) => String(x || '').trim()).filter(Boolean)),
        )
      : [];
  } catch {
    return [];
  }
}

function writeCustomList(key: string, items: string[]): string[] {
  const cleanList = Array.from(
    new Set(items.map((x) => String(x || '').trim()).filter(Boolean)),
  );
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(key, JSON.stringify(cleanList));
      window.dispatchEvent(
        new CustomEvent(CUSTOM_OPTIONS_SYNC_EVENT, {
          detail: { key, items: cleanList },
        }),
      );
    } catch {
      // ignore storage errors
    }
  }
  return cleanList;
}

interface SelectOption {
  value: string;
  label: string;
  subLabel?: string;
}

function toLocalDateTimeInput(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${y}-${m}-${d}T${hh}:${mm}`;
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

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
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

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const toggleVoice = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      alert('المتصفح لا يدعم الإملاء الصوتي المجاني هنا، جرّب Chrome أو Edge.');
      return;
    }

    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore stop errors
      }
      setListening(false);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) onTranscript(spoken);
        setListening(false);
        try {
          rec.stop();
        } catch {
          // ignore
        }
      };

      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type='button'
      onClick={toggleVoice}
      title={listening ? 'إيقاف الميكروفون' : 'إدخال صوتي'}
      aria-label={listening ? 'إيقاف الميكروفون' : 'إدخال صوتي'}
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
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============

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
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
// ==============
export default function TransactionsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<FamilyMember | null>(null);
  const [entities, setEntities] = useState<EntityItem[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [extraTypes, setExtraTypes] = useState<string[]>([]);
  const [extraPaidFrom, setExtraPaidFrom] = useState<string[]>([]);
  // ================
  // ================
  // ================
  // ================
  // ================
  const [entityMode, setEntityMode] = useState<'none' | 'add' | 'edit'>('none');
  const [entityDraftName, setEntityDraftName] = useState('');


const [entityDraftType, setEntityDraftType] = useState<string>('craftsman');



  const [entityDraftSpecialty, setEntityDraftSpecialty] = useState('');
  const [savingEntity, setSavingEntity] = useState(false);
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  const [customEntityTypes, setCustomEntityTypes] = useState<
    Array<{ value: string; label: string }>
  >([]);

  const availableEntityTypes = useMemo(() => {
    const base: Array<{ value: string; label: string }> = [
      { value: 'craftsman', label: 'صنايعي' },
      { value: 'company', label: 'شركة / ماتريال' },
    ];

    const seen = new Set(base.map((item) => item.value));

    for (const item of customEntityTypes) {
      if (item.value && !seen.has(item.value)) {
        seen.add(item.value);
        base.push(item);
      }
    }

    for (const ent of entities || []) {
      const rawType = typeof ent?.type === 'string' ? ent.type.trim() : '';
      if (rawType && !seen.has(rawType)) {
        seen.add(rawType);
        base.push({ value: rawType, label: rawType });
      }
    }

    if (entityDraftType && !seen.has(entityDraftType)) {
      base.push({ value: entityDraftType, label: entityDraftType });
    }

    return base;
  }, [customEntityTypes, entities, entityDraftType]);
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  const supabaseClient = useMemo(() => createClient(), []);

  useEffect(() => {
    let active = true;

    const loadEntityTypes = async () => {
      const { data, error } = await supabaseClient
        .from('family_custom_options')
        .select('option_value')
        .in('field_type', ['type', 'entity_kind'])
        .order('created_at', { ascending: true });

      if (!active || error || !data) return;

      const mapped = data
        .map((row) => (row.option_value || '').trim())
        .filter(Boolean)
        .map((label) => ({ value: label, label }));

      setCustomEntityTypes(mapped);
    };

    void loadEntityTypes();

    const channel = supabaseClient
      .channel('tx-entities-custom-types-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'family_custom_options' },
        () => {
          void loadEntityTypes();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'entities' },
        () => {
          void loadEntityTypes();
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabaseClient.removeChannel(channel);
    };
  }, [supabaseClient]);
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  const openAddEntityBox = () => {
    setEntityMode((prev) => (prev === 'add' ? 'none' : 'add'));
    setEntityDraftName('');
    setEntityDraftType('craftsman');
    setEntityDraftSpecialty('');
  };

  const openEditEntityBox = () => {
    if (!entityId) return;
    const current = entities.find((e) => e.id === entityId);
    if (!current) return;
    setEntityMode((prev) => (prev === 'edit' ? 'none' : 'edit'));
    setEntityDraftName(current.name || '');
    setEntityDraftType(current.type === 'company' ? 'company' : 'craftsman');
    setEntityDraftSpecialty(current.specialty || '');
  };
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
const handleSaveEntityAction = async () => {
  const cleanName = entityDraftName.trim();
  const cleanType = (entityDraftType || 'craftsman').trim();
  if (!cleanName) return;

  setSavingEntity(true);
  try {
if (entityMode === 'add') {
  let resolvedFamilyId =
    typeof entities?.[0]?.family_id === 'string' ? entities[0].family_id : '';

  if (!resolvedFamilyId) {
    const { data: rpcFamilyId } = await supabaseClient.rpc('get_my_family_id');
    if (typeof rpcFamilyId === 'string' && rpcFamilyId.trim()) {
      resolvedFamilyId = rpcFamilyId.trim();
    }
  }

  const payload: Record<string, unknown> = {
    name: cleanName,
    type: cleanType,
    specialty: entityDraftSpecialty.trim() || null,
    ...(resolvedFamilyId ? { family_id: resolvedFamilyId } : {}),
  };

  const { data, error } = await supabaseClient
    .from('entities')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;

  setEntities((prev) =>
    prev.map((item) =>
      item.id === entityId
        ? {
            ...item,
            ...(data || {}),
            name: cleanName,
            type: cleanType,
            specialty: entityDraftSpecialty.trim(),
          }
        : item,
    ),
  );
}

    setEntityMode('none');
    setEntityDraftName('');
    setEntityDraftSpecialty('');
  } finally {
    setSavingEntity(false);
  }
};
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  const handleDeleteSelectedEntity = async () => {
    if (!entityId) return;
    const current = entities.find((e) => e.id === entityId);
    const ok = window.confirm(
      `حذف الطرف "${current?.name || ''}"؟ سيتم فك ربطه من التذكيرات والحركات قبل الحذف.`,
    );
    if (!ok) return;

    setSavingEntity(true);
    try {
      const { error: remError } = await supabase
        .from('reminders')
        .update({ entity_id: null })
        .eq('entity_id', entityId);
      if (remError) throw remError;

      const { error: txError } = await supabase
        .from('transactions')
        .update({ entity_id: null })
        .eq('entity_id', entityId);
      if (txError) throw txError;

      const { error: entError } = await supabase
        .from('entities')
        .delete()
        .eq('id', entityId);
      if (entError) throw entError;

      const deletedId = entityId;
      setEntities((prev) => prev.filter((item) => item.id !== deletedId));
      setEntityId('');
      setEntityMode('none');
    } finally {
      setSavingEntity(false);
    }
  };
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  // ================
  useEffect(() => {
    const syncFromStorage = () => {
      setExtraTypes(readCustomList(CUSTOM_TYPES_KEY));
      setExtraPaidFrom(readCustomList(CUSTOM_PAID_FROM_KEY));
    };

    syncFromStorage();

    window.addEventListener('storage', syncFromStorage);
    window.addEventListener(CUSTOM_OPTIONS_SYNC_EVENT, syncFromStorage);
    window.addEventListener('focus', syncFromStorage);
    document.addEventListener('visibilitychange', syncFromStorage);

    return () => {
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener(CUSTOM_OPTIONS_SYNC_EVENT, syncFromStorage);
      window.removeEventListener('focus', syncFromStorage);
      document.removeEventListener('visibilitychange', syncFromStorage);
    };
  }, []);

  const [recentTitles, setRecentTitles] = useState<string[]>([]);
  const [pastedItems, setPastedItems] = useState<string[]>([]);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');

  // const [type, setType] = useState<TransactionType>('expense');
  const [type, setType] = useState<TransactionType>('');

  // const [category, setCategory] = useState('أكل وطلبات');
  const [category, setCategory] = useState('');

  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);

  const [activeField, setActiveField] = useState<OptionField | null>(null);
  const [actionMode, setActionMode] = useState<'add' | 'edit' | null>(null);
  const [fieldInput, setFieldInput] = useState('');
  const [busyField, setBusyField] = useState(false);

  // const [entityId, setEntityId] = useState('');
  const [entityId, setEntityId] = useState<string>(' ');

  // const [paidFrom, setPaidFrom] = useState<PaidFromType>('house_budget');
  const [paidFrom, setPaidFrom] = useState<PaidFromType>('');

  const [txDateTime, setTxDateTime] = useState('');
  const [notes, setNotes] = useState('');

  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [remindAt, setRemindAt] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const saveRecentTitleLocal = useCallback((itemTitle: string) => {
    const clean = itemTitle.trim();
    if (!clean) return;
    setRecentTitles((prev) => {
      const next = [clean, ...prev.filter((x) => x !== clean)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_TITLES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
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

  const loadFormContext = useCallback(async () => {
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

    const current = memberRow as FamilyMember;
    setMe(current);

    const [{ data: entRows }, { data: catRows }, { data: recentTx }] =
      await Promise.all([
        supabase
          .from('entities')
          .select('*')
          .eq('family_id', current.family_id)
          .order('name'),
        supabase
          .from('family_categories')
          .select('name')
          .eq('family_id', current.family_id)
          .order('name'),
        supabase
          .from('transactions')
          .select('title')
          .eq('family_id', current.family_id)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

    if (entRows) setEntities(entRows as EntityItem[]);

    const dbCats = (catRows ?? [])
      .map((r: { name: string }) => r.name.trim())
      .filter(Boolean);
    const mergedCats = Array.from(new Set([...dbCats, ...DEFAULT_CATEGORIES]));
    setCategories(mergedCats);

    let localSaved: string[] = [];
    try {
      const rawLocal = localStorage.getItem(RECENT_TITLES_KEY);
      if (rawLocal) localSaved = JSON.parse(rawLocal);
    } catch {
      // ignore
    }
    const dbTitles = (recentTx ?? [])
      .map((r: { title: string }) => r.title.trim())
      .filter(Boolean);
    setRecentTitles(
      Array.from(new Set([...dbTitles, ...localSaved])).slice(0, 12),
    );

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const init = async () => {
      await loadFormContext();
      if (!active) return;
      setTxDateTime((prev) => prev || toLocalDateTimeInput());
    };

    void init();

    return () => {
      active = false;
    };
  }, [loadFormContext]);

  const handleAddCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean || !me) return;
    setAddingCategory(true);
    setFeedback(null);

    const { error } = await supabase.from('family_categories').insert({
      family_id: me.family_id,
      name: clean,
      created_by: me.id,
    });

    setAddingCategory(false);
    if (error && error.code !== '23505') {
      setFeedback(`تعذر إضافة التصنيف: ${error.message}`);
      return;
    }

    setCategories((prev) => Array.from(new Set([clean, ...prev])));
    setCategory(clean);
    setNewCategoryName('');
    setShowAddCategory(false);
    setFeedback(`تم إضافة التصنيف "${clean}" ومشاركته للأسرة.`);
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
    if (field === 'category') setCategory(val);
    if (field === 'paidFrom') setPaidFrom(val as PaidFromType);
    if (field === 'type') setType(val as TransactionType);
  };

  const handleSaveFieldAction = async () => {
    if (!activeField || !actionMode) return;
    const clean = fieldInput.trim();
    if (!clean) return;

    setBusyField(true);
    setFeedback(null);

    try {
      if (actionMode === 'add') {
        if (activeField === 'category') {
          if (me) {
            const { error } = await supabase.from('family_categories').insert({
              family_id: me.family_id,
              name: clean,
              created_by: me.id,
            });
            if (error && error.code !== '23505') {
              setFeedback(`تعذر إضافة التصنيف: ${error.message}`);
              return;
            }
          }
          setCategories((prev) => Array.from(new Set([clean, ...prev])));
          setFeedback(`تم إضافة التصنيف "${clean}".`);
        } else if (activeField === 'type') {
          const current = readCustomList(CUSTOM_TYPES_KEY);
          const next = writeCustomList(CUSTOM_TYPES_KEY, [...current, clean]);
          setExtraTypes(next);
          setFeedback(`تم إضافة نوع العملية "${clean}".`);
        } else if (activeField === 'paidFrom') {
          const current = readCustomList(CUSTOM_PAID_FROM_KEY);
          const next = writeCustomList(CUSTOM_PAID_FROM_KEY, [
            ...current,
            clean,
          ]);
          setExtraPaidFrom(next);
          setFeedback(`تم إضافة مصدر الدفع "${clean}".`);
        }
        applyValueByField(activeField, clean);
      } else if (actionMode === 'edit') {
        const currentVal =
          activeField === 'category'
            ? category
            : activeField === 'paidFrom'
              ? paidFrom
              : type;

        if (currentVal && currentVal !== clean) {
          if (activeField === 'category') {
            if (me) {
              await supabase
                .from('family_categories')
                .update({ name: clean })
                .eq('family_id', me.family_id)
                .eq('name', currentVal);
              await supabase
                .from('transactions')
                .update({ category: clean })
                .eq('family_id', me.family_id)
                .eq('category', currentVal);
            }
            setCategories((prev) =>
              Array.from(
                new Set(
                  prev.map((item) => (item === currentVal ? clean : item)),
                ),
              ),
            );
            setFeedback(`تم تعديل التصنيف إلى "${clean}".`);
          } else if (activeField === 'type') {
            if (BUILTIN_TYPES.has(currentVal)) {
              setFeedback('لا يمكن تعديل نوع العملية الأساسي للنظام.');
              return;
            }
            const current = readCustomList(CUSTOM_TYPES_KEY);
            const next = writeCustomList(
              CUSTOM_TYPES_KEY,
              current.map((item) => (item === currentVal ? clean : item)),
            );
            setExtraTypes(next);
            setFeedback(`تم تعديل نوع العملية المخصص إلى "${clean}".`);
          } else if (activeField === 'paidFrom') {
            if (BUILTIN_PAID_FROM.has(currentVal)) {
              setFeedback('لا يمكن تعديل مصدر الدفع الأساسي للنظام.');
              return;
            }
            const current = readCustomList(CUSTOM_PAID_FROM_KEY);
            const next = writeCustomList(
              CUSTOM_PAID_FROM_KEY,
              current.map((item) => (item === currentVal ? clean : item)),
            );
            setExtraPaidFrom(next);
            setFeedback(`تم تعديل مصدر الدفع المخصص إلى "${clean}".`);
          }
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
    if (!currentValue) return;
    setBusyField(true);
    setFeedback(null);

    try {
      if (field === 'category') {
        if (me) {
          await supabase
            .from('family_categories')
            .delete()
            .eq('family_id', me.family_id)
            .eq('name', currentValue);
          await supabase
            .from('transactions')
            .update({ category: fallbackValue })
            .eq('family_id', me.family_id)
            .eq('category', currentValue);
        }
        setCategories((prev) => {
          const next = prev.filter((item) => item !== currentValue);
          return next.length > 0 ? next : [fallbackValue];
        });
        setFeedback(`تم حذف التصنيف "${currentValue}".`);
      } else if (field === 'type') {
        if (BUILTIN_TYPES.has(currentValue)) {
          setFeedback('لا يمكن حذف نوع العملية الأساسي للنظام.');
          return;
        }
        const current = readCustomList(CUSTOM_TYPES_KEY);
        const next = writeCustomList(
          CUSTOM_TYPES_KEY,
          current.filter((item) => item !== currentValue),
        );
        setExtraTypes(next);
        setFeedback(`تم حذف نوع العملية المخصص "${currentValue}".`);
      } else if (field === 'paidFrom') {
        if (BUILTIN_PAID_FROM.has(currentValue)) {
          setFeedback('لا يمكن حذف مصدر الدفع الأساسي للنظام.');
          return;
        }
        const current = readCustomList(CUSTOM_PAID_FROM_KEY);
        const next = writeCustomList(
          CUSTOM_PAID_FROM_KEY,
          current.filter((item) => item !== currentValue),
        );
        setExtraPaidFrom(next);
        setFeedback(`تم حذف مصدر الدفع المخصص "${currentValue}".`);
      }

      applyValueByField(field, fallbackValue);
      if (activeField === field) closeFieldBox();
    } finally {
      setBusyField(false);
    }
  };

  const handleReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const url = await uploadReceiptToCloudinary(file);
      setReceiptUrl(url);
      setFeedback('تم ضغط ورفع الإيصال بنجاح.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر رفع الإيصال.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me) return;
    const numericAmount = parseFloat(amount);
    const cleanTitle = title.trim();
    if (!cleanTitle || isNaN(numericAmount) || numericAmount <= 0) return;

    setSaving(true);
    setFeedback(null);

    const chosenDateObj = txDateTime ? new Date(txDateTime) : new Date();
    const dateOnly = `${chosenDateObj.getFullYear()}-${String(
      chosenDateObj.getMonth() + 1,
    ).padStart(2, '0')}-${String(chosenDateObj.getDate()).padStart(2, '0')}`;

    const { data: inserted, error } = await supabase
      .from('transactions')
      .insert({
        family_id: me.family_id,
        member_id: me.id,
        title: cleanTitle,
        amount: numericAmount,
        type,
        category: category.trim() || 'عام',
        entity_id: entityId || null,
        paid_from: paidFrom,
        transaction_date: dateOnly,
        created_at: chosenDateObj.toISOString(),
        notes: notes.trim() || null,
        receipt_url: receiptUrl,
      })
      .select('id')
      .single();

    if (error) {
      setSaving(false);
      setFeedback(`تعذر حفظ العملية: ${error.message}`);
      return;
    }

    saveRecentTitleLocal(cleanTitle);
    setPastedItems((prev) => prev.filter((item) => item !== cleanTitle));

    if (reminderEnabled && remindAt && inserted?.id) {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const targetUrl = entityId
        ? `${origin}/dashboard?entity=${entityId}`
        : `${origin}/profile`;

      await supabase.from('reminders').insert({
        family_id: me.family_id,
        transaction_id: inserted.id,
        entity_id: entityId || null,
        title: cleanTitle,
        amount: numericAmount,
        remind_at: new Date(remindAt).toISOString(),
        target_url: targetUrl,
        is_sent: false,
      });
    }

    setSaving(false);
    setTitle('');
    setAmount('');
    setNotes('');
    setReceiptUrl(null);
    setReminderEnabled(false);
    setRemindAt('');
    setTxDateTime(toLocalDateTimeInput());
    setFeedback('تم تسجيل العملية بنجاح.');
  };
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
  // =======================
  // =======================
  // =======================
  const typeOptions: SelectOption[] = useMemo(() => {
    const list: SelectOption[] = [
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
    ];

    if (me?.role === 'admin') {
      list.push(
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
      );
    }

    return list;
  }, [me?.role]);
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

  const entityOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'بدون طرف خارجي' },
      ...entities.map((ent) => ({
        value: ent.id,
        label: ent.name,
        subLabel: ent.type === 'craftsman' ? 'صنايعي' : 'شركة',
      })),
    ],
    [entities],
  );
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================
  // =======================

  const categoryOptions: SelectOption[] = useMemo(() => {
    const base =
      categories.includes(category) || !category
        ? categories
        : [category, ...categories];
    return Array.from(new Set(base)).map((c) => ({ value: c, label: c }));
  }, [categories, category]);
  // ===========================
  // ===========================
  // ===========================
  // ===========================
  // ===========================
  // ===========================
  const paidFromOptions: SelectOption[] = useMemo(
    () => [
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
    ],
    [],
  );

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]'>
        جاري تجهيز صفحة تسجيل العمليات...
      </div>
    );
  }
  // =========================
  // =========================
  // =========================
  // =========================
  // =========================
  // =========================
  // =========================
  // =========================
  // =========================
  // =========================
  return (
    <main className='min-h-screen p-2.5 sm:p-5 max-w-3xl mx-auto space-y-4'>
      <section className='card-mid p-3.5 sm:p-5 space-y-3.5'>
        <div>
          <h1 className='text-base sm:text-lg font-bold flex items-center gap-2 text-blue-200'>
            <PlusCircle className='w-5 h-5 text-blue-400 shrink-0' />
            <span>تسجيل عملية جديدة</span>
          </h1>
          <p className='text-xs text-[var(--text-muted)]'>
            المسجِّل: {me?.full_name} (
            {me?.role === 'admin' ? 'أدمن' : 'فرد أسرة'})
          </p>
        </div>

        {feedback && (
          <div className='item-mid px-3 py-2 rounded-xl text-xs text-emerald-200'>
            {feedback}
          </div>
        )}

        <form onSubmit={handleSubmit} className='space-y-3'>
          {/* اسم البند + فويس + لصق لستة */}
          <div className='space-y-1.5'>
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-2'>
              <input
                type='text'
                required
                placeholder='البند (بيت، صنايعي، شركة ماتريال) أو الصق لستة طلبات...'
                value={title}
                onChange={(e) => setTitle(e.target.value)}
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

              {title.trim().length > 0 && (
                <button
                  type='button'
                  onClick={() => setTitle('')}
                  title='مسح النص'
                  aria-label='مسح النص'
                  className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 transition shrink-0 cursor-pointer'
                >
                  <X className='w-3.5 h-3.5' />
                </button>
              )}

              <VoiceMicButton
                onTranscript={(spoken) =>
                  setTitle((prev) => (prev ? `${prev} ${spoken}` : spoken))
                }
              />
            </div>

            {/* عناصر ملصوقة من لستة طلبات */}
            {pastedItems.length > 0 && (
              <div className='item-mid p-2 rounded-xl space-y-1.5'>
                <div className='flex items-center justify-between text-[11px] text-amber-300'>
                  <span className='inline-flex items-center gap-1 font-semibold'>
                    <ListChecks className='w-3.5 h-3.5' />
                    عناصر من اللستة المنسوخة (اضغط لاختيار صنف):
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
                      onClick={() => setTitle(item)}
                      className='px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/25 text-[11px] cursor-pointer'
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* البنود السابقة للسرعة */}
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
                    onClick={() => setTitle(item)}
                    className='px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 border border-[var(--border-soft)] text-[11px] text-slate-200 whitespace-nowrap shrink-0 cursor-pointer'
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 gap-2.5'>
            {/* المبلغ */}
            <input
              type='number'
              step='0.01'
              min='0.01'
              required
              placeholder='المبلغ (ج.م)'
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className='item-mid px-3 py-2 rounded-xl text-xs sm:text-sm outline-none'
            />
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}

            {/* نوع العملية + إضافة / تعديل / حذف */}
            <div className='space-y-1'>
              {/* نوع العملية (ثابت مطابق للداشبورد) */}
              <CompactSelect
                value={type}
                onChange={(v) => setType(v as TransactionType | '')}
                options={typeOptions}
                placeholder='النوع: خارج/داخل/قسط (بيت، شغل)'
                searchPlaceholder='ابحث في نوع العملية...'
              />
              {/* <div className='flex items-center justify-end gap-1'>
                <button
                  type='button'
                  onClick={() => openAddBox('type')}
                  title='إضافة نوع عملية'
                  className='px-2 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/15 text-emerald-300 text-[11px] inline-flex items-center gap-1 cursor-pointer'
                >
                  <Plus className='w-3 h-3' />
                  <span>إضافة</span>
                </button>
                {type && (
                  <>
                    <button
                      type='button'
                      onClick={() => openEditBox('type', type)}
                      title='تعديل نوع العملية'
                      className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>
                    <button
                      type='button'
                      disabled={busyField}
                      onClick={() =>
                        void handleDeleteFieldValue('type', type, 'expense')
                      }
                      title='حذف نوع العملية'
                      className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                    >
                      <Trash2 className='w-3 h-3' />
                    </button>
                  </>
                )}
              </div> */}
            </div>
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* الطرف الخارجي + إضافة / تعديل / حذف */}
            <div className='space-y-1.5'>
              <CompactSelect
                value={entityId}
                onChange={setEntityId}
                options={entityOptions}
                placeholder='الطرف: صنايعي، مورد، عميل، أو بند عام...'
                searchPlaceholder='ابحث عن طرف...'
              />

              <div className='flex items-center justify-end gap-1'>
                <button
                  type='button'
                  disabled={savingEntity}
                  onClick={openAddEntityBox}
                  title='إضافة طرف جديد'
                  className='px-2 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/15 text-emerald-300 text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50'
                >
                  <Plus className='w-3 h-3' />
                  <span>إضافة</span>
                </button>

                {entityId && (
                  <>
                    <button
                      type='button'
                      disabled={savingEntity}
                      onClick={openEditEntityBox}
                      title='تعديل الطرف المحدد'
                      className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer disabled:opacity-50'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>

                    <button
                      type='button'
                      disabled={savingEntity}
                      onClick={() => void handleDeleteSelectedEntity()}
                      title='حذف الطرف المحدد'
                      className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                    >
                      <Trash2 className='w-3 h-3' />
                    </button>
                  </>
                )}
              </div>
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}

              {entityMode !== 'none' && (
                <div className='item-mid p-2 rounded-xl space-y-1.5 text-xs border border-white/10'>
                  <input
                    type='text'
                    value={entityDraftName}
                    onChange={(e) => setEntityDraftName(e.target.value)}
                    placeholder='اسم الطرف (صنايعي أو شركة)...'
                    className='w-full px-2.5 py-1.5 rounded-lg bg-black/20 border border-white/10 text-xs outline-none'
                  />
                  <div className='grid grid-cols-2 gap-1.5'>
                    <select
                      value={entityDraftType}
                      onChange={(e) => setEntityDraftType(e.target.value)}
                      className='px-2 py-1.5 rounded-lg bg-[#0b101d] border border-white/10 text-xs outline-none'
                    >
                      {availableEntityTypes.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type='text'
                      value={entityDraftSpecialty}
                      onChange={(e) => setEntityDraftSpecialty(e.target.value)}
                      placeholder='التخصص...'
                      className='px-2 py-1.5 rounded-lg bg-black/20 border border-white/10 text-xs outline-none'
                    />
                  </div>
                  <div className='flex items-center justify-end gap-1.5'>
                    <button
                      type='button'
                      disabled={savingEntity}
                      onClick={() => void handleSaveEntityAction()}
                      className='px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50'
                    >
                      {savingEntity ? '...' : 'حفظ'}
                    </button>
                    <button
                      type='button'
                      onClick={() => setEntityMode('none')}
                      className='px-2.5 py-1 rounded-lg bg-white/10 text-slate-300 text-[11px] cursor-pointer'
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}
              {/* ==================== */}
            </div>
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}

            {/* التصنيف + إضافة / تعديل / حذف */}
            <div className='space-y-1'>
              <div className='flex items-center gap-1.5'>
                <div className='flex-1 min-w-0'>
                  <CompactSelect
                    value={category}
                    onChange={setCategory}
                    options={categoryOptions}
                    placeholder='اختر التصنيف...'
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

              {category && (
                <div className='flex items-center justify-end gap-1'>
                  <button
                    type='button'
                    onClick={() => openEditBox('category', category)}
                    title='تعديل التصنيف'
                    className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer'
                  >
                    <Pencil className='w-3 h-3' />
                  </button>
                  <button
                    type='button'
                    disabled={busyField}
                    onClick={() =>
                      void handleDeleteFieldValue('category', category, 'عام')
                    }
                    title='حذف التصنيف'
                    className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                  >
                    <Trash2 className='w-3 h-3' />
                  </button>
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
                    onClick={() => void handleAddCategory()}
                    className='px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer'
                  >
                    {addingCategory ? '...' : 'إضافة'}
                  </button>
                </div>
              )}
            </div>
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}

            {/* مصدر الدفع + إضافة / تعديل / حذف */}
            {/* مصدر الدفع (ثابت مطابق للداشبورد) */}
            <div className='space-y-1'>
              <CompactSelect
                value={paidFrom}
                onChange={(v) => setPaidFrom(v as PaidFromType | '')}
                options={paidFromOptions}
                placeholder='مصدر الدفع: بيت، شخصي، أو عهدة شغل...'
                searchPlaceholder='ابحث في مصدر الدفع...'
              />
              {/* <div className='flex items-center justify-end gap-1'>
                <button
                  type='button'
                  onClick={() => openAddBox('paidFrom')}
                  title='إضافة مصدر دفع'
                  className='px-2 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/15 text-emerald-300 text-[11px] inline-flex items-center gap-1 cursor-pointer'
                >
                  <Plus className='w-3 h-3' />
                  <span>إضافة</span>
                </button>
                {paidFrom && (
                  <>
                    <button
                      type='button'
                      onClick={() => openEditBox('paidFrom', paidFrom)}
                      title='تعديل مصدر الدفع'
                      className='p-1 rounded-lg bg-white/5 hover:bg-amber-500/15 text-amber-300 cursor-pointer'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>
                    <button
                      type='button'
                      disabled={busyField}
                      onClick={() =>
                        void handleDeleteFieldValue(
                          'paidFrom',
                          paidFrom,
                          'house_budget',
                        )
                      }
                      title='حذف مصدر الدفع'
                      className='p-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50'
                    >
                      <Trash2 className='w-3 h-3' />
                    </button>
                  </>
                )}
              </div> */}
            </div>
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}

            {/* التاريخ والوقت (ساعة ودقيقة بدون ثواني) */}
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2'>
              <span className='text-[11px] text-[var(--text-muted)] shrink-0'>
                الوقت:
              </span>
              <input
                type='datetime-local'
                value={txDateTime}
                onChange={(e) => setTxDateTime(e.target.value)}
                className='w-full bg-transparent text-xs sm:text-sm outline-none text-left'
              />
            </div>
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}
            {/* ==================== */}

            {/* صندوق الإضافة أو التعديل السريع */}
            {activeField && actionMode && (
              <div className='item-mid p-2 rounded-xl flex items-center gap-1.5 sm:col-span-2'>
                <input
                  type='text'
                  value={fieldInput}
                  onChange={(e) => setFieldInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveFieldAction();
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
                  onClick={() => void handleSaveFieldAction()}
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

          {/* ملاحظة مختصرة + فويس */}
          <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5'>
            <input
              type='text'
              placeholder='ملاحظة مختصرة (اختياري)'
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0'
            />

            {notes.trim().length > 0 && (
              <button
                type='button'
                onClick={() => setNotes('')}
                title='مسح الملاحظة'
                aria-label='مسح الملاحظة'
                className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 transition shrink-0 cursor-pointer'
              >
                <X className='w-3.5 h-3.5' />
              </button>
            )}

            <VoiceMicButton
              onTranscript={(spoken) =>
                setNotes((prev) => (prev ? `${prev} ${spoken}` : spoken))
              }
            />
          </div>

          {/* الإيصال + تذكير تليجرام */}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5'>
            <label className='item-mid p-2.5 rounded-xl flex items-center justify-between text-xs cursor-pointer'>
              <span className='inline-flex items-center gap-2 truncate'>
                <ImagePlus className='w-4 h-4 text-emerald-400 shrink-0' />
                <span className='truncate'>
                  {uploading
                    ? 'جاري ضغط ورفع الإيصال...'
                    : receiptUrl
                      ? 'تم إرفاق الإيصال'
                      : 'إرفاق صورة إيصال (اختياري)'}
                </span>
              </span>
              <span className='px-2 py-1 rounded-lg bg-emerald-600/80 text-white text-[11px] font-semibold shrink-0'>
                اختيار
              </span>
              <input
                type='file'
                accept='image/*'
                onChange={handleReceipt}
                disabled={uploading}
                className='hidden'
              />
            </label>

            <div className='item-mid p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs'>
              <label className='inline-flex items-center gap-2 font-semibold cursor-pointer'>
                <input
                  type='checkbox'
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className='accent-purple-500 w-4 h-4'
                />
                <BellRing className='w-4 h-4 text-purple-400' />
                <span>تذكير تليجرام</span>
              </label>

              {reminderEnabled && (
                <input
                  type='datetime-local'
                  required={reminderEnabled}
                  value={remindAt}
                  onChange={(e) => setRemindAt(e.target.value)}
                  className='px-2 py-1 rounded-lg bg-[#0d1322] border border-[var(--border-soft)] text-xs outline-none'
                />
              )}
            </div>
          </div>

          <div className='flex justify-end pt-1'>
            <button
              type='submit'
              disabled={saving || uploading}
              className='w-full sm:w-auto px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer'
            >
              {saving ? 'جاري الحفظ...' : 'حفظ العملية'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
