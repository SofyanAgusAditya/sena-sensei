import { BookOpen, Grid2x2, HelpCircle, Home, User } from 'lucide-react';
import type { TabId } from '../types/learning';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'path', label: 'Path', icon: BookOpen },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'kana', label: 'Kana', icon: Grid2x2 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-slate-800 pb-[env(safe-area-inset-bottom)] select-none"
    >
      <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="min-h-[44px] flex flex-col items-center justify-center py-1 rounded-xl transition-all active:scale-95"
            >
              <span
                className={`flex items-center justify-center w-10 h-7 rounded-full transition-all ${
                  isActive
                    ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.4 : 2} />
              </span>
              <span
                className={`text-[11px] mt-0.5 leading-none ${
                  isActive
                    ? 'font-bold text-[#00897B] dark:text-[#00BFA6]'
                    : 'font-medium text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
