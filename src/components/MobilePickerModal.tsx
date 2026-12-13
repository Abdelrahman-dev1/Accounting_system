'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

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
        className='w-full item-mid px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-right cursor-pointer hover:border-blue-400/50 transition'
      >
        <span className='truncate'>
          {selected ? (
            selected.label
          ) : (
            <span className='text-[var(--text-muted)]'>{placeholder}</span>
          )}
        </span>
        <ChevronDown className='w-4 h-4 text-[var(--text-muted)] shrink-0' />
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
            {/* هيدر المودال */}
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

            {/* شريط البحث داخل المودال */}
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

            {/* قائمة الاختيارات */}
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
