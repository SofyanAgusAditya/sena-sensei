import {
  BookOpen,
  Flame,
  Grid2x2,
  HelpCircle,
  Home,
  User,
  Zap,
} from 'lucide-react';
import type { TabId } from '../types/learning';

interface SidebarProps {
  activeTab: TabId;
  streak: number;
  xp: number;
  onSelectTab: (tab: TabId) => void;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'path', label: 'Path', icon: BookOpen },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'kana', label: 'Kana', icon: Grid2x2 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function Sidebar({
  activeTab,
  streak,
  xp,
  onSelectTab,
}: SidebarProps) {
  return (
    <aside
      aria-label="Navigasi utama"
      className="hidden md:flex md:flex-col w-64 shrink-0 sticky top-0 h-screen self-start bg-white dark:bg-slate-900 border-r border-[#E2E8F0] dark:border-slate-800 z-30"
    >
      {/* Top Brand Section */}
      <div className="px-5 py-5 border-b border-slate-100 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="w-full text-left flex items-center gap-3 group"
        >
          <img
            src={`${import.meta.env.BASE_URL}sena-logo.jpg`}
            alt="Logo セナ先生"
            className="w-11 h-11 rounded-2xl object-cover shadow-xs ring-2 ring-[#00BFA6]/25 bg-white shrink-0 transition-transform group-hover:scale-[1.03]"
          />
          <div className="min-w-0">
            <p className="font-jp text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
              セナ先生
            </p>
            <p className="text-xs font-semibold text-[#00897B] dark:text-[#00BFA6] leading-tight mt-0.5 truncate">
              Sena Sensei
            </p>
          </div>
        </button>
      </div>

      {/* Middle Navigation */}
      <nav
        aria-label="Menu sidebar"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all active:scale-[0.99] ${
                isActive
                  ? 'bg-[#E6F9F6] text-[#00897B] dark:bg-teal-950/70 dark:text-[#00BFA6] font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 font-semibold'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className="w-[18px] h-[18px] shrink-0"
                  strokeWidth={isActive ? 2.4 : 2}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-4 rounded-full bg-[#00897B] dark:bg-[#00BFA6] shrink-0"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Mini Status Card */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className="w-full text-left rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700/80 p-3.5 space-y-2.5 hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Status Hari Ini
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 px-2.5 py-2 flex items-center gap-1.5 min-w-0">
              <Flame className="w-4 h-4 fill-orange-500 text-orange-500 shrink-0" />
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                {streak} Hari
              </span>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 px-2.5 py-2 flex items-center gap-1.5 min-w-0">
              <Zap className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                {xp} XP
              </span>
            </div>
          </div>
        </button>
      </div>
    </aside>
  );
}
