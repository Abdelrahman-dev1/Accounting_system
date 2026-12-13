import AuthActionButtons from '@/components/AuthActionButtons';
import {
  ChevronDown,
  Users,
  Wrench,
  BellRing,
  ShieldCheck,
} from 'lucide-react';

const ACCORDION_ITEMS = [
  {
    id: 'family',
    title: 'إدارة مصاريف البيت وبروفايلات الأسرة',
    badge: 'الأسرة',
    badgeClass: 'bg-blue-500/20 text-blue-200 border border-blue-400/35',
    iconWrapClass:
      'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]',
    accentBorder: 'border-r-4 border-r-blue-500',
    icon: Users,
    summary:
      'كل فرد في الأسرة له بروفايل يسجّل منه بنوده ومصاريفه بسهولة، والأب يتابع الكل ويراجع التحليلات والفلترة في مكان واحد.',
  },
  {
    id: 'craftsmen',
    title: 'حسابات الصنايعية والشركات وتزويد أو تنقيص الأقساط',
    badge: 'الأقساط والصنايعية',
    badgeClass:
      'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35',
    iconWrapClass:
      'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_0_14px_rgba(16,185,129,0.4)]',
    accentBorder: 'border-r-4 border-r-emerald-500',
    icon: Wrench,
    summary:
      'متابعة حسابات الصنايعية والشركات بند ببند: إضافة شغل أو قسط جديد، خصم الدفعات المسددة، وتعديل أو حذف أي حركة مع تحديث الباقي فوراً.',
  },
  {
    id: 'telegram',
    title: 'تنبيهات الأقساط والبنود عبر بوت تليجرام',
    badge: 'التنبيهات',
    badgeClass: 'bg-purple-500/20 text-purple-200 border border-purple-400/35',
    iconWrapClass:
      'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]',
    accentBorder: 'border-r-4 border-r-purple-500',
    icon: BellRing,
    summary:
      'تقدر تفعل التذكير لأي بند أو قسط وتحدد الميعاد، ليصلك إشعار على تليجرام في الموعد المحدد برابط مباشر يفتح الصفحة داخل النظام.',
  },
  {
    id: 'security',
    title: 'سرعة عالية، أمان للبيانات، وتجربة مريحة على الموبايل',
    badge: 'الأمان والسرعة',
    badgeClass: 'bg-rose-500/20 text-rose-200 border border-rose-400/35',
    iconWrapClass:
      'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-[0_0_14px_rgba(225,29,72,0.45)]',
    accentBorder: 'border-r-4 border-r-rose-500',
    icon: ShieldCheck,
    summary:
      'دخول سريع بحساب Google، عزل كامل لبيانات كل أسرة، درجات ألوان متوازنة، وواجهة خفيفة مناسبة للموبايل والكمبيوتر.',
  },
];

export default function Home() {
  return (
    <main className='min-h-screen p-4 sm:p-6 flex items-center justify-center'>
      <div className='w-full max-w-2xl space-y-5'>
        {/* الواجهة الترحيبية */}
        <section className='card-mid p-5 sm:p-6 space-y-4 relative overflow-hidden'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <span className='text-xs font-bold px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/35'>
              مرحباً بك في النظام
            </span>
            <div className='flex items-center gap-1.5'>
              <span className='text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'>
                سريع
              </span>
              <span className='text-xs font-bold px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/35'>
                منظم
              </span>
              <span className='text-xs font-bold px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/35'>
                آمن
              </span>
            </div>
          </div>

          <div className='space-y-1.5'>
            <h1 className='text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-l from-rose-400 via-purple-300 to-blue-400 bg-clip-text text-transparent'>
              Accounting system
            </h1>
            <p className='text-sm text-[var(--text-muted)] leading-relaxed'>
              نظام عملي وبسيط لتنظيم مصاريف البيت والأسرة، ومتابعة حسابات
              الصنايعية والشركات وتعديل الأقساط والدفعات، مع فلترة متقدمة
              وتحليلات واضحة وتذكيرات عبر تليجرام.
            </p>
          </div>

          <div className='pt-1'>
            <AuthActionButtons />
          </div>
        </section>

        {/* مكونات طي وفتح توضيحية */}
        <section className='card-mid p-4 sm:p-5 space-y-3'>
          <div className='flex items-center justify-between'>
            <h2 className='text-sm font-bold text-blue-200'>
              ماذا يقدّم Accounting system؟ (اضغط لفتح أو طي أي قسم)
            </h2>
          </div>

          <div className='space-y-2.5'>
            {ACCORDION_ITEMS.map((item) => {
              const IconComponent = item.icon;
              return (
                <details
                  key={item.id}
                  className={`group item-mid ${item.accentBorder} rounded-xl overflow-hidden transition-colors`}
                >
                  <summary className='list-none cursor-pointer p-3.5 flex items-center justify-between gap-3 select-none'>
                    <div className='flex items-center gap-2.5 min-w-0'>
                      <div
                        className={`w-8 h-8 rounded-lg ${item.iconWrapClass} flex items-center justify-center shrink-0`}
                      >
                        <IconComponent className='w-4 h-4' />
                      </div>
                      <span className='text-sm font-bold truncate'>
                        {item.title}
                      </span>
                    </div>

                    <div className='flex items-center gap-2 shrink-0'>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${item.badgeClass}`}
                      >
                        {item.badge}
                      </span>
                      <ChevronDown className='w-4 h-4 text-[var(--text-muted)] transition-transform duration-200 group-open:rotate-180' />
                    </div>
                  </summary>

                  <div className='px-3.5 pb-3.5 pt-2 text-xs text-[var(--text-muted)] leading-relaxed border-t border-[var(--border-soft)]'>
                    {item.summary}
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
