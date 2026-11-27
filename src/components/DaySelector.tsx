import React from 'react';
import { WorkoutDay } from '../types/workout';
import { Check, MoonStar } from 'lucide-react';

interface DaySelectorProps {
  days: WorkoutDay[];
  selectedDayId: string;
  onSelectDay: (dayId: string) => void;
  todayDayId: string;
  perDayStats: Record<string, { total: number; completed: number; percent: number }>;
}

export const DaySelector: React.FC<DaySelectorProps> = ({
  days,
  selectedDayId,
  onSelectDay,
  todayDayId,
  perDayStats,
}) => {
  return (
    <div className="w-full max-w-full">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
          კვირის განრიგი
        </span>
        <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
          დღეს: <strong className="text-slate-800 dark:text-slate-200">{days.find(d => d.id === todayDayId)?.name}</strong>
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2 w-full">
        {days.map((day) => {
          const isSelected = day.id === selectedDayId;
          const isToday = day.id === todayDayId;
          const stat = perDayStats[day.id] || { total: 0, completed: 0, percent: 0 };
          const isComplete = day.isRestDay ? false : stat.total > 0 && stat.completed === stat.total;
          const hasProgress = !day.isRestDay && stat.completed > 0;

          return (
            <button
              key={day.id}
              onClick={() => onSelectDay(day.id)}
              className={`min-h-[54px] sm:min-h-[68px] p-1 sm:p-2 rounded-xl text-center flex flex-col items-center justify-between transition-all relative border min-w-0 w-full ${
                isSelected
                  ? 'bg-orange-600 text-white border-orange-500 shadow-md shadow-orange-600/25 ring-2 ring-orange-500/30'
                  : isToday
                  ? 'bg-white dark:bg-slate-900 border-orange-500/60 text-slate-800 dark:text-slate-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {/* Day short name + subtle today dot */}
              <div className="flex items-center justify-center gap-0.5 max-w-full">
                {isToday && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isSelected ? 'bg-white' : 'bg-orange-500'
                    }`}
                    title="დღეს"
                  />
                )}
                <span className={`text-[11px] sm:text-sm font-bold truncate leading-tight ${isSelected ? 'text-white' : 'text-slate-800 dark:text-slate-100'}`}>
                  {day.shortName}
                </span>
              </div>

              {/* Status Indicator */}
              <div className="flex items-center justify-center my-0.5">
                {day.isRestDay ? (
                  <MoonStar className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isSelected ? 'text-orange-200' : 'text-slate-400 dark:text-slate-500'}`} />
                ) : isComplete ? (
                  <div className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full flex items-center justify-center ${isSelected ? 'bg-white text-orange-600' : 'bg-emerald-500 text-white'}`}>
                    <Check className="w-2 h-2 sm:w-2.5 sm:h-2.5 stroke-[3]" />
                  </div>
                ) : (
                  <div className="text-[9px] sm:text-xs font-mono tabular-nums leading-none">
                    <span className={isSelected ? 'text-orange-100' : hasProgress ? 'text-emerald-500 font-semibold' : 'text-slate-400 dark:text-slate-500'}>
                      {stat.completed}/{stat.total}
                    </span>
                  </div>
                )}
              </div>

              {/* Mini progress bar under day */}
              {!day.isRestDay ? (
                <div className={`w-full h-1 rounded-full overflow-hidden ${isSelected ? 'bg-orange-700' : 'bg-slate-100 dark:bg-slate-800'}`}>
                  <div
                    className={`h-full transition-all duration-300 ${isSelected ? 'bg-white' : 'bg-emerald-500'}`}
                    style={{ width: `${stat.percent}%` }}
                  />
                </div>
              ) : (
                <div className="h-1" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
