import React, { useState, useEffect } from 'react';
import { WorkoutProgram } from '../types/workout';
import { X, Save, Layers, Sparkles } from 'lucide-react';
import { WheelSelect } from './WheelSelect';

interface EditProgramModalProps {
  program: WorkoutProgram | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedProgram: WorkoutProgram) => void;
}

export const EditProgramModal: React.FC<EditProgramModalProps> = ({
  program,
  isOpen,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [badge, setBadge] = useState('');
  const [goal, setGoal] = useState('');
  const [intensity, setIntensity] = useState<'ზომიერი' | 'საშუალო' | 'მაღალი' | 'ინტენსიური'>('საშუალო');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (program) {
      setTitle(program.title || '');
      setTagline(program.tagline || '');
      setBadge(program.badge || '');
      setGoal(program.goal || '');
      setIntensity(program.intensity || 'საშუალო');
      setDescription(program.description || '');
    }
  }, [program, isOpen]);

  if (!isOpen || !program) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const updated: WorkoutProgram = {
      ...program,
      title: title.trim(),
      tagline: tagline.trim() || '4-დღიანი სავარჯიშო სისტემა',
      badge: badge.trim() || 'კოლექცია',
      goal: goal.trim() || 'კუნთების განვითარება და პროგრესი',
      intensity,
      description: description.trim() || 'პერსონალური სავარჯიშო პროგრამა.',
    };

    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                კოლექციის სახელის რედაქტირება
              </h2>
              <p className="text-xs text-slate-500">
                შეცვალეთ პროგრამის სახელწოდება, აღწერა და ნიშნული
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
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {/* Program Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              კოლექციის სახელწოდება *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="მაგ: ჩემი 4-დღიანი სპლიტი"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Badge & Intensity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                ნიშნული (Badge)
              </label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="მაგ: ჩემი რჩეული"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                ინტენსივობა
              </label>
              <WheelSelect
                value={intensity}
                modalTitle="ინტენსივობა"
                onChange={(val) => setIntensity(val as any)}
                triggerClassName="w-full justify-start text-left px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                options={[
                  { value: 'ზომიერი', label: 'ზომიერი' },
                  { value: 'საშუალო', label: 'საშუალო' },
                  { value: 'მაღალი', label: 'მაღალი' },
                  { value: 'ინტენსიური', label: 'ინტენსიური' },
                ]}
              />
            </div>
          </div>

          {/* Tagline */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              მოკლე ქვესათაური (Tagline)
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="მაგ: მკერდი, ზურგი, ფეხები და მხრები"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Goal */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              მთავარი მიზანი
            </label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="მაგ: კუნთოვანი მასა, ძალა და ტექნიკური სიზუსტე"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              სრული აღწერა
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="პროგრამის დეტალური აღწერა..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Actions */}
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
