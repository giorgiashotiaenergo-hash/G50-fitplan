import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Archive,
  Award,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  PlanInsight,
  WeeklyArchiveSnapshot,
  WeightRecommendation,
  WorkoutDay,
  WorkoutSessionHistory,
} from '../types/workout';
import {
  ExercisePR,
  formatGeorgianWeekRange,
  formatShortGeorgianDate,
} from '../utils/statsEngine';
import { ZhoraAvatarBadge } from './AnimatedCoach';
import { PastWeekCalendarEditor } from './PastWeekCalendarEditor';
import { CoachBgStyleId, CoachFrameShapeId, CoachRingStyleId } from '../types/theme';

export type StatsTabId = 'overview' | 'calendar' | 'zhora' | 'history';

interface StatisticsPageProps {
  currentSnapshot: WeeklyArchiveSnapshot;
  archives: WeeklyArchiveSnapshot[];
  legacyHistory: WorkoutSessionHistory[];
  days: WorkoutDay[];
  programId: string;
  programTitle: string;
  recommendations: WeightRecommendation[];
  insights: PlanInsight[];
  exercisePRs: ExercisePR[];
  onApplyWeightRecommendation: (rec: WeightRecommendation) => void;
  onApplyAllWeightRecommendations: () => void;
  onSaveCurrentWeekSnapshot: () => void;
  onSaveArchiveForWeek: (snapshot: WeeklyArchiveSnapshot) => void;
  onDeleteArchive: (archiveId: string) => void;
  onSelectDayAndGo: (dayId: string) => void;
  onBackToWorkout: () => void;
  onOpenZhoraStatsChat: () => void;
  coachFrameShape?: CoachFrameShapeId;
  coachRingStyle?: CoachRingStyleId;
  coachRingColor?: string;
  coachBgStyle?: CoachBgStyleId;
  coachBgColor?: string;
  coachBgImage?: string;
}

export const StatisticsPage: React.FC<StatisticsPageProps> = ({
  currentSnapshot,
  archives,
  legacyHistory,
  days,
  programId,
  programTitle,
  recommendations,
  insights,
  exercisePRs,
  onApplyWeightRecommendation,
  onApplyAllWeightRecommendations,
  onSaveCurrentWeekSnapshot,
  onSaveArchiveForWeek,
  onDeleteArchive,
  onSelectDayAndGo,
  onBackToWorkout,
  onOpenZhoraStatsChat,
  coachFrameShape = 'circle',
  coachRingStyle = 'ember',
  coachRingColor,
  coachBgStyle = 'studio_dark',
  coachBgColor,
  coachBgImage,
}) => {
  const [activeTab, setActiveTab] = useState<StatsTabId>('overview');
  const [chartMetric, setChartMetric] = useState<'volume' | 'completion'>('volume');
  const [expandedWeekIds, setExpandedWeekIds] = useState<Record<string, boolean>>(() => ({
    current_live: true,
  }));
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [justSavedSnapshot, setJustSavedSnapshot] = useState(false);

  const sortedArchives = useMemo(
    () => [...archives].sort((a, b) => b.weekStart.localeCompare(a.weekStart)),
    [archives]
  );

  const previousArchive = sortedArchives[0] || null;

  const volumeDelta = useMemo(() => {
    if (!previousArchive || previousArchive.totalVolumeKg <= 0) return null;
    const diff = currentSnapshot.totalVolumeKg - previousArchive.totalVolumeKg;
    const pct = Math.round((diff / previousArchive.totalVolumeKg) * 100);
    return { diff, pct };
  }, [currentSnapshot.totalVolumeKg, previousArchive]);

  const completionDelta = useMemo(() => {
    if (!previousArchive) return null;
    return currentSnapshot.completionPercent - previousArchive.completionPercent;
  }, [currentSnapshot.completionPercent, previousArchive]);

  // Build chronological chart series (oldest archived -> newest archived -> current live week)
  const chartWeeks = useMemo(() => {
    const recentPast = [...sortedArchives].slice(0, 7).reverse();
    return [
      ...recentPast.map((w) => ({
        id: w.id,
        label: formatShortGeorgianDate(w.weekStart),
        fullRange: formatGeorgianWeekRange(w.weekStart, w.weekEnd),
        volumeKg: w.totalVolumeKg,
        completionPercent: w.completionPercent,
        setsCompleted: w.totalSetsCompleted,
        isCurrent: false,
      })),
      {
        id: 'current_live',
        label: 'ახლა',
        fullRange: `${formatGeorgianWeekRange(currentSnapshot.weekStart, currentSnapshot.weekEnd)} (მიმდინარე)`,
        volumeKg: currentSnapshot.totalVolumeKg,
        completionPercent: currentSnapshot.completionPercent,
        setsCompleted: currentSnapshot.totalSetsCompleted,
        isCurrent: true,
      },
    ];
  }, [sortedArchives, currentSnapshot]);

  const maxChartVolume = useMemo(() => {
    const maxVal = Math.max(...chartWeeks.map((w) => w.volumeKg), 100);
    return maxVal;
  }, [chartWeeks]);

  const muscleBreakdown = useMemo(() => {
    return Object.entries(currentSnapshot.muscleGroupVolume)
      .filter(([, val]) => val.sets > 0 || val.volumeKg > 0)
      .map(([muscle, val]) => ({
        muscle,
        sets: val.sets,
        volumeKg: val.volumeKg,
        exercisesCompleted: val.exercisesCompleted,
      }))
      .sort((a, b) => (b.volumeKg !== a.volumeKg ? b.volumeKg - a.volumeKg : b.sets - a.sets));
  }, [currentSnapshot.muscleGroupVolume]);

  const maxMuscleScore = useMemo(() => {
    if (muscleBreakdown.length === 0) return 1;
    const usesVolume = muscleBreakdown.some((m) => m.volumeKg > 0);
    return Math.max(
      ...muscleBreakdown.map((m) => (usesVolume ? m.volumeKg : m.sets)),
      1
    );
  }, [muscleBreakdown]);

  const toggleExpandWeek = (id: string) => {
    setExpandedWeekIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSaveSnapshotClick = () => {
    onSaveCurrentWeekSnapshot();
    setJustSavedSnapshot(true);
    setTimeout(() => setJustSavedSnapshot(false), 3000);
  };

  const renderWeekDaysBreakdown = (snap: WeeklyArchiveSnapshot) => (
    <div className="pt-3 mt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
      {snap.days.map((day) => {
        if (day.isRestDay && day.totalExercises === 0) {
          return (
            <div
              key={day.dayId}
              className="px-3 py-2 rounded-xl bg-slate-100/70 dark:bg-slate-900/60 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between"
            >
              <span className="font-semibold">{day.dayName}</span>
              <span>დასვენების დღე</span>
            </div>
          );
        }

        const dayPct =
          day.totalExercises === 0
            ? 0
            : Math.round((day.completedExercises / day.totalExercises) * 100);

        return (
          <div
            key={day.dayId}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {day.dayName} — <span className="text-orange-600 dark:text-orange-400">{day.title}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                <span>
                  {day.completedExercises}/{day.totalExercises} ვარჯ. ({dayPct}%)
                </span>
                {day.totalVolumeKg > 0 && (
                  <span className="font-bold text-slate-900 dark:text-white">
                    {day.totalVolumeKg.toLocaleString()} კგ
                  </span>
                )}
              </div>
            </div>

            {day.exercises.length > 0 && (
              <div className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                {day.exercises.map((ex) => (
                  <div
                    key={ex.exerciseId}
                    className="py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                          ex.completed
                            ? 'bg-emerald-500 text-white'
                            : ex.completedSets > 0
                            ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {ex.name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        ({ex.muscleGroup})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pl-6 sm:pl-0 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                      <span>
                        სეტები: <b>{ex.completedSets}/{ex.plannedSets}</b>
                      </span>
                      {ex.maxWeightKg > 0 && (
                        <span>
                          მაქს: <b className="text-orange-600 dark:text-orange-400">{ex.maxWeightKg} კგ</b>
                        </span>
                      )}
                      {ex.volumeKg > 0 && (
                        <span>
                          ტონაჟი: <b>{ex.volumeKg.toLocaleString()} კგ</b>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-5xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToWorkout}
            className="min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ვარჯიშზე</span>
          </button>

          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500 shrink-0" />
              <span>სტატისტიკა & ისტორია</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              მიმდინარე კვირა: {formatGeorgianWeekRange(currentSnapshot.weekStart, currentSnapshot.weekEnd)} • შენახულია {sortedArchives.length} არქივული კვირა
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`min-h-11 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              activeTab === 'calendar'
                ? 'bg-orange-600/15 border-orange-500 text-orange-600 dark:text-orange-400'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4 text-orange-500" />
            <span>კალენდარი / წინა კვირა</span>
          </button>

          <button
            type="button"
            onClick={handleSaveSnapshotClick}
            className={`min-h-11 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              justSavedSnapshot
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {justSavedSnapshot ? (
              <>
                <Check className="w-4 h-4" />
                <span>კვირა შეინახა არქივში</span>
              </>
            ) : (
              <>
                <Archive className="w-4 h-4 text-orange-500" />
                <span>კვირის არქივში შენახვა</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenZhoraStatsChat}
            className="min-h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-orange-600/25 active:scale-95 transition-all"
          >
            <MessageSquare className="w-4 h-4" />
            <span>ჟორას ანალიზი ჩატში</span>
          </button>
        </div>
      </div>

      {/* 4 Top KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">კვირის შესრულება</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {currentSnapshot.completionPercent}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-1 tabular-nums">
            <span>
              {currentSnapshot.completedExercises}/{currentSnapshot.totalExercises} ვარჯიში
            </span>
            {completionDelta !== null && (
              <span
                className={`font-bold ${
                  completionDelta >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {completionDelta >= 0 ? `+${completionDelta}%` : `${completionDelta}%`} წინასთან
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">მიმდინარე ტონაჟი</span>
            <Dumbbell className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {currentSnapshot.totalVolumeKg.toLocaleString()}
            <span className="text-xs font-bold text-slate-400 ml-1">კგ</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-1 tabular-nums">
            <span>ჯამური აწეული წონა</span>
            {volumeDelta && (
              <span
                className={`font-bold ${
                  volumeDelta.pct >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {volumeDelta.pct >= 0 ? `+${volumeDelta.pct}%` : `${volumeDelta.pct}%`}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">შესრულებული სეტები</span>
            <TrendingUp className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {currentSnapshot.totalSetsCompleted}
            <span className="text-sm font-bold text-slate-400">
              /{currentSnapshot.totalPlannedSets}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {currentSnapshot.activeDaysCompleted} სრული სავარჯიშო დღე
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">წონის რეკომენდაცია</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {recommendations.length}
            <span className="text-xs font-bold text-slate-400 ml-1">ვარჯიში</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {exercisePRs.length} დაფიქსირებული PR
          </div>
        </div>
      </section>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: 'overview' as const, label: 'მიმოხილვა & გრაფიკები', count: undefined },
          { id: 'calendar' as const, label: 'კალენდარი & წინა კვირა', count: undefined },
          {
            id: 'zhora' as const,
            label: 'ჟორას კონტროლი & წონები',
            count: recommendations.length > 0 ? recommendations.length : undefined,
          },
          {
            id: 'history' as const,
            label: 'ყველა კვირის ისტორია',
            count: sortedArchives.length + 1,
          },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all border ${
                isActive
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm shadow-orange-600/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & CHARTS */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Zhora Quick Control Banner */}
          <div className="rounded-2xl border border-orange-500/25 bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-transparent p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <ZhoraAvatarBadge
                mood={recommendations.length > 0 ? 'cheer' : 'idle'}
                isSpeaking={recommendations.length > 0}
                size="lg"
                frameShape={coachFrameShape}
                ringStyle={coachRingStyle}
                ringColor={coachRingColor}
                bgStyle={coachBgStyle}
                bgColor={coachBgColor}
                bgImage={coachBgImage}
              />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  ჟორას სტატისტიკური კონტროლი
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {recommendations.length > 0
                    ? `აღმოჩენილია ${recommendations.length} ვარჯიში, სადაც სტაბილურად დახურე ყველა სეტი და მზად ხარ წონის გაზრდისთვის.`
                    : 'ჟორა აკვირდება შენს ყოველ სეტსა და კვირას — ვარჯიშების 100%-ით დახურვისთანავე შემოგთავაზებს ახალ წონებს.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {recommendations.length > 0 && (
                <button
                  type="button"
                  onClick={onApplyAllWeightRecommendations}
                  className="min-h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>ყველა წონის გაზრდა ({recommendations.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('zhora')}
                className="min-h-11 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-orange-500/40 text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <span>დეტალები</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Weekly Trend Bar Chart */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    კვირების დინამიკა
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    ბოლო {chartWeeks.length} კვირის შედარება (მიმდინარე + არქივი)
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  <button
                    type="button"
                    onClick={() => setChartMetric('volume')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                      chartMetric === 'volume'
                        ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    ტონაჟი (კგ)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric('completion')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                      chartMetric === 'completion'
                        ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    შესრულება (%)
                  </button>
                </div>
              </div>

              <div className="h-48 pt-4 flex items-end justify-between gap-2">
                {chartWeeks.map((item) => {
                  const val =
                    chartMetric === 'volume' ? item.volumeKg : item.completionPercent;
                  const pctHeight =
                    chartMetric === 'volume'
                      ? Math.max(6, Math.round((val / maxChartVolume) * 100))
                      : Math.max(6, val);

                  return (
                    <div
                      key={item.id}
                      title={`${item.fullRange}: ${item.volumeKg.toLocaleString()} კგ • ${item.completionPercent}%`}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0 group"
                    >
                      <span className="text-[10px] font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300 truncate max-w-full">
                        {chartMetric === 'volume'
                          ? val >= 1000
                            ? `${(val / 1000).toFixed(1)}t`
                            : `${val}`
                          : `${val}%`}
                      </span>
                      <div className="w-full max-w-[40px] flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-500 ${
                            item.isCurrent
                              ? chartMetric === 'volume'
                                ? 'bg-orange-500 shadow-sm shadow-orange-500/30'
                                : 'bg-emerald-500 shadow-sm shadow-emerald-500/30'
                              : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-orange-400/70'
                          }`}
                          style={{ height: `${val === 0 ? 5 : pctHeight}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-bold truncate max-w-full ${
                          item.isCurrent
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Muscle Group Volume Distribution */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  კუნთების ჯგუფების დატვირთვა
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  მიმდინარე კვირის შესრულებული სეტები და ტონაჟი
                </p>
              </div>

              {muscleBreakdown.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-center text-xs text-slate-400 dark:text-slate-500 px-4">
                  მონიშნე შესრულებული სეტები მიმდინარე კვირაში — აქ გამოჩნდება კუნთების დატვირთვის განაწილება.
                </div>
              ) : (
                <div className="space-y-3">
                  {muscleBreakdown.slice(0, 6).map((row) => {
                    const usesVolume = muscleBreakdown.some((m) => m.volumeKg > 0);
                    const score = usesVolume ? row.volumeKg : row.sets;
                    const widthPct = Math.max(8, Math.round((score / maxMuscleScore) * 100));

                    return (
                      <div key={row.muscle} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {row.muscle}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {row.sets} სეტი
                            {row.volumeKg > 0 ? ` • ${row.volumeKg.toLocaleString()} კგ` : ''}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-orange-500 transition-all duration-500"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Personal Records Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  პირადი რეკორდები (PR) ყველა კვირიდან
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                ტოპ {Math.min(8, exercisePRs.length)}
              </span>
            </div>

            {exercisePRs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                ჯერ რეკორდები არ დაფიქსირებულა — დაასრულე სეტები სამუშაო წონებით და PR-ები ავტომატურად ჩაიწერება.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {exercisePRs.slice(0, 8).map((pr) => (
                  <div
                    key={pr.exerciseName}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-1.5"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {pr.muscleGroup}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {pr.exerciseName}
                      </div>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 pt-1">
                      <span className="text-lg font-black text-orange-600 dark:text-orange-400 font-mono tabular-nums">
                        {pr.maxWeightKg} კგ
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatShortGeorgianDate(pr.weekStart)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ZHORA PROGRESSIVE OVERLOAD & PLAN CONTROL */}
      {activeTab === 'zhora' && (
        <div className="space-y-5">
          {/* Zhora Advisory Header */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <ZhoraAvatarBadge
                mood="cheer"
                isSpeaking={recommendations.length > 0}
                size="lg"
                frameShape={coachFrameShape}
                ringStyle={coachRingStyle}
                ringColor={coachRingColor}
                bgStyle={coachBgStyle}
                bgColor={coachBgColor}
                bgImage={coachBgImage}
              />
              <div className="min-w-0">
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  ჟორას პროგრესული დატვირთვა და გეგმის კონტროლი
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  სტატისტიკის საფუძველზე შერჩეული წონების გაზრდა და კვირის დისციპლინის ანალიზი
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {recommendations.length > 0 && (
                <button
                  type="button"
                  onClick={onApplyAllWeightRecommendations}
                  className="min-h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>ყველა წონის გაზრდა ({recommendations.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenZhoraStatsChat}
                className="min-h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                <span>ჰკითხე ჟორას ჩატში</span>
              </button>
            </div>
          </div>

          {/* Weight Recommendations List */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              შემოთავაზებული წონების გაზრდა ({recommendations.length})
            </h3>

            {recommendations.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
                <Dumbbell className="w-7 h-7 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  ამ ეტაპზე ყველა წონა ოპტიმალურია
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  როგორც კი რომელიმე ვარჯიშზე ყველა სეტს სუფთად დაასრულებ მითითებული სამუშაო წონით, ჟორა აქ გამოგიტანს ზუსტ +კგ შეთავაზებას.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recommendations.map((rec) => (
                  <div
                    key={`${rec.dayId}_${rec.exerciseId}`}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-orange-600 dark:text-orange-400">
                          {rec.dayName} • {rec.muscleGroup}
                        </span>
                        <span
                          className={`font-bold ${
                            rec.confidence === 'high'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {rec.confidence === 'high' ? 'მაღალი მზადყოფნა' : 'მზად არის'}
                        </span>
                      </div>

                      <h4 className="text-sm font-black text-slate-900 dark:text-white">
                        {rec.exerciseName}
                      </h4>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {rec.reason}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="font-mono text-xs tabular-nums flex items-center gap-1.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {rec.currentWeightKg} კგ
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          {rec.recommendedWeightKg} კგ
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          (+{rec.deltaKg} კგ)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onApplyWeightRecommendation(rec)}
                        className="min-h-10 px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1 active:scale-95 transition-all shrink-0"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>გაზრდა</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Plan Control Audit Insights */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              გეგმის კონტროლი & აუდიტი ({insights.length})
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.map((ins) => {
                const iconEl =
                  ins.severity === 'positive' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : ins.severity === 'warning' ? (
                    <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  );

                return (
                  <div
                    key={ins.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {iconEl}
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                          {ins.title}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                        {ins.description}
                      </p>
                    </div>

                    {ins.dayId && (
                      <div className="pl-6">
                        <button
                          type="button"
                          onClick={() => onSelectDayAndGo(ins.dayId!)}
                          className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline inline-flex items-center gap-1"
                        >
                          <span>დღეზე გადასვლა</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CALENDAR & PAST WEEK DATA ENTRY */}
      {activeTab === 'calendar' && (
        <PastWeekCalendarEditor
          currentSnapshot={currentSnapshot}
          archives={archives}
          legacyHistory={legacyHistory}
          days={days}
          programId={programId}
          programTitle={programTitle}
          onSaveArchiveForWeek={onSaveArchiveForWeek}
          onSaveCurrentWeekSnapshot={handleSaveSnapshotClick}
          onSelectDayAndGo={onSelectDayAndGo}
          onGoToWorkout={onBackToWorkout}
        />
      )}

      {/* TAB 3: ALL WEEKS ARCHIVE & LIVE HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-3.5">
          {/* Live Current Week Card */}
          <div className="rounded-2xl border border-orange-500/35 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => toggleExpandWeek('current_live')}
                className="flex items-start sm:items-center gap-3 text-left flex-1 min-w-0"
              >
                <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      მიმდინარე კვირა ({formatGeorgianWeekRange(currentSnapshot.weekStart, currentSnapshot.weekEnd)})
                    </span>
                    <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                      • ლაივ პროგრესი
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {currentSnapshot.programTitle} • {currentSnapshot.completionPercent}% ({currentSnapshot.completedExercises}/{currentSnapshot.totalExercises} ვარჯ.) • {currentSnapshot.totalVolumeKg.toLocaleString()} კგ
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={handleSaveSnapshotClick}
                  className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <Archive className="w-3.5 h-3.5 text-orange-500" />
                  <span>არქივში ჩაწერა</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleExpandWeek('current_live')}
                  className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                  aria-label="მიმდინარე კვირის დეტალები"
                >
                  {expandedWeekIds.current_live ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {expandedWeekIds.current_live && renderWeekDaysBreakdown(currentSnapshot)}
          </div>

          {/* Saved Weekly Archives */}
          {sortedArchives.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 p-6 text-center space-y-3">
              <Archive className="w-7 h-7 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                არქივირებული კვირები ჯერ ცარიელია
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                ყოველი კვირის დასრულებისას მიმდინარე კვირა ავტომატურად გადავა არქივში, ან შეგიძლიათ კალენდრიდან ჩაწეროთ წინა კვირების მონაცემები.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className="min-h-10 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Calendar className="w-4 h-4" />
                <span>კალენდრიდან წინა კვირის ჩაწერა</span>
              </button>
            </div>
          ) : (
            sortedArchives.map((arch) => {
              const isExpanded = Boolean(expandedWeekIds[arch.id]);
              return (
                <div
                  key={arch.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpandWeek(arch.id)}
                      className="flex items-start sm:items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center font-mono text-xs font-black shrink-0 tabular-nums">
                        {arch.completionPercent}%
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          კვირა: {formatGeorgianWeekRange(arch.weekStart, arch.weekEnd)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {arch.programTitle} • {arch.completedExercises}/{arch.totalExercises} ვარჯ. • {arch.totalSetsCompleted} სეტი • {arch.totalVolumeKg.toLocaleString()} კგ
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {confirmDeleteId === arch.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteArchive(arch.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-9 px-3 rounded-lg bg-rose-600 text-white text-xs font-bold"
                          >
                            წაშლა
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-9 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300"
                          >
                            გაუქმება
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(arch.id)}
                          className="w-10 h-10 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors"
                          aria-label="არქივის წაშლა"
                          title="არქივის წაშლა"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleExpandWeek(arch.id)}
                        className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                        aria-label="კვირის დეტალების ნახვა"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && renderWeekDaysBreakdown(arch)}
                </div>
              );
            })
          )}

          {/* Legacy Summary History (if user had older sessions before weekly archives existed) */}
          {legacyHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                წინა სესიების მოკლე ჩანაწერები ({legacyHistory.length})
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {legacyHistory.slice(0, 12).map((h) => (
                  <div
                    key={h.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {h.dayName} — {h.dayTitle}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {h.date} • {h.completedExercisesCount}/{h.totalExercisesCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
