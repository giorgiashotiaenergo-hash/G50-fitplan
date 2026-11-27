import React, { useRef, useState } from 'react';
import {
  X,
  MessageSquare,
  SlidersHorizontal,
  RotateCcw,
  Upload,
  Trash2,
  Minus,
  Plus,
  Sparkles,
  UserCheck,
  Dumbbell,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  COACH_BG_COLOR_PALETTE,
  COACH_BG_OPTIONS,
  COACH_FRAME_COLOR_PALETTE,
  COACH_FRAME_OPTIONS,
  COACH_RING_OPTIONS,
  COACH_SIZE_OPTIONS,
  CoachAssistantId,
  CoachBgStyleId,
  CoachFrameShapeId,
  CoachRingStyleId,
  clampCoachScale,
  getCoachAssistantDisplayName,
  getCoachAssistantOption,
  getCoachFrameOption,
} from '../types/theme';
import { ZhoraAvatarBadge } from './AnimatedCoach';
import { processUploadedImageFile } from '../utils/imageUpload';
import {
  getVisibleCoachAssistants,
  resolveAccessibleAssistantId,
  verifyAssistantUnlockPassword,
} from '../utils/assistantAccess';

interface CoachMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAIAssistant: () => void;
  onOpenFullSettings: () => void;
  assistantId: CoachAssistantId;
  onChangeAssistantId: (id: CoachAssistantId) => void;
  secretAssistantsUnlocked?: boolean;
  onUnlockSecretAssistants?: () => void;
  onLockSecretAssistants?: () => void;
  assistantNames?: Partial<Record<CoachAssistantId, string>>;
  onChangeAssistantName?: (id: CoachAssistantId, name: string) => void;
  customAssistantName: string;
  onChangeCustomAssistantName: (name: string) => void;
  customAvatarImage?: string;
  onChangeCustomAvatarImage: (img?: string) => void;
  onDeleteCustomAssistant?: () => void;
  coachScale: number;
  onChangeCoachScale: (scale: number) => void;
  coachFrameShape?: CoachFrameShapeId;
  onChangeCoachFrameShape?: (shape: CoachFrameShapeId) => void;
  coachRingStyle: CoachRingStyleId;
  onChangeCoachRingStyle: (style: CoachRingStyleId) => void;
  coachRingColor?: string;
  onChangeCoachRingColor?: (color?: string) => void;
  coachBgStyle: CoachBgStyleId;
  onChangeCoachBgStyle: (style: CoachBgStyleId) => void;
  coachBgColor?: string;
  onChangeCoachBgColor?: (color?: string) => void;
  coachBgImage?: string;
  onChangeCoachBgImage: (img?: string) => void;
  slogansEnabled: boolean;
  onToggleSlogans: (enabled: boolean) => void;
  idleWorkoutEnabled: boolean;
  onToggleIdleWorkout: (enabled: boolean) => void;
  hasCustomPosition: boolean;
  onResetPosition: () => void;
  onDisableCoach: () => void;
}

function resizeImageFileToSquareDataUrl(file: File, maxDim = 420): Promise<string> {
  return processUploadedImageFile(file, {
    maxDimension: maxDim,
    quality: 0.88,
    squareCrop: true,
  });
}

export const CoachMenuModal: React.FC<CoachMenuModalProps> = ({
  isOpen,
  onClose,
  onOpenAIAssistant,
  onOpenFullSettings,
  assistantId,
  onChangeAssistantId,
  secretAssistantsUnlocked = false,
  onUnlockSecretAssistants,
  onLockSecretAssistants,
  assistantNames,
  onChangeAssistantName,
  customAssistantName,
  onChangeCustomAssistantName,
  customAvatarImage,
  onChangeCustomAvatarImage,
  onDeleteCustomAssistant,
  coachScale,
  onChangeCoachScale,
  coachFrameShape = 'circle',
  onChangeCoachFrameShape,
  coachRingStyle,
  onChangeCoachRingStyle,
  coachRingColor,
  onChangeCoachRingColor,
  coachBgStyle,
  onChangeCoachBgStyle,
  coachBgColor,
  onChangeCoachBgColor,
  coachBgImage,
  onChangeCoachBgImage,
  slogansEnabled,
  onToggleSlogans,
  idleWorkoutEnabled,
  onToggleIdleWorkout,
  hasCustomPosition,
  onResetPosition,
  onDisableCoach,
}) => {
  const customAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const bgPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [unlockPassInput, setUnlockPassInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);

  if (!isOpen) return null;

  const effectiveAssistantId = resolveAccessibleAssistantId(
    assistantId,
    secretAssistantsUnlocked
  );
  const visibleAssistants = getVisibleCoachAssistants(secretAssistantsUnlocked);
  const activeOption = getCoachAssistantOption(effectiveAssistantId);
  const hasCustomConfigured = Boolean(
    assistantNames?.custom?.trim() || customAssistantName.trim() || customAvatarImage
  );
  const displayName = getCoachAssistantDisplayName(
    effectiveAssistantId,
    assistantNames,
    customAssistantName
  );
  const activeNameInputValue =
    effectiveAssistantId === 'custom'
      ? assistantNames?.custom ?? customAssistantName
      : assistantNames?.[effectiveAssistantId] ?? '';

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyAssistantUnlockPassword(unlockPassInput);
    if (ok) {
      setUnlockPassInput('');
      setUnlockError(null);
      onUnlockSecretAssistants?.();
    } else {
      setUnlockError('პაროლი არასწორია');
    }
  };

  const handleUploadCustomAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToSquareDataUrl(file, 420);
      onChangeCustomAvatarImage(dataUrl);
      onChangeAssistantId('custom');
    } catch (err) {
      console.error('Failed to process avatar image:', err);
    }
  };

  const handleUploadBgPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToSquareDataUrl(file, 480);
      onChangeCoachBgColor?.(undefined);
      onChangeCoachBgImage(dataUrl);
    } catch (err) {
      console.error('Failed to process backdrop image:', err);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-5 pt-2.5 sm:pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ZhoraAvatarBadge
              size="lg"
              mood="cheer"
              isSpeaking={true}
              frameShape={coachFrameShape}
              ringStyle={coachRingStyle}
              ringColor={coachRingColor}
              bgStyle={coachBgStyle}
              bgColor={coachBgColor}
              bgImage={coachBgImage}
              assistantId={effectiveAssistantId}
              assistantNames={assistantNames}
              customAssistantName={customAssistantName}
              customAvatarImage={customAvatarImage}
            />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {displayName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {activeOption.role}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          {/* Primary Actions: Open AI Chat & Delete Assistant */}
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAIAssistant();
              }}
              className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-600/25 active:scale-[0.99] transition-all"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span className="truncate">{displayName} AI — საუბარი</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onDisableCoach();
                onClose();
              }}
              title="ასისტენტის წაშლა ეკრანიდან"
              className="min-h-[48px] px-3.5 py-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-black text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>წაშლა</span>
            </button>
          </div>

          {/* 1. Switch Assistant Persona */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-orange-500" />
                <span>ასისტენტის შეცვლა</span>
              </h4>
              {secretAssistantsUnlocked ? (
                <button
                  type="button"
                  onClick={() => onLockSecretAssistants?.()}
                  className="text-[11px] font-bold text-slate-500 hover:text-orange-500 flex items-center gap-1"
                  title="დამატებითი ასისტენტების დაბლოკვა და დამალვა"
                >
                  <Lock className="w-3 h-3" />
                  <span>დამალვა</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ჟორა ან საკუთარი
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {visibleAssistants.map((opt) => {
                const selected = effectiveAssistantId === opt.id;
                const label = getCoachAssistantDisplayName(
                  opt.id,
                  assistantNames,
                  customAssistantName
                );
                const showCardDelete = opt.id === 'custom' && hasCustomConfigured;
                return (
                  <div
                    key={opt.id}
                    className={`min-h-[60px] p-2 rounded-2xl border flex items-center gap-1.5 transition-all ${
                      selected
                        ? 'border-orange-500 bg-orange-500/10 dark:bg-orange-950/35 ring-1 ring-orange-500/35'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-orange-400/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onChangeAssistantId(opt.id)}
                      className="flex-1 min-w-0 text-left flex items-center gap-2"
                    >
                      <ZhoraAvatarBadge
                        size="sm"
                        assistantId={opt.id}
                        assistantNames={assistantNames}
                        customAssistantName={customAssistantName}
                        customAvatarImage={customAvatarImage}
                        frameShape={coachFrameShape}
                        ringStyle={coachRingStyle}
                        ringColor={coachRingColor}
                        bgStyle={coachBgStyle}
                        bgColor={coachBgColor}
                        bgImage={coachBgImage}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {label}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {opt.role}
                        </div>
                      </div>
                    </button>

                    {showCardDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onDeleteCustomAssistant) {
                            onDeleteCustomAssistant();
                          } else {
                            onChangeCustomAvatarImage(undefined);
                            onChangeCustomAssistantName('');
                            onChangeAssistantName?.('custom', '');
                            onChangeAssistantId('zhora');
                          }
                        }}
                        title="საკუთარი ასისტენტის წაშლა"
                        aria-label="საკუთარი ასისტენტის წაშლა"
                        className="w-8 h-8 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!secretAssistantsUnlocked && (
              <form
                onSubmit={handleUnlockSubmit}
                className="p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-orange-500" />
                    <span>დამატებითი ასისტენტები (დაბლოკილია)</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={unlockPassInput}
                    onChange={(e) => {
                      setUnlockPassInput(e.target.value);
                      if (unlockError) setUnlockError(null);
                    }}
                    placeholder="შეიყვანეთ პაროლი..."
                    autoComplete="off"
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black flex items-center gap-1.5 shrink-0"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>გახსნა</span>
                  </button>
                </div>
                {unlockError && (
                  <p className="text-[11px] font-bold text-rose-500">{unlockError}</p>
                )}
              </form>
            )}

            {/* Active Assistant Rename + Custom Photo Upload */}
            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  სახელის შეცვლა ({activeOption.name})
                </label>
                {activeNameInputValue.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeAssistantName?.(effectiveAssistantId, '');
                      if (effectiveAssistantId === 'custom') onChangeCustomAssistantName('');
                    }}
                    className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ნაგულისხმევი</span>
                  </button>
                )}
              </div>

              <input
                type="text"
                value={activeNameInputValue}
                onChange={(e) => {
                  const val = e.target.value;
                  onChangeAssistantName?.(effectiveAssistantId, val);
                  if (effectiveAssistantId === 'custom') {
                    onChangeCustomAssistantName(val);
                  }
                }}
                placeholder={`სახელი (ნაგულისხმევი: ${activeOption.name})`}
                maxLength={28}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
              />

              {effectiveAssistantId === 'custom' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => customAvatarInputRef.current?.click()}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-400 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-orange-500" />
                    <span>{customAvatarImage ? 'ფოტოს შეცვლა' : 'ფოტოს ატვირთვა (ავტო-ანიმაცია)'}</span>
                  </button>

                  {hasCustomConfigured && (
                    <button
                      type="button"
                      onClick={() => {
                        if (onDeleteCustomAssistant) {
                          onDeleteCustomAssistant();
                        } else {
                          onChangeCustomAvatarImage(undefined);
                          onChangeCustomAssistantName('');
                          onChangeAssistantName?.('custom', '');
                          onChangeAssistantId('zhora');
                        }
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ასისტენტის წაშლა</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 2. Size Scale */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                ასისტენტის ზომა
              </h4>
              <span className="font-mono text-xs font-bold tabular-nums text-orange-600 dark:text-orange-400">
                {Math.round(coachScale * 100)}% · {Math.round(78 * coachScale)}px
              </span>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {COACH_SIZE_OPTIONS.map((opt) => {
                const selected = Math.abs(coachScale - opt.scale) < 0.08;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeCoachScale(opt.scale)}
                    className={`min-h-[44px] rounded-xl border text-center transition-all ${
                      selected
                        ? 'border-orange-500 bg-orange-600 text-white shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 hover:border-orange-400'
                    }`}
                  >
                    <span className="text-xs font-black">{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={coachScale <= 0.55}
                onClick={() => onChangeCoachScale(clampCoachScale(coachScale - 0.15))}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40"
                aria-label="დაპატარავება"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={0.55}
                max={2.5}
                step={0.05}
                value={coachScale}
                onChange={(e) => onChangeCoachScale(clampCoachScale(parseFloat(e.target.value)))}
                className="flex-1 accent-orange-600 cursor-pointer"
                aria-label="ზომის სლაიდერი"
              />
              <button
                type="button"
                disabled={coachScale >= 2.5}
                onClick={() => onChangeCoachScale(clampCoachScale(coachScale + 0.15))}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40"
                aria-label="გადიდება"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* 3. Frame Shape */}
          {onChangeCoachFrameShape && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  ჩარჩოს ფორმა
                </h4>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {getCoachFrameOption(coachFrameShape).name}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {COACH_FRAME_OPTIONS.map((shape) => {
                  const selected = coachFrameShape === shape.id;
                  return (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() => onChangeCoachFrameShape(shape.id)}
                      title={shape.name}
                      aria-label={shape.name}
                      className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center p-1 transition-all ${
                        selected
                          ? 'border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/40'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 block border-2 ${
                          selected
                            ? 'border-orange-500 bg-orange-500/20'
                            : 'border-slate-400 dark:border-slate-500 bg-slate-200/40 dark:bg-slate-800/60'
                        }`}
                        style={{
                          borderRadius: shape.outerRadiusCss,
                          clipPath: shape.clipPathCss,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4. Frame & Backdrop Styles + Color Palettes */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  ჩარჩოს ფერი & პალიტრა
                </h4>
                {coachRingColor && (
                  <button
                    type="button"
                    onClick={() => onChangeCoachRingColor?.(undefined)}
                    className="text-[11px] font-bold text-slate-400 hover:text-orange-500"
                  >
                    სტილზე დაბრუნება
                  </button>
                )}
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-3 gap-1.5">
                {COACH_RING_OPTIONS.map((ring) => {
                  const selected = !coachRingColor && coachRingStyle === ring.id;
                  return (
                    <button
                      key={ring.id}
                      type="button"
                      onClick={() => {
                        onChangeCoachRingColor?.(undefined);
                        onChangeCoachRingStyle(ring.id);
                      }}
                      title={ring.name}
                      aria-label={ring.name}
                      className={`min-h-[40px] rounded-xl border flex items-center justify-center transition-all ${
                        selected
                          ? 'border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/40'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full p-[2.5px] block"
                        style={{ background: ring.speakingGradient }}
                      >
                        <span className="w-full h-full rounded-full block bg-slate-900" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Frame Color Swatches + Custom Color Input */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {COACH_FRAME_COLOR_PALETTE.map((c) => {
                  const active = coachRingColor?.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => onChangeCoachRingColor?.(c.hex)}
                      title={c.name}
                      aria-label={c.name}
                      className={`w-6 h-6 rounded-full border transition-transform ${
                        active
                          ? 'scale-110 ring-2 ring-orange-500 border-white'
                          : 'border-slate-300 dark:border-slate-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
                <label
                  title="საკუთარი ფერის არჩევა"
                  className="w-6 h-6 rounded-full border border-dashed border-slate-400 dark:border-slate-500 overflow-hidden cursor-pointer relative flex items-center justify-center text-[10px] font-black text-slate-600 dark:text-slate-300"
                  style={coachRingColor ? { backgroundColor: coachRingColor } : undefined}
                >
                  <input
                    type="color"
                    value={coachRingColor || '#f97316'}
                    onChange={(e) => onChangeCoachRingColor?.(e.target.value)}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    aria-label="ჩარჩოს ფერის პალიტრა"
                  />
                  {!coachRingColor && '+'}
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  ჩარჩოს ფონი & პალიტრა
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => bgPhotoInputRef.current?.click()}
                    className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>ფოტო</span>
                  </button>
                  {(coachBgImage || coachBgColor) && (
                    <button
                      type="button"
                      onClick={() => {
                        onChangeCoachBgImage(undefined);
                        onChangeCoachBgColor?.(undefined);
                      }}
                      className="text-[11px] font-bold text-rose-500 hover:underline"
                    >
                      წაშლა
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-3 gap-1.5">
                {COACH_BG_OPTIONS.map((bg) => {
                  const selected = !coachBgImage && !coachBgColor && coachBgStyle === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        onChangeCoachBgImage(undefined);
                        onChangeCoachBgColor?.(undefined);
                        onChangeCoachBgStyle(bg.id);
                      }}
                      title={bg.name}
                      aria-label={bg.name}
                      className={`min-h-[40px] rounded-xl border flex items-center justify-center transition-all ${
                        selected
                          ? 'border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/40'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-slate-300/60 dark:border-slate-700 block"
                        style={{ background: bg.previewCss }}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Compact Background Color Swatches + Custom Color Input */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {COACH_BG_COLOR_PALETTE.map((c) => {
                  const active =
                    !coachBgImage && coachBgColor?.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        onChangeCoachBgImage(undefined);
                        onChangeCoachBgColor?.(c.hex);
                      }}
                      title={c.name}
                      aria-label={c.name}
                      className={`w-6 h-6 rounded-full border transition-transform ${
                        active
                          ? 'scale-110 ring-2 ring-orange-500 border-white'
                          : 'border-slate-300 dark:border-slate-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
                <label
                  title="საკუთარი ფონის ფერი"
                  className="w-6 h-6 rounded-full border border-dashed border-slate-400 dark:border-slate-500 overflow-hidden cursor-pointer relative flex items-center justify-center text-[10px] font-black text-slate-600 dark:text-slate-300"
                  style={!coachBgImage && coachBgColor ? { backgroundColor: coachBgColor } : undefined}
                >
                  <input
                    type="color"
                    value={coachBgColor || '#0f172a'}
                    onChange={(e) => {
                      onChangeCoachBgImage(undefined);
                      onChangeCoachBgColor?.(e.target.value);
                    }}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    aria-label="ფონის ფერის პალიტრა"
                  />
                  {!coachBgColor && '+'}
                </label>
              </div>
            </div>
          </section>

          {/* 4. Quick Behavior Toggles */}
          <section className="space-y-2">
            <label className="min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    გამახნევებელი სლოგანები
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    სეტის მონიშვნისას მოტივაციური ფრაზები
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={slogansEnabled}
                onChange={(e) => onToggleSlogans(e.target.checked)}
                className="w-4 h-4 accent-orange-600 rounded shrink-0"
              />
            </label>

            <label className="min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2.5 min-w-0">
                <Dumbbell className="w-4 h-4 text-orange-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    თავისუფალ დროს ვარჯიში
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    პაუზის დროს მშვიდი ჰანტელით მოძრაობა
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={idleWorkoutEnabled}
                onChange={(e) => onToggleIdleWorkout(e.target.checked)}
                className="w-4 h-4 accent-orange-600 rounded shrink-0"
              />
            </label>
          </section>

          {/* 5. Footer Utility & Disable Actions */}
          <section className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullSettings();
              }}
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-orange-400 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span>სრული პარამეტრები</span>
            </button>

            {hasCustomPosition && (
              <button
                type="button"
                onClick={onResetPosition}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-orange-400 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span>პოზიცია</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onDisableCoach();
                onClose();
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>ასისტენტის წაშლა</span>
            </button>
          </section>
        </div>

        <input
          ref={customAvatarInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadCustomAvatar}
          className="hidden"
        />
        <input
          ref={bgPhotoInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadBgPhoto}
          className="hidden"
        />
      </div>
    </div>
  );
};
