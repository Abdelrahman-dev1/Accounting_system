'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { uploadReceiptToCloudinary } from '@/lib/cloudinary';
import { MobilePickerModal } from '../../components/MobilePickerModal';
import type {
  FamilyMember,
  PaidFromType,
  TransactionItem,
} from '@/lib/types/house';
import {
  UserCheck,
  Plus,
  Trash2,
  LogOut,
  ImagePlus,
  ExternalLink,
  X,
} from 'lucide-react';

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function MemberPage() {
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState<FamilyMember | null>(null);
  const [myTransactions, setMyTransactions] = useState<TransactionItem[]>([]);
const paidFromOptions = [
  { value: 'house_budget', label: 'ميزانية البيت' },
  { value: 'personal_pocket', label: 'جيب خاص' },
];
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('أكل وطلبات');
  // const [paidFrom, setPaidFrom] = useState<PaidFromType>('house_budget');
  const [paidFrom, setPaidFrom] = useState<PaidFromType>('');
  const [txDate, setTxDate] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadMemberData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      window.location.href = '/login';
      return;
    }

    const { data: rows } = await supabase
      .from('family_members')
      .select('*')
      .or(`user_id.eq.${user.id},email.eq.${user.email.toLowerCase()}`)
      .limit(1);

    if (!rows || rows.length === 0) {
      setLoading(false);
      return;
    }

    const current = rows[0] as FamilyMember;
    if (current.role === 'admin') {
      window.location.href = '/dashboard';
      return;
    }

    setMember(current);

    const { data: txRows } = await supabase
      .from('transactions')
      .select('*')
      .eq('family_id', current.family_id)
      .eq('member_id', current.id)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (txRows) {
      setMyTransactions(txRows as TransactionItem[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTxDate((prev) => prev || getTodayIsoDate());
      void loadMemberData();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadMemberData]);

  const totalSpent = useMemo(
    () =>
      myTransactions.reduce((acc, item) => acc + (Number(item.amount) || 0), 0),
    [myTransactions],
  );

  const handleReceiptUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadReceiptToCloudinary(file);
      setReceiptUrl(url);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddMyExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    const numericAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    setSaving(true);
    await supabase.from('transactions').insert({
      family_id: member.family_id,
      member_id: member.id,
      title: title.trim(),
      amount: numericAmount,
      type: 'expense',
      category: category.trim() || 'عام',
      paid_from: paidFrom,
      transaction_date: txDate || getTodayIsoDate(),
      notes: notes.trim() || null,
      receipt_url: receiptUrl,
    });

    setSaving(false);
    setTitle('');
    setAmount('');
    setNotes('');
    setReceiptUrl(null);
    await loadMemberData();
  };

  const handleDeleteMyTx = async (id: string) => {
    if (!member) return;
    await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('member_id', member.id);
    setMyTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/login';
  };

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]'>
        جاري تحميل بروفايل الأسرة...
      </div>
    );
  }

  return (
    <div className='min-h-screen p-3 sm:p-5 max-w-3xl mx-auto space-y-5'>
      {/* بروفايل الفرد */}
      <header className='card-mid p-4 flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-3'>
          <div className='w-10 h-10 rounded-xl bg-blue-600/80 text-white flex items-center justify-center'>
            <UserCheck className='w-5 h-5' />
          </div>
          <div>
            <div className='flex items-center gap-2'>
              <h1 className='text-base font-bold'>
                {member?.full_name || 'فرد أسرة'}
              </h1>
              <span className='text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/25 font-semibold'>
                بروفايل فرد أسرة
              </span>
            </div>
            <p className='text-xs text-[var(--text-muted)]'>{member?.email}</p>
          </div>
        </div>

        <button
          type='button'
          onClick={handleSignOut}
          className='px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer'
        >
          <LogOut className='w-4 h-4' />
          خروج
        </button>
      </header>

      {/* ملخص إجمالي حركات الفرد */}
      <section className='card-mid p-4 border-r-4 border-r-emerald-500 flex items-center justify-between'>
        <div>
          <p className='text-xs text-emerald-300 font-semibold'>
            إجمالي بنودك المسجلة
          </p>
          <p className='text-xl font-bold mt-1'>
            {totalSpent.toLocaleString('ar-EG')} ج.م
          </p>
        </div>
        <span className='text-xs text-[var(--text-muted)]'>
          عدد البنود: {myTransactions.length}
        </span>
      </section>

      {/* نموذج تسجيل بند جديد للفرد */}
      <section className='card-mid p-4 space-y-3'>
        <h2 className='text-sm font-bold text-blue-300 flex items-center gap-1.5'>
          <Plus className='w-4 h-4' />
          تسجيل بند / مصروف جديد في بروفايلك
        </h2>

        <form onSubmit={handleAddMyExpense} className='space-y-3'>
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-2.5'>
            {/* اسم البند + زر مسح */}
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5'>
              <input
                type='text'
                required
                placeholder='اسم البند (مثال: طلبات بيت، صيدلية، خضار)'
                value={title}
                onChange={(e) => setTitle(e.target.value)}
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
            </div>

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

            {/* التصنيف + زر مسح */}
            <div className='item-mid px-2.5 py-1.5 rounded-xl flex items-center gap-1.5'>
              <input
                type='text'
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder='التصنيف'
                className='w-full bg-transparent text-xs sm:text-sm outline-none min-w-0'
              />
              {category.trim().length > 0 && (
                <button
                  type='button'
                  onClick={() => setCategory('')}
                  title='مسح التصنيف'
                  aria-label='مسح التصنيف'
                  className='p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 transition shrink-0 cursor-pointer'
                >
                  <X className='w-3.5 h-3.5' />
                </button>
              )}
            </div>

            {/* مصدر الدفع (قائمة مدمجة) */}
            <MobilePickerModal
              title='اختر مصدر الدفع'
              value={paidFrom}
              onChange={(v: string) => setPaidFrom(v as PaidFromType)}
              options={paidFromOptions}
              placeholder='المصدر: ميزانية البيت، جيب، عهدة...'
              searchPlaceholder='ابحث في مصدر الدفع...'
            />

            {/* التاريخ */}
            <input
              type='date'
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className='item-mid px-3 py-2 rounded-xl text-xs sm:text-sm outline-none'
            />

            {/* ملاحظة مختصرة + زر مسح */}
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
            </div>
          </div>

          <div className='flex flex-wrap items-center justify-between gap-2 pt-1'>
            <label className='px-3 py-1.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer'>
              <ImagePlus className='w-4 h-4' />
              <span>
                {uploading
                  ? 'جاري رفع الإيصال...'
                  : receiptUrl
                    ? 'تم إرفاق الإيصال'
                    : 'إرفاق صورة إيصال (اختياري)'}
              </span>
              <input
                type='file'
                accept='image/*'
                onChange={handleReceiptUpload}
                disabled={uploading}
                className='hidden'
              />
            </label>

            <button
              type='submit'
              disabled={saving || uploading}
              className='px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer'
            >
              {saving ? 'جاري الحفظ...' : 'إضافة البند'}
            </button>
          </div>
        </form>
      </section>

      {/* سجل بنود الفرد */}
      <section className='card-mid p-4 space-y-2.5'>
        <h2 className='text-sm font-bold text-purple-300'>سجل بنودك السابقة</h2>

        {myTransactions.length === 0 ? (
          <p className='text-xs text-[var(--text-muted)] py-4 text-center'>
            لم تسجل أي بنود بعد.
          </p>
        ) : (
          myTransactions.map((tx) => (
            <div
              key={tx.id}
              className='item-mid p-3 rounded-xl flex items-center justify-between gap-2'
            >
              <div className='space-y-0.5'>
                <p className='text-sm font-bold'>{tx.title}</p>
                <p className='text-xs text-[var(--text-muted)]'>
                  {tx.category} • {tx.transaction_date}
                  {tx.notes ? ` • ${tx.notes}` : ''}
                </p>
                {tx.receipt_url && (
                  <a
                    href={tx.receipt_url}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:underline'
                  >
                    <ExternalLink className='w-3 h-3' />
                    <span>عرض الإيصال</span>
                  </a>
                )}
              </div>

              <div className='flex items-center gap-2.5'>
                <span className='text-sm font-bold'>
                  {Number(tx.amount).toLocaleString('ar-EG')} ج.م
                </span>
                <button
                  type='button'
                  onClick={() => handleDeleteMyTx(tx.id)}
                  title='حذف'
                  className='p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer'
                >
                  <Trash2 className='w-3.5 h-3.5' />
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
