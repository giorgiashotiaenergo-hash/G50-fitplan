import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  X,
  Edit3,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useBackHandler } from '../utils/backNavigation';

export interface WheelOption {
  value: string;
  label: string;
}

interface WheelSelectProps {
  value: string;
  options: WheelOption[];
  onChange: (value: string) => void;
  title?: string;
  modalTitle?: string;
  triggerLabel?: string;
  triggerClassName?: string;
  fallbackFocusValue?: string;
  disabled?: boolean;
  unit?: string;
  allowDecimal?: boolean;
}

const WHOLE_STEP_PX = 22; // 1 unit per tick -> 110px per 5 units
const DECIMAL_STEP_PX = 14;

function isNumericToken(str: string): boolean {
  return /^-?\d+(?:\.\d+)?$/.test(str.trim());
}

function formatNumberClean(num: number, allowDecimal: boolean): string {
  if (!Number.isFinite(num)) return '';
  if (!allowDecimal) return String(Math.round(num));
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export const WheelSelect: React.FC<WheelSelectProps> = ({
  value,
  options,
  onChange,
  title,
  modalTitle = 'აირჩიეთ მნიშვნელობა',
  triggerLabel,
  triggerClassName = '',
  fallbackFocusValue,
  disabled = false,
  unit,
  allowDecimal,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  useBackHandler(isOpen, () => {
    setIsOpen(false);
    return true;
  });

  // Detect pure numeric mode (require both value & label numeric so index-mapped file lists stay list mode)
  const nonEmptyOptions = useMemo(
    () => options.filter((opt) => opt.value !== ''),
    [options]
  );

  const isNumericMode = useMemo(
    () =>
      nonEmptyOptions.length >= 4 &&
      nonEmptyOptions.every(
        (opt) => isNumericToken(opt.value) && isNumericToken(opt.label)
      ),
    [nonEmptyOptions]
  );

  const resolvedUnit = useMemo(() => {
    if (unit !== undefined) return unit;
    const lowerTitle = modalTitle.toLowerCase();
    if (lowerTitle.includes('წონა') || triggerLabel?.includes('კგ')) return 'კგ';
    if (lowerTitle.includes('გამეორება') || triggerLabel?.startsWith('×')) return 'გამ.';
    return '';
  }, [unit, modalTitle, triggerLabel]);

  const resolvedAllowDecimal = useMemo(() => {
    if (allowDecimal !== undefined) return allowDecimal;
    return false;
  }, [allowDecimal]);

  const emptyOption = useMemo(
    () => options.find((opt) => opt.value === ''),
    [options]
  );

  const numericBounds = useMemo(() => {
    if (!isNumericMode) {
      return { min: 0, max: 100, step: 1, majorEvery: 5, midEvery: 1 };
    }
    const nums = nonEmptyOptions
      .map((o) => parseFloat(o.value))
      .filter((n) => !Number.isNaN(n));
    const optMin = nums.length > 0 ? Math.min(...nums) : 0;
    const optMax = nums.length > 0 ? Math.max(...nums) : 100;
    const currentParsed =
      value !== '' && isNumericToken(value) ? parseFloat(value) : NaN;
    const maxWithCurrent = !Number.isNaN(currentParsed)
      ? Math.max(optMax, Math.ceil(currentParsed / 10) * 10 + 10)
      : optMax;
    const minWithCurrent = !Number.isNaN(currentParsed)
      ? Math.min(optMin, Math.floor(currentParsed))
      : optMin;

    const step = resolvedAllowDecimal ? 0.5 : 1;
    const majorEvery = resolvedAllowDecimal ? 5 : 5;
    const midEvery = 1;

    return {
      min: Math.max(0, minWithCurrent),
      max: maxWithCurrent,
      step,
      majorEvery,
      midEvery,
    };
  }, [isNumericMode, nonEmptyOptions, value, resolvedAllowDecimal]);

  const stepPx = resolvedAllowDecimal ? DECIMAL_STEP_PX : WHOLE_STEP_PX;

  const initialNumericValue = useMemo(() => {
    if (!isNumericMode) return 0;
    if (value !== '' && isNumericToken(value)) {
      return parseFloat(value);
    }
    if (fallbackFocusValue && isNumericToken(fallbackFocusValue)) {
      return parseFloat(fallbackFocusValue);
    }
    if (nonEmptyOptions.length > 0) {
      return parseFloat(nonEmptyOptions[0].value) || 0;
    }
    return 0;
  }, [isNumericMode, value, fallbackFocusValue, nonEmptyOptions]);

  // Micrometer state
  const [draftNumber, setDraftNumber] = useState<number>(initialNumericValue);
  const [sessionMax, setSessionMax] = useState<number>(numericBounds.max);
  const [isManualEditing, setIsManualEditing] = useState(false);
  const [manualText, setManualText] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [viewportHalfWidth, setViewportHalfWidth] = useState(160);

  const rulerRef = useRef<HTMLDivElement | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const scrollSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingScrollRef = useRef<{ val: number; smooth: boolean } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startScrollLeft: number;
    didDrag: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const effectiveMax = isNumericMode ? Math.max(numericBounds.max, sessionMax) : 100;

  const totalSteps = useMemo(() => {
    if (!isNumericMode) return 0;
    return Math.max(
      1,
      Math.round((effectiveMax - numericBounds.min) / numericBounds.step)
    );
  }, [isNumericMode, effectiveMax, numericBounds.min, numericBounds.step]);

  const ticks = useMemo(() => {
    if (!isNumericMode) return [];
    const list: { index: number; val: number; isMajor: boolean; isMid: boolean }[] = [];
    for (let i = 0; i <= totalSteps; i++) {
      const rawVal = numericBounds.min + i * numericBounds.step;
      const val = Math.round(rawVal * 100) / 100;
      const isWhole = Math.abs(val - Math.round(val)) < 0.001;
      const isMajor =
        isWhole && Math.round(val) % numericBounds.majorEvery === 0;
      const isMid = isWhole && !isMajor;
      list.push({ index: i, val, isMajor, isMid });
    }
    return list;
  }, [isNumericMode, totalSteps, numericBounds]);

  const valueToScrollLeft = useCallback(
    (num: number) => {
      const clamped = Math.max(numericBounds.min, Math.min(effectiveMax, num));
      const idx = (clamped - numericBounds.min) / numericBounds.step;
      return idx * stepPx;
    },
    [numericBounds.min, numericBounds.step, effectiveMax, stepPx]
  );

  const scrollToValue = useCallback(
    (num: number, smooth: boolean) => {
      const el = rulerRef.current;
      if (!el) return;
      const targetLeft = valueToScrollLeft(num);
      isProgrammaticScrollRef.current = true;
      el.scrollTo({
        left: targetLeft,
        behavior: smooth ? 'smooth' : 'auto',
      });
      window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, smooth ? 240 : 40);
    },
    [valueToScrollLeft]
  );

  // Measure horizontal ruler viewport half-width for pixel-perfect center alignment
  useLayoutEffect(() => {
    if (!isOpen || !isNumericMode) return;
    const el = rulerRef.current;
    if (!el) return;

    const updateHalf = () => {
      if (el.clientWidth > 0) {
        setViewportHalfWidth(Math.floor(el.clientWidth / 2));
      }
    };
    updateHalf();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateHalf);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [isOpen, isNumericMode]);

  // Initialize state cleanly ONLY when modal opens
  useLayoutEffect(() => {
    if (!isOpen) return;
    setIsManualEditing(false);
    setManualError(null);
    setHasInteracted(false);

    if (isNumericMode) {
      const startMax = Math.max(
        numericBounds.max,
        Math.ceil(initialNumericValue / 10) * 10 + 10
      );
      setSessionMax(startMax);
      setDraftNumber(initialNumericValue);
      setManualText(formatNumberClean(initialNumericValue, resolvedAllowDecimal));
      pendingScrollRef.current = { val: initialNumericValue, smooth: false };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Execute deferred ruler scroll after ticks/effectiveMax update
  useLayoutEffect(() => {
    if (!isOpen || !isNumericMode || !pendingScrollRef.current) return;
    const { val, smooth } = pendingScrollRef.current;
    pendingScrollRef.current = null;
    scrollToValue(val, smooth);
  }, [isOpen, isNumericMode, effectiveMax, viewportHalfWidth, scrollToValue]);

  useEffect(() => {
    return () => {
      if (scrollSettleTimerRef.current) clearTimeout(scrollSettleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isManualEditing) {
      requestAnimationFrame(() => {
        manualInputRef.current?.focus();
        manualInputRef.current?.select();
      });
    }
  }, [isManualEditing]);

  const applyNumericValue = useCallback(
    (nextVal: number, smooth = true) => {
      const clamped = Math.max(numericBounds.min, Math.min(999, nextVal));
      const normalized = resolvedAllowDecimal
        ? Math.round(clamped * 100) / 100
        : Math.round(clamped);

      if (normalized > effectiveMax - 5) {
        setSessionMax(Math.min(999, Math.ceil(normalized / 10) * 10 + 10));
        pendingScrollRef.current = { val: normalized, smooth };
      } else {
        requestAnimationFrame(() => {
          scrollToValue(normalized, smooth);
        });
      }

      setDraftNumber(normalized);
      setManualText(formatNumberClean(normalized, resolvedAllowDecimal));
      setHasInteracted(true);
    },
    [numericBounds.min, resolvedAllowDecimal, effectiveMax, scrollToValue]
  );

  const handleRulerScroll = () => {
    const el = rulerRef.current;
    if (!el || isProgrammaticScrollRef.current) return;

    const rawIdx = el.scrollLeft / stepPx;
    const snappedIdx = Math.max(0, Math.min(totalSteps, Math.round(rawIdx)));
    const nextVal =
      Math.round((numericBounds.min + snappedIdx * numericBounds.step) * 100) /
      100;

    setDraftNumber(nextVal);
    setManualText(formatNumberClean(nextVal, resolvedAllowDecimal));
    setHasInteracted(true);

    if (scrollSettleTimerRef.current) clearTimeout(scrollSettleTimerRef.current);
    if (!dragRef.current.active) {
      scrollSettleTimerRef.current = setTimeout(() => {
        const targetLeft = snappedIdx * stepPx;
        if (Math.abs(el.scrollLeft - targetLeft) > 1) {
          isProgrammaticScrollRef.current = true;
          el.scrollTo({ left: targetLeft, behavior: 'smooth' });
          window.setTimeout(() => {
            isProgrammaticScrollRef.current = false;
          }, 180);
        }
      }, 95);
    }
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = rulerRef.current;
    if (!el) return;
    if (scrollSettleTimerRef.current) clearTimeout(scrollSettleTimerRef.current);
    el.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || e.pointerType !== 'mouse') return;
    const el = rulerRef.current;
    if (!el) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 3) dragRef.current.didDrag = true;
    el.scrollLeft = dragRef.current.startScrollLeft - dx;
  };

  const handleRulerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || e.pointerType !== 'mouse') return;
    const el = rulerRef.current;
    if (el && dragRef.current.pointerId !== null) {
      try {
        el.releasePointerCapture(dragRef.current.pointerId);
      } catch {
        // Ignore if already released
      }
    }
    const didDrag = dragRef.current.didDrag;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;

    if (el && didDrag) {
      const snappedIdx = Math.max(
        0,
        Math.min(totalSteps, Math.round(el.scrollLeft / stepPx))
      );
      const nextVal =
        Math.round((numericBounds.min + snappedIdx * numericBounds.step) * 100) /
        100;
      applyNumericValue(nextVal, true);
    }
  };

  const handleRulerWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = rulerRef.current;
    if (!el) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta !== 0) {
      e.preventDefault();
      el.scrollLeft += delta;
    }
  };

  const parseManualInput = (): number | null => {
    const normalized = manualText.trim().replace(',', '.');
    if (normalized === '') return null;
    const parsed = resolvedAllowDecimal
      ? parseFloat(normalized)
      : parseInt(normalized, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 999) {
      return null;
    }
    return resolvedAllowDecimal ? Math.round(parsed * 100) / 100 : parsed;
  };

  const handleManualConfirmAndKeepOpen = () => {
    const parsed = parseManualInput();
    if (parsed === null) {
      setManualError(
        resolvedAllowDecimal
          ? 'შეიყვანეთ სწორი რიცხვი (0 - 999)'
          : 'შეიყვანეთ მთელი რიცხვი (0 - 999)'
      );
      return;
    }
    setManualError(null);
    setIsManualEditing(false);
    applyNumericValue(parsed, true);
  };

  const handleCommitAndClose = () => {
    if (!isNumericMode) {
      setIsOpen(false);
      return;
    }
    if (isManualEditing) {
      const parsed = parseManualInput();
      if (parsed === null) {
        setManualError(
          resolvedAllowDecimal
            ? 'შეიყვანეთ სწორი რიცხვი (0 - 999)'
            : 'შეიყვანეთ მთელი რიცხვი (0 - 999)'
        );
        return;
      }
      onChange(formatNumberClean(parsed, resolvedAllowDecimal));
      setIsOpen(false);
      return;
    }
    onChange(formatNumberClean(draftNumber, resolvedAllowDecimal));
    setIsOpen(false);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isNumericMode && hasInteracted && !isManualEditing) {
      onChange(formatNumberClean(draftNumber, resolvedAllowDecimal));
    }
    setIsOpen(false);
  };

  const handleResetToPlan = () => {
    if (!emptyOption) return;
    onChange(emptyOption.value);
    setIsOpen(false);
  };

  const handleModalKeyDown = (e: React.KeyboardEvent) => {
    if (!isNumericMode) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (isManualEditing) {
        setIsManualEditing(false);
        setManualError(null);
      } else {
        setIsOpen(false);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCommitAndClose();
      return;
    }
    if (!isManualEditing) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        applyNumericValue(draftNumber - numericBounds.step, true);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        applyNumericValue(draftNumber + numericBounds.step, true);
      }
    }
  };

  const selectedOpt = options.find((o) => o.value === value);
  const displayLabel =
    triggerLabel !== undefined
      ? triggerLabel
      : selectedOpt?.label || options[0]?.label || '';

  const formattedDraft = formatNumberClean(draftNumber, resolvedAllowDecimal);
  const fineStep = resolvedAllowDecimal ? 0.5 : 1;
  const midStep = resolvedAllowDecimal ? 2.5 : 2;
  const coarseStep = resolvedAllowDecimal ? 5 : 5;

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        title={title}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) setIsOpen(true);
        }}
        className={`inline-flex items-center justify-center ${triggerClassName}`}
      >
        <span className="truncate">{displayLabel}</span>
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-wheel-modal="true"
            data-no-swipe="true"
            onClick={handleBackdropClick}
            onKeyDown={handleModalKeyDown}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onTouchCancel={(e) => e.stopPropagation()}
            tabIndex={-1}
            className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150"
          >
            {isNumericMode ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
              >
                {/* Header */}
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-950/70">
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                      {modalTitle}
                    </h4>
                    {emptyOption && (
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="truncate">{emptyOption.label}</span>
                        {value !== '' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={handleResetToPlan}
                              className="inline-flex items-center gap-1 font-bold text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>დაბრუნება</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
                    aria-label="დახურვა"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Dominant Digital Readout + Manual Typing */}
                <div className="px-4 pt-5 pb-4 flex flex-col items-center bg-white dark:bg-slate-900">
                  {isManualEditing ? (
                    <div className="w-full flex flex-col items-center gap-2">
                      <div className="w-full max-w-[260px] flex items-center justify-center gap-2 border-b-2 border-orange-500 pb-1">
                        <input
                          ref={manualInputRef}
                          type="text"
                          inputMode={resolvedAllowDecimal ? 'decimal' : 'numeric'}
                          value={manualText}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const sanitized = resolvedAllowDecimal
                              ? raw.replace(/[^0-9.,]/g, '')
                              : raw.replace(/[^0-9]/g, '');
                            setManualText(sanitized);
                            setManualError(null);
                          }}
                          placeholder={formattedDraft}
                          aria-label="ხელით ჩაწერა"
                          className="w-full bg-transparent text-center text-5xl sm:text-6xl font-black font-mono tabular-nums tracking-tight text-slate-900 dark:text-white outline-none"
                        />
                        {resolvedUnit && (
                          <span className="text-xl sm:text-2xl font-extrabold text-orange-500 shrink-0">
                            {resolvedUnit}
                          </span>
                        )}
                      </div>

                      {manualError && (
                        <p className="text-xs font-semibold text-red-500">
                          {manualError}
                        </p>
                      )}

                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          onClick={handleManualConfirmAndKeepOpen}
                          className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors"
                        >
                          სკალაზე გადატანა
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsManualEditing(false);
                            setManualError(null);
                            setManualText(formattedDraft);
                          }}
                          className="min-h-[44px] px-3 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold transition-colors"
                        >
                          გაუქმება
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => {
                          setManualText(formattedDraft);
                          setManualError(null);
                          setIsManualEditing(true);
                        }}
                        title="დააჭირეთ ხელით ჩასაწერად"
                        className="group inline-flex items-baseline justify-center gap-2 px-4 py-1.5 rounded-2xl hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-text"
                      >
                        <span className="text-6xl sm:text-7xl font-black font-mono tabular-nums tracking-tight leading-none text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                          {formattedDraft}
                        </span>
                        {resolvedUnit && (
                          <span className="text-2xl sm:text-3xl font-black text-orange-500 leading-none">
                            {resolvedUnit}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setManualText(formattedDraft);
                          setManualError(null);
                          setIsManualEditing(true);
                        }}
                        className="mt-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-orange-500/60 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors active:scale-95"
                      >
                        <Edit3 className="w-4 h-4 text-orange-500" />
                        <span>ხელით ჩაწერა</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Precision Micrometer Horizontal Drum / Ruler */}
                <div className="px-4 pb-4">
                  <div className="relative rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 overflow-hidden shadow-inner select-none">
                    {/* Machined top/bottom knurling bands */}
                    <div
                      aria-hidden="true"
                      className="h-2.5 w-full opacity-35 dark:opacity-45 border-b border-slate-300/70 dark:border-slate-800"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, currentColor 0px, currentColor 1px, transparent 1px, transparent 5px)',
                      }}
                    />

                    {/* Center Stationary Reticle / Needle */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center justify-between"
                    >
                      <div className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent border-t-orange-500 drop-shadow" />
                      <div className="w-[2.5px] flex-1 bg-orange-500 shadow-[0_0_12px_rgba(249,115,22,0.75)]" />
                      <div className="w-0 h-0 border-l-[7px] border-r-[7px] border-b-[9px] border-l-transparent border-r-transparent border-b-orange-500 drop-shadow" />
                    </div>

                    {/* Side Gradient Vignettes */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-14 z-10 bg-gradient-to-r from-slate-100 via-slate-100/70 to-transparent dark:from-slate-950 dark:via-slate-950/70 dark:to-transparent"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 w-14 z-10 bg-gradient-to-l from-slate-100 via-slate-100/70 to-transparent dark:from-slate-950 dark:via-slate-950/70 dark:to-transparent"
                    />

                    {/* Scrollable Micrometer Sleeve Track */}
                    <div
                      ref={rulerRef}
                      onScroll={handleRulerScroll}
                      onPointerDown={handleRulerPointerDown}
                      onPointerMove={handleRulerPointerMove}
                      onPointerUp={handleRulerPointerUp}
                      onPointerCancel={handleRulerPointerUp}
                      onWheel={handleRulerWheel}
                      className="relative h-[88px] overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing touch-pan-x"
                    >
                      <div
                        className="relative h-full"
                        style={{
                          width: `${viewportHalfWidth * 2 + totalSteps * stepPx}px`,
                        }}
                      >
                        {ticks.map((tick) => {
                          const leftPos = viewportHalfWidth + tick.index * stepPx;
                          const isNearSelected =
                            Math.abs(tick.val - draftNumber) < numericBounds.step * 0.6;

                          return (
                            <button
                              key={tick.index}
                              type="button"
                              tabIndex={-1}
                              onClick={() => {
                                if (!dragRef.current.didDrag) {
                                  applyNumericValue(tick.val, true);
                                }
                              }}
                              style={{ left: `${leftPos}px` }}
                              className="absolute top-0 bottom-0 -translate-x-1/2 w-5 flex flex-col items-center justify-start pt-1 focus:outline-none"
                              aria-label={`${tick.val} ${resolvedUnit}`}
                            >
                              <span
                                className={`block rounded-full transition-colors ${
                                  tick.isMajor
                                    ? isNearSelected
                                      ? 'w-[2.5px] h-9 bg-orange-500'
                                      : 'w-[2px] h-8 bg-slate-800 dark:bg-slate-200'
                                    : tick.isMid
                                    ? isNearSelected
                                      ? 'w-[2px] h-6 bg-orange-500'
                                      : 'w-[1.5px] h-5 bg-slate-500 dark:bg-slate-400'
                                    : isNearSelected
                                    ? 'w-[1.5px] h-4 bg-orange-500'
                                    : 'w-px h-3 bg-slate-400/75 dark:bg-slate-600'
                                }`}
                              />
                              {tick.isMajor && (
                                <span
                                  className={`mt-2 text-[11px] sm:text-xs font-mono font-bold tabular-nums leading-none whitespace-nowrap ${
                                    isNearSelected
                                      ? 'text-orange-600 dark:text-orange-400 scale-110'
                                      : 'text-slate-600 dark:text-slate-400'
                                  }`}
                                >
                                  {tick.val}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Machined bottom knurling */}
                    <div
                      aria-hidden="true"
                      className="h-2.5 w-full opacity-35 dark:opacity-45 border-t border-slate-300/70 dark:border-slate-800"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, currentColor 0px, currentColor 1px, transparent 1px, transparent 5px)',
                      }}
                    />
                  </div>

                  {/* Fine & Coarse Precision Stepper Keys */}
                  <div className="grid grid-cols-6 gap-1.5 mt-3">
                    <button
                      type="button"
                      onClick={() => applyNumericValue(draftNumber - coarseStep)}
                      disabled={draftNumber <= numericBounds.min}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-orange-500/50 disabled:opacity-35 text-slate-800 dark:text-slate-100 font-mono font-extrabold text-xs sm:text-sm tabular-nums active:scale-95 transition-all"
                    >
                      −{coarseStep}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNumericValue(draftNumber - midStep)}
                      disabled={draftNumber <= numericBounds.min}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-orange-500/50 disabled:opacity-35 text-slate-800 dark:text-slate-100 font-mono font-extrabold text-xs sm:text-sm tabular-nums active:scale-95 transition-all"
                    >
                      −{midStep}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNumericValue(draftNumber - fineStep)}
                      disabled={draftNumber <= numericBounds.min}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 hover:border-orange-500 text-slate-900 dark:text-white font-mono font-black text-xs sm:text-sm tabular-nums inline-flex items-center justify-center active:scale-95 transition-all"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-orange-500 -ml-0.5" />
                      <span>{fineStep}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNumericValue(draftNumber + fineStep)}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 hover:border-orange-500 text-slate-900 dark:text-white font-mono font-black text-xs sm:text-sm tabular-nums inline-flex items-center justify-center active:scale-95 transition-all"
                    >
                      <span>+{fineStep}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-orange-500 -mr-0.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNumericValue(draftNumber + midStep)}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-orange-500/50 text-slate-800 dark:text-slate-100 font-mono font-extrabold text-xs sm:text-sm tabular-nums active:scale-95 transition-all"
                    >
                      +{midStep}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNumericValue(draftNumber + coarseStep)}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-orange-500/50 text-slate-800 dark:text-slate-100 font-mono font-extrabold text-xs sm:text-sm tabular-nums active:scale-95 transition-all"
                    >
                      +{coarseStep}
                    </button>
                  </div>
                </div>

                {/* Footer Confirm CTA */}
                <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 flex items-center justify-between gap-2">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 pl-1">
                    გააცურეთ სკალა ან ჩაწერეთ ზუსტად
                  </span>
                  <button
                    type="button"
                    onClick={handleCommitAndClose}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black text-sm flex items-center gap-2 shadow-sm active:scale-95 transition-all whitespace-nowrap shrink-0"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>დადასტურება</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Clean Dominant Option List Mode (replaces vertical scroll wheel for text/video options) */
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh] animate-in zoom-in-95 duration-150"
              >
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-950/70 shrink-0">
                  <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                    {modalTitle}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
                    aria-label="დახურვა"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div
                  role="listbox"
                  aria-label={modalTitle}
                  className="p-3 overflow-y-auto overscroll-contain space-y-1.5"
                >
                  {options.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={`${opt.value}_${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChange(opt.value);
                          setIsOpen(false);
                        }}
                        className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all active:scale-[0.99] ${
                          isSelected
                            ? 'bg-orange-500/12 border-orange-500 text-orange-700 dark:text-orange-300 font-black'
                            : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 font-bold hover:border-orange-500/50'
                        }`}
                      >
                        <span className="text-sm sm:text-base leading-snug break-words">
                          {opt.label}
                        </span>
                        {isSelected && (
                          <Check className="w-5 h-5 text-orange-500 stroke-[3] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
