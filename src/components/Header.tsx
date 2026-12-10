import React from 'react';
import {
  BarChart3,
  Dumbbell,
  Layers,
  Play,
  Share2,
  SlidersHorizontal,
  User as UserIcon,
} from 'lucide-react';
import { MenuStyle } from '../types/theme';
import zhoraAppLogo from '../assets/images/zhora_app_logo_1795603972888.jpg';

interface HeaderProps {
  activePage: 'workout' | 'statistics' | 'settings';
  onOpenWorkoutPage: () => void;
  onOpenStatisticsPage: () => void;
  onOpenSettingsPage: () => void;
  onOpenPrograms: () => void;
  onOpenProfilesModal?: () => void;
  onOpenShare?: () => void;
  onStartActiveWorkout: () => void;
  menuStyle?: MenuStyle;
  canStartWorkout: boolean;
  overallPercent: number;
}

export const Header: React.FC<HeaderProps> = ({
  activePage,
  onOpenWorkoutPage,
  onOpenStatisticsPage,
  onOpenSettingsPage,
  onOpenPrograms,
  onOpenProfilesModal,
  onOpenShare,
  onStartActiveWorkout,
  menuStyle = 'classic',
  canStartWorkout,
  overallPercent,
}) => {
  const isVibrant = menuStyle === 'vibrant';
  const isTinted = menuStyle === 'tinted';
  const isDarkMenu = menuStyle === 'dark';

  const headerBgClass = isVibrant
    ? 'bg-gradient-to-r from-orange-600 via-orange-500 to-orange-600 text-white border-b border-orange-700/50 shadow-md shadow-orange-950/20'
    : isTinted
    ? 'bg-orange-500/10 dark:bg-orange-950/40 backdrop-blur-md border-b border-orange-500/25'
    : isDarkMenu
    ? 'bg-slate-950/98 backdrop-blur-md border-b border-orange-500/40 shadow-sm shadow-orange-500/10 text-white'
    : 'bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800';

  const navBtnClass = (isActive: boolean) => {
    if (isVibrant) {
      return isActive
        ? 'bg-white/25 text-white font-bold'
        : 'text-white/85 hover:text-white hover:bg-white/15 font-medium';
    }
    if (isDarkMenu) {
      return isActive
        ? 'bg-orange-500/15 text-orange-400 font-bold'
        : 'text-slate-300 hover:text-orange-400 hover:bg-white/5 font-medium';
    }
    return isActive
      ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 font-bold'
      : 'text-slate-600 dark:text-slate-300 hover:text-orange-500 hover:bg-slate-100 dark:hover:bg-slate-800/70 font-medium';
  };

  return (
    <header className={`sticky top-0 z-40 transition-colors w-full max-w-full overflow-hidden ${headerBgClass}`}>
      <div className="max-w-6xl w-full mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={onOpenWorkoutPage}
          className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink text-left focus:outline-none"
        >
          <img
            src={zhoraAppLogo}
            alt="G50 fitplan — ჟორა"
            referrerPolicy="no-referrer"
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl object-cover shadow-sm shrink-0 transition-transform active:scale-95 border ${
              isVibrant ? 'border-white/70' : 'border-orange-500/45'
            }`}
          />
          <span
            className={`text-sm sm:text-lg font-bold tracking-tight whitespace-nowrap truncate ${
              isVibrant || isDarkMenu
                ? 'text-white'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            G50{' '}
            <span
              className={
                isVibrant
                  ? 'text-white/90 underline decoration-white/40'
                  : 'text-orange-500 font-extrabold'
              }
            >
              fitplan
            </span>
          </span>
        </button>

        {/* Clean Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 text-sm shrink-0">
          <button
            type="button"
            onClick={onOpenWorkoutPage}
            className={`h-9 px-2.5 lg:px-3 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${navBtnClass(
              activePage === 'workout'
            )}`}
          >
            <Dumbbell className="w-4 h-4 shrink-0" />
            <span>ვარჯიში</span>
          </button>

          <button
            type="button"
            onClick={onOpenStatisticsPage}
            className={`h-9 px-2.5 lg:px-3 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${navBtnClass(
              activePage === 'statistics'
            )}`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>სტატისტიკა</span>
          </button>

          <button
            type="button"
            onClick={onOpenPrograms}
            className={`h-9 px-2.5 lg:px-3 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${navBtnClass(
              false
            )}`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>პროგრამები</span>
          </button>

          {onOpenProfilesModal && (
            <button
              type="button"
              onClick={onOpenProfilesModal}
              className={`h-9 px-2.5 lg:px-3 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${navBtnClass(
                false
              )}`}
            >
              <UserIcon className="w-4 h-4 shrink-0" />
              <span>პროფილები</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettingsPage}
            className={`h-9 px-2.5 lg:px-3 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${navBtnClass(
              activePage === 'settings'
            )}`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>პარამეტრები</span>
          </button>
        </nav>

        {/* Right Primary Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Mobile quick access: Statistics (icon on narrow mobile, label on sm+) */}
          <button
            type="button"
            onClick={activePage === 'statistics' ? onOpenWorkoutPage : onOpenStatisticsPage}
            className={`md:hidden h-9 w-9 sm:w-auto sm:px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-bold transition-colors shrink-0 ${navBtnClass(
              activePage === 'statistics'
            )}`}
            aria-label="სტატისტიკა"
            title="სტატისტიკა"
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">სტატისტიკა</span>
          </button>

          {/* Mobile quick access: Profiles */}
          {onOpenProfilesModal && (
            <button
              type="button"
              onClick={onOpenProfilesModal}
              className={`md:hidden h-9 w-9 sm:w-auto sm:px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-bold transition-colors shrink-0 ${navBtnClass(
                false
              )}`}
              aria-label="პროფილები"
              title="პროფილები"
            >
              <UserIcon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">პროფილები</span>
            </button>
          )}

          {/* Share Split quick access */}
          {onOpenShare && (
            <button
              type="button"
              onClick={onOpenShare}
              className={`h-9 w-9 sm:w-auto sm:px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-colors shrink-0 ${navBtnClass(
                false
              )}`}
              aria-label="სპლიტის გაზიარება"
              title="გაზიარება"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">გაზიარება</span>
            </button>
          )}

          {/* Mobile quick access: Settings / Workout (icon on narrow mobile, label on sm+) */}
          <button
            type="button"
            onClick={activePage === 'settings' ? onOpenWorkoutPage : onOpenSettingsPage}
            className={`md:hidden h-9 w-9 sm:w-auto sm:px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-colors shrink-0 ${navBtnClass(
              activePage === 'settings'
            )}`}
            aria-label={activePage === 'settings' ? 'ვარჯიშზე დაბრუნება' : 'პარამეტრები'}
            title={activePage === 'settings' ? 'ვარჯიშზე დაბრუნება' : 'პარამეტრები'}
          >
            {activePage === 'settings' ? (
              <>
                <Dumbbell className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">ვარჯიში</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">პარამეტრები</span>
              </>
            )}
          </button>

          {canStartWorkout && activePage === 'workout' && (
            <button
              type="button"
              onClick={onStartActiveWorkout}
              className={`h-9 px-2.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1 sm:gap-1.5 shadow-sm active:scale-95 transition-all whitespace-nowrap shrink-0 ${
                isVibrant
                  ? 'bg-white text-orange-600 hover:bg-white/90'
                  : 'bg-orange-600 hover:bg-orange-500 text-white shadow-orange-600/25'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="sm:hidden">დაწყება</span>
              <span className="hidden sm:inline">ვარჯიშის დაწყება</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtle overall week progress hairline */}
      <div className="w-full h-1 bg-black/10 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full transition-all duration-500 ease-out ${
            isVibrant ? 'bg-white' : 'bg-emerald-500'
          }`}
          style={{ width: `${overallPercent}%` }}
        />
      </div>
    </header>
  );
};
