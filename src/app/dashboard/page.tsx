'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { uploadReceiptToCloudinary } from '@/lib/cloudinary';
import type {
  EntityItem,
  EntityType,
  FamilyMember,
  PaidFromType,
  TransactionItem,
  TransactionType,
} from '@/lib/types/house';
import KpiCards from '@/components/dashboard/KpiCards';
import QuickTransactionForm from '@/components/dashboard/QuickTransactionForm';
import FamilyAndEntitiesPanels from '@/components/dashboard/FamilyAndEntitiesPanels';
import TransactionsLedger from '@/components/dashboard/TransactionsLedger';
import { Eye, EyeOff, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

const PAGE_SIZE = 10;

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [hideNumbers, setHideNumbers] = useState(false);

  const [familyId, setFamilyId] = useState('');
  const [familyName, setFamilyName] = useState('حساب البيت');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [savingTelegram, setSavingTelegram] = useState(false);

  const [currentMember, setCurrentMember] = useState<FamilyMember | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [entities, setEntities] = useState<EntityItem[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);

  // الفلاتر والـ Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMember, setFilterMember] = useState('all');
  const [filterEntity, setFilterEntity] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    filterMember !== 'all' ||
    filterEntity !== 'all' ||
    filterType !== 'all' ||
    filterCategory !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setFilterMember('all');
    setFilterEntity('all');
    setFilterType('all');
    setFilterCategory('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }, []);

  // نموذج إضافة / تعديل حركة
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txCategory, setTxCategory] = useState('أكل وطلبات');
  const [txEntityId, setTxEntityId] = useState('');
  const [txPaidFrom, setTxPaidFrom] = useState<PaidFromType>('house_budget');
  const [txDate, setTxDate] = useState('');
  const [txNotes, setTxNotes] = useState('');

  // إيصال Cloudinary + تذكير تليجرام
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [remindAt, setRemindAt] = useState('');

  const [savingTx, setSavingTx] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // إضافة صنايعي أو شركة
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityType, setNewEntityType] = useState<EntityType>('craftsman');
  const [newEntitySpecialty, setNewEntitySpecialty] = useState('');

  const formatMoney = useCallback(
    (val: number) => {
      if (hideNumbers) return '••••';
      return `${val.toLocaleString('ar-EG')} ج.م`;
    },
    [hideNumbers],
  );

  const fetchDashboardData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      router.replace('/login');
      return;
    }

    const { data: memberRows } = await supabase
      .from('family_members')
      .select('*')
      .or(`user_id.eq.${user.id},email.eq.${user.email.toLowerCase()}`)
      .limit(1);

    if (!memberRows || memberRows.length === 0) {
      setLoading(false);
      return;
    }

    const me = memberRows[0] as FamilyMember;
    if (me.role !== 'admin') {
      router.replace('/profile');
      return;
    }

    setCurrentMember(me);
    setFamilyId(me.family_id);

    const [famRes, memRes, entRes, txRes] = await Promise.all([
      supabase
        .from('families')
        .select('name, telegram_chat_id')
        .eq('id', me.family_id)
        .single(),
      supabase
        .from('family_members')
        .select('*')
        .eq('family_id', me.family_id)
        .order('created_at'),
      supabase
        .from('entities')
        .select('*')
        .eq('family_id', me.family_id)
        .order('created_at', { ascending: false }),
      supabase
        .from('transactions')
        .select('*')
        .eq('family_id', me.family_id)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    if (famRes.data?.name) setFamilyName(famRes.data.name);
    setTelegramChatId(famRes.data?.telegram_chat_id || '');
    if (memRes.data) setMembers(memRes.data as FamilyMember[]);
    if (entRes.data) setEntities(entRes.data as EntityItem[]);
    if (txRes.data) setTransactions(txRes.data as TransactionItem[]);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const entityParam = params.get('entity');
      const txParam = params.get('tx');
      if (entityParam) setFilterEntity(entityParam);
      if (txParam && txRes.data) {
        const matched = (txRes.data as TransactionItem[]).find(
          (t) => t.id === txParam,
        );
        if (matched) setSearchQuery(matched.title);
      }
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTxDate((prev) => prev || getTodayIsoDate());
      void fetchDashboardData();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!familyId) return;

    const channel = supabase
      .channel(`admin-dash-${familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `family_id=eq.${familyId}`,
        },
        async () => {
          const { data } = await supabase
            .from('transactions')
            .select('*')
            .eq('family_id', familyId)
            .order('transaction_date', { ascending: false })
            .order('created_at', { ascending: false });
          if (data) setTransactions(data as TransactionItem[]);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [familyId, supabase]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const entityName =
          entities.find((e) => e.id === tx.entity_id)?.name.toLowerCase() || '';
        const memberName =
          members.find((m) => m.id === tx.member_id)?.full_name.toLowerCase() ||
          '';
        const matchText =
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.notes || '').toLowerCase().includes(q) ||
          entityName.includes(q) ||
          memberName.includes(q);
        if (!matchText) return false;
      }
      if (filterMember !== 'all' && tx.member_id !== filterMember) return false;
      if (filterEntity !== 'all' && tx.entity_id !== filterEntity) return false;
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterCategory !== 'all' && tx.category !== filterCategory)
        return false;
      if (dateFrom && tx.transaction_date < dateFrom) return false;
      if (dateTo && tx.transaction_date > dateTo) return false;
      return true;
    });
  }, [
    transactions,
    entities,
    members,
    searchQuery,
    filterMember,
    filterEntity,
    filterType,
    filterCategory,
    dateFrom,
    dateTo,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);

  const pagedTransactions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, safePage]);

  const analytics = useMemo(() => {
    let totalIncome = 0;
    let totalHouseExpenses = 0;
    let totalPersonalPocket = 0;
    let totalCharges = 0;
    let totalPayments = 0;

    const perMember: Record<string, number> = {};
    const perEntityCharge: Record<string, number> = {};
    const perEntityPayment: Record<string, number> = {};

    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      perMember[tx.member_id] = (perMember[tx.member_id] || 0) + amt;

      if (tx.type === 'income') {
        totalIncome += amt;
      } else if (tx.type === 'expense') {
        if (tx.paid_from === 'personal_pocket') {
          totalPersonalPocket += amt;
        } else {
          totalHouseExpenses += amt;
        }
      } else if (tx.type === 'charge') {
        totalCharges += amt;
        if (tx.entity_id) {
          perEntityCharge[tx.entity_id] =
            (perEntityCharge[tx.entity_id] || 0) + amt;
        }
      } else if (tx.type === 'payment') {
        totalPayments += amt;
        if (tx.entity_id) {
          perEntityPayment[tx.entity_id] =
            (perEntityPayment[tx.entity_id] || 0) + amt;
        }
      }
    }

    return {
      totalIncome,
      totalHouseExpenses,
      totalPersonalPocket,
      totalCharges,
      totalPayments,
      netCash: totalIncome - totalHouseExpenses - totalPayments,
      remainingObligations: Math.max(0, totalCharges - totalPayments),
      perMember,
      perEntityCharge,
      perEntityPayment,
    };
  }, [transactions]);

  const categories = useMemo(() => {
    const set = new Set<string>([
      'أكل وطلبات',
      'فواتير وخدمات',
      'مواصلات',
      'صنايعية وصيانة',
      'أقساط وشركات',
      'عام',
    ]);
    transactions.forEach((t) => t.category && set.add(t.category));
    return Array.from(set);
  }, [transactions]);

  const resetTxForm = () => {
    setEditingTxId(null);
    setTxTitle('');
    setTxAmount('');
    setTxType('expense');
    setTxCategory('أكل وطلبات');
    setTxEntityId('');
    setTxPaidFrom('house_budget');
    setTxDate(getTodayIsoDate());
    setTxNotes('');
    setReceiptUrl(null);
    setReminderEnabled(false);
    setRemindAt('');
  };

  const handleReceiptChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setStatusMsg(null);
    try {
      const url = await uploadReceiptToCloudinary(file);
      setReceiptUrl(url);
      setStatusMsg('تم ضغط ورفع صورة الإيصال بنجاح.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember || !familyId) return;
    const numericAmount = parseFloat(txAmount);
    if (!txTitle.trim() || isNaN(numericAmount) || numericAmount < 0) return;

    setSavingTx(true);
    setStatusMsg(null);

    let savedTxId = editingTxId;

    if (editingTxId) {
      await supabase
        .from('transactions')
        .update({
          title: txTitle.trim(),
          amount: numericAmount,
          type: txType,
          category: txCategory.trim() || 'عام',
          entity_id: txEntityId || null,
          paid_from: txPaidFrom,
          transaction_date: txDate || getTodayIsoDate(),
          notes: txNotes.trim() || null,
          receipt_url: receiptUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingTxId)
        .eq('family_id', familyId);
    } else {
      const { data: inserted } = await supabase
        .from('transactions')
        .insert({
          family_id: familyId,
          member_id: currentMember.id,
          title: txTitle.trim(),
          amount: numericAmount,
          type: txType,
          category: txCategory.trim() || 'عام',
          entity_id: txEntityId || null,
          paid_from: txPaidFrom,
          transaction_date: txDate || getTodayIsoDate(),
          notes: txNotes.trim() || null,
          receipt_url: receiptUrl,
        })
        .select('id')
        .single();
      savedTxId = inserted?.id ?? null;
    }

    if (reminderEnabled && remindAt && savedTxId) {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const targetUrl = txEntityId
        ? `${origin}/dashboard?entity=${txEntityId}`
        : `${origin}/dashboard?tx=${savedTxId}`;

      await supabase.from('reminders').insert({
        family_id: familyId,
        transaction_id: savedTxId,
        entity_id: txEntityId || null,
        title: txTitle.trim(),
        amount: numericAmount,
        remind_at: new Date(remindAt).toISOString(),
        target_url: targetUrl,
        is_sent: false,
      });
    }

    setSavingTx(false);
    resetTxForm();
    setStatusMsg(
      reminderEnabled && remindAt
        ? 'تم حفظ الحركة وجدولة التذكير عبر تليجرام.'
        : 'تم حفظ الحركة بنجاح.',
    );
    await fetchDashboardData();
  };

  const handleEditTx = (tx: TransactionItem) => {
    setEditingTxId(tx.id);
    setTxTitle(tx.title);
    setTxAmount(String(tx.amount));
    setTxType(tx.type);
    setTxCategory(tx.category);
    setTxEntityId(tx.entity_id || '');
    setTxPaidFrom(tx.paid_from);
    setTxDate(tx.transaction_date);
    setTxNotes(tx.notes || '');
    setReceiptUrl(tx.receipt_url);
    setReminderEnabled(false);
    setRemindAt('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTx = async (id: string) => {
    if (!familyId) return;
    await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('family_id', familyId);
    setTransactions((prev) => prev.filter((item) => item.id !== id));
  };
  async function handleSaveTelegramChatId(e: React.FormEvent) {
    e.preventDefault();
    if (!familyId) {
      alert('لم يتم العثور على بيانات الأسرة (familyId)');
      return;
    }

    setSavingTelegram(true);
    try {
      const { error } = await supabase
        .from('families')
        .update({ telegram_chat_id: telegramChatId.trim() || null })
        .eq('id', familyId);

      if (error) {
        alert(`تعذر الحفظ: ${error.message}`);
        return;
      }

      alert('تم حفظ Telegram Chat ID بنجاح');
    } finally {
      setSavingTelegram(false);
    }
  }

  const handleAddEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId || !newEntityName.trim()) return;
    const { data } = await supabase
      .from('entities')
      .insert({
        family_id: familyId,
        type: newEntityType,
        name: newEntityName.trim(),
        specialty: newEntitySpecialty.trim() || null,
      })
      .select('*')
      .single();

    if (data) {
      setEntities((prev) => [data as EntityItem, ...prev]);
      setNewEntityName('');
      setNewEntitySpecialty('');
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setFilterMember('all');
    setFilterEntity('all');
    setFilterType('all');
    setFilterCategory('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center text-sm font-medium text-[var(--text-muted)]'>
        جاري تحميل الداش بورد...
      </div>
    );
  }

  return (
    <main className='min-h-screen p-3 sm:p-5 max-w-6xl mx-auto space-y-5'>
      {/* رأس الداش بورد */}
      <section className='card-mid p-4 flex flex-wrap items-center justify-between gap-3'>
        <div>
          <div className='flex items-center gap-2'>
            <h1 className='text-lg font-bold'>{familyName} — الداش بورد</h1>
            <span className='text-xs px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-200 border border-rose-400/25 font-semibold'>
              رؤية شاملة للأدمن
            </span>
          </div>
          <p className='text-xs text-[var(--text-muted)]'>
            {currentMember?.full_name} • مقارنة الأفراد، الأطراف، والتحليلات
            الكاملة
          </p>
        </div>

        <button
          type='button'
          onClick={() => setHideNumbers((v) => !v)}
          className='px-3 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-400/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer'
        >
          {hideNumbers ? (
            <Eye className='w-4 h-4' />
          ) : (
            <EyeOff className='w-4 h-4' />
          )}
          <span>{hideNumbers ? 'إظهار الأرقام' : 'إخفاء الأرقام'}</span>
        </button>
      </section>

      {statusMsg && (
        <div className='item-mid px-4 py-2.5 rounded-xl text-xs text-emerald-200 flex items-center justify-between'>
          <span>{statusMsg}</span>
          <button
            type='button'
            onClick={() => setStatusMsg(null)}
            className='text-[var(--text-muted)] hover:text-white cursor-pointer'
          >
            <X className='w-4 h-4' />
          </button>
        </div>
      )}

      <KpiCards
        netCash={analytics.netCash}
        totalIncome={analytics.totalIncome}
        totalHouseExpenses={analytics.totalHouseExpenses}
        totalPersonalPocket={analytics.totalPersonalPocket}
        remainingObligations={analytics.remainingObligations}
        totalCharges={analytics.totalCharges}
        totalPayments={analytics.totalPayments}
        entitiesCount={entities.length}
        membersCount={members.length}
        formatMoney={formatMoney}
        transactions={transactions}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        onWipeTransactions={async () => {
          if (!familyId) return;
          await supabase
            .from('transactions')
            .delete()
            .eq('family_id', familyId);
          setTransactions([]);
        }}
      />

      <QuickTransactionForm
        editingTxId={editingTxId}
        entities={entities}
        categories={categories}
        txTitle={txTitle}
        txAmount={txAmount}
        txType={txType}
        txCategory={txCategory}
        txEntityId={txEntityId}
        txPaidFrom={txPaidFrom}
        txDate={txDate}
        txNotes={txNotes}
        receiptUrl={receiptUrl}
        uploadingReceipt={uploadingReceipt}
        reminderEnabled={reminderEnabled}
        remindAt={remindAt}
        savingTx={savingTx}
        onChangeTitle={setTxTitle}
        onChangeAmount={setTxAmount}
        onChangeType={setTxType}
        onChangeCategory={setTxCategory}
        onChangeEntityId={setTxEntityId}
        onChangePaidFrom={setTxPaidFrom}
        onChangeDate={setTxDate}
        onChangeNotes={setTxNotes}
        onReceiptFile={handleReceiptChange}
        onClearReceipt={() => setReceiptUrl(null)}
        onChangeReminderEnabled={setReminderEnabled}
        onChangeRemindAt={setRemindAt}
        onCancelEdit={resetTxForm}
        onSubmit={handleSaveTransaction}
      />

      <FamilyAndEntitiesPanels
        members={members}
        entities={entities}
        perMember={analytics.perMember}
        perEntityCharge={analytics.perEntityCharge}
        perEntityPayment={analytics.perEntityPayment}
        filterMember={filterMember}
        filterEntity={filterEntity}
        telegramChatId={telegramChatId}
        savingTelegram={savingTelegram}
        newEntityName={newEntityName}
        newEntityType={newEntityType}
        newEntitySpecialty={newEntitySpecialty}
        formatMoney={formatMoney}
        onToggleFilterMember={(id) => {
          setPage(1);
          setFilterMember((prev) => (prev === id ? 'all' : id));
        }}
        onToggleFilterEntity={(id) => {
          setPage(1);
          setFilterEntity((prev) => (prev === id ? 'all' : id));
        }}
        onChangeTelegramChatId={setTelegramChatId}
        onSaveTelegramChatId={handleSaveTelegramChatId}
        onChangeNewEntityName={setNewEntityName}
        onChangeNewEntityType={setNewEntityType}
        onChangeNewEntitySpecialty={setNewEntitySpecialty}
        onAddEntity={handleAddEntity}
      />

      <TransactionsLedger
        totalFilteredCount={filteredTransactions.length}
        pagedTransactions={pagedTransactions}
        members={members}
        entities={entities}
        categories={categories}
        searchQuery={searchQuery}
        filterMember={filterMember}
        filterEntity={filterEntity}
        filterType={filterType}
        filterCategory={filterCategory}
        dateFrom={dateFrom}
        dateTo={dateTo}
        page={safePage}
        totalPages={totalPages}
        formatMoney={formatMoney}
        onChangeSearch={(v) => {
          setSearchQuery(v);
          setPage(1);
        }}
        onChangeMember={(v) => {
          setFilterMember(v);
          setPage(1);
        }}
        onChangeEntity={(v) => {
          setFilterEntity(v);
          setPage(1);
        }}
        onChangeType={(v) => {
          setFilterType(v);
          setPage(1);
        }}
        onChangeCategory={(v) => {
          setFilterCategory(v);
          setPage(1);
        }}
        onChangeDateFrom={(v) => {
          setDateFrom(v);
          setPage(1);
        }}
        onChangeDateTo={(v) => {
          setDateTo(v);
          setPage(1);
        }}
        onResetFilters={resetAllFilters}
        onPageChange={setPage}
        onEdit={handleEditTx}
        onDelete={handleDeleteTx}
      />
    </main>
  );
}
