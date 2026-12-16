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
import KpiCards, {
  type AccountScopeTab,
  type KpiQuickFilterKey,
} from '@/components/dashboard/KpiCards';
import QuickTransactionForm from '@/components/dashboard/QuickTransactionForm';
import FamilyAndEntitiesPanels from '@/components/dashboard/FamilyAndEntitiesPanels';
import TransactionsLedger from '@/components/dashboard/TransactionsLedger';
import { Eye, EyeOff, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

const PAGE_SIZE = 10;
const WORK_CATEGORIES = new Set([
  'صنايعية وصيانة',
  'أقساط وشركات',
  'مصاريف شغل',
  'عهدة شغل',
]);

const CUSTOM_TYPES_KEY = 'house_custom_tx_types_v1';
const CUSTOM_PAID_FROM_KEY = 'house_custom_paid_from_v1';
const CUSTOM_OPTIONS_SYNC_EVENT = 'house_custom_options_synced';

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getTxScope(tx: TransactionItem): AccountScopeTab {
  if (
    tx.type === 'work_expense' ||
    tx.type === 'work_income' ||
    tx.type === 'charge' ||
    tx.type === 'payment' ||
    tx.paid_from === 'work_custody' ||
    Boolean(tx.entity_id) ||
    WORK_CATEGORIES.has((tx.category || '').trim())
  ) {
    return 'work';
  }
  return 'home';
}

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

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [hideNumbers, setHideNumbers] = useState(false);
  const [activeTab, setActiveTab] = useState<AccountScopeTab>('home');
  const [activeQuickFilter, setActiveQuickFilter] =
    useState<KpiQuickFilterKey>('all');

  const [familyId, setFamilyId] = useState('');
  const [familyName, setFamilyName] = useState('حساب البيت');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [savingTelegram, setSavingTelegram] = useState(false);

  const [currentMember, setCurrentMember] = useState<FamilyMember | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [entities, setEntities] = useState<EntityItem[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);

  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const [extraTypes, setExtraTypes] = useState<string[]>([]);
  const [extraPaidFrom, setExtraPaidFrom] = useState<string[]>([]);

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

  // الفلاتر والـ Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMember, setFilterMember] = useState('all');
  const [filterEntity, setFilterEntity] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterPaidFrom, setFilterPaidFrom] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [attachmentFilter, setAttachmentFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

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
    activeQuickFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetAllFilters = useCallback(() => {
    setSearchQuery('');
    setFilterMember('all');
    setFilterEntity('all');
    setFilterType('all');
    setFilterPaidFrom('all');
    setFilterCategory('all');
    setMinAmount('');
    setMaxAmount('');
    setAttachmentFilter('all');
    setActiveQuickFilter('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }, []);

  // نموذج إضافة / تعديل حركة
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  // const [txType, setTxType] = useState<TransactionType>('expense');
  const [txType, setTxType] = useState<TransactionType>('');

  // const [txCategory, setTxCategory] = useState('أكل وطلبات');
  const [txCategory, setTxCategory] = useState('');
  const [txEntityId, setTxEntityId] = useState('');
  const [txPaidFrom, setTxPaidFrom] = useState<PaidFromType>('');
  // const [txPaidFrom, setTxPaidFrom] = useState<PaidFromType>('house_budget');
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

  const handleTabChange = useCallback(
    (tab: AccountScopeTab) => {
      setActiveTab(tab);
      setActiveQuickFilter('all');
      setPage(1);
      if (!editingTxId) {
        if (tab === 'work') {
          setTxType('work_expense');
          setTxCategory('صنايعية وصيانة');
          setTxPaidFrom('work_custody');
        } else {
          setTxType('expense');
          setTxCategory('أكل وطلبات');
          setTxPaidFrom('house_budget');
          setTxEntityId('');
        }
      }
    },
    [editingTxId],
  );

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

    const [famRes, memRes, entRes, txRes, catRes] = await Promise.all([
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
      supabase
        .from('family_categories')
        .select('name')
        .eq('family_id', me.family_id)
        .order('created_at', { ascending: true }),
    ]);

    if (famRes.data?.name) setFamilyName(famRes.data.name);
    setTelegramChatId(famRes.data?.telegram_chat_id || '');
    if (memRes.data) setMembers(memRes.data as FamilyMember[]);
    if (entRes.data) setEntities(entRes.data as EntityItem[]);
    if (txRes.data) setTransactions(txRes.data as TransactionItem[]);
    if (catRes.data) {
      setDbCategories(
        catRes.data
          .map((row: { name?: string }) => (row.name || '').trim())
          .filter(Boolean),
      );
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const entityParam = params.get('entity');
      const txParam = params.get('tx');
      const tabParam = params.get('tab');
      if (tabParam === 'home' || tabParam === 'work') {
        setActiveTab(tabParam);
      }
      if (entityParam) {
        setActiveTab('work');
        setFilterEntity(entityParam);
      }
      if (txParam && txRes.data) {
        const matched = (txRes.data as TransactionItem[]).find(
          (t) => t.id === txParam,
        );
        if (matched) {
          setActiveTab(getTxScope(matched));
          setSearchQuery(matched.title);
        }
      }
    }

    setLoading(false);
  }, [router, supabase]);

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

  const scopedTransactions = useMemo(() => {
    return transactions.filter((tx) => getTxScope(tx) === activeTab);
  }, [transactions, activeTab]);

  const topCategoryInScope = useMemo(() => {
    const catMap = new Map<string, number>();
    for (const tx of scopedTransactions) {
      if (tx.type === 'expense' || tx.type === 'work_expense') {
        const cat = (tx.category || 'عام').trim();
        catMap.set(cat, (catMap.get(cat) || 0) + (Number(tx.amount) || 0));
      }
    }
    let bestCat = '';
    let bestAmt = 0;
    for (const [cat, sum] of catMap.entries()) {
      if (sum > bestAmt) {
        bestAmt = sum;
        bestCat = cat;
      }
    }
    return bestCat;
  }, [scopedTransactions]);

  const filteredTransactions = useMemo(() => {
    const minVal = minAmount.trim() !== '' ? Number(minAmount) : null;
    const maxVal = maxAmount.trim() !== '' ? Number(maxAmount) : null;

    return scopedTransactions.filter((tx) => {
      if (activeQuickFilter !== 'all') {
        if (activeQuickFilter === 'house_expense' && tx.type !== 'expense')
          return false;
        if (activeQuickFilter === 'work_expense' && tx.type !== 'work_expense')
          return false;
        if (activeQuickFilter === 'house_income' && tx.type !== 'income')
          return false;
        if (activeQuickFilter === 'work_income' && tx.type !== 'work_income')
          return false;
        if (activeQuickFilter === 'charge' && tx.type !== 'charge')
          return false;
        if (activeQuickFilter === 'payment' && tx.type !== 'payment')
          return false;
        if (
          activeQuickFilter === 'personal_pocket' &&
          tx.paid_from !== 'personal_pocket'
        )
          return false;
        if (
          activeQuickFilter === 'house_budget' &&
          tx.paid_from !== 'house_budget'
        )
          return false;
        if (
          activeQuickFilter === 'work_custody' &&
          tx.paid_from !== 'work_custody'
        )
          return false;
        if (
          activeQuickFilter === 'top_category' &&
          topCategoryInScope &&
          tx.category !== topCategoryInScope
        )
          return false;
        if (activeQuickFilter === 'with_receipt' && !tx.receipt_url)
          return false;
        if (activeQuickFilter === 'with_entity' && !tx.entity_id) return false;
      }

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const entityName =
          entities.find((e) => e.id === tx.entity_id)?.name.toLowerCase() || '';
        const memberName =
          members.find((m) => m.id === tx.member_id)?.full_name.toLowerCase() ||
          '';
        const amtStr = String(tx.amount ?? '');
        const matchText =
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.notes || '').toLowerCase().includes(q) ||
          amtStr.includes(q) ||
          entityName.includes(q) ||
          memberName.includes(q);
        if (!matchText) return false;
      }
      if (filterMember !== 'all' && tx.member_id !== filterMember) return false;
      if (filterEntity !== 'all' && tx.entity_id !== filterEntity) return false;
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterPaidFrom !== 'all' && tx.paid_from !== filterPaidFrom)
        return false;
      if (filterCategory !== 'all' && tx.category !== filterCategory)
        return false;

      const amtNum = Number(tx.amount) || 0;
      if (minVal !== null && !Number.isNaN(minVal) && amtNum < minVal)
        return false;
      if (maxVal !== null && !Number.isNaN(maxVal) && amtNum > maxVal)
        return false;

      if (attachmentFilter === 'with_receipt' && !tx.receipt_url) return false;
      if (attachmentFilter === 'without_receipt' && Boolean(tx.receipt_url))
        return false;
      if (attachmentFilter === 'with_notes' && !(tx.notes || '').trim().length)
        return false;
      if (attachmentFilter === 'linked_entity' && !tx.entity_id) return false;

      if (dateFrom && tx.transaction_date < dateFrom) return false;
      if (dateTo && tx.transaction_date > dateTo) return false;
      return true;
    });
  }, [
    scopedTransactions,
    activeQuickFilter,
    topCategoryInScope,
    entities,
    members,
    searchQuery,
    filterMember,
    filterEntity,
    filterType,
    filterPaidFrom,
    filterCategory,
    minAmount,
    maxAmount,
    attachmentFilter,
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
    let totalWorkIncome = 0;
    let totalHouseExpenses = 0;
    let totalWorkExpenses = 0;
    let totalPersonalPocket = 0;
    let totalWorkCustody = 0;
    let totalHouseBudgetOutflow = 0;
    let totalCharges = 0;
    let totalPayments = 0;

    const perMember: Record<string, number> = {};
    const perEntityCharge: Record<string, number> = {};
    const perEntityPayment: Record<string, number> = {};

    for (const tx of scopedTransactions) {
      const amt = Number(tx.amount) || 0;
      perMember[tx.member_id] = (perMember[tx.member_id] || 0) + amt;

      if (tx.type === 'income') {
        totalIncome += amt;
      } else if (tx.type === 'work_income') {
        totalWorkIncome += amt;
      } else if (tx.type === 'expense') {
        totalHouseExpenses += amt;
        if (tx.paid_from === 'personal_pocket') {
          totalPersonalPocket += amt;
        } else if (tx.paid_from === 'work_custody') {
          totalWorkCustody += amt;
        } else {
          totalHouseBudgetOutflow += amt;
        }
      } else if (tx.type === 'work_expense') {
        totalWorkExpenses += amt;
        if (tx.paid_from === 'personal_pocket') {
          totalPersonalPocket += amt;
        } else if (tx.paid_from === 'work_custody') {
          totalWorkCustody += amt;
        } else {
          totalHouseBudgetOutflow += amt;
        }
      } else if (tx.type === 'charge') {
        totalCharges += amt;
        if (tx.entity_id) {
          perEntityCharge[tx.entity_id] =
            (perEntityCharge[tx.entity_id] || 0) + amt;
        }
      } else if (tx.type === 'payment') {
        totalPayments += amt;
        if (tx.paid_from === 'personal_pocket') {
          totalPersonalPocket += amt;
        } else if (tx.paid_from === 'work_custody') {
          totalWorkCustody += amt;
        } else {
          totalHouseBudgetOutflow += amt;
        }
        if (tx.entity_id) {
          perEntityPayment[tx.entity_id] =
            (perEntityPayment[tx.entity_id] || 0) + amt;
        }
      }
    }

    const netCash =
      totalIncome -
      (totalHouseBudgetOutflow > 0
        ? totalHouseBudgetOutflow
        : totalHouseExpenses);

    return {
      totalIncome,
      totalWorkIncome,
      totalHouseExpenses,
      totalWorkExpenses,
      totalPersonalPocket,
      totalWorkCustody,
      totalHouseBudgetOutflow,
      totalCharges,
      totalPayments,
      netCash,
      remainingObligations: Math.max(0, totalCharges - totalPayments),
      perMember,
      perEntityCharge,
      perEntityPayment,
    };
  }, [scopedTransactions]);

  const categories = useMemo(() => {
    const set = new Set<string>([
      'أكل وطلبات',
      'فواتير وخدمات',
      'مواصلات',
      'مصاريف شغل',
      'عهدة شغل',
      'صنايعية وصيانة',
      'أقساط وشركات',
      'عام',
    ]);
    dbCategories.forEach((c) => c && set.add(c));
    transactions.forEach((t) => t.category && set.add(t.category));
    return Array.from(set);
  }, [dbCategories, transactions]);
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  const handleRenameCategory = useCallback(
    async (oldName: string, rawNewName: string) => {
      const cleanOld = oldName.trim();
      const cleanNew = rawNewName.trim();
      if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;

      let catQuery = supabase
        .from('family_categories')
        .update({ name: cleanNew })
        .eq('name', cleanOld);

      if (familyId) {
        catQuery = catQuery.eq('family_id', familyId);
      }

      const { error: catError } = await catQuery;
      if (catError) throw catError;

      let txQuery = supabase
        .from('transactions')
        .update({ category: cleanNew })
        .eq('category', cleanOld);

      if (familyId) {
        txQuery = txQuery.eq('family_id', familyId);
      }

      const { error: txError } = await txQuery;
      if (txError) throw txError;

      setDbCategories((prev) => {
        const mapped = prev.map((item) =>
          item === cleanOld ? cleanNew : item,
        );
        return Array.from(new Set(mapped));
      });

      setTransactions((prev) =>
        prev.map((tx) =>
          tx.category === cleanOld ? { ...tx, category: cleanNew } : tx,
        ),
      );

      setStatusMsg(`تم تعديل التصنيف من "${cleanOld}" إلى "${cleanNew}".`);
    },
    [familyId, supabase],
  );
  // =================

  // =================
  const handleDeleteCategory = useCallback(
    async (categoryName: string) => {
      const cleanName = categoryName.trim();
      if (!cleanName) return;

      let txQuery = supabase
        .from('transactions')
        .update({ category: 'عام' })
        .eq('category', cleanName);

      if (familyId) {
        txQuery = txQuery.eq('family_id', familyId);
      }

      const { error: txError } = await txQuery;
      if (txError) throw txError;

      let catQuery = supabase
        .from('family_categories')
        .delete()
        .eq('name', cleanName);

      if (familyId) {
        catQuery = catQuery.eq('family_id', familyId);
      }

      const { error: catError } = await catQuery;
      if (catError) throw catError;

      setDbCategories((prev) => prev.filter((item) => item !== cleanName));

      setTransactions((prev) =>
        prev.map((tx) =>
          tx.category === cleanName ? { ...tx, category: 'عام' } : tx,
        ),
      );

      setStatusMsg(`تم حذف التصنيف "${cleanName}".`);
    },
    [familyId, supabase],
  );
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  const handleAddCategory = useCallback(
    async (newCat: string) => {
      const clean = newCat.trim();
      if (!clean) return;
      if (familyId) {
        await supabase
          .from('family_categories')
          .insert({ family_id: familyId, name: clean });
      }
      setDbCategories((prev) =>
        prev.includes(clean) ? prev : [...prev, clean],
      );
      setStatusMsg(`تم إضافة التصنيف "${clean}".`);
    },
    [familyId, supabase],
  );
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================
  // =================

  const handleAddOption = useCallback(
    async (field: 'category' | 'paidFrom' | 'type', newValue: string) => {
      const clean = newValue.trim();
      if (!clean) return;

      if (field === 'category') {
        await handleAddCategory(clean);
        setTxCategory(clean);
      } else if (field === 'type') {
        const current = readCustomList(CUSTOM_TYPES_KEY);
        const next = writeCustomList(CUSTOM_TYPES_KEY, [...current, clean]);
        setExtraTypes(next);
        setTxType(clean as TransactionType);
        setStatusMsg(`تم إضافة نوع العملية "${clean}".`);
      } else if (field === 'paidFrom') {
        const current = readCustomList(CUSTOM_PAID_FROM_KEY);
        const next = writeCustomList(CUSTOM_PAID_FROM_KEY, [...current, clean]);
        setExtraPaidFrom(next);
        setTxPaidFrom(clean as PaidFromType);
        setStatusMsg(`تم إضافة مصدر الدفع "${clean}".`);
      }
    },
    [handleAddCategory],
  );

  const handleRenameOption = useCallback(
    async (
      field: 'category' | 'paidFrom' | 'type',
      oldValue: string,
      newValue: string,
    ) => {
      const clean = newValue.trim();
      if (!clean || oldValue === clean) return;

      if (field === 'category') {
        if (familyId) {
          await supabase
            .from('family_categories')
            .update({ name: clean })
            .eq('family_id', familyId)
            .eq('name', oldValue);
          await supabase
            .from('transactions')
            .update({ category: clean })
            .eq('family_id', familyId)
            .eq('category', oldValue);
        }
        setDbCategories((prev) =>
          Array.from(
            new Set(prev.map((item) => (item === oldValue ? clean : item))),
          ),
        );
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.category === oldValue ? { ...tx, category: clean } : tx,
          ),
        );
        if (txCategory === oldValue) setTxCategory(clean);
        setStatusMsg(`تم تعديل التصنيف إلى "${clean}".`);
      } else if (field === 'type') {
        const current = readCustomList(CUSTOM_TYPES_KEY);
        const next = writeCustomList(
          CUSTOM_TYPES_KEY,
          current.map((item) => (item === oldValue ? clean : item)),
        );
        setExtraTypes(next);
        if (txType === oldValue) setTxType(clean as TransactionType);
        setStatusMsg(`تم تعديل نوع العملية إلى "${clean}".`);
      } else if (field === 'paidFrom') {
        const current = readCustomList(CUSTOM_PAID_FROM_KEY);
        const next = writeCustomList(
          CUSTOM_PAID_FROM_KEY,
          current.map((item) => (item === oldValue ? clean : item)),
        );
        setExtraPaidFrom(next);
        if (txPaidFrom === oldValue) setTxPaidFrom(clean as PaidFromType);
        setStatusMsg(`تم تعديل مصدر الدفع إلى "${clean}".`);
      }
    },
    [familyId, supabase, txCategory, txType, txPaidFrom],
  );

  const handleDeleteOption = useCallback(
    async (field: 'category' | 'paidFrom' | 'type', value: string) => {
      if (!value) return;

      if (field === 'category') {
        if (familyId) {
          await supabase
            .from('family_categories')
            .delete()
            .eq('family_id', familyId)
            .eq('name', value);
          await supabase
            .from('transactions')
            .update({ category: 'عام' })
            .eq('family_id', familyId)
            .eq('category', value);
        }
        setDbCategories((prev) => prev.filter((item) => item !== value));
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.category === value ? { ...tx, category: 'عام' } : tx,
          ),
        );
        if (txCategory === value) setTxCategory('عام');
        setStatusMsg(`تم حذف التصنيف "${value}".`);
      } else if (field === 'type') {
        const current = readCustomList(CUSTOM_TYPES_KEY);
        const next = writeCustomList(
          CUSTOM_TYPES_KEY,
          current.filter((item) => item !== value),
        );
        setExtraTypes(next);
        if (txType === value) setTxType('expense');
        setStatusMsg(`تم حذف نوع العملية "${value}".`);
      } else if (field === 'paidFrom') {
        const current = readCustomList(CUSTOM_PAID_FROM_KEY);
        const next = writeCustomList(
          CUSTOM_PAID_FROM_KEY,
          current.filter((item) => item !== value),
        );
        setExtraPaidFrom(next);
        if (txPaidFrom === value) setTxPaidFrom('house_budget');
        setStatusMsg(`تم حذف مصدر الدفع "${value}".`);
      }
    },
    [familyId, supabase, txCategory, txType, txPaidFrom],
  );

  const resetTxForm = () => {
    setEditingTxId(null);
    setTxTitle('');
    setTxAmount('');
    setTxType(activeTab === 'work' ? 'work_expense' : 'expense');
    setTxCategory(activeTab === 'work' ? 'صنايعية وصيانة' : 'أكل وطلبات');
    setTxEntityId('');
    setTxPaidFrom(activeTab === 'work' ? 'work_custody' : 'house_budget');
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

    const finalCategory =
      txCategory.trim() ||
      (txType === 'work_expense' || txType === 'work_income'
        ? 'مصاريف شغل'
        : activeTab === 'work'
          ? 'صنايعية وصيانة'
          : 'عام');

    setSavingTx(true);
    setStatusMsg(null);

    let savedTxId = editingTxId;

    if (editingTxId) {
      const { error: updErr } = await supabase
        .from('transactions')
        .update({
          title: txTitle.trim(),
          amount: numericAmount,
          type: txType,
          category: finalCategory,
          entity_id: txEntityId || null,
          paid_from: txPaidFrom,
          transaction_date: txDate || getTodayIsoDate(),
          notes: txNotes.trim() || null,
          receipt_url: receiptUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingTxId)
        .eq('family_id', familyId);

      if (updErr) {
        console.error('[SAVE_TX_UPDATE_ERR]', updErr);
        setSavingTx(false);
        setStatusMsg(`خطأ من Supabase أثناء التعديل: ${updErr.message}`);
        return;
      }
    } else {
      const { data: inserted, error: insErr } = await supabase
        .from('transactions')
        .insert({
          family_id: familyId,
          member_id: currentMember.id,
          title: txTitle.trim(),
          amount: numericAmount,
          type: txType,
          category: finalCategory,
          entity_id: txEntityId || null,
          paid_from: txPaidFrom,
          transaction_date: txDate || getTodayIsoDate(),
          notes: txNotes.trim() || null,
          receipt_url: receiptUrl,
        })
        .select('id')
        .single();

      if (insErr) {
        console.error('[SAVE_TX_INSERT_ERR]', insErr);
        setSavingTx(false);
        setStatusMsg(`خطأ من Supabase أثناء الحفظ: ${insErr.message}`);
        return;
      }
      savedTxId = inserted?.id ?? null;
    }

    if (reminderEnabled && remindAt && savedTxId) {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const targetUrl = txEntityId
        ? `${origin}/dashboard?tab=work&entity=${txEntityId}`
        : `${origin}/dashboard?tab=${getTxScope({
            id: savedTxId,
            family_id: familyId,
            member_id: currentMember.id,
            entity_id: txEntityId || null,
            title: txTitle.trim(),
            amount: numericAmount,
            type: txType,
            category: finalCategory,
            paid_from: txPaidFrom,
            transaction_date: txDate || getTodayIsoDate(),
            notes: txNotes.trim() || null,
            receipt_url: receiptUrl,
          })}&tx=${savedTxId}`;

      const { error: remErr } = await supabase.from('reminders').insert({
        family_id: familyId,
        transaction_id: savedTxId,
        entity_id: txEntityId || null,
        title: txTitle.trim(),
        amount: numericAmount,
        remind_at: new Date(remindAt).toISOString(),
        target_url: targetUrl,
        is_sent: false,
      });

      if (remErr) {
        console.error('[SAVE_REMINDER_ERR]', remErr);
        setSavingTx(false);
        setStatusMsg(
          `تم حفظ الحركة، لكن تعذر جدولة التذكير: ${remErr.message}`,
        );
        await fetchDashboardData();
        return;
      }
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
    setActiveTab(getTxScope(tx));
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
// ======================
// ======================
// ======================
// ======================
// ======================
const handleUpdateEntity = useCallback(
  async (
    entityId: string,
    payload: { name: string; type: string; specialty: string },
  ) => {
    const cleanName = payload.name.trim();
    const cleanType = payload.type.trim() || 'craftsman';
    const cleanSpecialty = payload.specialty.trim() || null;
    if (!entityId || !cleanName) return;

    let query = supabase
      .from('entities')
      .update({
        name: cleanName,
        type: cleanType,
        specialty: cleanSpecialty,
      })
      .eq('id', entityId);

    if (familyId) {
      query = query.eq('family_id', familyId);
    }

    const { error } = await query;
    if (error) throw error;

    setEntities((prev) =>
      prev.map((item) =>
        item.id === entityId
          ? {
              ...item,
              name: cleanName,
              type: cleanType as EntityType,
              specialty: cleanSpecialty ?? '',
            }
          : item,
      ),
    );

    if (typeof setStatusMsg === 'function') {
      setStatusMsg(`تم تحديث بيانات "${cleanName}".`);
    }
  },
  [familyId, supabase],
);

const handleDeleteEntity = useCallback(
  async (entityId: string) => {
    if (!entityId) return;

    // 1. فك ربط الحركات والتذكيرات قبل حذف الطرف لضمان سلامة البيانات
    let txQuery = supabase
      .from('transactions')
      .update({ entity_id: null })
      .eq('entity_id', entityId);

    if (familyId) {
      txQuery = txQuery.eq('family_id', familyId);
    }

    const { error: txError } = await txQuery;
    if (txError) throw txError;

    let remQuery = supabase
      .from('reminders')
      .update({ entity_id: null })
      .eq('entity_id', entityId);

    if (familyId) {
      remQuery = remQuery.eq('family_id', familyId);
    }

    const { error: remError } = await remQuery;
    if (remError) throw remError;

    // 2. حذف الطرف من جدول entities
    let entQuery = supabase.from('entities').delete().eq('id', entityId);

    if (familyId) {
      entQuery = entQuery.eq('family_id', familyId);
    }

    const { error: entError } = await entQuery;
    if (entError) throw entError;

    // 3. تحديث الـ state فوراً بدون ريفريش
    setEntities((prev) => prev.filter((item) => item.id !== entityId));
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.entity_id === entityId ? { ...tx, entity_id: null } : tx,
      ),
    );

    if (typeof setStatusMsg === 'function') {
      setStatusMsg('تم حذف الطرف وفك ارتباط سجلاته بأمان.');
    }
  },
  [familyId, supabase],
);
// ======================
// ======================
// ======================
// ======================
// ======================
// ======================
// ======================
// ======================
// ======================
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
        totalWorkIncome={analytics.totalWorkIncome}
        totalHouseExpenses={analytics.totalHouseExpenses}
        totalWorkExpenses={analytics.totalWorkExpenses}
        totalPersonalPocket={analytics.totalPersonalPocket}
        totalWorkCustody={analytics.totalWorkCustody}
        totalHouseBudgetOutflow={analytics.totalHouseBudgetOutflow}
        remainingObligations={analytics.remainingObligations}
        totalCharges={analytics.totalCharges}
        totalPayments={analytics.totalPayments}
        entitiesCount={entities.length}
        membersCount={members.length}
        formatMoney={formatMoney}
        transactions={scopedTransactions}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        activeQuickFilter={activeQuickFilter}
        onSelectQuickFilter={(key) => {
          setActiveQuickFilter(key);
          setPage(1);
        }}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetAllFilters}
        onWipeTransactions={async () => {
          if (!familyId) return;
          const idsToDelete = scopedTransactions.map((t) => t.id);
          if (!idsToDelete.length) return;
          await supabase
            .from('transactions')
            .delete()
            .eq('family_id', familyId)
            .in('id', idsToDelete);
          setTransactions((prev) =>
            prev.filter((item) => !idsToDelete.includes(item.id)),
          );
        }}
      />

      <QuickTransactionForm
        editingTxId={editingTxId}
        entities={entities}
        categories={categories}
        extraTypes={extraTypes}
        extraPaidFrom={extraPaidFrom}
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
        onAddCategory={handleAddCategory}
        onAddOption={handleAddOption}
        onRenameOption={handleRenameOption}
        onDeleteOption={handleDeleteOption}
        onChangeEntityId={setTxEntityId}
        onChangePaidFrom={setTxPaidFrom}
        onChangeDate={setTxDate}
        onChangeNotes={setTxNotes}
        onReceiptFile={handleReceiptChange}
        onClearReceipt={() => setReceiptUrl(null)}
        onChangeReminderEnabled={setReminderEnabled}
        onChangeRemindAt={setRemindAt}
        onCancelEdit={resetTxForm}
        onRenameCategory={handleRenameCategory}
        onDeleteCategory={handleDeleteCategory}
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
        onQuickEntityEntry={(entity, mode) => {
          setActiveTab('work');
          setEditingTxId(null);
          setTxEntityId(entity.id);
          setTxType(mode);
          setTxCategory(
            entity.type === 'craftsman' ? 'صنايعية وصيانة' : 'أقساط وشركات',
          );
          setTxTitle(
            mode === 'charge'
              ? `مستحق / طلب لـ ${entity.name}`
              : `سداد دفعة لـ ${entity.name}`,
          );
          setTxAmount('');
          setTxDate(getTodayIsoDate());
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onChangeTelegramChatId={setTelegramChatId}
        onSaveTelegramChatId={handleSaveTelegramChatId}
        onChangeNewEntityName={setNewEntityName}
        onChangeNewEntityType={setNewEntityType}
        onChangeNewEntitySpecialty={setNewEntitySpecialty}
        
        onUpdateEntity={handleUpdateEntity}
        onDeleteEntity={handleDeleteEntity}
        onAddEntity={handleAddEntity}
      />

      <TransactionsLedger
        totalFilteredCount={filteredTransactions.length}
        pagedTransactions={pagedTransactions}
        members={members}
        entities={entities}
        categories={categories}
        extraTypes={extraTypes}
        extraPaidFrom={extraPaidFrom}
        searchQuery={searchQuery}
        filterMember={filterMember}
        filterEntity={filterEntity}
        filterType={filterType}
        filterPaidFrom={filterPaidFrom}
        filterCategory={filterCategory}
        minAmount={minAmount}
        maxAmount={maxAmount}
        attachmentFilter={attachmentFilter}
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
        onChangePaidFrom={(v) => {
          setFilterPaidFrom(v);
          setPage(1);
        }}
        onChangeCategory={(v) => {
          setFilterCategory(v);
          setPage(1);
        }}
        onChangeMinAmount={(v) => {
          setMinAmount(v);
          setPage(1);
        }}
        onChangeMaxAmount={(v) => {
          setMaxAmount(v);
          setPage(1);
        }}
        onChangeAttachmentFilter={(v) => {
          setAttachmentFilter(v);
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
        onDuplicateAsNew={async (draft) => {
          if (!currentMember || !familyId) return;
          const { error } = await supabase.from('transactions').insert({
            family_id: familyId,
            member_id: draft.member_id || currentMember.id,
            title: draft.title,
            amount: draft.amount,
            type: draft.type,
            category: draft.category,
            paid_from: draft.paid_from,
            entity_id: draft.entity_id,
            transaction_date: draft.transaction_date,
            notes: draft.notes,
            receipt_url: null,
          });

          if (error) {
            setStatusMsg(`خطأ أثناء تسجيل الحركة المكررة: ${error.message}`);
            return;
          }

          setStatusMsg('تم تسجيل الحركة الجديدة بنجاح.');
          await fetchDashboardData();
        }}
      />
    </main>
  );
}
