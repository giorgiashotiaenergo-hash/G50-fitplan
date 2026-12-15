import { WorkoutDay, WorkoutProgram } from '../types/workout';
import {
  FileExportOutcome,
  sanitizeDaysForProfile,
  sanitizeProfileName,
} from './profileShare';
import {
  isNativeAndroidWorkoutSupported,
  saveNativeTextFileToDownloads,
} from './nativeWorkoutNotification';
import { importSplitFromZipFile } from './splitZip';

export interface ChecklistExportEnvelope {
  type: 'g50_fitplan_checklist_v1';
  exportedAt: string;
  program: WorkoutProgram;
}

export interface ParsedChecklistResult {
  program: WorkoutProgram;
  daysCount: number;
  exercisesCount: number;
  restoredVideosCount: number;
}

export function sanitizeChecklistTitle(raw: string, fallback = 'იმპორტირებული ჩექლისტი'): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 120);
}

export async function exportChecklistAsFile(
  program: WorkoutProgram,
  daysOverride?: WorkoutDay[]
): Promise<FileExportOutcome> {
  const sourceDays = daysOverride && daysOverride.length > 0 ? daysOverride : program.days || [];
  const cleanedDays = sanitizeDaysForProfile(sourceDays);

  const safeTitle = sanitizeChecklistTitle(program.title, 'checklist');
  const safeSlug =
    safeTitle
      .toLowerCase()
      .replace(/[^a-z0-9\u10d0-\u10ff_-]+/g, '_')
      .slice(0, 40) || 'checklist';
  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `fitplan-checklist-${safeSlug}-${dateStamp}.fitplan-checklist.json`;

  const envelope: ChecklistExportEnvelope = {
    type: 'g50_fitplan_checklist_v1',
    exportedAt: new Date().toISOString(),
    program: {
      id: program.id,
      title: safeTitle,
      tagline: program.tagline || 'სავარჯიშო ჩექლისტი',
      badge: program.badge || 'ჩექლისტი',
      goal: program.goal || 'სავარჯიშო გეგმა',
      intensity: program.intensity || 'საშუალო',
      daysPerWeek: cleanedDays.filter((d) => !d.isRestDay).length || program.daysPerWeek || 4,
      durationWeeks: program.durationWeeks || '8 კვირა',
      description: program.description || 'გაზიარებული სავარჯიშო ჩექლისტი.',
      suitableFor: program.suitableFor || 'ყველასთვის',
      iconName: program.iconName || 'Dumbbell',
      days: cleanedDays,
      custom: true,
    },
  };

  const jsonText = JSON.stringify(envelope, null, 2);

  if (isNativeAndroidWorkoutSupported()) {
    const res = await saveNativeTextFileToDownloads(fileName, jsonText, 'application/json');
    return {
      ok: res.ok,
      fileName: res.fileName || fileName,
      location: 'Downloads',
      error: res.error,
    };
  }

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return {
    ok: true,
    fileName,
    location: 'browser',
  };
}

export async function parseChecklistFromFile(file: File): Promise<ParsedChecklistResult> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.zip')) {
    const zipRes = await importSplitFromZipFile(file);
    const trainingDays = zipRes.program.days.filter((d) => !d.isRestDay);
    const exercisesCount = zipRes.program.days.reduce(
      (sum, d) => sum + (Array.isArray(d.exercises) ? d.exercises.length : 0),
      0
    );
    return {
      program: zipRes.program,
      daysCount: trainingDays.length,
      exercisesCount,
      restoredVideosCount: zipRes.restoredVideosCount,
    };
  }

  const text = await file.text();
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('ფაილი ვერ წაიკითხა. აირჩიეთ .fitplan-checklist.json ან .json ფაილი.');
  }

  const rawProgram =
    parsed?.type === 'g50_fitplan_checklist_v1' && parsed?.program
      ? parsed.program
      : parsed?.program?.days
      ? parsed.program
      : Array.isArray(parsed?.days)
      ? parsed
      : null;

  if (!rawProgram || !Array.isArray(rawProgram.days) || rawProgram.days.length === 0) {
    throw new Error('არასწორი ჩექლისტის ფაილი. აირჩიეთ .fitplan-checklist.json ფორმატის ფაილი.');
  }

  const cleanedDays = sanitizeDaysForProfile(rawProgram.days);
  const trainingDays = cleanedDays.filter((d) => !d.isRestDay);
  const exercisesCount = cleanedDays.reduce(
    (sum, d) => sum + (Array.isArray(d.exercises) ? d.exercises.length : 0),
    0
  );

  const importedId = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const program: WorkoutProgram = {
    id: importedId,
    title: sanitizeChecklistTitle(
      rawProgram.title || sanitizeProfileName(file.name.replace(/\.[^.]+$/, ''), 'ჩექლისტი')
    ),
    tagline: String(rawProgram.tagline || 'ფაილით შემოტანილი ჩექლისტი'),
    badge: String(rawProgram.badge || 'ჩექლისტი'),
    goal: String(rawProgram.goal || 'სავარჯიშო გეგმა'),
    intensity: (
      rawProgram.intensity === 'ზომიერი' ||
      rawProgram.intensity === 'ინტენსიური' ||
      rawProgram.intensity === 'მაღალი' ||
      rawProgram.intensity === 'საშუალო'
        ? rawProgram.intensity
        : 'საშუალო'
    ),
    daysPerWeek: trainingDays.length || Number(rawProgram.daysPerWeek) || 4,
    durationWeeks: String(rawProgram.durationWeeks || '8 კვირა'),
    description: String(rawProgram.description || 'ფაილიდან ატვირთული სავარჯიშო ჩექლისტი.'),
    suitableFor: String(rawProgram.suitableFor || 'ყველასთვის'),
    iconName: String(rawProgram.iconName || 'Dumbbell'),
    days: cleanedDays,
    custom: true,
  };

  return {
    program,
    daysCount: trainingDays.length,
    exercisesCount,
    restoredVideosCount: 0,
  };
}
