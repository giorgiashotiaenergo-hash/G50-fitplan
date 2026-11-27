import React, { useState } from 'react';
import { UserProfile } from '../types/workout';
import {
  calculateProfileMetrics,
  getGoalLabel,
  getExperienceLabel,
  getActivityLabel,
  DEFAULT_USER_PROFILE,
} from '../utils/profileCalculator';
import { sound } from '../utils/audio';
import { WheelSelect } from './WheelSelect';
import confetti from 'canvas-confetti';
import {
  X,
  User,
  Scale,
  Ruler,
  Activity,
  Flame,
  Droplets,
  Heart,
  ShieldAlert,
  Sparkles,
  Edit3,
  Check,
  Zap,
  Target,
  Calendar,
  Apple,
  Clock,
  ArrowRight,
  Info,
} from 'lucide-react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile?: UserProfile;
  onSaveProfile: (updated: UserProfile) => void;
  onOpenAIAssistant?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  onSaveProfile,
  onOpenAIAssistant,
}) => {
  const currentProfile = profile || DEFAULT_USER_PROFILE;
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<UserProfile>(currentProfile);

  // Recalculate metrics based on current or edited data
  const metrics = calculateProfileMetrics(isEditing ? formData : currentProfile);

  if (!isOpen) return null;

  const handleStartEdit = () => {
    setFormData(currentProfile);
    setIsEditing(true);
    sound.playTick();
  };

  const handleCancelEdit = () => {
    setFormData(currentProfile);
    setIsEditing(false);
    sound.playTick();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserProfile = {
      ...formData,
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(updated);
    setIsEditing(false);
    sound.playCompleteChord();
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.6 },
    });
  };

  const currentWeight = currentProfile.weightKg || 80;
  const targetWeight = currentProfile.targetWeightKg || currentWeight;
  const weightDiff = Math.round((targetWeight - currentWeight) * 10) / 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-600 to-amber-500 text-white flex items-center justify-center font-bold shadow-lg shadow-orange-500/20 shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                  {currentProfile.name ? `${currentProfile.name}-ს პროფილი` : 'ათლეტის პროფილი'}
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  AI აქტიური
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                ფიზიკური პარამეტრები, ბიომეტრია და პერსონალიზებული შედეგები
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isEditing && (
              <button
                type="button"
                onClick={handleStartEdit}
                className="px-3 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 text-xs font-bold flex items-center gap-1.5 transition-colors"
                title="პროფილის რედაქტირება"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>რედაქტირება</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="დახურვა"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {!isEditing ? (
            /* VIEW MODE: BIOMETRICS & TARGETS DASHBOARD */
            <div className="space-y-6">
              {/* Primary User Summary Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-transparent border border-orange-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-lg font-black text-slate-900 dark:text-white">
                      {currentProfile.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      • {currentProfile.age} წლის • {currentProfile.gender === 'male' ? 'მამრობითი' : currentProfile.gender === 'female' ? 'მდედრობითი' : 'სხვა'}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-orange-600 text-white">
                      {getExperienceLabel(currentProfile.experienceLevel)}
                    </span>
                  </div>
                  <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">
                    🎯 მთავარი მიზანი: {getGoalLabel(currentProfile.primaryGoal)}
                  </p>
                </div>

                {/* Weight Goal Progress Card */}
                <div className="bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-3 sm:p-4 min-w-[200px] shadow-xs">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500 dark:text-slate-400">მიმდინარე წონა</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">
                      {currentProfile.weightKg} კგ
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-500 dark:text-slate-400">სამიზნე წონა</span>
                    <span className="font-bold text-orange-500 font-mono">
                      {currentProfile.targetWeightKg || currentProfile.weightKg} კგ
                    </span>
                  </div>
                  {/* Subtle target diff pill */}
                  <div className="text-[10px] text-center py-1 rounded bg-slate-100 dark:bg-slate-700/60 font-semibold text-slate-700 dark:text-slate-300">
                    {weightDiff > 0
                      ? `+${weightDiff} კგ კუნთოვანი ზრდა`
                      : weightDiff < 0
                      ? `${weightDiff} კგ ცხიმის კლება`
                      : 'წონის შენარჩუნება / რეკომპოზიცია'}
                  </div>
                </div>
              </div>

              {/* Calculated Biometrics 4-Card Grid */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-orange-500" />
                    ბიომეტრიული ანალიზი (Mifflin-St Jeor & TDEE)
                  </h3>
                  <span className="text-[10px] text-slate-400">ავტომატურად დათვლილი</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* BMI */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">BMI ინდექსი</span>
                      <Scale className="w-3.5 h-3.5 text-orange-500" />
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono">
                      {metrics.bmi}
                    </div>
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border ${metrics.bmiColorClass}`}>
                      {metrics.bmiCategory}
                    </span>
                  </div>

                  {/* BMR */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">BMR (ბაზალური)</span>
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono">
                      {metrics.bmr}
                    </div>
                    <span className="text-[10px] text-slate-400 block">კკალ / მოსვენებისას</span>
                  </div>

                  {/* TDEE */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">TDEE (დღიური)</span>
                      <Flame className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono">
                      {metrics.tdee}
                    </div>
                    <span className="text-[10px] text-slate-400 block">შენარჩუნების კალორია</span>
                  </div>

                  {/* Target Calories */}
                  <div className="p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/30 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-orange-600 dark:text-orange-400 font-bold">სამიზნე კკალ</span>
                      <Zap className="w-3.5 h-3.5 text-orange-500" />
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-orange-600 dark:text-orange-400 font-mono">
                      {metrics.targetCalories}
                    </div>
                    <span className="text-[10px] font-bold text-orange-700 dark:text-orange-300 block">
                      მიზნისთვის დღეში
                    </span>
                  </div>
                </div>
              </div>

              {/* Daily Nutrition & Hydration Recommendations */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
                  <Apple className="w-4 h-4 text-emerald-500" />
                  დღიური კვებისა და აღდგენის სამიზნეები
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Protein */}
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold shrink-0">
                      🥩
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">დღიური ცილა (პროტეინი)</span>
                      <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                        {metrics.targetProteinGrams} გრამი
                      </span>
                    </div>
                  </div>

                  {/* Water */}
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold shrink-0">
                      <Droplets className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">დღიური სუფთა წყალი</span>
                      <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                        ~{metrics.targetWaterLiters} ლიტრი
                      </span>
                    </div>
                  </div>

                  {/* Training Frequency */}
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">სავარჯიშო გრაფიკი</span>
                      <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                        {currentProfile.weeklyTrainingDays} დღე / კვირაში
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Health, Injuries & Notes */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <span>ტრავმები & ფიზიკური შეზღუდვები:</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 pl-6">
                  {currentProfile.injuriesOrLimitations || 'არანაირი ტრავმა ან შეზღუდვა არ არის მითითებული.'}
                </p>

                {currentProfile.notes && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 mt-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                      პირადი შენიშვნა:
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 italic">
                      "{currentProfile.notes}"
                    </p>
                  </div>
                )}
              </div>

              {/* AI Personalization Advantage Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-amber-500/20">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      AI მორგებულია თქვენს ბიომეტრიაზე
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      ნებისმიერი სპლიტის გენერაცია ან კითხვა-პასუხი ითვალისწინებს თქვენს წონას ({currentProfile.weightKg}კგ), მიზანს ({getGoalLabel(currentProfile.primaryGoal)}) და ტრავმებს.
                    </p>
                  </div>
                </div>

                {onOpenAIAssistant && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAIAssistant();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-orange-600/20 transition-all shrink-0 active:scale-95"
                  >
                    <span>✨ AI სპლიტის მიღება</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* EDIT MODE: DETAILED USER FORM */
            <form onSubmit={handleSave} className="space-y-5">
              {/* Basic Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    სახელი
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="მაგ: გიორგი"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    ასაკი (წელი)
                  </label>
                  <input
                    type="number"
                    min="14"
                    max="90"
                    required
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: Number(e.target.value) || 25 })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    სქესი
                  </label>
                  <WheelSelect
                    value={formData.gender || 'male'}
                    modalTitle="სქესი"
                    onChange={(val) => setFormData({ ...formData, gender: val as any })}
                    triggerClassName="w-full justify-start text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    options={[
                      { value: 'male', label: 'მამრობითი' },
                      { value: 'female', label: 'მდედრობითი' },
                      { value: 'other', label: 'სხვა' },
                    ]}
                  />
                </div>
              </div>

              {/* Physical measurements: Weight, Height, Target Weight */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    მიმდინარე წონა (კგ)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="35"
                    max="250"
                    required
                    value={formData.weightKg}
                    onChange={(e) => setFormData({ ...formData, weightKg: Number(e.target.value) || 75 })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    სიმაღლე (სმ)
                  </label>
                  <input
                    type="number"
                    min="120"
                    max="230"
                    required
                    value={formData.heightCm}
                    onChange={(e) => setFormData({ ...formData, heightCm: Number(e.target.value) || 175 })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    სამიზნე წონა (კგ)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="35"
                    max="250"
                    value={formData.targetWeightKg || ''}
                    onChange={(e) => setFormData({ ...formData, targetWeightKg: Number(e.target.value) || undefined })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="მაგ: 83"
                  />
                </div>
              </div>

              {/* Training Goals & Frequency */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    მთავარი მიზანი
                  </label>
                  <WheelSelect
                    value={formData.primaryGoal}
                    modalTitle="მთავარი მიზანი"
                    onChange={(val) => setFormData({ ...formData, primaryGoal: val as any })}
                    triggerClassName="w-full justify-start text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    options={[
                      { value: 'hypertrophy', label: 'კუნთოვანი მასა (ჰიპერტროფია)' },
                      { value: 'strength', label: 'ძალისმიერი ბაზა' },
                      { value: 'fat_loss', label: 'ცხიმის წვა & რელიეფი' },
                      { value: 'health_mobility', label: 'ჯანმრთელობა & ტონუსი' },
                      { value: 'endurance', label: 'გამძლეობა & ფუნქციური' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    გამოცდილების დონე
                  </label>
                  <WheelSelect
                    value={formData.experienceLevel}
                    modalTitle="გამოცდილების დონე"
                    onChange={(val) => setFormData({ ...formData, experienceLevel: val as any })}
                    triggerClassName="w-full justify-start text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    options={[
                      { value: 'beginner', label: 'დამწყები (0-1 წელი)' },
                      { value: 'intermediate', label: 'საშუალო (1-3 წელი)' },
                      { value: 'advanced', label: 'გამოცდილი (3-5 წელი)' },
                      { value: 'athlete', label: 'ათლეტი / პროფი (5+ წელი)' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    ვარჯიში კვირაში (დღეები)
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {[2, 3, 4, 5, 6].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setFormData({ ...formData, weeklyTrainingDays: num })}
                        className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                          formData.weeklyTrainingDays === num
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Activity Level & Training Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    ყოველდღიური აქტივობა (TDEE-სთვის)
                  </label>
                  <WheelSelect
                    value={formData.activityLevel}
                    modalTitle="ყოველდღიური აქტივობა"
                    onChange={(val) => setFormData({ ...formData, activityLevel: val as any })}
                    triggerClassName="w-full justify-start text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    options={[
                      { value: 'sedentary', label: 'მჯდომარე (ოფისის სამუშაო)' },
                      { value: 'light', label: 'მსუბუქი (დღეში 5-7k ნაბიჯი)' },
                      { value: 'moderate', label: 'საშუალო (რეგულარული მოძრაობა)' },
                      { value: 'very_active', label: 'მაღალი (აქტიური ფიზიკური შრომა)' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    ვარჯიშის სასურველი დრო
                  </label>
                  <WheelSelect
                    value={formData.preferredTrainingTime || 'evening'}
                    modalTitle="ვარჯიშის სასურველი დრო"
                    onChange={(val) => setFormData({ ...formData, preferredTrainingTime: val as any })}
                    triggerClassName="w-full justify-start text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    options={[
                      { value: 'morning', label: 'დილა (07:00 - 11:00)' },
                      { value: 'afternoon', label: 'შუადღე (12:00 - 16:00)' },
                      { value: 'evening', label: 'საღამო (17:00 - 21:00)' },
                    ]}
                  />
                </div>
              </div>

              {/* Injuries or Limitations */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  ტრავმები ან შეზღუდვები (AI ავტომატურად გაითვალისწინებს ვარჯიშებისას)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    'არანაირი ტრავმა (სრული დატვირთვა)',
                    'მუხლის ტრავმა (მძიმე ჩაჯდომების გარეშე)',
                    'წელის/ხერხემლის დატვირთვის შეზღუდვა',
                    'მხრის ტრავმა (უსაფრთხო კუთხეები)',
                  ].map((quickText) => (
                    <button
                      key={quickText}
                      type="button"
                      onClick={() => setFormData({ ...formData, injuriesOrLimitations: quickText })}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-orange-500/10 hover:text-orange-600 transition-colors"
                    >
                      {quickText}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={formData.injuriesOrLimitations || ''}
                  onChange={(e) => setFormData({ ...formData, injuriesOrLimitations: e.target.value })}
                  placeholder="მაგ: მუხლის დისკომფორტი, მხრის მყესის გაჭიმვა..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              {/* Dietary & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    კვების ტიპი / პრეფერენცია
                  </label>
                  <input
                    type="text"
                    value={formData.dietaryPreference || ''}
                    onChange={(e) => setFormData({ ...formData, dietaryPreference: e.target.value })}
                    placeholder="მაგ: მაღალპროტეინული / ბალანსირებული"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    დამატებითი შენიშვნა
                  </label>
                  <input
                    type="text"
                    value={formData.notes || ''}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="მაგ: მინდა აქცენტი მკერდსა და ხელებზე"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  გაუქმება
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-95 transition-all"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>მონაცემების შენახვა</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
