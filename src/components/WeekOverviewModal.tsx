import React from 'react';
import { WorkoutDay, WorkoutSessionHistory, ExerciseProgress } from '../types/workout';
import { X, RotateCcw, Download, Calendar, Trophy, CheckCircle, ChevronRight, Dumbbell } from 'lucide-react';

interface WeekOverviewModalProps {
  days: WorkoutDay[];
  progress: Record<string, ExerciseProgress>;
  history: WorkoutSessionHistory[];
  isOpen: boolean;
  onClose: () => void;
  onSelectDay: (dayId: string) => void;
  onResetWeekPrompt: () => void;
  onExportData: () => void;
  totalExercises: number;
  completedExercises: number;
  overallPercent: number;
  perDayStats: Record<string, { total: number; completed: number; percent: number }>;
}

export const WeekOverviewModal: React.FC<WeekOverviewModalProps> = ({
  days,
  progress,
  history,
  isOpen,
  onClose,
  onSelectDay,
  onResetWeekPrompt,
  onExportData,
  totalExercises,
  completedExercises,
  overallPercent,
  perDayStats,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-600/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              💪
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                კვირის მიმოხილვა
              </h2>
              <p className="text-xs text-slate-500">
                სრული პროგრესი და ყოველდღიური სტატისტიკა
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Main KPI Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
              <span className="text-xs text-slate-500 block mb-1">შესრულებული</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-emerald-500 tabular-nums">
                {completedExercises} <span className="text-sm font-normal text-slate-400">/ {totalExercises}</span>
              </span>
            </div>

            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
              <span className="text-xs text-slate-500 block mb-1">კვირის პროგრესი</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-orange-500 tabular-nums">
                {overallPercent}%
              </span>
            </div>

            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
              <span className="text-xs text-slate-500 block mb-1">სესიები ისტორიაში</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                {history.length}
              </span>
            </div>
          </div>

          {/* Days Breakdown Table (Matches Google Apps Script overview table) */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              ყოველდღიური გეგმა & შედეგები
            </h3>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
              {days.map((day) => {
                const stat = perDayStats[day.id] || { total: 0, completed: 0, percent: 0 };
                const isAllDone = !day.isRestDay && stat.total > 0 && stat.completed === stat.total;

                return (
                  <div
                    key={day.id}
                    onClick={() => {
                      onSelectDay(day.id);
                      onClose();
                    }}
                    className="p-3.5 sm:p-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-orange-500 transition-colors">
                          {day.name}
                        </span>
                        {day.isRestDay ? (
                          <span className="text-xs text-slate-400">· დასვენება</span>
                        ) : (
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            · {day.title}
                          </span>
                        )}
                      </div>

                      {/* Bar indicator */}
                      {!day.isRestDay && (
                        <div className="w-full max-w-xs bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isAllDone ? 'bg-emerald-500' : 'bg-orange-500'
                            }`}
                            style={{ width: `${stat.percent}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {day.isRestDay ? (
                        <span className="text-xs text-slate-400 font-mono">აღდგენა</span>
                      ) : (
                        <div className="text-right">
                          <div className="text-xs font-mono font-bold tabular-nums text-slate-700 dark:text-slate-300">
                            {stat.completed} / {stat.total}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {stat.percent}%
                          </div>
                        </div>
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-white transition-colors" />
                    </div>
                  </div>
                );
              })}

              {/* Total Week Footer Row */}
              <div className="p-4 bg-orange-600 text-white flex items-center justify-between font-bold text-sm">
                <span>სულ კვირა</span>
                <div className="flex items-center gap-4 font-mono tabular-nums">
                  <span>{completedExercises} / {totalExercises}</span>
                  <span>{overallPercent}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              onClick={onResetWeekPrompt}
              className="py-2.5 px-4 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-2 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ახალი კვირა (მონიშვნების გასუფთავება)</span>
            </button>

            <button
              onClick={onExportData}
              className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>მონაცემების ექსპორტი (JSON)</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
          >
            დახურვა
          </button>
        </div>
      </div>
    </div>
  );
};
