import { UserProfile } from '../types/workout';

export interface CalculatedProfileMetrics {
  bmi: number;
  bmiCategory: string;
  bmiColorClass: string;
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProteinGrams: number;
  targetWaterLiters: number;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'გიორგი',
  age: 28,
  gender: 'male',
  weightKg: 80,
  heightCm: 180,
  targetWeightKg: 83,
  experienceLevel: 'intermediate',
  primaryGoal: 'hypertrophy',
  weeklyTrainingDays: 4,
  activityLevel: 'moderate',
  injuriesOrLimitations: 'არანაირი ტრავმა (სრული დატვირთვა)',
  preferredTrainingTime: 'evening',
  dietaryPreference: 'მაღალპროტეინული / ბალანსირებული',
  notes: 'სამუშაო წონების ეტაპობრივი ზრდა და ტექნიკური სიზუსტე',
  updatedAt: new Date().toISOString(),
};

export function calculateProfileMetrics(profile?: UserProfile): CalculatedProfileMetrics {
  const p = profile || DEFAULT_USER_PROFILE;
  const weight = p.weightKg || 80;
  const height = p.heightCm || 180;
  const age = p.age || 28;
  const gender = p.gender || 'male';

  // 1. BMI Calculation
  const heightM = height / 100;
  const rawBmi = heightM > 0 ? weight / (heightM * heightM) : 23;
  const bmi = Math.round(rawBmi * 10) / 10;

  let bmiCategory = 'ნორმალური წონა';
  let bmiColorClass = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30';

  if (bmi < 18.5) {
    bmiCategory = 'ნაკლები წონა';
    bmiColorClass = 'text-amber-500 bg-amber-500/10 border-amber-500/30';
  } else if (bmi >= 25 && bmi < 30) {
    bmiCategory = 'კუნთოვანი მასა / მსუბუქი ჭარბი';
    bmiColorClass = 'text-orange-500 bg-orange-500/10 border-orange-500/30';
  } else if (bmi >= 30) {
    bmiCategory = 'მაღალი მასა';
    bmiColorClass = 'text-rose-500 bg-rose-500/10 border-rose-500/30';
  }

  // 2. BMR (Mifflin-St Jeor formula)
  let bmr = 10 * weight + 6.25 * height - 5 * age;
  if (gender === 'male') {
    bmr += 5;
  } else if (gender === 'female') {
    bmr -= 161;
  } else {
    bmr -= 78;
  }
  bmr = Math.round(bmr);

  // 3. Activity Multiplier -> TDEE
  let activityMultiplier = 1.45;
  switch (p.activityLevel) {
    case 'sedentary':
      activityMultiplier = 1.2;
      break;
    case 'light':
      activityMultiplier = 1.375;
      break;
    case 'moderate':
      activityMultiplier = 1.55;
      break;
    case 'very_active':
      activityMultiplier = 1.725;
      break;
  }
  const tdee = Math.round(bmr * activityMultiplier);

  // 4. Target Calories based on Goal
  let targetCalories = tdee;
  switch (p.primaryGoal) {
    case 'hypertrophy':
      targetCalories = tdee + 250; // Lean bulk surplus
      break;
    case 'strength':
      targetCalories = tdee + 150;
      break;
    case 'fat_loss':
      targetCalories = Math.max(1400, tdee - 450); // Safe deficit
      break;
    case 'endurance':
      targetCalories = tdee + 100;
      break;
    case 'health_mobility':
      targetCalories = tdee;
      break;
  }

  // 5. Target Protein (1.8g to 2.2g per kg of bodyweight)
  let proteinFactor = 2.0;
  if (p.primaryGoal === 'fat_loss') proteinFactor = 2.2; // higher protein preserves muscle in deficit
  if (p.primaryGoal === 'health_mobility') proteinFactor = 1.6;
  const targetProteinGrams = Math.round(weight * proteinFactor);

  // 6. Target Water in Liters (~35-40ml per kg)
  const targetWaterLiters = Math.round((weight * 0.038) * 10) / 10;

  return {
    bmi,
    bmiCategory,
    bmiColorClass,
    bmr,
    tdee,
    targetCalories,
    targetProteinGrams,
    targetWaterLiters,
  };
}

export function getGoalLabel(goal?: string): string {
  switch (goal) {
    case 'hypertrophy':
      return '💪 კუნთოვანი მასა (ჰიპერტროფია)';
    case 'strength':
      return '⚡ ძალისმიერი ბაზა';
    case 'fat_loss':
      return '🔥 ცხიმის წვა & რელიეფი';
    case 'health_mobility':
      return '🧘 ჯანმრთელობა & ტონუსი';
    case 'endurance':
      return '🏃 გამძლეობა & ფუნქციური';
    default:
      return '💪 კუნთოვანი მასა';
  }
}

export function getExperienceLabel(level?: string): string {
  switch (level) {
    case 'beginner':
      return 'დამწყები (0-1 წელი)';
    case 'intermediate':
      return 'საშუალო (1-3 წელი)';
    case 'advanced':
      return 'გამოცდილი (3-5 წელი)';
    case 'athlete':
      return 'ათლეტი / პროფი (5+ წელი)';
    default:
      return 'საშუალო';
  }
}

export function getActivityLabel(level?: string): string {
  switch (level) {
    case 'sedentary':
      return 'მჯდომარე (ოფისის სამუშაო)';
    case 'light':
      return 'მსუბუქი (დღეში 5-7k ნაბიჯი)';
    case 'moderate':
      return 'საშუალო (კვირაში 3-4 ვარჯიში)';
    case 'very_active':
      return 'მაღალი (აქტიური ფიზიკური დატვირთვა)';
    default:
      return 'საშუალო';
  }
}
