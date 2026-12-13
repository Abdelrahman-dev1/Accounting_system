'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Mic, MicOff, Search } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  subLabel?: string;
}

type SpeechRecognitionInstance = {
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
};

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ||
    w.webkitSpeechRecognition ||
    null) as SpeechRecognitionCtor | null;
}

export function VoiceMicButton({
  onTranscript,
  compact = false,
}: {
  onTranscript: (text: string) => void;
  compact?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const toggleVoice = () => {
    const Ctor = getSpeechRecognitionCtor();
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

export function CompactSelect({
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
