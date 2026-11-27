import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calendar as CalendarIcon,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coffee,
  Dumbbell,
  Edit3,
  Flame,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  DayWeekRecord,
  ExerciseWeekRecord,
  WeeklyArchiveSnapshot,
  WorkoutDay,
  WorkoutSessionHistory,
} from '../types/workout';
import {
  buildEditableWeekSnapshot,
  formatGeorgianWeekRange,
  GEORGIAN_FULL_MONTHS,
  recomputeWeeklySnapshotTotals,
} from '../utils/statsEngine';
import { formatLocalIsoDate, getMondayOfCurrentWeek } from '../utils/storage';
import { getSuggestedWeightForSet, parseRepsNumber } from '../utils/weightHelper';

interface PastWeekCalendarEditorProps {
  currentSnapshot: WeeklyArchiveSnapshot;
  archives: WeeklyArchiveSnapshot[];
  legacyHistory?: WorkoutSessionHistory[];
  days: WorkoutDay[];
  programId: string;
  programTitle: string;
  onSaveArchiveForWeek: (snapshot: WeeklyArchiveSnapshot) => void;
  onSaveCurrentWeekSnapshot: () => void;
  onSelectDayAndGo?: (dayId: string) => void;
  onGoToWorkout: () => void;
}

const WEEKDAY_HEADERS = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];
const FULL_WEEKDAYS = [
  'ორშაბათი',
  'სამშაბათი',
  'ოთხშაბათი',
  'ხუთშაბათი',
  'პარასკევი',
  'შაბათი',
  'კვირა',
];

interface CalendarCell {
  date: Date;
  iso: string;
  dayNum: number;
  inCurrentMonth: boolean;
  colIdx: number;
}

type CellStatusKind = 'completed' | 'partial' | 'scheduled' | 'rest';

function getPreviousWeekMonday(mondayIso: string): string {
  const parts = mondayIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return mondayIso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - 7);
  return formatLocalIsoDate(d);
}

function parseIsoDateLocal(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatFullGeorgianDate(iso: string): {
  dateLabel: string;
  weekdayName: string;
  colIdx: number;
} {
  const d = parseIsoDateLocal(iso);
  const jsDay = d.getDay();
  const colIdx = jsDay === 0 ? 6 : jsDay - 1;
  const monthName = GEORGIAN_FULL_MONTHS[d.getMonth()] || '';
  return {
    dateLabel: `${d.getDate()} ${monthName}, ${d.getFullYear()}`,
    weekdayName: FULL_WEEKDAYS[colIdx] || '',
    colIdx,
  };
}

function buildPlannedExercisesFromSplitDay(splitDay: WorkoutDay): ExerciseWeekRecord[] {
  return splitDay.exercises.map((ex) => {
    const plannedSets = Math.max(1, ex.defaultSets || 3);
    const fallbackReps = parseRepsNumber(ex.defaultReps) ?? 10;
    const sets = Array.from({ length: plannedSets }, (_, sIdx) => {
      const suggested = getSuggestedWeightForSet(ex.suggestedWeights, sIdx);
      return {
        completed: false,
        weightKg: typeof suggested === 'number' && !Number.isNaN(suggested) ? suggested : 0,
        reps: fallbackReps,
      };
    });
    const maxWeightKg = sets.reduce((m, s) => Math.max(m, s.weightKg || 0), 0);
    const weightVals = sets.map((s) => s.weightKg || 0).filter((w) => w > 0);
    const avgWeightKg =
      weightVals.length > 0
        ? Math.round((weightVals.reduce((a, b) => a + b, 0) / weightVals.length) * 10) / 10
        : 0;

    return {
      exerciseId: ex.id,
      name: ex.name,
      muscleGroup: ex.muscleGroup || 'სხვა',
      plannedSets,
      defaultReps: ex.defaultReps,
      completedSets: 0,
      completed: false,
      maxWeightKg,
      avgWeightKg,
      volumeKg: 0,
      sets,
    };
  });
}

export const PastWeekCalendarEditor: React.FC<PastWeekCalendarEditorProps> = ({
  currentSnapshot,
  archives,
  legacyHistory = [],
  days,
  programId,
  programTitle,
  onSaveArchiveForWeek,
  onSaveCurrentWeekSnapshot,
  onSelectDayAndGo,
  onGoToWorkout,
}) => {
  const todayIso = useMemo(() => formatLocalIsoDate(new Date()), []);
  const currentWeekStart = useMemo(() => getMondayOfCurrentWeek(), []);
  const defaultPastMonday = useMemo(
    () => getPreviousWeekMonday(currentWeekStart),
    [currentWeekStart]
  );

  const [viewCursor, setViewCursor] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Default to today so user immediately sees their active split & today's activity
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(currentWeekStart);

  const [expandedDayIds, setExpandedDayIds] = useState<Record<string, boolean>>(() => {
    const firstActive = days.find((d) => !d.isRestDay && d.exercises.length > 0);
    return firstActive ? { [firstActive.id]: true } : {};
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Map calendar column (0 = Mon .. 6 = Sun) to active split WorkoutDay
  const splitDaysByCol = useMemo(() => {
    return Array.from({ length: 7 }, (_, colIdx) => {
      const dayIndex = colIdx + 1;
      return days.find((d) => d.dayIndex === dayIndex) || days[colIdx] || null;
    });
  }, [days]);

  const activeSplitWorkoutCount = useMemo(
    () => splitDaysByCol.filter((d) => Boolean(d && !d.isRestDay && d.exercises.length > 0)).length,
    [splitDaysByCol]
  );

  const legacyByDate = useMemo(() => {
    const map = new Map<string, WorkoutSessionHistory>();
    for (const item of legacyHistory) {
      if (item.date && !map.has(item.date)) {
        map.set(item.date, item);
      }
    }
    return map;
  }, [legacyHistory]);

  const archivesByWeekStart = useMemo(() => {
    const map = new Map<string, WeeklyArchiveSnapshot>();
    const sorted = [...archives].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    for (const arch of sorted) {
      if (!map.has(arch.weekStart)) {
        map.set(arch.weekStart, arch);
      }
    }
    return map;
  }, [archives]);

  const existingArchiveForSelected = archivesByWeekStart.get(selectedWeekStart) || null;
  const isViewingCurrentWeek = selectedWeekStart === currentWeekStart;
  const isViewingFutureWeek = selectedWeekStart > currentWeekStart;
  const isViewingPastWeek = selectedWeekStart < currentWeekStart;

  const [weekDraft, setWeekDraft] = useState<WeeklyArchiveSnapshot>(() =>
    buildEditableWeekSnapshot(
      days,
      programId,
      programTitle,
      defaultPastMonday,
      archivesByWeekStart.get(defaultPastMonday) || null
    )
  );

  // Sync draft when user picks a past week on the calendar or saves archive
  useEffect(() => {
    if (selectedWeekStart >= currentWeekStart) return;
    const existing = archivesByWeekStart.get(selectedWeekStart) || null;
    setWeekDraft(
      buildEditableWeekSnapshot(days, programId, programTitle, selectedWeekStart, existing)
    );
    setSavedNotice(null);
  }, [selectedWeekStart, archivesByWeekStart, currentWeekStart, days, programId, programTitle]);

  // Build 6-week Monday..Sunday grid for viewCursor
  const calendarWeeks = useMemo(() => {
    const firstOfMonth = new Date(viewCursor.year, viewCursor.month, 1);
    const jsDay = firstOfMonth.getDay(); // 0 Sun .. 6 Sat
    const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
    const gridStart = new Date(viewCursor.year, viewCursor.month, 1 + mondayOffset);

    const weeks: Array<{ weekStart: string; cells: CalendarCell[] }> = [];
    for (let w = 0; w < 6; w++) {
      const cells: CalendarCell[] = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(
          gridStart.getFullYear(),
          gridStart.getMonth(),
          gridStart.getDate() + w * 7 + d
        );
        cells.push({
          date: cellDate,
          iso: formatLocalIsoDate(cellDate),
          dayNum: cellDate.getDate(),
          inCurrentMonth: cellDate.getMonth() === viewCursor.month,
          colIdx: d,
        });
      }
      weeks.push({
        weekStart: cells[0].iso,
        cells,
      });
    }
    return weeks;
  }, [viewCursor]);

  const getWeekSnapshotForCalendar = (weekStart: string): WeeklyArchiveSnapshot | null => {
    if (weekStart === currentWeekStart) return currentSnapshot;
    if (weekStart < currentWeekStart) {
      if (weekStart === selectedWeekStart) return weekDraft;
      return archivesByWeekStart.get(weekStart) || null;
    }
    return null;
  };

  const resolveDayRecord = (
    snapshot: WeeklyArchiveSnapshot | null,
    splitDay: WorkoutDay | null,
    colIdx: number
  ): DayWeekRecord | null => {
    if (!snapshot) return null;
    if (splitDay) {
      const byId = snapshot.days.find((d) => d.dayId === splitDay.id);
      if (byId) return byId;
    }
    return snapshot.days[colIdx] || null;
  };

  const getCellMeta = (cell: CalendarCell, weekStart: string) => {
    const splitDay = splitDaysByCol[cell.colIdx];
    const snapshot = getWeekSnapshotForCalendar(weekStart);
    const dayRecord = resolveDayRecord(snapshot, splitDay, cell.colIdx);
    const legacyMatch = legacyByDate.get(cell.iso);

    const isSplitWorkoutDay = Boolean(
      splitDay && !splitDay.isRestDay && splitDay.exercises.length > 0
    );

    const totalExercises = dayRecord
      ? dayRecord.totalExercises
      : splitDay?.exercises.length ?? 0;
    const completedExercises = dayRecord
      ? dayRecord.completedExercises
      : legacyMatch?.completedExercisesCount ?? 0;
    const completedSets = dayRecord
      ? dayRecord.exercises.reduce((acc, ex) => acc + ex.completedSets, 0)
      : 0;

    let status: CellStatusKind = 'rest';
    if (totalExercises > 0 && completedExercises >= totalExercises) {
      status = 'completed';
    } else if (completedExercises > 0 || completedSets > 0) {
      status = 'partial';
    } else if (isSplitWorkoutDay) {
      status = 'scheduled';
    }

    return {
      splitDay,
      dayRecord,
      legacyMatch,
      isSplitWorkoutDay,
      status,
      totalExercises,
      completedExercises,
    };
  };

  // Compute full Selected Day Activity & Statistics for the right-hand inspector
  const selectedDayInspector = useMemo(() => {
    const { dateLabel, weekdayName, colIdx } = formatFullGeorgianDate(selectedDateIso);
    const splitDay = splitDaysByCol[colIdx];
    const snapshot =
      selectedWeekStart === currentWeekStart
        ? currentSnapshot
        : selectedWeekStart < currentWeekStart
        ? weekDraft
        : null;

    const dayRecord = resolveDayRecord(snapshot, splitDay, colIdx);
    const legacyMatch = legacyByDate.get(selectedDateIso);

    const isSplitRest = splitDay
      ? splitDay.isRestDay || splitDay.exercises.length === 0
      : Boolean(dayRecord?.isRestDay);

    const exercises: ExerciseWeekRecord[] = dayRecord
      ? dayRecord.exercises
      : splitDay && !isSplitRest
      ? buildPlannedExercisesFromSplitDay(splitDay)
      : [];

    const totalExercises = dayRecord
      ? dayRecord.totalExercises
      : splitDay?.exercises.length ?? 0;
    const completedExercises = dayRecord
      ? dayRecord.completedExercises
      : legacyMatch?.completedExercisesCount ?? 0;

    const plannedSets =
      exercises.length > 0
        ? exercises.reduce((sum, ex) => sum + ex.plannedSets, 0)
        : 0;
    const completedSets =
      exercises.length > 0
        ? exercises.reduce((sum, ex) => sum + ex.completedSets, 0)
        : 0;
    const totalVolumeKg = dayRecord?.totalVolumeKg ?? 0;

    let completionPct = 0;
    if (totalExercises > 0 && completedExercises > 0) {
      completionPct = Math.round((completedExercises / totalExercises) * 100);
    } else if (plannedSets > 0 && completedSets > 0) {
      completionPct = Math.round((completedSets / plannedSets) * 100);
    }

    const isRestDay = isSplitRest && completedExercises === 0 && completedSets === 0;
    const hasRecordedData = Boolean(
      completedExercises > 0 || completedSets > 0 || legacyMatch
    );

    const muscleGroups = Array.from(
      new Set(exercises.map((ex) => ex.muscleGroup).filter(Boolean))
    );

    let statusLabel = 'დასვენების დღე';
    let statusTone: 'rest' | 'completed' | 'partial' | 'scheduled' | 'empty' = 'rest';

    if (isRestDay) {
      statusLabel = 'დასვენების დღე';
      statusTone = 'rest';
    } else if (totalExercises > 0 && completedExercises >= totalExercises) {
      statusLabel = 'სრულად შესრულდა';
      statusTone = 'completed';
    } else if (completedExercises > 0 || completedSets > 0) {
      statusLabel = 'ნაწილობრივ შესრულდა';
      statusTone = 'partial';
    } else if (selectedDateIso > todayIso) {
      statusLabel = 'დაგეგმილი ვარჯიში';
      statusTone = 'scheduled';
    } else if (selectedDateIso === todayIso) {
      statusLabel = 'დღევანდელი გეგმა';
      statusTone = 'scheduled';
    } else {
      statusLabel = 'ჩანაწერი არ არის';
      statusTone = 'empty';
    }

    return {
      dateLabel,
      weekdayName,
      colIdx,
      splitDay,
      dayRecord,
      legacyMatch,
      exercises,
      isRestDay,
      hasRecordedData,
      totalExercises,
      completedExercises,
      plannedSets,
      completedSets,
      totalVolumeKg,
      completionPct,
      muscleGroups,
      statusLabel,
      statusTone,
    };
  }, [
    selectedDateIso,
    selectedWeekStart,
    currentWeekStart,
    currentSnapshot,
    weekDraft,
    splitDaysByCol,
    legacyByDate,
    todayIso,
  ]);

  const handlePrevMonth = () => {
    setViewCursor((prev) => {
      if (prev.month === 0) return { year: prev.year - 1, month: 11 };
      return { year: prev.year, month: prev.month - 1 };
    });
  };

  const handleNextMonth = () => {
    setViewCursor((prev) => {
      if (prev.month === 11) return { year: prev.year + 1, month: 0 };
      return { year: prev.year, month: prev.month + 1 };
    });
  };

  const handleSelectDateCell = (cell: CalendarCell, weekStart: string) => {
    setSelectedDateIso(cell.iso);
    setSelectedWeekStart(weekStart);

    const splitDay = splitDaysByCol[cell.colIdx];
    if (splitDay && !splitDay.isRestDay && splitDay.exercises.length > 0) {
      setExpandedDayIds((prev) => ({ ...prev, [splitDay.id]: true }));
    }
    if (!cell.inCurrentMonth) {
      setViewCursor({ year: cell.date.getFullYear(), month: cell.date.getMonth() });
    }
  };

  const handleSelectWeekFromBar = (weekStart: string) => {
    setSelectedWeekStart(weekStart);
    setSelectedDateIso(weekStart);
  };

  const updateDraft = (updater: (prev: WeeklyArchiveSnapshot) => WeeklyArchiveSnapshot) => {
    setWeekDraft((prev) => recomputeWeeklySnapshotTotals(updater(prev)));
  };

  const handleToggleDayAll = (dayId: string, markComplete: boolean) => {
    updateDraft((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayId !== dayId) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) => ({
            ...ex,
            sets: ex.sets.map((s) => ({ ...s, completed: markComplete })),
          })),
        };
      }),
    }));
  };

  const handleMarkWholeWeek = (markComplete: boolean) => {
    updateDraft((prev) => ({
      ...prev,
      days: prev.days.map((day) =>
        day.isRestDay
          ? day
          : {
              ...day,
              exercises: day.exercises.map((ex) => ({
                ...ex,
                sets: ex.sets.map((s) => ({ ...s, completed: markComplete })),
              })),
            }
      ),
    }));
  };

  const handleToggleExerciseComplete = (dayId: string, exerciseId: string) => {
    updateDraft((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayId !== dayId) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            const nextDone = !ex.completed;
            return {
              ...ex,
              sets: ex.sets.map((s) => ({ ...s, completed: nextDone })),
            };
          }),
        };
      }),
    }));
  };

  const handleSetFieldChange = (
    dayId: string,
    exerciseId: string,
    setIdx: number,
    patch: { completed?: boolean; weightKg?: number; reps?: number }
  ) => {
    updateDraft((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayId !== dayId) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            return {
              ...ex,
              sets: ex.sets.map((s, idx) => (idx === setIdx ? { ...s, ...patch } : s)),
            };
          }),
        };
      }),
    }));
  };

  const handleCopyFirstSetWeightToAll = (dayId: string, exerciseId: string) => {
    updateDraft((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayId !== dayId) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId || ex.sets.length === 0) return ex;
            const first = ex.sets[0];
            return {
              ...ex,
              sets: ex.sets.map((s) => ({
                ...s,
                weightKg: first.weightKg,
                reps: first.reps,
              })),
            };
          }),
        };
      }),
    }));
  };

  const handleSavePastWeek = () => {
    const finalized = recomputeWeeklySnapshotTotals({
      ...weekDraft,
      id: existingArchiveForSelected?.id || `week_${selectedWeekStart}_${Date.now()}`,
      weekStart: selectedWeekStart,
    });
    onSaveArchiveForWeek(finalized);
    setSavedNotice(
      `კვირა (${formatGeorgianWeekRange(selectedWeekStart)}) შეინახა არქივში და ჟორას ანალიზში ჩაიტვირთა ✓`
    );
    setTimeout(() => setSavedNotice(null), 4500);
  };

  const handleJumpToPastWeek = () => {
    const d = parseIsoDateLocal(defaultPastMonday);
    setViewCursor({ year: d.getFullYear(), month: d.getMonth() });
    setSelectedWeekStart(defaultPastMonday);
    const firstActiveCol = splitDaysByCol.findIndex(
      (day) => day && !day.isRestDay && day.exercises.length > 0
    );
    if (firstActiveCol >= 0) {
      const target = new Date(d.getFullYear(), d.getMonth(), d.getDate() + firstActiveCol);
      setSelectedDateIso(formatLocalIsoDate(target));
    } else {
      setSelectedDateIso(defaultPastMonday);
    }
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setViewCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedWeekStart(currentWeekStart);
    setSelectedDateIso(todayIso);
  };

  const handleFocusDayInPastEditor = (dayId: string) => {
    setExpandedDayIds((prev) => ({ ...prev, [dayId]: true }));
    const el = document.getElementById(`past-day-${dayId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Split & Auto-Archive Summary Banner */}
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-start sm:items-center gap-2 text-emerald-800 dark:text-emerald-200 font-semibold">
          <Sparkles className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            კალენდარში მონიშნულია აქტიური სპლიტის ({programTitle} • {activeSplitWorkoutCount} სავარჯიშო დღე) განრიგი. დააჭირე ნებისმიერ დღეს სტატისტიკისა და აქტივობის სანახავად.
          </span>
        </div>
        <button
          type="button"
          onClick={handleJumpToPastWeek}
          className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 hover:underline whitespace-nowrap shrink-0 self-end sm:self-center"
        >
          წინა კვირის შევსება →
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: Interactive Georgian Split Calendar */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
          {/* Month Controls */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors"
              aria-label="წინა თვე"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center">
              <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {GEORGIAN_FULL_MONTHS[viewCursor.month]} {viewCursor.year}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                დააჭირე დღეს დეტალების სანახავად
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors"
              aria-label="შემდეგი თვე"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers with Split Indicators */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((wd, idx) => {
              const splitDay = splitDaysByCol[idx];
              const isWorkoutCol = Boolean(
                splitDay && !splitDay.isRestDay && splitDay.exercises.length > 0
              );
              return (
                <div
                  key={wd}
                  className="py-1 flex flex-col items-center justify-center gap-0.5"
                  title={
                    splitDay
                      ? `${FULL_WEEKDAYS[idx]}: ${splitDay.title}`
                      : FULL_WEEKDAYS[idx]
                  }
                >
                  <span
                    className={`text-[11px] font-bold ${
                      isWorkoutCol
                        ? 'text-orange-600 dark:text-orange-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {wd}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isWorkoutCol
                        ? 'bg-orange-500'
                        : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* Week Rows with Individually Clickable Day Cells */}
          <div className="space-y-1.5">
            {calendarWeeks.map((week) => {
              const isFutureWeek = week.weekStart > currentWeekStart;
              const isCurrentWeek = week.weekStart === currentWeekStart;
              const isSelectedWeek = week.weekStart === selectedWeekStart;
              const archived = archivesByWeekStart.get(week.weekStart);

              return (
                <div
                  key={week.weekStart}
                  className={`w-full rounded-xl p-1 transition-all border ${
                    isSelectedWeek
                      ? 'border-orange-500/50 bg-orange-500/5'
                      : isCurrentWeek
                      ? 'border-orange-500/30 bg-orange-500/[0.03]'
                      : archived
                      ? 'border-emerald-500/25 bg-emerald-500/[0.03]'
                      : 'border-slate-200/70 dark:border-slate-800/80'
                  }`}
                >
                  <div className="grid grid-cols-7 gap-1">
                    {week.cells.map((cell) => {
                      const isToday = cell.iso === todayIso;
                      const isSelectedDay = cell.iso === selectedDateIso;
                      const meta = getCellMeta(cell, week.weekStart);

                      let cellStyle =
                        'border-transparent bg-slate-50/70 dark:bg-slate-950/40 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60';
                      let indicatorDot = 'bg-slate-300/70 dark:bg-slate-700';

                      if (meta.status === 'completed') {
                        cellStyle =
                          'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/25';
                        indicatorDot = 'bg-emerald-500';
                      } else if (meta.status === 'partial') {
                        cellStyle =
                          'border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200 hover:bg-amber-500/25';
                        indicatorDot = 'bg-amber-500';
                      } else if (meta.status === 'scheduled') {
                        cellStyle = isFutureWeek
                          ? 'border-orange-500/25 bg-orange-500/[0.07] text-slate-700 dark:text-slate-200 hover:bg-orange-500/15'
                          : 'border-orange-500/35 bg-orange-500/10 text-slate-900 dark:text-white hover:bg-orange-500/20';
                        indicatorDot = 'bg-orange-500';
                      }

                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          onClick={() => handleSelectDateCell(cell, week.weekStart)}
                          title={
                            meta.splitDay
                              ? `${cell.iso} • ${meta.splitDay.title}`
                              : cell.iso
                          }
                          aria-label={`${cell.iso}${meta.splitDay ? ` — ${meta.splitDay.title}` : ''}`}
                          aria-pressed={isSelectedDay}
                          className={`relative min-h-11 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer select-none ${cellStyle} ${
                            !cell.inCurrentMonth ? 'opacity-45' : ''
                          } ${
                            isSelectedDay
                              ? 'ring-2 ring-orange-500 ring-offset-1 ring-offset-white dark:ring-offset-slate-900 shadow-sm z-10'
                              : ''
                          }`}
                        >
                          <span
                            className={`text-xs font-mono tabular-nums leading-none px-1.5 py-0.5 rounded-md ${
                              isToday
                                ? 'bg-orange-600 text-white font-black'
                                : meta.isSplitWorkoutDay || meta.status !== 'rest'
                                ? 'font-extrabold'
                                : 'font-medium'
                            }`}
                          >
                            {cell.dayNum}
                          </span>

                          {meta.status === 'completed' ? (
                            <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                          ) : meta.status === 'partial' || meta.status === 'scheduled' ? (
                            <span className={`w-3.5 h-1 rounded-full ${indicatorDot}`} />
                          ) : (
                            <span className="w-1.5 h-0.5 rounded-full bg-slate-300/60 dark:bg-slate-700" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Week status micro-bar */}
                  <button
                    type="button"
                    onClick={() => handleSelectWeekFromBar(week.weekStart)}
                    className="w-full px-1.5 pt-1.5 pb-0.5 flex items-center justify-between text-[10px] font-bold tabular-nums hover:opacity-80 transition-opacity"
                  >
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {formatGeorgianWeekRange(week.weekStart)}
                    </span>
                    {isCurrentWeek ? (
                      <span className="text-orange-600 dark:text-orange-400">
                        მიმდინარე • {currentSnapshot.completionPercent}%
                      </span>
                    ) : archived ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        არქივშია • {archived.completionPercent}%
                      </span>
                    ) : isFutureWeek ? (
                      <span className="text-slate-400 dark:text-slate-500">დაგეგმილი სპლიტი</span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">ჩანაწერის შევსება</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Calendar Split Legend */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-orange-500 shrink-0" />
              <span>სავარჯიშო (სპლიტი)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center shrink-0">
                <Check className="w-2 h-2 text-emerald-500 stroke-[3]" />
              </span>
              <span>შესრულებული</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-amber-500 shrink-0" />
              <span>ნაწილობრივ</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
              <span>დასვენება</span>
            </div>
          </div>

          {/* Quick Jump Buttons */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={handleJumpToPastWeek}
              className="min-h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-orange-500/15 hover:text-orange-600 dark:hover:text-orange-400 font-bold transition-colors"
            >
              წინა კვირა
            </button>
            <button
              type="button"
              onClick={handleJumpToToday}
              className="min-h-10 px-3 rounded-xl bg-orange-500/15 text-orange-700 dark:text-orange-300 hover:bg-orange-500/25 font-bold transition-colors"
            >
              დღევანდელი დღე
            </button>
          </div>
        </div>

        {/* RIGHT: Selected Day Activity & Statistics + Week Summary / Editor */}
        <div className="lg:col-span-7 space-y-4">
          {/* 1. SELECTED DAY ACTIVITY & STATISTICS CARD */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedDayInspector.statusTone === 'completed'
                      ? 'bg-emerald-600 text-white'
                      : selectedDayInspector.statusTone === 'partial'
                      ? 'bg-amber-500 text-white'
                      : selectedDayInspector.statusTone === 'scheduled'
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {selectedDayInspector.isRestDay ? (
                    <Coffee className="w-5 h-5" />
                  ) : (
                    <Dumbbell className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {selectedDayInspector.dateLabel}
                      {selectedDateIso === todayIso ? ' • დღეს' : ''}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                        selectedDayInspector.statusTone === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : selectedDayInspector.statusTone === 'partial'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : selectedDayInspector.statusTone === 'scheduled'
                          ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {selectedDayInspector.statusLabel}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5 truncate">
                    {selectedDayInspector.weekdayName} —{' '}
                    <span className="text-orange-600 dark:text-orange-400">
                      {selectedDayInspector.splitDay?.title ||
                        selectedDayInspector.dayRecord?.title ||
                        (selectedDayInspector.isRestDay ? 'დასვენება' : 'ვარჯიში')}
                    </span>
                  </h3>

                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    სპლიტი: {programTitle}
                    {selectedDayInspector.muscleGroups.length > 0
                      ? ` • კუნთები: ${selectedDayInspector.muscleGroups.join(', ')}`
                      : ''}
                  </p>
                </div>
              </div>
            </div>

            {selectedDayInspector.isRestDay ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    დასვენებისა და აღდგენის დღე
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    აქტიური სპლიტის მიხედვით {selectedDayInspector.weekdayName} ძალოვანი ვარჯიშისგან თავისუფალი დღეა კუნთების აღდგენისთვის.
                  </p>
                </div>
                {isViewingCurrentWeek && selectedDayInspector.splitDay && onSelectDayAndGo && (
                  <button
                    type="button"
                    onClick={() => onSelectDayAndGo(selectedDayInspector.splitDay!.id)}
                    className="min-h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    დღის ნახვა
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* 4 Day-Level Statistics Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">შესრულება</div>
                    <div className="text-lg font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {selectedDayInspector.completionPct}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">ვარჯიშები</div>
                    <div className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {selectedDayInspector.completedExercises}/{selectedDayInspector.totalExercises}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">სეტები</div>
                    <div className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {selectedDayInspector.completedSets}/{selectedDayInspector.plannedSets}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">დღის ტონაჟი</div>
                    <div className="text-lg font-black font-mono tabular-nums text-orange-600 dark:text-orange-400 mt-0.5">
                      {selectedDayInspector.totalVolumeKg.toLocaleString()} კგ
                    </div>
                  </div>
                </div>

                {/* Day Exercise-by-Exercise Activity Breakdown */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>დღის ვარჯიშები და სეტების აქტივობა</span>
                    <span className="font-mono tabular-nums">
                      {selectedDayInspector.exercises.length} ვარჯიში
                    </span>
                  </div>

                  {selectedDayInspector.exercises.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      ამ დღისთვის ვარჯიშები ჯერ დამატებული არ არის.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedDayInspector.exercises.map((ex, idx) => (
                        <div
                          key={`${ex.exerciseId}_${idx}`}
                          className={`rounded-xl border p-3 space-y-2 ${
                            ex.completed
                              ? 'border-emerald-500/30 bg-emerald-500/[0.04]'
                              : ex.completedSets > 0
                              ? 'border-amber-500/30 bg-amber-500/[0.04]'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                  ex.completed
                                    ? 'bg-emerald-500 text-white'
                                    : ex.completedSets > 0
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {ex.completed ? (
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                ) : (
                                  <span className="text-[11px] font-mono font-bold">
                                    {idx + 1}
                                  </span>
                                )}
                              </span>

                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                  {ex.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span>{ex.muscleGroup}</span>
                                  <span>•</span>
                                  <span className="font-mono tabular-nums">
                                    სეტები: {ex.completedSets}/{ex.plannedSets} ({ex.defaultReps})
                                  </span>
                                  {ex.maxWeightKg > 0 && (
                                    <>
                                      <span>•</span>
                                      <span className="font-mono tabular-nums">
                                        მაქს: {ex.maxWeightKg} კგ
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white">
                                {ex.volumeKg > 0
                                  ? `${ex.volumeKg.toLocaleString()} კგ`
                                  : isViewingFutureWeek || !selectedDayInspector.hasRecordedData
                                  ? 'გეგმა'
                                  : '0 კგ'}
                              </div>
                              <div className="text-[10px] text-slate-400">ტონაჟი</div>
                            </div>
                          </div>

                          {/* Set-by-set details */}
                          {ex.sets.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pl-8">
                              {ex.sets.map((s, sIdx) => (
                                <div
                                  key={sIdx}
                                  className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums flex items-center gap-1 ${
                                    s.completed
                                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold'
                                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  <span>#{sIdx + 1}</span>
                                  <span>
                                    {s.weightKg && s.weightKg > 0 ? `${s.weightKg}კგ` : '—'} ×{' '}
                                    {s.reps || ex.defaultReps}
                                  </span>
                                  {s.completed && <Check className="w-3 h-3 text-emerald-500 stroke-[3]" />}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Contextual Action Footer for Selected Day */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {isViewingCurrentWeek && selectedDayInspector.splitDay && onSelectDayAndGo ? (
                    <button
                      type="button"
                      onClick={() => onSelectDayAndGo(selectedDayInspector.splitDay!.id)}
                      className="min-h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                    >
                      <Flame className="w-4 h-4" />
                      <span>ამ დღის ვარჯიშზე გადასვლა</span>
                    </button>
                  ) : isViewingCurrentWeek ? (
                    <button
                      type="button"
                      onClick={onGoToWorkout}
                      className="min-h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Dumbbell className="w-4 h-4" />
                      <span>ვარჯიშის გაგრძელება</span>
                    </button>
                  ) : null}

                  {isViewingCurrentWeek && (
                    <button
                      type="button"
                      onClick={onSaveCurrentWeekSnapshot}
                      className="min-h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Archive className="w-4 h-4 text-orange-500" />
                      <span>კვირის ასლის არქივში ჩაწერა</span>
                    </button>
                  )}

                  {isViewingPastWeek && selectedDayInspector.splitDay && (
                    <button
                      type="button"
                      onClick={() =>
                        handleFocusDayInPastEditor(selectedDayInspector.splitDay!.id)
                      }
                      className="min-h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>ამ დღის მონაცემების შეყვანა / რედაქტირება</span>
                    </button>
                  )}

                  {isViewingFutureWeek && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <CalendarIcon className="w-4 h-4 text-orange-500 shrink-0" />
                      <span>
                        მომავალი გეგმური ვარჯიშია — შესრულების მონიშვნა შესაძლებელი იქნება ამ კვირის დადგომისას.
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* 2. CURRENT WEEK OVERVIEW CARD OR PAST WEEK DATA ENTRY FORM */}
          {isViewingCurrentWeek && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      მიმდინარე კვირის შეჯამება ({formatGeorgianWeekRange(currentSnapshot.weekStart)})
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      მონაცემები ლაივში იწერება ვარჯიშის ეკრანიდან
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">კვირის შესრულება</div>
                  <div className="text-base font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {currentSnapshot.completionPercent}%
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">სეტები</div>
                  <div className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {currentSnapshot.totalSetsCompleted}/{currentSnapshot.totalPlannedSets}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">ჯამური ტონაჟი</div>
                  <div className="text-base font-black font-mono tabular-nums text-orange-600 dark:text-orange-400 mt-0.5">
                    {currentSnapshot.totalVolumeKg.toLocaleString()} კგ
                  </div>
                </div>
              </div>
            </div>
          )}

          {isViewingPastWeek && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              {/* Past Week Editor Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      კვირის რედაქტირება: {formatGeorgianWeekRange(selectedWeekStart)}
                    </h3>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                        existingArchiveForSelected
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {existingArchiveForSelected ? 'არქივშია (რედაქტირება)' : 'ახალი ჩანაწერი'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    მონიშნე შესრულებული სეტები და მიუთითე წონები — ცვლილებები ზემოთ არჩეული დღის სტატისტიკაშიც აისახება.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMarkWholeWeek(true)}
                    className="min-h-10 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>მთელი კვირა ✓</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkWholeWeek(false)}
                    className="min-h-10 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
                    title="მონიშვნების მოხსნა"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Live Draft Totals */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">შესრულება</div>
                  <div className="text-base sm:text-lg font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {weekDraft.completionPercent}%
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">სეტები</div>
                  <div className="text-base sm:text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white">
                    {weekDraft.totalSetsCompleted}/{weekDraft.totalPlannedSets}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">ტონაჟი</div>
                  <div className="text-base sm:text-lg font-black font-mono tabular-nums text-orange-600 dark:text-orange-400">
                    {weekDraft.totalVolumeKg.toLocaleString()} კგ
                  </div>
                </div>
              </div>

              {savedNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Day-by-Day Editable List */}
              <div className="space-y-2.5">
                {weekDraft.days.map((day) => {
                  if (day.isRestDay && day.exercises.length === 0) {
                    return null;
                  }
                  const isExpanded = Boolean(expandedDayIds[day.dayId]);
                  const isFocusedDay = selectedDayInspector.splitDay?.id === day.dayId;
                  const allDayDone =
                    day.exercises.length > 0 && day.completedExercises === day.totalExercises;

                  return (
                    <div
                      key={day.dayId}
                      id={`past-day-${day.dayId}`}
                      className={`rounded-xl border overflow-hidden transition-colors ${
                        isFocusedDay
                          ? 'border-orange-500/50 bg-orange-500/[0.03]'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50'
                      }`}
                    >
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDayIds((prev) => ({
                              ...prev,
                              [day.dayId]: !prev[day.dayId],
                            }))
                          }
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                        >
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                              allDayDone
                                ? 'bg-emerald-500 text-white'
                                : day.completedExercises > 0
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {allDayDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : day.completedExercises}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {day.dayName} — <span className="text-orange-600 dark:text-orange-400">{day.title}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              {day.completedExercises}/{day.totalExercises} ვარჯ.
                              {day.totalVolumeKg > 0 ? ` • ${day.totalVolumeKg.toLocaleString()} კგ` : ''}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleDayAll(day.dayId, !allDayDone)}
                            className={`min-h-9 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                              allDayDone
                                ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                            }`}
                          >
                            {allDayDone ? 'მოხსნა' : 'ყველა ✓'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDayIds((prev) => ({
                                ...prev,
                                [day.dayId]: !prev[day.dayId],
                              }))
                            }
                            className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500"
                            aria-label="დღის გახსნა"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-3.5 pb-3 pt-1 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
                          {day.exercises.map((ex) => (
                            <div
                              key={ex.exerciseId}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleExerciseComplete(day.dayId, ex.exerciseId)
                                  }
                                  className="flex items-center gap-2 text-left min-w-0 flex-1"
                                >
                                  <span
                                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                      ex.completed
                                        ? 'bg-emerald-500 border-emerald-500 text-white'
                                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                                    }`}
                                  >
                                    {ex.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                      {ex.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {ex.muscleGroup} • სეტები: {ex.completedSets}/{ex.plannedSets}
                                    </div>
                                  </div>
                                </button>

                                {ex.sets.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyFirstSetWeightToAll(day.dayId, ex.exerciseId)
                                    }
                                    className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline shrink-0"
                                    title="1-ლი სეტის წონის გავრცელება ყველა სეტზე"
                                  >
                                    1-ლი სეტი → ყველაზე
                                  </button>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {ex.sets.map((s, sIdx) => (
                                  <div
                                    key={sIdx}
                                    className="flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSetFieldChange(day.dayId, ex.exerciseId, sIdx, {
                                          completed: !s.completed,
                                        })
                                      }
                                      className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-mono font-bold shrink-0 transition-colors ${
                                        s.completed
                                          ? 'bg-emerald-500 text-white'
                                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                      }`}
                                      aria-label={`სეტი ${sIdx + 1}`}
                                    >
                                      {sIdx + 1}
                                    </button>

                                    <div className="flex items-center gap-1 flex-1 min-w-0">
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min={0}
                                        step="0.5"
                                        value={s.weightKg ?? 0}
                                        onChange={(e) => {
                                          const val = parseFloat(e.target.value);
                                          handleSetFieldChange(day.dayId, ex.exerciseId, sIdx, {
                                            weightKg: Number.isNaN(val) ? 0 : Math.max(0, val),
                                          });
                                        }}
                                        aria-label={`სეტი ${sIdx + 1} წონა კგ`}
                                        className="w-16 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-orange-500"
                                      />
                                      <span className="text-[11px] text-slate-400">კგ</span>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        step="1"
                                        value={s.reps ?? 10}
                                        onChange={(e) => {
                                          const val = parseInt(e.target.value, 10);
                                          handleSetFieldChange(day.dayId, ex.exerciseId, sIdx, {
                                            reps: Number.isNaN(val) ? 1 : Math.max(1, val),
                                          });
                                        }}
                                        aria-label={`სეტი ${sIdx + 1} გამეორება`}
                                        className="w-12 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-orange-500"
                                      />
                                      <span className="text-[11px] text-slate-400">გამ.</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Save Past Week Footer */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleSavePastWeek}
                  className="w-full min-h-12 px-5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-orange-600/25 active:scale-99 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>კვირის მონაცემების არქივში შენახვა ({formatGeorgianWeekRange(selectedWeekStart)})</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
