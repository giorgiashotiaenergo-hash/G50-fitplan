import React, { useState, useRef, useEffect } from 'react';
import { X, Check, Palette, Sparkles, Layout, RotateCcw, Type, Eye, MessageSquarePlus, Plus, Minus, Cloud, LogIn, Scaling } from 'lucide-react';
import { ThemeId, MenuStyle, FontFamilyId, THEME_OPTIONS, MENU_STYLE_OPTIONS, FONT_FAMILY_OPTIONS, COACH_SIZE_OPTIONS, clampCoachScale } from '../types/theme';
import { parseSlogansFromText } from '../data/motivationSlogans';
import zhoraAppLogo from '../assets/images/zhora_app_logo_1795603972888.jpg';

interface ThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  currentMenuStyle: MenuStyle;
  onSelectMenuStyle: (style: MenuStyle) => void;
  currentFontFamily: FontFamilyId;
  onSelectFontFamily: (font: FontFamilyId) => void;
  darkMode: boolean;
  showActiveProgramBar: boolean;
  onToggleActiveProgramBar: (val: boolean) => void;
  showDailyHabitsBar: boolean;
  onToggleDailyHabitsBar: (val: boolean) => void;
  showDaySelectorBar: boolean;
  onToggleDaySelectorBar: (val: boolean) => void;
  slogansEnabled?: boolean;
  onToggleSlogans?: (val: boolean) => void;
  coachEnabled?: boolean;
  onToggleCoach?: (val: boolean) => void;
  coachScale?: number;
  onChangeCoachScale?: (scale: number) => void;
  customSlogansText: string;
  onChangeCustomSlogansText: (text: string) => void;
  sharedSlogansCount?: number;
  isCloudAdmin?: boolean;
  authUserEmail?: string | null;
  isSyncingSlogans?: boolean;
  slogansSyncMessage?: string | null;
  onSignInForSlogans?: () => void;
  onSaveSlogansToCloud?: (textOverride?: string) => void;
  focusSection?: 'slogans' | null;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
  currentMenuStyle,
  onSelectMenuStyle,
  currentFontFamily,
  onSelectFontFamily,
  darkMode,
  showActiveProgramBar,
  onToggleActiveProgramBar,
  showDailyHabitsBar,
  onToggleDailyHabitsBar,
  showDaySelectorBar,
  onToggleDaySelectorBar,
  slogansEnabled = false,
  onToggleSlogans,
  coachEnabled = false,
  onToggleCoach,
  coachScale = 1,
  onChangeCoachScale,
  customSlogansText,
  onChangeCustomSlogansText,
  sharedSlogansCount = 0,
  isCloudAdmin = false,
  authUserEmail,
  isSyncingSlogans = false,
  slogansSyncMessage,
  onSignInForSlogans,
  onSaveSlogansToCloud,
  focusSection = null,
}) => {
  const [newSloganInput, setNewSloganInput] = useState('');
  const slogansSectionRef = useRef<HTMLDivElement | null>(null);
  const quickSloganInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen && focusSection === 'slogans') {
      const timer = setTimeout(() => {
        slogansSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        quickSloganInputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isOpen, focusSection]);

  if (!isOpen) return null;

  const activeSlogansCount = parseSlogansFromText(customSlogansText).length;

  const handleQuickAddSlogan = () => {
    const clean = newSloganInput.trim();
    if (!clean) return;
    const trimmedExisting = customSlogansText.trimEnd();
    const nextText = trimmedExisting.length > 0 ? `${trimmedExisting}\n${clean}` : clean;
    onChangeCustomSlogansText(nextText);
    setNewSloganInput('');
    if (isCloudAdmin && onSaveSlogansToCloud) {
      onSaveSlogansToCloud(nextText);
    }
  };

  const activeThemeMeta = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];

  const handleReset = () => {
    onSelectTheme('orange');
    onSelectMenuStyle('classic');
    onSelectFontFamily('sport_pair');
    onToggleActiveProgramBar(true);
    onToggleDailyHabitsBar(true);
    onToggleDaySelectorBar(true);
    onToggleSlogans?.(true);
    onToggleCoach?.(true);
    onChangeCoachScale?.(1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                ფერები, მენიუ & შრიფტები
                <Sparkles className="w-4 h-4 text-orange-500" />
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                შეარჩიეთ ფერთა გამა, მენიუს სტილი და სასურველი ფონტი (შრიფტი)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Section 1: Live Interactive Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>ლაივ გადახედვა</span>
              <span className="text-[11px] font-medium text-orange-600 dark:text-orange-400">
                {activeThemeMeta.name} • {activeThemeMeta.badge}
              </span>
            </div>

            {/* Mock Header Preview */}
            <div
              className={`rounded-xl p-3 border transition-all duration-300 shadow-sm flex items-center justify-between gap-2 ${
                currentMenuStyle === 'vibrant'
                  ? 'bg-gradient-to-r from-orange-600 to-orange-500 text-white border-orange-600'
                  : currentMenuStyle === 'tinted'
                  ? 'bg-orange-500/15 dark:bg-orange-950/40 border-orange-500/30'
                  : currentMenuStyle === 'dark'
                  ? 'bg-slate-950 border-orange-500/40 text-white ring-1 ring-orange-500/20'
                  : darkMode
                  ? 'bg-slate-900 border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <img
                  src={zhoraAppLogo}
                  alt="G50 fitplan"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover border border-orange-500/40 shadow-sm"
                />
                <span
                  className={`text-xs font-bold tracking-tight ${
                    currentMenuStyle === 'vibrant' ? 'text-white' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  G50{' '}
                  <span
                    className={
                      currentMenuStyle === 'vibrant'
                        ? 'text-white/90 underline decoration-white/40'
                        : 'text-orange-500'
                    }
                  >
                    fitplan
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                    currentMenuStyle === 'vibrant'
                      ? 'bg-white/20 text-white'
                      : 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
                  }`}
                >
                  პროგრამები
                </span>
                <div
                  className={`h-6 px-2 rounded-lg font-bold text-[10px] flex items-center gap-1 shadow-sm ${
                    currentMenuStyle === 'vibrant'
                      ? 'bg-white text-orange-600'
                      : 'bg-orange-600 text-white'
                  }`}
                >
                  დაწყება
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Font Family Selection (NEW) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-orange-500" />
                <span>აპლიკაციის შრიფტი (Font Family)</span>
              </label>
              <span className="text-[11px] text-slate-400">მყისიერი ეფექტი</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FONT_FAMILY_OPTIONS.map((font) => {
                const isSelected = currentFontFamily === font.id;
                return (
                  <button
                    key={font.id}
                    onClick={() => onSelectFontFamily(font.id)}
                    className={`p-3 rounded-2xl border text-left transition-all duration-200 flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/30 dark:bg-orange-950/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate"
                        style={{ fontFamily: font.headingFontFamilyCss || font.fontFamilyCss }}
                      >
                        {font.name}
                      </div>
                      <div
                        className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5"
                        style={{ fontFamily: font.fontFamilyCss }}
                      >
                        {font.tagline}
                      </div>
                      <div
                        className="text-[10px] font-bold text-orange-600 dark:text-orange-400 tabular-nums mt-1 truncate"
                        style={{ fontFamily: font.monoFontFamilyCss || font.fontFamilyCss }}
                      >
                        12x · 00:45 · დაწყება
                      </div>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-orange-600 text-white'
                          : 'border border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Palettes Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-orange-500" />
                <span>ფერთა გამა ({THEME_OPTIONS.length} თემა)</span>
              </label>
              <span className="text-[11px] text-slate-400">მომენტალური ცვლილება</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {THEME_OPTIONS.map((theme) => {
                const isSelected = currentTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    onClick={() => onSelectTheme(theme.id)}
                    className={`relative p-3 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between group ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/30 dark:bg-orange-950/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      {/* Color Preview Swatch */}
                      <div className="relative flex items-center justify-center">
                        <div
                          className="w-7 h-7 rounded-full shadow-sm ring-2 ring-white dark:ring-slate-900 flex items-center justify-center text-white"
                          style={{
                            background: `linear-gradient(135deg, ${theme.primaryHex}, ${theme.accentHex})`,
                          }}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>

                      {/* Small badge */}
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {theme.badge}
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                        {theme.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {theme.tagline}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 4: Menu / Header Design Style */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Layout className="w-3.5 h-3.5 text-orange-500" />
                <span>მენიუს სტილის არჩევა</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MENU_STYLE_OPTIONS.map((style) => {
                const isSelected = currentMenuStyle === style.id;
                return (
                  <button
                    key={style.id}
                    onClick={() => onSelectMenuStyle(style.id)}
                    className={`p-3 rounded-2xl border text-left transition-all duration-200 flex items-start gap-3 ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/30 dark:bg-orange-950/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full mt-0.5 shrink-0 flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-orange-600 text-white'
                          : 'border border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {style.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal mt-0.5">
                        {style.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 5: Bar Visibility Toggles (ზოლების ჩვენება / დამალვა) */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-orange-500" />
                <span>ზოლების ჩვენება / დამალვა</span>
              </label>
              <span className="text-[11px] text-slate-400">მართეთ ეკრანის ზოლები</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${showActiveProgramBar ? 'border-orange-500/50 bg-orange-50/30 dark:bg-orange-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}`}>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  აქტიური პროგრამის ზოლი
                </div>
                <input
                  type="checkbox"
                  checked={showActiveProgramBar}
                  onChange={(e) => onToggleActiveProgramBar(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                />
              </label>

              <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${showDailyHabitsBar ? 'border-orange-500/50 bg-orange-50/30 dark:bg-orange-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}`}>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  დღიური ჩვევების ზოლი
                </div>
                <input
                  type="checkbox"
                  checked={showDailyHabitsBar}
                  onChange={(e) => onToggleDailyHabitsBar(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                />
              </label>

              <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${showDaySelectorBar ? 'border-orange-500/50 bg-orange-50/30 dark:bg-orange-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}`}>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  კვირის დღეების ამორჩევის ზოლი
                </div>
                <input
                  type="checkbox"
                  checked={showDaySelectorBar}
                  onChange={(e) => onToggleDaySelectorBar(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                />
              </label>

              {onToggleSlogans && (
                <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${slogansEnabled ? 'border-orange-500/50 bg-orange-50/30 dark:bg-orange-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}`}>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    სეტზე გამახნევებელი სლოგანები
                  </div>
                  <input
                    type="checkbox"
                    checked={slogansEnabled}
                    onChange={(e) => onToggleSlogans(e.target.checked)}
                    className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                  />
                </label>
              )}

              {onToggleCoach && (
                <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${coachEnabled ? 'border-orange-500/50 bg-orange-50/30 dark:bg-orange-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}`}>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    ანიმაციური მწვრთნელი — ჟორა
                  </div>
                  <input
                    type="checkbox"
                    checked={coachEnabled}
                    onChange={(e) => onToggleCoach(e.target.checked)}
                    className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                  />
                </label>
              )}
            </div>

            {coachEnabled && onChangeCoachScale && (
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Scaling className="w-3.5 h-3.5 text-orange-500" />
                    <span>ანიმაციის ზომა (ჟორა)</span>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400">
                    {Math.round(coachScale * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {COACH_SIZE_OPTIONS.map((opt) => {
                    const isSelected = Math.abs(coachScale - opt.scale) < 0.06;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeCoachScale(opt.scale)}
                        className={`py-2 px-1 rounded-xl border text-center transition-all ${
                          isSelected
                            ? 'border-orange-500 bg-orange-600 text-white shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-orange-400/60'
                        }`}
                      >
                        <div className="text-xs font-black leading-none">{opt.shortLabel}</div>
                        <div className={`text-[9px] mt-1 leading-none ${isSelected ? 'text-orange-100' : 'text-slate-400'}`}>
                          {opt.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeCoachScale(clampCoachScale(coachScale - 0.1))}
                    disabled={coachScale <= 0.55}
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label="დაპატარავება"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0.55}
                    max={1.85}
                    step={0.05}
                    value={coachScale}
                    onChange={(e) => onChangeCoachScale(clampCoachScale(parseFloat(e.target.value)))}
                    className="flex-1 accent-orange-600 cursor-pointer"
                    aria-label="ანიმაციის ზომის სლაიდერი"
                  />
                  <button
                    type="button"
                    onClick={() => onChangeCoachScale(clampCoachScale(coachScale + 0.1))}
                    disabled={coachScale >= 1.85}
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label="გადიდება"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 6: Custom Motivational Slogans Editor + Friend Cloud Sync */}
          <div
            ref={slogansSectionRef}
            className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="quick-slogan-input"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-orange-500" />
                <span>ჩემი გამახნევებელი სლოგანები</span>
              </label>
              <div className="flex items-center gap-2">
                {onToggleSlogans && (
                  <button
                    type="button"
                    onClick={() => onToggleSlogans(!slogansEnabled)}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
                      slogansEnabled
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {slogansEnabled ? 'ჩართულია ✓' : 'გამორთულია'}
                  </button>
                )}
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                    activeSlogansCount > 0 || sharedSlogansCount > 0
                      ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {isCloudAdmin
                    ? `${activeSlogansCount} სლოგანი`
                    : sharedSlogansCount > 0
                    ? `${sharedSlogansCount} საერთო · ${activeSlogansCount} პირადი`
                    : `${activeSlogansCount} სლოგანი`}
                </span>
              </div>
            </div>

            {/* Friend Cloud Sync Card */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Cloud className={`w-3.5 h-3.5 shrink-0 ${isCloudAdmin ? 'text-emerald-500' : 'text-orange-500'}`} />
                  <span>
                    {isCloudAdmin
                      ? 'მეგობრებთან სინქრონიზაცია ჩართულია'
                      : 'გამოჩნდეს მეგობრებთანაც'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {isCloudAdmin
                    ? `ავტორიზებული (${authUserEmail}) — თქვენს მიერ დამატებული სლოგანები ყველა მეგობართან ავტომატურად გამოჩნდება.`
                    : authUserEmail
                    ? `მეგობრების საერთო სიიდან ჩატვირთულია ${sharedSlogansCount} სლოგანი.`
                    : 'შედით თქვენი Google ანგარიშით, რათა აქ ჩაწერილი სლოგანები საერთო ბაზაში შეინახოს და მეგობრებთანაც გამოჩნდეს.'}
                </p>
              </div>

              {isCloudAdmin ? (
                onSaveSlogansToCloud && (
                  <button
                    type="button"
                    disabled={isSyncingSlogans}
                    onClick={() => onSaveSlogansToCloud()}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>{isSyncingSlogans ? 'ინახება...' : 'მეგობრებისთვის განახლება'}</span>
                  </button>
                )
              ) : (
                onSignInForSlogans && (
                  <button
                    type="button"
                    onClick={onSignInForSlogans}
                    className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shrink-0 flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Google-ით შესვლა</span>
                  </button>
                )
              )}
            </div>

            {slogansSyncMessage && (
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 px-1">
                {slogansSyncMessage}
              </div>
            )}

            {/* Quick Periodic Single-Slogan Add Row */}
            <div className="flex items-center gap-2">
              <input
                ref={quickSloganInputRef}
                id="quick-slogan-input"
                type="text"
                value={newSloganInput}
                onChange={(e) => setNewSloganInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickAddSlogan();
                  }
                }}
                maxLength={200}
                placeholder="ჩაწერე ახალი სლოგანი (მაგ: დღეს რეკორდი იდება! 🔥)"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
              />
              <button
                type="button"
                onClick={handleQuickAddSlogan}
                disabled={!newSloganInput.trim() || isSyncingSlogans}
                className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 shrink-0 shadow-sm active:scale-95 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>დამატება</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              სრული სია — <strong>ყოველი ახალი ხაზი</strong> ცალკე სლოგანია (შეგიძლიათ პირდაპირ აქაც ჩაამატოთ ან წაშალოთ):
            </p>

            <textarea
              id="custom-slogans-textarea"
              value={customSlogansText}
              onChange={(e) => onChangeCustomSlogansText(e.target.value)}
              rows={5}
              placeholder={'ჩაწერეთ თითო სლოგანი ახალ ხაზზე...\nმაგალითად:\nყოჩაღ!\nნადირი ხარ!\nარ დანებდე!'}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 resize-y leading-relaxed"
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="sticky bottom-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            onClick={handleReset}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5"
            title="ნაგულისხმევ პარამეტრებზე დაბრუნება"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ნაგულისხმევი</span>
          </button>

          <button
            onClick={() => {
              if (isCloudAdmin && onSaveSlogansToCloud) {
                onSaveSlogansToCloud();
              }
              onClose();
            }}
            className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-orange-600/30 active:scale-95 transition-all"
          >
            შენახვა & მზადაა
          </button>
        </div>
      </div>
    </div>
  );
};
