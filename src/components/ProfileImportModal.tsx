import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Dumbbell,
  Palette,
  Save,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { SavedAppProfile } from '../types/workout';
import { buildProfileShareSummary, sanitizeProfileName } from '../utils/profileShare';

interface ProfileImportModalProps {
  profile: SavedAppProfile | null;
  sourceLabel?: string;
  onClose: () => void;
  onConfirm: (profile: SavedAppProfile, chosenName: string, applyImmediately: boolean) => void;
}

export const ProfileImportModal: React.FC<ProfileImportModalProps> = ({
  profile,
  sourceLabel,
  onClose,
  onConfirm,
}) => {
  const [chosenName, setChosenName] = useState('');

  useEffect(() => {
    if (profile) {
      setChosenName(profile.name || 'გაზიარებული პროფილი');
    }
  }, [profile]);

  if (!profile) return null;

  const summary = buildProfileShareSummary(profile);
  const safeName = sanitizeProfileName(chosenName, profile.name);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: summary.themeHex }}
              />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                გაზიარებული პროფილის მიღება
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {sourceLabel || (profile.sourceOwnerEmail ? `Gmail: ${profile.sourceOwnerEmail}` : 'სრული პარამეტრები და ვარჯიშები')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 shrink-0"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Rename Before Saving */}
          <div className="space-y-1.5">
            <label
              htmlFor="import-profile-name-input"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              პროფილის სახელი (შეგიძლია გადაარქვა შენახვამდე)
            </label>
            <input
              id="import-profile-name-input"
              type="text"
              value={chosenName}
              onChange={(e) => setChosenName(e.target.value)}
              maxLength={100}
              placeholder="მაგ: ნიკას სპლიტი"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
            />
          </div>

          {/* Preview of ALL included parameters & workouts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-orange-500" />
                <span>დიზაინი და ფონტი</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {summary.themeName} · {summary.modeLabel}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                მენიუ: {summary.menuLabel} · {summary.fontLabel}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5 text-orange-500" />
                <span>ვარჯიშები და სპლიტი</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed truncate">
                {profile.activeProgramTitle}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {summary.trainingDaysCount} დღე · {summary.exercisesCount} ვარჯიში
                {summary.customProgramsCount > 0
                  ? ` · +${summary.customProgramsCount} მორგებული სპლიტი`
                  : ''}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                <span>ასისტენტი და სლოგანები</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                ასისტენტი: {summary.coachLabel}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                სლოგანები: {summary.slogansLabel} · ტაიმერი: {profile.settings.restTimerSeconds}წმ
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-orange-500" />
                <span>შეხსენება და ბიომეტრია</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 truncate">
                {summary.reminderLabel}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {profile.biometrics.name || 'ათლეტი'} · {profile.biometrics.weightKg || 80} კგ ·{' '}
                {profile.settings.waterGoalMl || 2500} მლ წყალი
              </p>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl px-3 py-2 flex items-start gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              თქვენი მიმდინარე პარამეტრები შენახულია პროფილების სიაში და ნებისმიერ დროს შეგიძლიათ უკან
              დაბრუნება.
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => onConfirm(profile, safeName, true)}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>დაყენება და შენახვა</span>
          </button>

          <button
            type="button"
            onClick={() => onConfirm(profile, safeName, false)}
            className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>მხოლოდ შენახვა</span>
          </button>
        </div>
      </div>
    </div>
  );
};
