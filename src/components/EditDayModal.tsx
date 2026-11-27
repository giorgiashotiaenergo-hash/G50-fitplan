import React, { useState, useEffect } from 'react';
import { WorkoutDay } from '../types/workout';
import { X, Save, Calendar, Sparkles, MoonStar, Dumbbell } from 'lucide-react';

interface EditDayModalProps {
  day: WorkoutDay | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedDay: WorkoutDay) => void;
}

export const EditDayModal: React.FC<EditDayModalProps> = ({
  day,
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [title, setTitle] = useState('');
  const [isRestDay, setIsRestDay] = useState(false);

  useEffect(() => {
    if (day) {
      setName(day.name || '');
      setShortName(day.shortName || '');
      setTitle(day.title || '');
      setIsRestDay(day.isRestDay || false);
    }
  }, [day, isOpen]);

  if (!isOpen || !day) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const updated: WorkoutDay = {
      ...day,
      name: name.trim(),
      shortName: shortName.trim() || name.trim().slice(0, 3),
      title: title.trim() || (isRestDay ? 'დასვენება' : 'ვარჯიში'),
      isRestDay,
    };

    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                დღის სახელის რედაქტირება
              </h2>
              <p className="text-xs text-slate-500">
                შეცვალეთ დღის სახელწოდება, ფოკუსი ან სტატუსი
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
          {/* Day Name & Short Name */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                დღის სახელი *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="მაგ: ორშაბათი"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                მოკლე
              </label>
              <input
                type="text"
                maxLength={4}
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="ორშ"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm text-center font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Day Focus / Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              დღის ფოკუსი & სათაური *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="მაგ: მკერდი + ტრიცეფსი"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              გამოჩნდება მთავარ გვერდზე: &quot;{name || 'დღე'} — {title || 'ფოკუსი'}&quot;
            </p>
          </div>

          {/* Rest Day Toggle */}
          <div className="pt-2">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="flex items-center gap-2.5">
                {isRestDay ? (
                  <MoonStar className="w-5 h-5 text-amber-500" />
                ) : (
                  <Dumbbell className="w-5 h-5 text-orange-500" />
                )}
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    {isRestDay ? 'დასვენების დღე (Rest Day)' : 'სავარჯიშო დღე (Active Workout)'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {isRestDay ? 'ამ დღეს ვარჯიში არ არის დაგეგმილი' : 'ამ დღეს სრულდება ვარჯიშები'}
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isRestDay}
                onChange={(e) => setIsRestDay(e.target.checked)}
                className="w-5 h-5 rounded text-orange-600 focus:ring-orange-500 border-slate-300 dark:border-slate-600"
              />
            </label>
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
