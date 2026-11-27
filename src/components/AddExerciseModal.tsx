import React, { useState } from 'react';
import { Exercise } from '../types/workout';
import { X, Plus } from 'lucide-react';

interface AddExerciseModalProps {
  dayName: string;
  isOpen: boolean;
  onClose: () => void;
  onAddExercise: (exercise: Exercise) => void;
}

export const AddExerciseModal: React.FC<AddExerciseModalProps> = ({
  dayName,
  isOpen,
  onClose,
  onAddExercise,
}) => {
  const [name, setName] = useState('');
  const [setsReps, setSetsReps] = useState('3×12');
  const [muscleGroup, setMuscleGroup] = useState('მკერდი');
  const [videoUrl, setVideoUrl] = useState('');
  const [tip, setTip] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // Parse sets
    let sets = 3;
    const match = setsReps.match(/(\d+)\s*[x×]/i);
    if (match) {
      sets = parseInt(match[1], 10) || 3;
    }

    const newEx: Exercise = {
      id: `custom_${Date.now()}`,
      name: name.trim(),
      setsReps: setsReps.trim() || '3×12',
      muscleGroup: muscleGroup.trim() || 'ზოგადი',
      videoUrl: videoUrl.trim() || undefined,
      defaultSets: sets,
      defaultReps: setsReps.split(/[x×]/i)[1]?.trim() || '12',
      tips: tip.trim() ? [tip.trim()] : undefined,
      custom: true,
    };

    onAddExercise(newEx);
    setName('');
    setSetsReps('3×12');
    setVideoUrl('');
    setTip('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5 sm:p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
          ვარჯიშის დამატება
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          დაამატეთ ახალი ვარჯიში დღის განრიგში: <span className="text-orange-500 font-semibold">{dayName}</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              ვარჯიშის სახელი
            </label>
            <input
              type="text"
              required
              placeholder="მაგ. Incline Dumbbell Press"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                სეტები და გამეორებები
              </label>
              <input
                type="text"
                placeholder="3×12 ან 4×10"
                value={setsReps}
                onChange={(e) => setSetsReps(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                კუნთის ჯგუფი
              </label>
              <input
                type="text"
                placeholder="მკერდი, ზურგი..."
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              ვიდეო ბმული (არასავალდებულო)
            </label>
            <input
              type="url"
              placeholder="TikTok ან YouTube ბმული"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              რჩევა / ტექნიკა (არასავალდებულო)
            </label>
            <input
              type="text"
              placeholder="მაგ. იდაყვები 45 გრადუსზე..."
              value={tip}
              onChange={(e) => setTip(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-md shadow-orange-600/30 flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>დამატება</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
