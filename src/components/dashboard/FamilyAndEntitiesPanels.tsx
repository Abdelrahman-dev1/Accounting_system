'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { EntityItem, EntityType, FamilyMember } from '@/lib/types/house';
import {
  Users,
  Building2,
  ChevronDown,
  Check,
  Search,
  X,
  RotateCcw,
  PlusCircle,
  Banknote,
} from 'lucide-react';

interface PickerOption {
  value: string;
  label: string;
  subLabel?: string;
}

function MobilePickerModal({
  title,
  value,
  onChange,
  options,
  placeholder = 'اختر...',
  searchPlaceholder = 'ابحث سريعاً...',
}: {
  title: string;
  value: string;
  onChange: (val: string) => void;
  options: PickerOption[];
  placeholder?: string;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const selected = options.find((opt) => opt.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        className='w-full item-mid px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-right cursor-pointer hover:border-blue-400/50 transition'
      >
        <span className='truncate'>
          {selected ? (
            selected.label
          ) : (
            <span className='text-[var(--text-muted)]'>{placeholder}</span>
          )}
        </span>
        <ChevronDown className='w-3.5 h-3.5 text-[var(--text-muted)] shrink-0' />
      </button>

      {open && (
        <div
          className='fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4'
          onClick={() => {
            setOpen(false);
            setQuery('');
          }}
        >
          <div
            className='w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#0b101d] border border-[var(--border-soft)] shadow-2xl p-3.5 space-y-3 max-h-[80vh] flex flex-col'
            onClick={(e) => e.stopPropagation()}
          >
            <div className='flex items-center justify-between gap-2'>
              <h3 className='text-sm font-bold text-blue-300'>{title}</h3>
              <button
                type='button'
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                }}
                aria-label='إغلاق'
                className='p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            <div className='item-mid px-2.5 py-2 rounded-xl flex items-center gap-2 focus-within:border-blue-400'>
              <Search className='w-4 h-4 text-[var(--text-muted)] shrink-0' />
              <input
                type='text'
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                autoFocus
                className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0'
              />
              {query.trim().length > 0 && (
                <button
                  type='button'
                  onClick={() => setQuery('')}
                  aria-label='مسح البحث'
                  className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer'
                >
                  <X className='w-3.5 h-3.5' />
                </button>
              )}
            </div>

            <div className='overflow-y-auto space-y-1 pr-0.5 flex-1'>
              {filtered.length === 0 ? (
                <p className='text-xs text-[var(--text-muted)] text-center py-6'>
                  لا توجد نتائج مطابقة
                </p>
              ) : (
                filtered.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type='button'
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between gap-2 text-right transition cursor-pointer ${
                        active
                          ? 'bg-blue-600/25 text-blue-200 border border-blue-400/40 font-semibold'
                          : 'bg-white/[0.02] hover:bg-white/10 text-slate-200'
                      }`}
                    >
                      <span className='truncate'>
                        {opt.label}
                        {opt.subLabel && (
                          <span className='text-[11px] text-[var(--text-muted)] mr-2'>
                            ({opt.subLabel})
                          </span>
                        )}
                      </span>
                      {active && (
                        <Check className='w-4 h-4 text-blue-300 shrink-0' />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface FamilyAndEntitiesPanelsProps {
  members: FamilyMember[];
  entities: EntityItem[];
  perMember: Record<string, number>;
  perEntityCharge: Record<string, number>;
  perEntityPayment: Record<string, number>;
  filterMember: string;
  filterEntity: string;
  telegramChatId: string;
  savingTelegram: boolean;
  newEntityName: string;
  newEntityType: EntityType;
  newEntitySpecialty: string;
  formatMoney: (val: number) => string;
  onToggleFilterMember: (id: string) => void;
  onToggleFilterEntity: (id: string) => void;
  onQuickEntityEntry?: (entity: EntityItem, mode: 'charge' | 'payment') => void;
  onChangeTelegramChatId: (v: string) => void;
  onSaveTelegramChatId: (e: React.FormEvent) => void;
  onChangeNewEntityName: (v: string) => void;
  onChangeNewEntityType: (v: EntityType) => void;
  onChangeNewEntitySpecialty: (v: string) => void;
  onAddEntity: (e: React.FormEvent) => void;
}

const entityKindOptions: PickerOption[] = [
  { value: 'craftsman', label: 'صنايعي' },
  { value: 'company', label: 'شركة / ماتريال' },
];

export default function FamilyAndEntitiesPanels(
  props: FamilyAndEntitiesPanelsProps,
) {
  const {
    members,
    entities,
    perMember,
    perEntityCharge,
    perEntityPayment,
    filterMember,
    filterEntity,
    telegramChatId,
    savingTelegram,
    newEntityName,
    newEntityType,
    newEntitySpecialty,
    formatMoney,
    onToggleFilterMember,
    onToggleFilterEntity,
    onQuickEntityEntry,
    onChangeTelegramChatId,
    onSaveTelegramChatId,
    onChangeNewEntityName,
    onChangeNewEntityType,
    onChangeNewEntitySpecialty,
    onAddEntity,
  } = props;

  const [membersOpen, setMembersOpen] = useState(true);
  const [entitiesOpen, setEntitiesOpen] = useState(true);
  const [savedChatId, setSavedChatId] = useState(telegramChatId.trim());
  const prevSavingRef = useRef(savingTelegram);

  useEffect(() => {
    if (!savedChatId && telegramChatId.trim()) {
      const timer = setTimeout(() => {
        setSavedChatId(telegramChatId.trim());
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [telegramChatId, savedChatId]);

  useEffect(() => {
    if (prevSavingRef.current && !savingTelegram) {
      const timer = setTimeout(() => {
        setSavedChatId(telegramChatId.trim());
      }, 0);
      prevSavingRef.current = savingTelegram;
      return () => clearTimeout(timer);
    }
    prevSavingRef.current = savingTelegram;
  }, [savingTelegram, telegramChatId]);

  const trimmedCurrentId = telegramChatId.trim();
  const isAlreadySaved =
    trimmedCurrentId.length > 0 && trimmedCurrentId === savedChatId;

  const handleResetTelegram = () => {
    if (savedChatId && trimmedCurrentId !== savedChatId) {
      onChangeTelegramChatId(savedChatId);
    } else {
      onChangeTelegramChatId('');
      setSavedChatId('');
    }
  };

  return (
    <section className='grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4'>
      {/* مقارنة ومصاريف أفراد الأسرة + تليجرام للأدمن */}
      <div className='card-mid p-3 sm:p-4 space-y-3'>
        <button
          type='button'
          onClick={() => setMembersOpen((prev) => !prev)}
          aria-expanded={membersOpen}
          className='w-full flex items-center justify-between gap-2 text-right cursor-pointer group'
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <Users className='w-4 h-4 text-purple-300 shrink-0' />
            <h2 className='text-xs sm:text-sm font-bold text-purple-300 truncate'>
              مقارنة أفراد الأسرة وتحليلات كل فرد
            </h2>
            <span className='text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-200 border border-purple-400/20 shrink-0'>
              {members.length}
            </span>
          </div>

          <span className='inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] group-hover:text-white transition shrink-0'>
            <span>{membersOpen ? 'إخفاء' : 'فتح'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                membersOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {membersOpen && (
          <div className='space-y-3 pt-0.5'>
            <div className='space-y-2 max-h-60 overflow-y-auto pr-0.5'>
              {members.map((m) => (
                <div
                  key={m.id}
                  className='item-mid flex items-center justify-between gap-2 p-2.5 rounded-xl text-xs'
                >
                  <div className='min-w-0'>
                    <div className='flex items-center gap-1.5 flex-wrap'>
                      <span className='font-bold truncate'>{m.full_name}</span>
                      <span className='text-[10px] text-[var(--text-muted)]'>
                        ({m.role === 'admin' ? 'أدمن' : 'فرد أسرة'})
                      </span>
                    </div>
                    <p className='text-[11px] text-[var(--text-muted)] truncate'>
                      {m.email}
                    </p>
                  </div>

                  <div className='flex items-center gap-2 shrink-0'>
                    <span className='font-bold text-purple-300 text-[11px] sm:text-xs'>
                      {formatMoney(perMember[m.id] || 0)}
                    </span>
                    <button
                      type='button'
                      onClick={() => onToggleFilterMember(m.id)}
                      className='px-2 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 text-[11px] font-semibold cursor-pointer'
                    >
                      {filterMember === m.id ? 'الكل' : 'فلترة'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={onSaveTelegramChatId}
              className='pt-2.5 border-t border-[var(--border-soft)] space-y-1.5'
            >
              <div className='flex items-center gap-1.5 min-w-0'>
                <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 flex-1 min-w-0 focus-within:border-blue-400/60'>
                  <input
                    type='text'
                    placeholder='Telegram Chat ID للأدمن (مثال: 123456789)'
                    value={telegramChatId}
                    onChange={(e) => onChangeTelegramChatId(e.target.value)}
                    className='w-full bg-transparent text-xs outline-none min-w-0'
                  />
                  {telegramChatId.trim().length > 0 && (
                    <button
                      type='button'
                      onClick={() => onChangeTelegramChatId('')}
                      aria-label='مسح Chat ID'
                      className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0'
                    >
                      <X className='w-3 h-3' />
                    </button>
                  )}
                </div>

                <button
                  type='submit'
                  disabled={savingTelegram || isAlreadySaved}
                  className={`px-3 py-2 rounded-xl text-white text-xs font-semibold transition cursor-pointer shrink-0 inline-flex items-center gap-1 ${
                    isAlreadySaved
                      ? 'bg-emerald-600/80 hover:bg-emerald-600/80 opacity-95'
                      : 'bg-blue-600 hover:bg-blue-500 disabled:opacity-60'
                  }`}
                >
                  {savingTelegram ? (
                    '...'
                  ) : isAlreadySaved ? (
                    <>
                      <Check className='w-3.5 h-3.5' />
                      <span>تم الحفظ</span>
                    </>
                  ) : (
                    'حفظ تليجرام'
                  )}
                </button>

                {(isAlreadySaved || savedChatId.length > 0) && (
                  <button
                    type='button'
                    onClick={handleResetTelegram}
                    title='إعادة تعيين'
                    aria-label='إعادة تعيين'
                    className='px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--border-soft)] text-slate-200 text-xs font-semibold transition cursor-pointer shrink-0 inline-flex items-center gap-1'
                  >
                    <RotateCcw className='w-3.5 h-3.5 text-amber-300' />
                    <span className='hidden sm:inline'>إعادة تعيين</span>
                  </button>
                )}
              </div>

              {isAlreadySaved && (
                <p className='text-[10px] text-emerald-300/90 px-1'>
                  الـ Chat ID محفوظ وجاهز لاستقبال تنبيهات التذكيرات.
                </p>
              )}
            </form>
          </div>
        )}
      </div>

      {/* بروفايل الصنايعية والشركات والماتريال */}
      <div className='card-mid p-3 sm:p-4 space-y-3'>
        <button
          type='button'
          onClick={() => setEntitiesOpen((prev) => !prev)}
          aria-expanded={entitiesOpen}
          className='w-full flex items-center justify-between gap-2 text-right cursor-pointer group'
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <Building2 className='w-4 h-4 text-emerald-300 shrink-0' />
            <h2 className='text-xs sm:text-sm font-bold text-emerald-300 truncate'>
              بروفايل الصنايعية وشركات الماتريال
            </h2>
            <span className='text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/20 shrink-0'>
              {entities.length}
            </span>
          </div>

          <span className='inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] group-hover:text-white transition shrink-0'>
            <span>{entitiesOpen ? 'إخفاء' : 'فتح'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                entitiesOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {entitiesOpen && (
          <div className='space-y-3 pt-0.5'>
            <div className='space-y-2 max-h-72 overflow-y-auto pr-0.5'>
              {entities.length === 0 ? (
                <p className='text-xs text-[var(--text-muted)] text-center py-3'>
                  لا يوجد صنايعي أو شركة مضافة بعد.
                </p>
              ) : (
                entities.map((ent) => {
                  const charged = perEntityCharge[ent.id] || 0;
                  const paid = perEntityPayment[ent.id] || 0;
                  const rem = charged - paid;
                  const isFiltered = filterEntity === ent.id;

                  return (
                    <div
                      key={ent.id}
                      className={`item-mid p-2.5 rounded-xl text-xs space-y-2 transition ${
                        isFiltered
                          ? 'border-emerald-400/50 bg-emerald-500/5'
                          : ''
                      }`}
                    >
                      <div className='flex items-start justify-between gap-2'>
                        <div className='min-w-0 space-y-0.5'>
                          <div className='flex items-center gap-1.5 flex-wrap'>
                            <span className='font-bold truncate'>
                              {ent.name}
                            </span>
                            <span className='px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-200 text-[10px] shrink-0'>
                              {ent.type === 'craftsman'
                                ? 'صنايعي'
                                : 'شركة / ماتريال'}
                            </span>
                          </div>
                          {ent.specialty && (
                            <p className='text-[11px] text-[var(--text-muted)] truncate'>
                              {ent.specialty}
                            </p>
                          )}
                        </div>

                        <div className='text-left shrink-0'>
                          <p
                            className={`font-bold text-[11px] sm:text-xs ${
                              rem > 0
                                ? 'text-rose-300'
                                : rem < 0
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {rem > 0
                              ? `عليه / مستحق: ${formatMoney(rem)}`
                              : rem < 0
                                ? `رصيد زيادة: ${formatMoney(Math.abs(rem))}`
                                : `خالص: ${formatMoney(0)}`}
                          </p>
                        </div>
                      </div>

                      <div className='flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/5 text-[10px] text-[var(--text-muted)]'>
                        <div className='flex items-center gap-2.5 flex-wrap'>
                          <span>مستحق/طلبات: {formatMoney(charged)}</span>
                          <span>مسدد: {formatMoney(paid)}</span>
                        </div>

                        <div className='flex items-center gap-1.5'>
                          {onQuickEntityEntry && (
                            <>
                              <button
                                type='button'
                                onClick={() =>
                                  onQuickEntityEntry(ent, 'charge')
                                }
                                className='px-2 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-semibold inline-flex items-center gap-1 cursor-pointer'
                              >
                                <PlusCircle className='w-3 h-3' />
                                <span>إضافة/تعديل</span>
                              </button>
                              <button
                                type='button'
                                onClick={() =>
                                  onQuickEntityEntry(ent, 'payment')
                                }
                                className='px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold inline-flex items-center gap-1 cursor-pointer'
                              >
                                <Banknote className='w-3 h-3' />
                                <span>سداد</span>
                              </button>
                            </>
                          )}

                          <button
                            type='button'
                            onClick={() => onToggleFilterEntity(ent.id)}
                            className='px-2 py-0.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-200 font-semibold cursor-pointer'
                          >
                            {isFiltered ? 'الكل' : 'حركاته'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={onAddEntity}
              className='pt-2.5 border-t border-[var(--border-soft)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'
            >
              <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 focus-within:border-emerald-400/60'>
                <input
                  type='text'
                  required
                  placeholder='اسم الصنايعي أو الشركة'
                  value={newEntityName}
                  onChange={(e) => onChangeNewEntityName(e.target.value)}
                  className='w-full bg-transparent text-xs outline-none min-w-0'
                />
                {newEntityName.trim().length > 0 && (
                  <button
                    type='button'
                    onClick={() => onChangeNewEntityName('')}
                    aria-label='مسح الاسم'
                    className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0'
                  >
                    <X className='w-3 h-3' />
                  </button>
                )}
              </div>

              <MobilePickerModal
                title='اختر نوع الطرف'
                value={newEntityType}
                onChange={(v) => onChangeNewEntityType(v as EntityType)}
                options={entityKindOptions}
                searchPlaceholder='ابحث في النوع...'
              />

              <div className='flex items-center gap-1.5 sm:col-span-2 lg:col-span-1 min-w-0'>
                <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 flex-1 min-w-0 focus-within:border-emerald-400/60'>
                  <input
                    type='text'
                    placeholder='التخصص (سباك، كهرباء، سيراميك...)'
                    value={newEntitySpecialty}
                    onChange={(e) => onChangeNewEntitySpecialty(e.target.value)}
                    className='w-full bg-transparent text-xs outline-none min-w-0'
                  />
                  {newEntitySpecialty.trim().length > 0 && (
                    <button
                      type='button'
                      onClick={() => onChangeNewEntitySpecialty('')}
                      aria-label='مسح التخصص'
                      className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0'
                    >
                      <X className='w-3 h-3' />
                    </button>
                  )}
                </div>

                <button
                  type='submit'
                  className='px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shrink-0'
                >
                  حفظ
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
