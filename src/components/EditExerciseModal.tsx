import React, { useState, useEffect } from 'react';
import { Exercise } from '../types/workout';
import { X, Save, Edit3, Dumbbell, Video, AlertCircle, Wind } from 'lucide-react';

interface EditExerciseModalProps {
  exercise: Exercise | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedExercise: Exercise) => void;
}

export const EditExerciseModal: React.FC<EditExerciseModalProps> = ({
  exercise,
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('');
  const [setsReps, setSetsReps] = useState('');
  const [defaultSets, setDefaultSets] = useState(3);
  const [videoUrl, setVideoUrl] = useState('');
  const [suggestedWeights, setSuggestedWeights] = useState('');
  const [tipsText, setTipsText] = useState('');
  const [breathingCue, setBreathingCue] = useState('');
  const [mistakesText, setMistakesText] = useState('');

  useEffect(() => {
    if (exercise) {
      setName(exercise.name || '');
      setMuscleGroup(exercise.muscleGroup || '');
      setSetsReps(exercise.setsReps || '3×12');
      setDefaultSets(exercise.defaultSets || 3);
      setVideoUrl(exercise.videoUrl || '');
      setSuggestedWeights((exercise.suggestedWeights || []).join(', '));
      setTipsText((exercise.tips || []).join('\n'));
      setBreathingCue(exercise.breathingCue || '');
      setMistakesText((exercise.mistakesToAvoid || []).join('\n'));
    }
  }, [exercise, isOpen]);

  if (!isOpen || !exercise) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const weightsArr = suggestedWeights
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean);

    const tipsArr = tipsText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);

    const mistakesArr = mistakesText
      .split('\n')
      .map((m) => m.trim())
      .filter(Boolean);

    const updated: Exercise = {
      ...exercise,
      name: name.trim(),
      muscleGroup: muscleGroup.trim() || 'ზოგადი',
      setsReps: setsReps.trim() || `${defaultSets}×12`,
      defaultSets: Math.max(1, defaultSets),
      videoUrl: videoUrl.trim() || undefined,
      suggestedWeights: weightsArr.length > 0 ? weightsArr : undefined,
      tips: tipsArr.length > 0 ? tipsArr : undefined,
      breathingCue: breathingCue.trim() || undefined,
      mistakesToAvoid: mistakesArr.length > 0 ? mistakesArr : undefined,
    };

    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                ვარჯიშის სახელისა და დეტალების შეცვლა
              </h2>
              <p className="text-xs text-slate-500">
                შეცვალეთ სახელწოდება, კუნთი, სეტები ან ვიდეო გაიდი
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Exercise Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              ვარჯიშის სახელწოდება *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="მაგ: შტანგის ჟიმი ჰორიზონტალურ სკამზე"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Muscle Group & Sets/Reps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                კუნთების ჯგუფი
              </label>
              <input
                type="text"
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value)}
                placeholder="მაგ: მკერდი, ზურგი, ფეხები..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                სეტები & გამეორება (ტექსტი)
              </label>
              <input
                type="text"
                value={setsReps}
                onChange={(e) => setSetsReps(e.target.value)}
                placeholder="მაგ: 4×10 ან 3×12"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Default sets count & Suggested weights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                სეტების რაოდენობა
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={defaultSets}
                onChange={(e) => setDefaultSets(parseInt(e.target.value, 10) || 3)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                სამუშაო წონები (მძიმით გამოყოფილი)
              </label>
              <input
                type="text"
                value={suggestedWeights}
                onChange={(e) => setSuggestedWeights(e.target.value)}
                placeholder="20kg, 30kg, 40kg, 40kg"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Video URL */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              <Video className="w-3.5 h-3.5 text-orange-500" />
              <span>ვიდეო ბმული (TikTok ან YouTube)</span>
            </label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://vt.tiktok.com/... ან https://youtube.com/watch?v=..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Tips & Breathing */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                ტექნიკის რჩევები (თითო ხაზზე თითო)
              </label>
              <textarea
                rows={3}
                value={tipsText}
                onChange={(e) => setTipsText(e.target.value)}
                placeholder="ბეჭები შეკრული&#10;დაშვება 2 წამი, აწევა 1 წამი&#10;სრული ამპლიტუდა"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                <Wind className="w-3.5 h-3.5 text-teal-500" />
                <span>სუნთქვის წესი</span>
              </label>
              <input
                type="text"
                value={breathingCue}
                onChange={(e) => setBreathingCue(e.target.value)}
                placeholder="დაშვებისას ჩასუნთქვა, აწევისას ამოსუნთქვა."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Footer buttons */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs"
            >
              გაუქმება
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-orange-600/30 transition-all active:scale-95"
            >
              <Save className="w-4 h-4" />
              <span>შენახვა</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
