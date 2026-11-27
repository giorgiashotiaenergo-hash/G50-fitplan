import {
  DayWeekRecord,
  Exercise,
  ExerciseProgress,
  ExerciseWeekRecord,
  ExerciseWeekSetRecord,
  PlanInsight,
  WeeklyArchiveSnapshot,
  WeightRecommendation,
  WorkoutDay,
} from '../types/workout';
import { getSuggestedWeightForSet, parseRepsNumber } from './weightHelper';

import { formatLocalIsoDate, getMondayOfCurrentWeek } from './storage';

export function getWeekEndFromMonday(weekStartIso: string): string {
  const parts = weekStartIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return weekStartIso;
  }
  const base = new Date(parts[0], parts[1] - 1, parts[2]);
  base.setDate(base.getDate() + 6);
  return formatLocalIsoDate(base);
}

export const GEORGIAN_FULL_MONTHS = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
];

const GEORGIAN_SHORT_MONTHS = [
  'იან',
  'თებ',
  'მარ',
  'აპრ',
  'მაი',
  'ივნ',
  'ივლ',
  'აგვ',
  'სექ',
  'ოქტ',
  'ნოე',
  'დეკ',
];

export function formatShortGeorgianDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const monthName = GEORGIAN_SHORT_MONTHS[monthIdx] || parts[1];
  return `${day} ${monthName}`;
}

export function formatGeorgianWeekRange(weekStart: string, weekEnd?: string): string {
  const resolvedEnd = weekEnd || getWeekEndFromMonday(weekStart);
  return `${formatShortGeorgianDate(weekStart)} – ${formatShortGeorgianDate(resolvedEnd)}`;
}

function getEffectiveWorkingWeightForSet(
  ex: Exercise,
  prog: ExerciseProgress | undefined,
  setIndex: number
): number {
  const recorded = prog?.sets?.[setIndex]?.weightKg;
  if (typeof recorded === 'number' && !Number.isNaN(recorded)) {
    return recorded;
  }
  const suggested = getSuggestedWeightForSet(ex.suggestedWeights, setIndex);
  return typeof suggested === 'number' && !Number.isNaN(suggested) ? suggested : 0;
}

export function buildWeeklySnapshot(
  days: WorkoutDay[],
  progress: Record<string, ExerciseProgress>,
  programId: string,
  programTitle: string,
  weekStart: string,
  existingId?: string
): WeeklyArchiveSnapshot {
  let totalExercises = 0;
  let completedExercises = 0;
  let totalPlannedSets = 0;
  let totalSetsCompleted = 0;
  let totalVolumeKg = 0;
  let activeDaysCompleted = 0;

  const muscleGroupVolume: WeeklyArchiveSnapshot['muscleGroupVolume'] = {};

  const dayRecords: DayWeekRecord[] = days.map((day) => {
    let dayCompletedExercises = 0;
    let dayVolumeKg = 0;

    const exRecords: ExerciseWeekRecord[] = day.exercises.map((ex) => {
      totalExercises += 1;
      const plannedSets = Math.max(1, ex.defaultSets || 3);
      totalPlannedSets += plannedSets;

      const key = `${day.id}_${ex.id}`;
      const prog = progress[key];
      const fallbackReps = parseRepsNumber(ex.defaultReps) ?? 10;

      const sets: ExerciseWeekSetRecord[] = Array.from({ length: plannedSets }).map((_, idx) => {
        const storedSet = prog?.sets?.[idx];
        const isDone = Boolean(storedSet?.completed ?? prog?.completed);
        const weightKg = getEffectiveWorkingWeightForSet(ex, prog, idx);
        const reps =
          typeof storedSet?.reps === 'number' && storedSet.reps > 0
            ? storedSet.reps
            : fallbackReps;

        return {
          completed: isDone,
          weightKg,
          reps,
        };
      });

      const completedSetsList = sets.filter((s) => s.completed);
      const completedSets = completedSetsList.length;
      const isExerciseCompleted = Boolean(
        prog?.completed || (completedSets >= plannedSets && plannedSets > 0)
      );

      if (isExerciseCompleted) {
        completedExercises += 1;
        dayCompletedExercises += 1;
      }

      totalSetsCompleted += completedSets;

      let exMaxWeight = 0;
      let exWeightSum = 0;
      let exWeightCount = 0;
      let exVolume = 0;

      sets.forEach((s) => {
        const w = typeof s.weightKg === 'number' ? s.weightKg : 0;
        if (w > 0) {
          exWeightSum += w;
          exWeightCount += 1;
          if (s.completed && w > exMaxWeight) {
            exMaxWeight = w;
          }
        }
        if (s.completed && w > 0 && !ex.isTimed) {
          exVolume += Math.round(w * (s.reps || fallbackReps));
        }
      });

      if (exMaxWeight === 0) {
        // Fallback to planned suggested/recorded weight if user hasn't ticked sets yet
        for (const s of sets) {
          if ((s.weightKg || 0) > exMaxWeight) {
            exMaxWeight = s.weightKg || 0;
          }
        }
      }

      const avgWeightKg =
        exWeightCount > 0 ? Math.round((exWeightSum / exWeightCount) * 10) / 10 : 0;

      dayVolumeKg += exVolume;
      totalVolumeKg += exVolume;

      const mg = ex.muscleGroup || 'სხვა';
      if (!muscleGroupVolume[mg]) {
        muscleGroupVolume[mg] = { sets: 0, volumeKg: 0, exercisesCompleted: 0 };
      }
      muscleGroupVolume[mg].sets += completedSets;
      muscleGroupVolume[mg].volumeKg += exVolume;
      if (isExerciseCompleted) {
        muscleGroupVolume[mg].exercisesCompleted += 1;
      }

      return {
        exerciseId: ex.id,
        name: ex.name,
        muscleGroup: mg,
        plannedSets,
        defaultReps: ex.defaultReps,
        completedSets,
        completed: isExerciseCompleted,
        maxWeightKg: exMaxWeight,
        avgWeightKg,
        volumeKg: exVolume,
        sets,
      };
    });

    if (!day.isRestDay && day.exercises.length > 0 && dayCompletedExercises === day.exercises.length) {
      activeDaysCompleted += 1;
    }

    return {
      dayId: day.id,
      dayName: day.name,
      title: day.title,
      isRestDay: day.isRestDay,
      totalExercises: day.exercises.length,
      completedExercises: dayCompletedExercises,
      totalVolumeKg: Math.round(dayVolumeKg),
      exercises: exRecords,
    };
  });

  const completionPercent =
    totalExercises === 0 ? 0 : Math.round((completedExercises / totalExercises) * 100);

  return {
    id: existingId || `week_${weekStart}_${Date.now()}`,
    weekStart,
    weekEnd: getWeekEndFromMonday(weekStart),
    savedAt: new Date().toISOString(),
    programId,
    programTitle,
    totalExercises,
    completedExercises,
    completionPercent,
    totalPlannedSets,
    totalSetsCompleted,
    totalVolumeKg: Math.round(totalVolumeKg),
    activeDaysCompleted,
    muscleGroupVolume,
    days: dayRecords,
  };
}

function computeNextWeightStep(currentKg: number): number {
  if (currentKg <= 0) return 0;
  if (currentKg < 10) return currentKg + 1;
  if (currentKg < 15) return Math.round((currentKg + 2) * 2) / 2;
  if (currentKg < 45) return Math.round((currentKg + 2.5) * 2) / 2;
  return Math.round((currentKg + 5) * 2) / 2;
}

export function analyzeProgressiveOverload(
  currentSnapshot: WeeklyArchiveSnapshot,
  archives: WeeklyArchiveSnapshot[]
): WeightRecommendation[] {
  const sortedArchives = [...archives].sort((a, b) => b.weekStart.localeCompare(a.weekStart));

  // Index historical completed performances by normalized exercise name
  const historyByExName = new Map<
    string,
    Array<{ weekStart: string; maxWeightKg: number; completed: boolean; completedSets: number; plannedSets: number }>
  >();

  for (const arch of sortedArchives) {
    for (const day of arch.days) {
      for (const ex of day.exercises) {
        const key = ex.name.toLowerCase().trim();
        const list = historyByExName.get(key) || [];
        list.push({
          weekStart: arch.weekStart,
          maxWeightKg: ex.maxWeightKg,
          completed: ex.completed,
          completedSets: ex.completedSets,
          plannedSets: ex.plannedSets,
        });
        historyByExName.set(key, list);
      }
    }
  }

  const recommendations: WeightRecommendation[] = [];

  for (const day of currentSnapshot.days) {
    if (day.isRestDay) continue;

    for (const ex of day.exercises) {
      const currentPlannedMax = ex.sets.reduce((acc, s) => Math.max(acc, s.weightKg || 0), 0);
      if (currentPlannedMax <= 0) continue;

      const histEntries = historyByExName.get(ex.name.toLowerCase().trim()) || [];
      const cleanArchiveWeeks = histEntries.filter(
        (h) => (h.completed || h.completedSets >= h.plannedSets) && h.maxWeightKg > 0
      );

      const isCurrentClean =
        ex.completed || (ex.completedSets >= ex.plannedSets && ex.plannedSets > 0);

      // Case 1: Completed cleanly this week -> ready for progressive overload bump
      if (isCurrentClean) {
        const baseWeight = ex.maxWeightKg > 0 ? ex.maxWeightKg : currentPlannedMax;
        const recommendedWeightKg = computeNextWeightStep(baseWeight);
        const deltaKg = Math.round((recommendedWeightKg - baseWeight) * 10) / 10;
        if (deltaKg <= 0) continue;

        const matchingPriorClean = cleanArchiveWeeks.filter(
          (h) => Math.abs(h.maxWeightKg - baseWeight) <= 0.5
        ).length;

        const confidence: 'high' | 'medium' = matchingPriorClean >= 1 ? 'high' : 'medium';
        const reason =
          matchingPriorClean >= 1
            ? `ბოლო ${matchingPriorClean + 1} კვირაა ${baseWeight} კგ-ზე ყველა სეტს სრულად ასრულებ — დროა ახალ წონაზე (+${deltaKg} კგ) გადასვლის.`
            : `ამ კვირაში ${ex.completedSets}/${ex.plannedSets} სეტი სრულად დაიხურა ${baseWeight} კგ-ზე — სცადე +${deltaKg} კგ პროგრესული დატვირთვისთვის.`;

        recommendations.push({
          dayId: day.dayId,
          dayName: day.dayName,
          exerciseId: ex.exerciseId,
          exerciseName: ex.name,
          muscleGroup: ex.muscleGroup,
          currentWeightKg: baseWeight,
          recommendedWeightKg,
          deltaKg,
          confidence,
          reason,
        });
        continue;
      }

      // Case 2: Early in a fresh week (0 sets done so far this week), check latest archived week
      if (ex.completedSets === 0 && sortedArchives.length > 0) {
        const lastArch = sortedArchives[0];
        const lastDay = lastArch.days.find((d) => d.dayId === day.dayId);
        const lastEx =
          lastDay?.exercises.find((e) => e.name.toLowerCase().trim() === ex.name.toLowerCase().trim()) ||
          lastArch.days
            .flatMap((d) => d.exercises)
            .find((e) => e.name.toLowerCase().trim() === ex.name.toLowerCase().trim());

        if (
          lastEx &&
          (lastEx.completed || lastEx.completedSets >= lastEx.plannedSets) &&
          lastEx.maxWeightKg > 0 &&
          currentPlannedMax <= lastEx.maxWeightKg
        ) {
          const baseWeight = lastEx.maxWeightKg;
          const recommendedWeightKg = computeNextWeightStep(baseWeight);
          const deltaKg = Math.round((recommendedWeightKg - baseWeight) * 10) / 10;
          if (deltaKg <= 0) continue;

          recommendations.push({
            dayId: day.dayId,
            dayName: day.dayName,
            exerciseId: ex.exerciseId,
            exerciseName: ex.name,
            muscleGroup: ex.muscleGroup,
            currentWeightKg: currentPlannedMax,
            recommendedWeightKg,
            deltaKg,
            confidence: cleanArchiveWeeks.length >= 2 ? 'high' : 'medium',
            reason: `წინა კვირაში (${formatShortGeorgianDate(lastArch.weekStart)}) ${baseWeight} კგ 100%-ით დახურე — ახალი კვირა დაიწყე ${recommendedWeightKg} კგ-ით.`,
          });
        }
      }
    }
  }

  return recommendations.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === 'high' ? -1 : 1;
    return b.deltaKg - a.deltaKg;
  });
}

export function analyzePlanControl(
  currentSnapshot: WeeklyArchiveSnapshot,
  archives: WeeklyArchiveSnapshot[]
): PlanInsight[] {
  const insights: PlanInsight[] = [];
  const sortedArchives = [...archives].sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  const prevArchive = sortedArchives[0];

  // 1. Week-over-week volume & completion comparison
  if (prevArchive) {
    if (currentSnapshot.totalVolumeKg > 0 && prevArchive.totalVolumeKg > 0) {
      const volDiff = currentSnapshot.totalVolumeKg - prevArchive.totalVolumeKg;
      const pct = Math.round((volDiff / prevArchive.totalVolumeKg) * 100);
      if (pct >= 5) {
        insights.push({
          id: 'vol_up',
          severity: 'positive',
          title: `ტონაჟი გაიზარდა +${pct}%-ით`,
          description: `მიმდინარე კვირაში უკვე აწეულია ${currentSnapshot.totalVolumeKg.toLocaleString()} კგ, რაც წინა არქივულ კვირაზე (${prevArchive.totalVolumeKg.toLocaleString()} კგ) მეტია.`,
        });
      } else if (currentSnapshot.completionPercent >= 75 && pct <= -15) {
        insights.push({
          id: 'vol_drop',
          severity: 'attention',
          title: `ტონაჟი ჩამორჩება წინა კვირას (${pct}%)`,
          description: `მიმდინარე ტონაჟია ${currentSnapshot.totalVolumeKg.toLocaleString()} კგ vs წინა კვირის ${prevArchive.totalVolumeKg.toLocaleString()} კგ. შეამოწმე გამოტოვებული სეტები.`,
        });
      }
    }
  } else if (currentSnapshot.totalSetsCompleted === 0) {
    insights.push({
      id: 'welcome_stats',
      severity: 'attention',
      title: 'პირველი კვირის აღრიცხვა დაწყებულია',
      description:
        'დაასრულე სავარჯიშო სეტები და წონები — ჟორა ავტომატურად დაითვლის ტონაჟს, შეინახავს ყოველ კვირას და შემოგთავაზებს წონების ზრდას.',
    });
  }

  // 2. Lagging or untouched active days check
  const activeDays = currentSnapshot.days.filter((d) => !d.isRestDay && d.totalExercises > 0);
  const partialDays = activeDays.filter(
    (d) => d.completedExercises > 0 && d.completedExercises < d.totalExercises
  );
  const untouchedDays = activeDays.filter((d) => d.completedExercises === 0);

  if (partialDays.length > 0) {
    const first = partialDays[0];
    insights.push({
      id: `partial_${first.dayId}`,
      severity: 'attention',
      title: `${first.dayName} ნახევრად დასრულებულია (${first.completedExercises}/${first.totalExercises})`,
      description: `დარჩენილია ${first.totalExercises - first.completedExercises} ვარჯიში („${first.title}“). სრული დატვირთვისთვის დახურე დარჩენილი სეტები.`,
      dayId: first.dayId,
    });
  } else if (untouchedDays.length > 0 && currentSnapshot.completedExercises > 0) {
    const nextDay = untouchedDays[0];
    insights.push({
      id: `next_${nextDay.dayId}`,
      severity: 'positive',
      title: `გეგმით მომდევნო დღე: ${nextDay.dayName}`,
      description: `„${nextDay.title}“ (${nextDay.totalExercises} ვარჯიში) ჯერ არ დაწყებულა — გეგმის ბალანსისთვის ეს დღეა პრიორიტეტი.`,
      dayId: nextDay.dayId,
    });
  }

  // Check if previous archive had skipped workout days (<50%)
  if (prevArchive) {
    const skippedLastWeek = prevArchive.days.filter(
      (d) => !d.isRestDay && d.totalExercises > 0 && d.completedExercises / d.totalExercises < 0.5
    );
    if (skippedLastWeek.length > 0) {
      const skippedNames = skippedLastWeek.map((d) => d.dayName).join(', ');
      insights.push({
        id: 'prev_skipped',
        severity: 'warning',
        title: `წინა კვირაში ჩავარდნილი დღეები: ${skippedNames}`,
        description: `წინა კვირაში (${formatShortGeorgianDate(prevArchive.weekStart)}) ეს დღეები 50%-ზე ნაკლებად შესრულდა — ამ კვირაში მიაქციე ყურადღება ან სთხოვე ჟორას ვარჯიშის სხვა დღეზე გადმოტანა.`,
        dayId: skippedLastWeek[0].dayId,
      });
    }
  }

  // 3. Muscle group balance check
  const legSets = currentSnapshot.muscleGroupVolume['ფეხები']?.sets || 0;
  const upperSets =
    (currentSnapshot.muscleGroupVolume['მკერდი']?.sets || 0) +
    (currentSnapshot.muscleGroupVolume['ზურგი']?.sets || 0);
  if (upperSets >= 8 && legSets === 0 && currentSnapshot.completionPercent >= 40) {
    insights.push({
      id: 'legs_balance',
      severity: 'warning',
      title: 'ქვედა ტანის ბალანსის გაფრთხილება',
      description: `ზედა ტანზე უკვე ${upperSets} სეტი შესრულდა, მაგრამ ფეხებზე ჯერ 0 სეტია. გეგმის სრულყოფილებისთვის არ გამოტოვო ფეხების დღე.`,
    });
  }

  // 4. Consistency streak across archives
  let streak = currentSnapshot.completionPercent >= 70 ? 1 : 0;
  for (const arch of sortedArchives) {
    if (arch.completionPercent >= 70) streak += 1;
    else break;
  }
  if (streak >= 2) {
    insights.push({
      id: 'streak_good',
      severity: 'positive',
      title: `${streak}-კვირიანი სტაბილური დისციპლინა`,
      description: `ზედიზედ ${streak} კვირაა გეგმის მინიმუმ 70%-ს ასრულებ — ასეთი ტემპი უზრუნველყოფს სტაბილურ ძალოვან პროგრესს.`,
    });
  }

  return insights;
}

export interface ExercisePR {
  exerciseName: string;
  muscleGroup: string;
  maxWeightKg: number;
  weekStart: string;
}

export function extractExercisePRs(
  currentSnapshot: WeeklyArchiveSnapshot,
  archives: WeeklyArchiveSnapshot[]
): ExercisePR[] {
  const bestByEx = new Map<string, ExercisePR>();

  const inspect = (snap: WeeklyArchiveSnapshot) => {
    for (const day of snap.days) {
      for (const ex of day.exercises) {
        if (ex.maxWeightKg <= 0 || ex.completedSets === 0) continue;
        const key = ex.name.toLowerCase().trim();
        const existing = bestByEx.get(key);
        if (!existing || ex.maxWeightKg > existing.maxWeightKg) {
          bestByEx.set(key, {
            exerciseName: ex.name,
            muscleGroup: ex.muscleGroup,
            maxWeightKg: ex.maxWeightKg,
            weekStart: snap.weekStart,
          });
        }
      }
    }
  };

  [...archives, currentSnapshot].forEach(inspect);

  return Array.from(bestByEx.values()).sort((a, b) => b.maxWeightKg - a.maxWeightKg);
}

export function recomputeWeeklySnapshotTotals(
  draft: WeeklyArchiveSnapshot
): WeeklyArchiveSnapshot {
  let totalExercises = 0;
  let completedExercises = 0;
  let totalPlannedSets = 0;
  let totalSetsCompleted = 0;
  let totalVolumeKg = 0;
  let activeDaysCompleted = 0;
  const muscleGroupVolume: WeeklyArchiveSnapshot['muscleGroupVolume'] = {};

  const updatedDays: DayWeekRecord[] = draft.days.map((day) => {
    let dayCompletedExercises = 0;
    let dayVolumeKg = 0;

    const updatedExercises: ExerciseWeekRecord[] = day.exercises.map((ex) => {
      totalExercises += 1;
      const plannedSets = Math.max(1, ex.plannedSets || ex.sets.length || 3);
      totalPlannedSets += plannedSets;
      const fallbackReps = parseRepsNumber(ex.defaultReps) ?? 10;

      const completedSets = ex.sets.filter((s) => s.completed).length;
      const isExerciseCompleted = completedSets >= plannedSets && plannedSets > 0;

      if (isExerciseCompleted) {
        completedExercises += 1;
        dayCompletedExercises += 1;
      }

      totalSetsCompleted += completedSets;

      let exMaxWeight = 0;
      let exWeightSum = 0;
      let exWeightCount = 0;
      let exVolume = 0;

      ex.sets.forEach((s) => {
        const w = typeof s.weightKg === 'number' && !Number.isNaN(s.weightKg) ? s.weightKg : 0;
        const r =
          typeof s.reps === 'number' && !Number.isNaN(s.reps) && s.reps > 0
            ? s.reps
            : fallbackReps;
        if (w > 0) {
          exWeightSum += w;
          exWeightCount += 1;
          if (s.completed && w > exMaxWeight) {
            exMaxWeight = w;
          }
        }
        if (s.completed && w > 0) {
          exVolume += Math.round(w * r);
        }
      });

      if (exMaxWeight === 0) {
        for (const s of ex.sets) {
          if ((s.weightKg || 0) > exMaxWeight) {
            exMaxWeight = s.weightKg || 0;
          }
        }
      }

      const avgWeightKg =
        exWeightCount > 0 ? Math.round((exWeightSum / exWeightCount) * 10) / 10 : 0;

      dayVolumeKg += exVolume;
      totalVolumeKg += exVolume;

      const mg = ex.muscleGroup || 'სხვა';
      if (!muscleGroupVolume[mg]) {
        muscleGroupVolume[mg] = { sets: 0, volumeKg: 0, exercisesCompleted: 0 };
      }
      muscleGroupVolume[mg].sets += completedSets;
      muscleGroupVolume[mg].volumeKg += exVolume;
      if (isExerciseCompleted) {
        muscleGroupVolume[mg].exercisesCompleted += 1;
      }

      return {
        ...ex,
        plannedSets,
        completedSets,
        completed: isExerciseCompleted,
        maxWeightKg: exMaxWeight,
        avgWeightKg,
        volumeKg: Math.round(exVolume),
      };
    });

    if (!day.isRestDay && day.exercises.length > 0 && dayCompletedExercises === day.exercises.length) {
      activeDaysCompleted += 1;
    }

    return {
      ...day,
      totalExercises: updatedExercises.length,
      completedExercises: dayCompletedExercises,
      totalVolumeKg: Math.round(dayVolumeKg),
      exercises: updatedExercises,
    };
  });

  const completionPercent =
    totalExercises === 0 ? 0 : Math.round((completedExercises / totalExercises) * 100);

  return {
    ...draft,
    weekEnd: getWeekEndFromMonday(draft.weekStart),
    savedAt: new Date().toISOString(),
    totalExercises,
    completedExercises,
    completionPercent,
    totalPlannedSets,
    totalSetsCompleted,
    totalVolumeKg: Math.round(totalVolumeKg),
    activeDaysCompleted,
    muscleGroupVolume,
    days: updatedDays,
  };
}

export function buildEditableWeekSnapshot(
  days: WorkoutDay[],
  programId: string,
  programTitle: string,
  weekStart: string,
  existingArchive?: WeeklyArchiveSnapshot | null
): WeeklyArchiveSnapshot {
  if (existingArchive) {
    return recomputeWeeklySnapshotTotals({
      ...existingArchive,
      days: existingArchive.days.map((d) => ({
        ...d,
        exercises: d.exercises.map((ex) => ({
          ...ex,
          sets: ex.sets.map((s) => ({ ...s })),
        })),
      })),
    });
  }

  return buildWeeklySnapshot(days, {}, programId, programTitle, weekStart);
}

export function getWeekStartForLocalDate(year: number, monthIndex: number, dayNum: number): string {
  return getMondayOfCurrentWeek(new Date(year, monthIndex, dayNum));
}

