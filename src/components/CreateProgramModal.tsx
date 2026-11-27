import React, { useState, useMemo } from 'react';
import { WorkoutProgram, WorkoutDay, Exercise } from '../types/workout';
import { WORKOUT_PROGRAMS } from '../data/programs';
import { parseTextToProgram } from '../utils/textProgramParser';
import {
  X,
  Plus,
  Trash2,
  Dumbbell,
  Sparkles,
  Copy,
  Check,
  FileText,
  Sliders,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';
import { sound } from '../utils/audio';
import { WheelSelect } from './WheelSelect';
import confetti from 'canvas-confetti';

interface CreateProgramModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveProgram: (newProgram: WorkoutProgram) => void;
}

const BASE_WEEK_DAYS: Omit<WorkoutDay, 'exercises' | 'isRestDay' | 'title'>[] = [
  { id: 'monday', dayIndex: 1, name: 'ორშაბათი', shortName: 'ორშ' },
  { id: 'tuesday', dayIndex: 2, name: 'სამშაბათი', shortName: 'სამ' },
  { id: 'wednesday', dayIndex: 3, name: 'ოთხშაბათი', shortName: 'ოთხ' },
  { id: 'thursday', dayIndex: 4, name: 'ხუთშაბათი', shortName: 'ხუთ' },
  { id: 'friday', dayIndex: 5, name: 'პარასკევი', shortName: 'პარ' },
  { id: 'saturday', dayIndex: 6, name: 'შაბათი', shortName: 'შაბ' },
  { id: 'sunday', dayIndex: 7, name: 'კვირა', shortName: 'კვი' },
];

const SAMPLE_TEXT = `ჩემი 4-დღიანი სპლიტი

ორშაბათი — მკერდი, ტრიცეფსი & პრესი
- Barbell Bench Press 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Incline Chest Press 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Pec Deck 3×12 წონები: 30kg, 40kg, 40kg
- Triceps Pushdown 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- კარდიო 20 წუთი

სამშაბათი — ზურგი, კარდიო & პრესი
- Barbell Deadlift 3×10 წონები: 20kg, 30kg, 40kg
- Lat Pulldown 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Seated Cable Row 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Pull-up 3×10
- კარდიო დახრილ ბილიკზე 20 წუთი

ხუთშაბათი — ფეხები, წელი & პრესი
- Hyperextension 3×12 წონით
- Squat 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Leg Press 4×12 წონები: 20kg, 30kg, 40kg
- Leg Extension 3×12 წონები: 20kg, 30kg, 40kg
- Hanging Leg Raise 3×10

პარასკევი — მხრები, ბიცეფსი & პრესი
- Shoulder Press 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Lateral Raises 3×10 წონები: 20kg, 30kg, 40kg
- Dumbbell Curls 3×10 წონები: 20kg, 30kg, 40kg
- Barbell Preacher Curl 3×10 წონით`;

export const CreateProgramModal: React.FC<CreateProgramModalProps> = ({
  isOpen,
  onClose,
  onSaveProgram,
}) => {
  const [creationMode, setCreationMode] = useState<'text' | 'builder'>('text');

  // Text Mode state
  const [rawText, setRawText] = useState('');

  // Builder Mode state
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [badge, setBadge] = useState('ჩემი კოლექცია');
  const [goal, setGoal] = useState('კუნთოვანი ტონუსი და ფორმა');
  const [intensity, setIntensity] = useState<'ზომიერი' | 'საშუალო' | 'მაღალი' | 'ინტენსიური'>('საშუალო');
  const [iconName, setIconName] = useState('Dumbbell');

  // Days state: default to 4 workout days in "ჩემი 4-დღიანი სპლიტი" format (Mon, Tue, Thu, Fri)
  const [days, setDays] = useState<WorkoutDay[]>(() =>
    BASE_WEEK_DAYS.map((d) => {
      const isWorkout = ['monday', 'tuesday', 'thursday', 'friday'].includes(d.id);
      return {
        ...d,
        isRestDay: !isWorkout,
        title: isWorkout ? 'სავარჯიშო დღე' : 'დასვენება',
        exercises: isWorkout
          ? [
              {
                id: `ex_${d.id}_1`,
                name: 'საბაზისო ვარჯიში',
                setsReps: '4×10',
                muscleGroup: 'ზოგადი',
                defaultSets: 4,
                defaultReps: '10',
                suggestedWeights: ['20kg', '30kg', '40kg', '40kg'],
              },
            ]
          : [],
      };
    })
  );

  const [activeDayTab, setActiveDayTab] = useState('monday');

  // Parse raw text in real time
  const parsedResult = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseTextToProgram(rawText);
  }, [rawText]);

  if (!isOpen) return null;

  const handleTemplateClone = (templateId: string) => {
    const tmpl = WORKOUT_PROGRAMS.find((p) => p.id === templateId);
    if (!tmpl) return;

    setTitle(`${tmpl.title} (კოპია)`);
    setTagline(tmpl.tagline);
    setBadge('პერსონალური');
    setGoal(tmpl.goal);
    setIntensity(tmpl.intensity);
    setIconName(tmpl.iconName);
    const clonedDays: WorkoutDay[] = JSON.parse(JSON.stringify(tmpl.days));
    setDays(clonedDays);
  };

  const handleToggleDayRest = (dayId: string) => {
    setDays((prev) =>
      prev.map((d) => {
        if (d.id === dayId) {
          const nextRest = !d.isRestDay;
          return {
            ...d,
            isRestDay: nextRest,
            title: nextRest ? 'დასვენება' : d.title === 'დასვენება' ? 'სავარჯიშო დღე' : d.title,
            exercises: nextRest
              ? []
              : d.exercises.length === 0
              ? [
                  {
                    id: `ex_${d.id}_${Date.now()}`,
                    name: 'ახალი ვარჯიში',
                    setsReps: '3×12',
                    muscleGroup: 'ზოგადი',
                    defaultSets: 3,
                    defaultReps: '12',
                  },
                ]
              : d.exercises,
          };
        }
        return d;
      })
    );
  };

  const handleDayTitleChange = (dayId: string, val: string) => {
    setDays((prev) =>
      prev.map((d) => (d.id === dayId ? { ...d, title: val } : d))
    );
  };

  const handleAddExercise = (dayId: string) => {
    const newEx: Exercise = {
      id: `ex_${dayId}_${Date.now()}`,
      name: 'ახალი ვარჯიში',
      setsReps: '3×12',
      muscleGroup: 'ზოგადი',
      defaultSets: 3,
      defaultReps: '12',
      custom: true,
    };

    setDays((prev) =>
      prev.map((d) =>
        d.id === dayId ? { ...d, exercises: [...d.exercises, newEx] } : d
      )
    );
  };

  const handleRemoveExercise = (dayId: string, exId: string) => {
    setDays((prev) =>
      prev.map((d) =>
        d.id === dayId
          ? { ...d, exercises: d.exercises.filter((e) => e.id !== exId) }
          : d
      )
    );
  };

  const handleUpdateExField = (
    dayId: string,
    exId: string,
    field: keyof Exercise,
    val: unknown
  ) => {
    setDays((prev) =>
      prev.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          exercises: d.exercises.map((e) => {
            if (e.id !== exId) return e;
            const updated = { ...e, [field]: val };
            if (field === 'setsReps' && typeof val === 'string') {
              const match = val.match(/^(\d+)/);
              if (match) updated.defaultSets = parseInt(match[1], 10);
            }
            return updated;
          }),
        };
      })
    );
  };

  // Save parsed text collection
  const handleSaveTextProgram = () => {
    if (!parsedResult || parsedResult.totalExercises === 0) return;

    sound.playWorkoutFinish();
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.6 },
    });

    onSaveProgram(parsedResult.program);
    onClose();
  };

  // Transfer text-parsed program into builder for fine-tuning
  const handleTransferToBuilder = () => {
    if (!parsedResult) return;
    setTitle(parsedResult.program.title);
    setTagline(parsedResult.program.tagline);
    setDays(parsedResult.program.days);
    setCreationMode('builder');
    sound.playTick();
  };

  // Save builder program
  const handleSaveBuilder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const activeDaysCount = days.filter((d) => !d.isRestDay).length;

    const newProg: WorkoutProgram = {
      id: `custom_prog_${Date.now()}`,
      title: title.trim(),
      tagline: tagline.trim() || `${activeDaysCount} სავარჯიშო დღე კვირაში`,
      badge: badge.trim() || 'ჩემი კოლექცია',
      goal: goal.trim() || 'კუნთოვანი ტონუსი და ფორმა',
      intensity,
      daysPerWeek: activeDaysCount || 3,
      durationWeeks: '8-12 კვირა',
      description: `თქვენ მიერ შექმნილი პერსონალური სავარჯიშო პროგრამა: ${title}.`,
      suitableFor: 'ყველა დონისთვის',
      iconName,
      days,
      custom: true,
    };

    sound.playWorkoutFinish();
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.6 },
    });

    onSaveProgram(newProg);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-orange-600/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                ახალი სავარჯიშო კოლექციის შექმნა
              </h2>
              <p className="text-xs text-slate-500">
                ტექსტური იმპორტით ან ინტერაქტიული კონსტრუქტორით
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

        {/* Mode Switcher Tabs */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/60 p-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCreationMode('text')}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
              creationMode === 'text'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4 text-orange-500" />
            <span>📝 ტექსტით დამატება (დაკოპირებული ტექსტი)</span>
          </button>

          <button
            type="button"
            onClick={() => setCreationMode('builder')}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
              creationMode === 'builder'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-4 h-4 text-orange-500" />
            <span>🛠️ კონსტრუქტორი (დღეების მიხედვით)</span>
          </button>
        </div>

        {/* Scrollable Body: TEXT MODE */}
        {creationMode === 'text' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  <span>ჩასვით დაკოპირებული ტექსტი ან Excel ცხრილი</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  მხარდაჭერილია Excel/Sheets-ის უჯრედები, ტაბულაციები, დღეები (დღე 1–4 ან ორშ-პარ), სეტები და წონები.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setRawText(SAMPLE_TEXT)}
                className="px-3 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 text-xs font-bold transition-colors border border-orange-500/20 flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>📋 ნიმუშის ჩასმა</span>
              </button>
            </div>

            {/* Raw Textarea */}
            <div className="space-y-1">
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={10}
                placeholder={`მაგალითი 1 (პირდაპირ Excel-იდან დაკოპირებული ცხრილი ან ტექსტი):
ორშაბათი — მკერდი + ტრიცეფსი
Chest Press	4x10	20kg, 30kg, 40kg, 40kg
Incline Dumbbell Press	3x10	20kg, 30kg, 40kg

მაგალითი 2 (4-დღიანი სპლიტი: დღე 1 = ორშ, დღე 2 = სამშ, დღე 3 = ხუთშ, დღე 4 = პარ):
დღე 1 — მკერდი, ტრიცეფსი & პრესი
- Incline Bench Press 4×10 წონები: 20kg, 30kg, 40kg, 40kg
- Dumbbell Fly 3×12 წონები: 12kg, 14kg, 16kg

დღე 2 — ზურგი & კარდიო
- Lat Pulldown 4×10 წონები: 35kg, 45kg, 55kg, 60kg`}
                className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono text-xs sm:text-sm leading-relaxed outline-none focus:ring-2 focus:ring-orange-500 transition-all"
              />
              <span className="text-[11px] text-slate-400 block px-1">
                💡 დღე 1 ➔ ორშაბათი, დღე 2 ➔ სამშაბათი, დღე 3 ➔ ხუთშაბათი, დღე 4 ➔ პარასკევი (ოთხ, შაბ, კვ = დასვენება). წონები ავტომატურად ჩაჯდება სეტებში!
              </span>
            </div>

            {/* Parsed Live Preview Section */}
            {parsedResult && parsedResult.totalExercises > 0 ? (
              <div className="p-4 rounded-2xl bg-orange-50/50 dark:bg-orange-950/20 border border-orange-500/30 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 block">
                      ამოცნობილი კოლექცია
                    </span>
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      {parsedResult.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-orange-500/20 text-orange-700 dark:text-orange-300 font-bold text-xs font-mono">
                      📅 {parsedResult.activeDaysCount} სავარჯიშო დღე
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs font-mono">
                      💪 {parsedResult.totalExercises} ვარჯიში
                    </span>
                  </div>
                </div>

                {/* Day Previews */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {parsedResult.program.days
                    .filter((d) => !d.isRestDay)
                    .map((d) => (
                      <div
                        key={d.id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5 font-bold">
                          <span className="text-orange-600 dark:text-orange-400">
                            {d.name} — {d.title}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            {d.exercises.length} ვარჯიში
                          </span>
                        </div>

                        <ul className="space-y-1">
                          {d.exercises.map((ex, i) => (
                            <li key={i} className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                              <span className="truncate mr-2">• {ex.name}</span>
                              <span className="font-mono text-slate-400 shrink-0 text-[11px]">
                                {ex.setsReps}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={handleTransferToBuilder}
                    className="text-xs text-orange-600 dark:text-orange-400 hover:underline font-bold"
                  >
                    🛠️ გადატანა კონსტრუქტორში დამატებითი დეტალებისთვის
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveTextProgram}
                    className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-sm shadow-lg shadow-orange-600/30 transition-transform active:scale-95 flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>კოლექციის შექმნა & გააქტიურება</span>
                  </button>
                </div>
              </div>
            ) : rawText.trim() ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
                ტექსტში ვარჯიშები ვერ ამოიცნო. დარწმუნდით, რომ თითო ვარჯიში წერია ცალკე ხაზზე (მაგ. «Bench Press 3x12»).
              </div>
            ) : null}
          </div>
        )}

        {/* Scrollable Body: BUILDER MODE */}
        {creationMode === 'builder' && (
          <form onSubmit={handleSaveBuilder} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* Quick Clone Template Strip */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Copy className="w-3.5 h-3.5 text-orange-500" />
                <span>გსურთ არსებული გეგმიდან დაკოპირება? (არასავალდებულო):</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WORKOUT_PROGRAMS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleTemplateClone(p.id)}
                    className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500 text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    📋 {p.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Basic Program Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  კოლექციის სახელი *
                </label>
                <input
                  type="text"
                  required
                  placeholder="მაგ. ჩემი 3-დღიანი გეგმა, საზაფხულო რელიეფი..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  მოკლე დევიზი / ქვესათაური
                </label>
                <input
                  type="text"
                  placeholder="მაგ. მკერდის და მხრების გაზრდაზე ფოკუსირებით"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  მთავარი მიზანი
                </label>
                <input
                  type="text"
                  placeholder="მაგ. წონაში კლება, მასა, ძალა, ტონუსი"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ინტენსივობა
                  </label>
                  <WheelSelect
                    value={intensity}
                    modalTitle="ინტენსივობა"
                    onChange={(val) => setIntensity(val as unknown as 'ზომიერი' | 'საშუალო' | 'მაღალი' | 'ინტენსიური')}
                    triggerClassName="w-full justify-start text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                    options={[
                      { value: 'ზომიერი', label: 'ზომიერი' },
                      { value: 'საშუალო', label: 'საშუალო' },
                      { value: 'მაღალი', label: 'მაღალი' },
                      { value: 'ინტენსიური', label: 'ინტენსიური' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    იარლიყი
                  </label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>
            </div>

            {/* Days Tabs Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  კვირის განრიგი (7 დღე)
                </label>
                <span className="text-xs text-orange-600 dark:text-orange-400 font-bold font-mono">
                  {days.filter((d) => !d.isRestDay).length} სავარჯიშო დღე
                </span>
              </div>

              {/* Day selection tabs */}
              <div className="grid grid-cols-7 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {days.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setActiveDayTab(d.id)}
                    className={`py-2 px-1 rounded-lg text-center transition-all ${
                      activeDayTab === d.id
                        ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <span className="block text-xs font-bold">{d.shortName}</span>
                    <span className="block text-[10px] text-slate-400">
                      {d.isRestDay ? 'დასვ' : `${d.exercises.length} ვარჯ`}
                    </span>
                  </button>
                ))}
              </div>

              {/* Active Day Configuration */}
              {(() => {
                const currentDay = days.find((d) => d.id === activeDayTab) || days[0];

                return (
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-slate-900 dark:text-white">
                            {currentDay.name}
                          </span>
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                              currentDay.isRestDay
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                                : 'bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-400'
                            }`}
                          >
                            {currentDay.isRestDay ? 'დასვენების დღე' : 'ვარჯიშის დღე'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleDayRest(currentDay.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            currentDay.isRestDay
                              ? 'bg-orange-600 text-white hover:bg-orange-500'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300'
                          }`}
                        >
                          {currentDay.isRestDay ? 'ვარჯიშის დამატება ამ დღეს' : 'დასვენების დღედ მონიშვნა'}
                        </button>
                      </div>
                    </div>

                    {!currentDay.isRestDay && (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            დღის ფოკუსი / სათაური
                          </label>
                          <input
                            type="text"
                            value={currentDay.title}
                            onChange={(e) => handleDayTitleChange(currentDay.id, e.target.value)}
                            placeholder="მაგ. მკერდი + ტრიცეფსი, ზურგი, ფეხები..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold outline-none focus:ring-1 focus:ring-orange-500"
                          />
                        </div>

                        {/* Exercise rows */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                            <span>სავარჯიშოების ჩამონათვალი ({currentDay.exercises.length})</span>
                            <button
                              type="button"
                              onClick={() => handleAddExercise(currentDay.id)}
                              className="text-orange-500 hover:text-orange-600 flex items-center gap-1 font-bold"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>ვარჯიშის დამატება</span>
                            </button>
                          </div>

                          {currentDay.exercises.map((ex, exIdx) => (
                            <div
                              key={ex.id}
                              className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                            >
                              <div className="sm:col-span-1 text-xs font-bold font-mono text-slate-400 text-center">
                                #{exIdx + 1}
                              </div>

                              <div className="sm:col-span-4">
                                <input
                                  type="text"
                                  value={ex.name}
                                  onChange={(e) =>
                                    handleUpdateExField(currentDay.id, ex.id, 'name', e.target.value)
                                  }
                                  placeholder="ვარჯიშის სახელი"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none"
                                />
                              </div>

                              <div className="sm:col-span-2">
                                <input
                                  type="text"
                                  value={ex.setsReps}
                                  onChange={(e) =>
                                    handleUpdateExField(currentDay.id, ex.id, 'setsReps', e.target.value)
                                  }
                                  placeholder="3×12"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono outline-none"
                                />
                              </div>

                              <div className="sm:col-span-4">
                                <input
                                  type="text"
                                  value={ex.videoUrl || ''}
                                  onChange={(e) =>
                                    handleUpdateExField(currentDay.id, ex.id, 'videoUrl', e.target.value)
                                  }
                                  placeholder="ვიდეოს ბმული (TikTok / YouTube / Shorts)..."
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none"
                                />
                              </div>

                              <div className="sm:col-span-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExercise(currentDay.id, ex.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                                  title="წაშლა"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-orange-600/30 transition-transform active:scale-95 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>კოლექციის შენახვა & გააქტიურება</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
