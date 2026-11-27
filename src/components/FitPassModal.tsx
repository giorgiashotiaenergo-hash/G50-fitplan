import React, { useState } from 'react';
import { FITPASS_ACTIVITIES, FitPassActivityItem, convertFitPassToExercise } from '../data/fitpassActivities';
import { Exercise } from '../types/workout';
import { X, Plus, Waves, Sparkles, Activity, Zap, Trophy, Flame, Dumbbell, Coffee, Check, Clock, ShieldAlert } from 'lucide-react';
import { sound } from '../utils/audio';

interface FitPassModalProps {
  dayName: string;
  isOpen: boolean;
  onClose: () => void;
  onAddExercise: (exercise: Exercise) => void;
}

export const FitPassModal: React.FC<FitPassModalProps> = ({
  dayName,
  isOpen,
  onClose,
  onAddExercise,
}) => {
  const [selectedActivity, setSelectedActivity] = useState<FitPassActivityItem>(FITPASS_ACTIVITIES[0]);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  if (!isOpen) return null;

  const getActivityIcon = (iconName: string) => {
    switch (iconName) {
      case 'Waves':
        return <Waves className="w-5 h-5 text-cyan-500" />;
      case 'Sparkles':
        return <Sparkles className="w-5 h-5 text-purple-500" />;
      case 'Activity':
        return <Activity className="w-5 h-5 text-emerald-500" />;
      case 'Zap':
        return <Zap className="w-5 h-5 text-amber-500" />;
      case 'Trophy':
        return <Trophy className="w-5 h-5 text-yellow-500" />;
      case 'Flame':
        return <Flame className="w-5 h-5 text-rose-500" />;
      case 'Coffee':
        return <Coffee className="w-5 h-5 text-orange-500" />;
      default:
        return <Dumbbell className="w-5 h-5 text-orange-500" />;
    }
  };

  const handleAdd = (activity: FitPassActivityItem) => {
    const exercise = convertFitPassToExercise(activity);
    onAddExercise(exercise);
    sound.playCompleteChord();
    onClose();
  };

  const categories = [
    { id: 'all', label: 'ყველა' },
    { id: 'წყალი', label: 'აუზი' },
    { id: 'საბრძოლო', label: 'საბრძოლო' },
    { id: 'მოქნილობა', label: 'იოგა/პილატესი' },
    { id: 'თამაში', label: 'პადელი' },
    { id: 'კარდიო', label: 'სპინინგი' },
    { id: 'აღდგენა', label: 'საუნა' },
  ];

  const filtered = filterCategory === 'all'
    ? FITPASS_ACTIVITIES
    : FITPASS_ACTIVITIES.filter((a) => a.category === filterCategory);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold">
              <Waves className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>FitPass აქტივობის დამატება</span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 font-semibold">
                  {dayName}
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                აირჩიეთ ფიტპასის პარტნიორი სპორტული აქტივობა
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

        {/* Category filter tabs */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 overflow-x-auto flex gap-1.5 shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setFilterCategory(cat.id)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                filterCategory === cat.id
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* 2-Column Split: List + Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800">
          {/* Left Column: Activity List */}
          <div className="md:col-span-5 p-3 space-y-2 overflow-y-auto">
            {filtered.map((item) => {
              const isSelected = item.id === selectedActivity.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedActivity(item)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-cyan-50/70 dark:bg-cyan-950/30 border-cyan-500/50 shadow-sm ring-1 ring-cyan-500/30'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        {getActivityIcon(item.icon)}
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-tight">
                          {item.name}
                        </h4>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" /> {item.duration}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAdd(item);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold shadow-sm transition-all active:scale-95 shrink-0"
                    >
                      დამატება
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Activity Details */}
          <div className="md:col-span-7 p-4 sm:p-5 overflow-y-auto space-y-4 bg-slate-50/50 dark:bg-slate-950/30">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400">
                  {selectedActivity.category}
                </span>
                <span className="text-xs text-slate-500">
                  {selectedActivity.caloriesBurnedEst}
                </span>
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                {selectedActivity.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {selectedActivity.description}
              </p>
            </div>

            {/* What gear to bring */}
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                🎒 რა წავიღოთ თან (ჩანთაში):
              </span>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {selectedActivity.gearNeeded.map((gear, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                  >
                    • {gear}
                  </span>
                ))}
              </div>
            </div>

            {/* Execution instructions */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                📋 სწორი შესრულების რჩევები:
              </span>
              <div className="space-y-1.5">
                {selectedActivity.tips.map((tip, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <Check className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Breathing cue */}
            <div className="p-2.5 rounded-lg bg-cyan-50/70 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-800/40 text-xs text-cyan-800 dark:text-cyan-300">
              <strong className="block mb-0.5 font-bold">🫁 სუნთქვის ტექნიკა:</strong>
              <span>{selectedActivity.breathingCue}</span>
            </div>

            {/* Add Action Button */}
            <button
              onClick={() => handleAdd(selectedActivity)}
              className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-cyan-600/30 active:scale-98 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{dayName}-ს განრიგში დამატება</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
