'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

export interface PickerOption {
  value: string;
  label: string;
  subLabel?: string;
}

export function MobilePickerModal({
  title,
  value,
  onChange,
  options,
  placeholder = 'اختر من القائمة...',
  searchPlaceholder = 'ابحث سريعاً...',
  onAddOption,
  onEditOption,
  onDeleteOption,
}: {
  title: string;
  value: string;
  onChange: (val: string) => void;
  options: PickerOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  onAddOption?: (newLabel: string) => Promise<void> | void;
  onEditOption?: (opt: PickerOption, nextLabel: string) => Promise<void> | void;
  onDeleteOption?: (opt: PickerOption) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const [editingOpt, setEditingOpt] = useState<PickerOption | null>(null);
  const [editText, setEditText] = useState('');
  const [addingMode, setAddingMode] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setEditingOpt(null);
        setAddingMode(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const selected = useMemo(
    () => (value ? options.find((opt) => opt.value === value) : undefined),
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const handleCloseModal = () => {
    setOpen(false);
    setQuery('');
    setEditingOpt(null);
    setAddingMode(false);
    setEditText('');
    setNewOptionText('');
  };

  const handleAddSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (!onAddOption) return;
    const clean = newOptionText.trim();
    if (!clean) return;
    setBusyAction(true);
    try {
      await onAddOption(clean);
      setNewOptionText('');
      setAddingMode(false);
    } finally {
      setBusyAction(false);
    }
  };

  const handleEditSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (!onEditOption || !editingOpt) return;
    const clean = editText.trim();
    if (!clean) return;
    setBusyAction(true);
    try {
      await onEditOption(editingOpt, clean);
      setEditingOpt(null);
      setEditText('');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteClick = async (opt: PickerOption) => {
    if (!onDeleteOption) return;
    setBusyAction(true);
    try {
      await onDeleteOption(opt);
      if (editingOpt?.value === opt.value) {
        setEditingOpt(null);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const hasSearchQuery = query.trim().length > 0;

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        className='w-full min-w-0 item-mid px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-right cursor-pointer hover:border-blue-400/50 transition'
      >
        <span
          className={
            selected
              ? 'min-w-0 truncate text-xs sm:text-sm font-medium text-current'
              : 'min-w-0 truncate text-[11px] sm:text-xs md:text-sm text-[var(--text-muted)]'
          }
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className='w-4 h-4 text-[var(--text-muted)] shrink-0' />
      </button>

      {open && (
        <div
          className='fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4'
          onClick={handleCloseModal}
        >
          <div
            className='w-full max-w-md rounded-2xl bg-[#0b101d] border border-[var(--border-soft)] shadow-2xl p-3.5 space-y-2.5 max-h-[82vh] flex flex-col'
            onClick={(e) => e.stopPropagation()}
          >
            {/* هيدر المودال */}
            <div className='flex items-center justify-between gap-2 shrink-0'>
              <h3 className='text-sm font-bold text-blue-300 truncate'>
                {title}
              </h3>
              <div className='flex items-center gap-1.5 shrink-0'>
                {onAddOption && (
                  <button
                    type='button'
                    onClick={() => {
                      setEditingOpt(null);
                      setAddingMode((p) => !p);
                    }}
                    className='px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-400/30 text-emerald-300 text-xs inline-flex items-center gap-1 cursor-pointer'
                  >
                    <Plus className='w-3.5 h-3.5' />
                    <span>جديد</span>
                  </button>
                )}
                <button
                  type='button'
                  onClick={handleCloseModal}
                  aria-label='إغلاق'
                  className='p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer'
                >
                  <X className='w-4 h-4' />
                </button>
              </div>
            </div>

            {/* إضافة عنصر جديد داخل المودال */}
            {addingMode && onAddOption && (
              <div className='item-mid p-2 rounded-xl flex items-center gap-1.5 shrink-0'>
                <input
                  type='text'
                  value={newOptionText}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddSubmit(e);
                    }
                  }}
                  placeholder='اكتب الاسم الجديد...'
                  autoFocus
                  className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0 placeholder:text-[11px] sm:placeholder:text-xs md:placeholder:text-sm placeholder:text-[var(--text-muted)]'
                />
                <button
                  type='button'
                  disabled={busyAction || !newOptionText.trim()}
                  onClick={(e) => void handleAddSubmit(e)}
                  className='px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0'
                >
                  {busyAction ? '...' : 'حفظ'}
                </button>
                <button
                  type='button'
                  onClick={() => setAddingMode(false)}
                  className='px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs cursor-pointer shrink-0'
                >
                  إلغاء
                </button>
              </div>
            )}

            {/* تعديل عنصر داخل المودال */}
            {editingOpt && onEditOption && (
              <div className='item-mid p-2 rounded-xl flex items-center gap-1.5 shrink-0'>
                <input
                  type='text'
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleEditSubmit(e);
                    }
                  }}
                  placeholder='اكتب الاسم المعدل...'
                  autoFocus
                  className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0 placeholder:text-[11px] sm:placeholder:text-xs md:placeholder:text-sm placeholder:text-[var(--text-muted)]'
                />
                <button
                  type='button'
                  disabled={busyAction || !editText.trim()}
                  onClick={(e) => void handleEditSubmit(e)}
                  className='px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0'
                >
                  {busyAction ? '...' : 'تعديل'}
                </button>
                <button
                  type='button'
                  onClick={() => setEditingOpt(null)}
                  className='px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs cursor-pointer shrink-0'
                >
                  إلغاء
                </button>
              </div>
            )}

            {/* شريط البحث السريع + بوكس عدد العناصر */}
            <div className='flex items-center gap-2 shrink-0'>
              <div className='flex-1 min-w-0 item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 focus-within:border-blue-400'>
                <Search className='w-3.5 h-3.5 text-[var(--text-muted)] shrink-0' />
                <input
                  type='text'
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0 placeholder:text-[11px] sm:placeholder:text-xs md:placeholder:text-sm placeholder:text-[var(--text-muted)]'
                />
                {hasSearchQuery && (
                  <button
                    type='button'
                    onClick={() => setQuery('')}
                    aria-label='مسح البحث'
                    className='p-0.5 rounded-md text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0'
                  >
                    <X className='w-3 h-3' />
                  </button>
                )}
              </div>

              <div
                title='عدد العناصر'
                className='px-2.5 py-1.5 rounded-xl bg-blue-500/10 border border-blue-400/25 text-[11px] font-semibold text-blue-200 whitespace-nowrap shrink-0'
              >
                {hasSearchQuery
                  ? `${filtered.length} / ${options.length}`
                  : `${options.length} عنصر`}
              </div>
            </div>

            {/* قائمة الاختيارات مع سكرول داخلي */}
            <div className='overflow-y-auto overscroll-contain space-y-1 pr-0.5 flex-1 min-h-0'>
              {filtered.length === 0 ? (
                <p className='text-xs text-[var(--text-muted)] text-center py-6'>
                  لا توجد نتائج مطابقة
                </p>
              ) : (
                filtered.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <div
                      key={opt.value}
                      className={`w-full px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-between gap-2 transition ${
                        active
                          ? 'bg-blue-600/25 text-blue-200 border border-blue-400/40 font-semibold'
                          : 'bg-white/[0.02] hover:bg-white/10 text-slate-200'
                      }`}
                    >
                      <button
                        type='button'
                        onClick={() => {
                          onChange(opt.value);
                          handleCloseModal();
                        }}
                        className='flex-1 min-w-0 flex items-center justify-between gap-2 text-right cursor-pointer'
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

                      {(onEditOption || onDeleteOption) && opt.value !== '' && (
                        <div className='flex items-center gap-1 shrink-0'>
                          {onEditOption && (
                            <button
                              type='button'
                              disabled={busyAction}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAddingMode(false);
                                setEditingOpt(opt);
                                setEditText(opt.label);
                              }}
                              title='تعديل'
                              aria-label='تعديل'
                              className='p-1.5 rounded-lg bg-white/5 hover:bg-amber-500/20 text-amber-300 cursor-pointer disabled:opacity-40'
                            >
                              <Pencil className='w-3.5 h-3.5' />
                            </button>
                          )}
                          {onDeleteOption && (
                            <button
                              type='button'
                              disabled={busyAction}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClick(opt);
                              }}
                              title='حذف'
                              aria-label='حذف'
                              className='p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-rose-300 cursor-pointer disabled:opacity-40'
                            >
                              <Trash2 className='w-3.5 h-3.5' />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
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
