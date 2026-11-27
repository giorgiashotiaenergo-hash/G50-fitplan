/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WorkoutProgram, WorkoutDay, Exercise } from '../types/workout';

const BASE_WEEK_DAYS: { id: string; dayIndex: number; name: string; shortName: string }[] = [
  { id: 'monday', dayIndex: 1, name: 'ორშაბათი', shortName: 'ორშ' },
  { id: 'tuesday', dayIndex: 2, name: 'სამშაბათი', shortName: 'სამ' },
  { id: 'wednesday', dayIndex: 3, name: 'ოთხშაბათი', shortName: 'ოთხ' },
  { id: 'thursday', dayIndex: 4, name: 'ხუთშაბათი', shortName: 'ხუთ' },
  { id: 'friday', dayIndex: 5, name: 'პარასკევი', shortName: 'პარ' },
  { id: 'saturday', dayIndex: 6, name: 'შაბათი', shortName: 'შაბ' },
  { id: 'sunday', dayIndex: 7, name: 'კვირა', shortName: 'კვი' },
];

export const DAY_KEYWORDS: Record<string, string> = {
  // Monday / Day 1
  'ორშაბათი': 'monday',
  'ორშ': 'monday',
  'monday': 'monday',
  'mon': 'monday',
  'დღე 1': 'monday',
  'დღე1': 'monday',
  'day 1': 'monday',
  'day1': 'monday',
  '1. ორშაბათი': 'monday',
  '1.ორშაბათი': 'monday',
  '1: ორშაბათი': 'monday',
  'სპლიტი 1': 'monday',
  'split 1': 'monday',

  // Tuesday / Day 2
  'სამშაბათი': 'tuesday',
  'სამ': 'tuesday',
  'tuesday': 'tuesday',
  'tue': 'tuesday',
  'დღე 2': 'tuesday',
  'დღე2': 'tuesday',
  'day 2': 'tuesday',
  'day2': 'tuesday',
  '2. სამშაბათი': 'tuesday',
  '2.სამშაბათი': 'tuesday',
  '2: სამშაბათი': 'tuesday',
  'სპლიტი 2': 'tuesday',
  'split 2': 'tuesday',

  // Wednesday (Rest day or explicit Wednesday)
  'ოთხშაბათი': 'wednesday',
  'ოთხ': 'wednesday',
  'wednesday': 'wednesday',
  'wed': 'wednesday',
  '3. ოთხშაბათი': 'wednesday',
  '3.ოთხშაბათი': 'wednesday',

  // Thursday / Day 3 (In 4-Day Split format, Day 3 is Thursday!)
  'ხუთშაბათი': 'thursday',
  'ხუთ': 'thursday',
  'thursday': 'thursday',
  'thu': 'thursday',
  'დღე 3': 'thursday',
  'დღე3': 'thursday',
  'day 3': 'thursday',
  'day3': 'thursday',
  '4. ხუთშაბათი': 'thursday',
  'სპლიტი 3': 'thursday',
  'split 3': 'thursday',

  // Friday / Day 4 (In 4-Day Split format, Day 4 is Friday!)
  'პარასკევი': 'friday',
  'პარ': 'friday',
  'friday': 'friday',
  'fri': 'friday',
  'დღე 4': 'friday',
  'დღე4': 'friday',
  'day 4': 'friday',
  'day4': 'friday',
  '5. პარასკევი': 'friday',
  'სპლიტი 4': 'friday',
  'split 4': 'friday',

  // Saturday
  'შაბათი': 'saturday',
  'შაბ': 'saturday',
  'saturday': 'saturday',
  'sat': 'saturday',
  'დღე 5': 'saturday',
  'day 5': 'saturday',

  // Sunday
  'კვირა': 'sunday',
  'კვი': 'sunday',
  'sunday': 'sunday',
  'sun': 'sunday',
  'დღე 6': 'sunday',
  'დღე 7': 'sunday',
  'day 6': 'sunday',
  'day 7': 'sunday',
};

// Guess muscle group from exercise name or column
export function guessMuscleGroup(text: string): string {
  const lower = text.toLowerCase();
  if (/chest|bench|incline|decline|pec|მკერდ/i.test(lower)) return 'მკერდი';
  if (/lat|pull|row|deadlift|ზურგ/i.test(lower)) return 'ზურგი';
  if (/bicep|curl|ბიცეფს/i.test(lower)) return 'ბიცეფსი';
  if (/tricep|pushdown|dip|ტრიცეფს/i.test(lower)) return 'ტრიცეფსი';
  if (/leg|squat|press|extension|curl|calf|lunge|adduct|thrust|ფეხ|კვადრი|წვივ|ბარძაყ/i.test(lower)) return 'ფეხები';
  if (/shoulder|press|lateral|raise|delt|მხარ|მხრებ|დელტ/i.test(lower)) return 'მხრები';
  if (/crunch|plank|abs|core|leg raise|hip raise|მუცელ|პრეს/i.test(lower)) return 'მუცელი';
  if (/cardio|run|treadmill|walk|bike|cycle|jump|კარდიო/i.test(lower)) return 'კარდიო';
  return 'ზოგადი';
}

export interface ParsedExerciseLine {
  name: string;
  setsReps: string;
  defaultSets: number;
  defaultReps: string;
  videoUrl?: string;
  exrxUrl?: string;
  suggestedWeights?: string[];
  muscleGroup: string;
}

/**
 * Extracts weights from text or comma/slash separated cells
 * e.g. "20kg, 30kg, 40kg, 40kg", "20, 30, 40", "15kg / 20kg", "წონა: 20კგ, 30კგ"
 */
function extractWeights(str: string): string[] | undefined {
  if (!str) return undefined;

  // Check if string contains weights
  const cleaned = str.replace(/^წონ(ებ)?ი?[:\s]*/i, '').trim();
  if (!cleaned) return undefined;

  // Match items separated by comma, slash or space
  const parts = cleaned.split(/[,/|]\s*|\s+(?=\d+(?:kg|კგ))/i).map((p) => p.trim()).filter(Boolean);
  const weights: string[] = [];

  for (const p of parts) {
    const numMatch = p.match(/^(\d+(?:\.\d+)?)\s*(kg|კგ)?$/i) || p.match(/(\d+(?:\.\d+)?)\s*(kg|კგ)/i);
    if (numMatch) {
      weights.push(`${numMatch[1]}kg`);
    } else if (p.toLowerCase().includes('სხეულის') || p.toLowerCase().includes('საკუთარი') || p.toLowerCase().includes('body')) {
      weights.push('საკუთარი წონა');
    }
  }

  return weights.length > 0 ? weights : undefined;
}

/**
 * Strips sets, reps, visit counts (მისვლა, მისვლის რაოდენობა), weights, and extra info from an exercise title,
 * leaving strictly the clean exercise name.
 * e.g. "Barbell Bench Press (power lift) 4x10" -> "Barbell Bench Press (power lift)"
 * e.g. "Barbell Bench Press - 4 მისვლა, 10 გამეორება" -> "Barbell Bench Press"
 * e.g. "Barbell Bench Press - მისვლის რაოდენობა 4" -> "Barbell Bench Press"
 * e.g. "Chest Dip (4 მისვლა)" -> "Chest Dip"
 */
export function cleanExerciseTitle(raw: string): {
  cleanName: string;
  extractedSets?: number;
  extractedReps?: string;
  extractedWeights?: string[];
  extractedTips?: string[];
} {
  let text = (raw || '').trim();
  if (!text) return { cleanName: '' };

  let extractedSets: number | undefined;
  let extractedReps: string | undefined;
  let extractedWeights: string[] | undefined;
  const extractedTips: string[] = [];

  // Remove leading numbers, list bullets, or row index: "1. ", "1) ", "1 - ", "#1 ", "№1 ", "- ", "• "
  text = text.replace(/^(?:(?:№|#|n)?\d+[\s.)\-–—]+\s*|[-*•]\s*)/i, '').trim();

  // If text starts with "ვარჯიშის დასახელება:" or "დასახელება:"
  text = text.replace(/^(?:ვარჯიშის\s*დასახელება|დასახელება|exercise\s*name|exercise)[:\s]*/i, '').trim();

  // Extract weights if written like "წონა: ...", "წონები: ...", "[20kg, 30kg]"
  const wMatch = text.match(/(?:წონ(ებ)?ი?|weights?)[:\s]+([^,\n)]+)/i) || text.match(/\[([\d.,\s\wkgკგ/]+)\]/);
  if (wMatch) {
    extractedWeights = extractWeights(wMatch[0]);
    text = text.replace(wMatch[0], ' ').trim();
  } else {
    // Check trailing weights like "20kg, 30kg, 40kg" or "20-40kg"
    const trailingW = text.match(/(\d+(?:\.\d+)?\s*(?:kg|კგ)(?:[,\s/–-]+\d+(?:\.\d+)?\s*(?:kg|კგ))*)/i);
    if (trailingW) {
      extractedWeights = extractWeights(trailingW[0]);
      text = text.replace(trailingW[0], ' ').trim();
    }
  }

  // Extract additional info / tips: "დამატებითი ინფორმაცია: ...", "შენიშვნა: ...", "info: ..."
  const infoMatch = text.match(/(?:დამატებითი\s*ინფორმაცია|ინფორმაცია|შენიშვნა|რჩევა|ინსტრუქცია|notes?|info|tips?)[:\s]+([^,\n)]+)/i);
  if (infoMatch) {
    extractedTips.push(infoMatch[1].trim());
    text = text.replace(infoMatch[0], ' ').trim();
  }

  // Parentheses containing sets, reps, weights, or notes (e.g. "(4 მისვლა)", "(4x10)", "(მისვლის რაოდენობა: 4)")
  text = text.replace(/\(([^)]*(?:მისვლ|სეტ|set|rep|გამეორ|რაოდენობ|წონ|kg|კგ|\d+\s*[xX×*]\s*\d+|ინფო|შენიშვნ)[^)]*)\)/gi, (match, inner) => {
    const innerSetsReps = inner.match(/(\d+)\s*[xX×*]\s*(\d+[\s\wა-ჰ]*)/);
    if (innerSetsReps) {
      extractedSets = parseInt(innerSetsReps[1], 10);
      extractedReps = innerSetsReps[2].trim();
    } else {
      const innerSets = inner.match(/(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?[:\s]*(\d+)/i) ||
                        inner.match(/(\d+)\s*(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)/i);
      if (innerSets) extractedSets = parseInt(innerSets[1], 10);

      const innerReps = inner.match(/(?:გამეორებ(?:ის|ების|ა|ებ)?)\s*რაოდენობ(?:ა|ის)?[:\s]*(\d+[\s–-]*\d*)/i) ||
                        inner.match(/(\d+[\s–-]*\d*)\s*(?:გამეორებ(?:ის|ების|ა|ებ)?|reps?)/i);
      if (innerReps) extractedReps = innerReps[1].trim();
    }
    return ' ';
  });

  // Extract pattern like "4x10", "4×10", "4 * 10"
  const srMatch = text.match(/(\d+)\s*[xX×*]\s*(\d+[\s\wა-ჰ]*)/);
  if (srMatch) {
    extractedSets = parseInt(srMatch[1], 10);
    extractedReps = srMatch[2].trim();
    text = text.replace(srMatch[0], ' ');
  }

  // Extract explicit phrases with "მისვლის რაოდენობა: 4" or "მისვლების რაოდენობა 4" or "4 მისვლის რაოდენობა"
  const setPhraseWithNum = text.match(/(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?[:\s]*(\d+)/i) ||
                           text.match(/(\d+)\s*(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?/i);
  if (setPhraseWithNum) {
    if (!extractedSets) extractedSets = parseInt(setPhraseWithNum[1], 10);
    text = text.replace(setPhraseWithNum[0], ' ');
  }

  // Extract pattern like "4 მისვლა", "4 მისვლები", "4 სეტი", "4 sets"
  const sOnlyMatch = text.match(/(\d+)\s*(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?|sets?|სერი(?:ის|ების|ა|ებ)?)/i);
  if (sOnlyMatch) {
    if (!extractedSets) extractedSets = parseInt(sOnlyMatch[1], 10);
    text = text.replace(sOnlyMatch[0], ' ');
  }

  // Extract explicit phrases with "გამეორების რაოდენობა: 10" or "გამეორებების რაოდენობა 10"
  const repPhraseWithNum = text.match(/(?:გამეორებ(?:ის|ების|ა|ებ)?)\s*რაოდენობ(?:ა|ის)?[:\s]*(\d+[\s–-]*\d*)/i) ||
                           text.match(/(\d+[\s–-]*\d*)\s*(?:გამეორებ(?:ის|ების|ა|ებ)?)\s*რაოდენობ(?:ა|ის)?/i);
  if (repPhraseWithNum) {
    if (!extractedReps) extractedReps = repPhraseWithNum[1].trim();
    text = text.replace(repPhraseWithNum[0], ' ');
  }

  // Extract pattern like "10 გამეორება", "10-12 reps"
  const rOnlyMatch = text.match(/(\d+[\s–-]*\d*)\s*(?:გამეორებ(?:ის|ების|ა|ებ)?|reps?)/i);
  if (rOnlyMatch) {
    if (!extractedReps) extractedReps = rOnlyMatch[1].trim();
    text = text.replace(rOnlyMatch[0], ' ');
  }

  // Strip ANY remaining "მისვლის რაოდენობა", "მისვლების რაოდენობა", "სეტების რაოდენობა", "მისვლა რაოდენობა"
  text = text.replace(/(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?/gi, ' ');

  // Strip ANY remaining "გამეორების რაოდენობა", "გამეორებების რაოდენობა"
  text = text.replace(/(?:გამეორებ(?:ის|ების|ა|ებ)?)\s*რაოდენობ(?:ა|ის)?/gi, ' ');

  // Remove standalone "მისვლა: X", "გამეორება: X", "რაოდენობა: X", "რაოდენობა X"
  text = text.replace(/(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?|sets?|სერი(?:ის|ების|ა)?|რაოდენობ(?:ა|ის)?)[:\s]*\d+/gi, ' ');
  text = text.replace(/(?:გამეორებ(?:ის|ების|ა|ებ)?|reps?)[:\s]*\d+/gi, ' ');

  // Remove isolated words that might be left: "მისვლის", "მისვლები", "მისვლა", "სეტების", "გამეორებები", "რაოდენობა"
  text = text.replace(/\b(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?|გამეორებ(?:ის|ების|ა|ებ)?|რაოდენობ(?:ა|ის)?)\b/gi, ' ');

  // Remove trailing extra info / notes like "- დამატებითი ინფორმაცია...", "- შენიშვნა..."
  text = text.replace(/[-–—:,|/\s]*(?:დამატებითი\s*ინფორმაცია|ინფორმაცია|შენიშვნა|რჩევა|ინსტრუქცია|notes?|info|tips?).*$/i, ' ');

  // Clean trailing and leading punctuation / whitespace
  text = text
    .replace(/^[-–—:,|/(\s]+/g, '')
    .replace(/[-–—:,|/)\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    cleanName: text,
    extractedSets,
    extractedReps,
    extractedWeights,
    extractedTips: extractedTips.length > 0 ? extractedTips : undefined,
  };
}

/**
 * Checks if a line or row is a table column header (e.g. "№ \t დასახელება \t მისვლის რაოდენობა \t ...")
 */
function isHeaderRow(line: string, cells: string[]): boolean {
  const s = line.toLowerCase();
  const headerWords = [
    'დასახელება',
    'ვარჯიში',
    'სავარჯიშო',
    'მისვლ',
    'რაოდენობა',
    'გამეორებ',
    'წონა',
    'ვიდეო',
    'exercise',
    'sets',
    'reps',
    'weight',
    'video',
  ];
  let matchCount = 0;
  for (const w of headerWords) {
    if (s.includes(w)) matchCount++;
  }
  if (matchCount >= 2) return true;
  if (/^(?:№|#|n|no|ნომერი)\b/i.test(s) && (s.includes('ვარჯიშ') || s.includes('დასახელებ') || s.includes('მისვლ') || s.includes('რაოდენობ'))) {
    return true;
  }
  if (cells.length >= 2 && /^(?:№|#|n|no|ნომერი)$/i.test(cells[0])) {
    if (cells[1].toLowerCase().includes('ვარჯიშ') || cells[1].toLowerCase().includes('დასახელებ')) return true;
  }
  return false;
}

/**
 * Parses a single line or Excel tab-separated row
 */
export function parseExerciseLine(line: string): ParsedExerciseLine | null {
  let cleaned = line.trim();
  if (!cleaned) return null;

  // Handle Tab-separated row from Excel / Google Sheets
  if (cleaned.includes('\t')) {
    const cells = cleaned.split('\t').map((c) => c.trim()).filter((c) => c.length > 0);
    if (cells.length === 0) return null;

    // Check if this row is a header row (e.g. "№ \t ვარჯიშის დასახელება \t მისვლის რაოდენობა...")
    if (isHeaderRow(cleaned, cells)) {
      return null;
    }

    let name = '';
    let setsReps = '3×12';
    let defaultSets = 3;
    let defaultReps = '12';
    let setsExplicitlyFound = false;
    let repsExplicitlyFound = false;
    let videoUrl: string | undefined;
    let exrxUrl: string | undefined;
    let suggestedWeights: string[] | undefined;
    let muscleGroup = '';

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];

      // If first cell is just an Excel row number index ("1", "2", "3..."), ignore it
      if (i === 0 && /^(?:№|#|n)?\d+$/i.test(cell) && cells.length > 1) {
        continue;
      }

      // Check if URL
      if (/^https?:\/\//i.test(cell)) {
        if (cell.includes('exrx.net')) {
          exrxUrl = cell;
        } else {
          videoUrl = cell;
        }
        continue;
      }

      // Check if extra information / notes column to discard from title
      if (/^(?:დამატებითი|ინფორმაცია|შენიშვნა|რჩევა|ინსტრუქცია|note|info|tips?)/i.test(cell)) {
        continue;
      }

      // Check if cell is purely a header or label without exercise name (e.g. "მისვლის რაოდენობა", "რაოდენობა")
      if (/^(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?$/i.test(cell) ||
          /^(?:გამეორებ(?:ის|ების|ა|ებ)?)\s*რაოდენობ(?:ა|ის)?$/i.test(cell) ||
          /^(?:რაოდენობ(?:ა|ის)?|სეტები|მისვლები|გამეორებები)$/i.test(cell)) {
        continue;
      }

      // Check if sets & reps: "4x10", "3×12", "15 წუთი", "3x30 წამი"
      const setsMatch = cell.match(/(\d+)\s*[xX×*]\s*(\d+[\s\wა-ჰ]*)/);
      const timedMatch = cell.match(/(\d+[\s–-]*\d*)\s*(წუთი|წამი|min|sec)/i);
      const setsOnlyMatch = cell.match(/^(\d+)\s*(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?|sets?)$/i);
      const repsOnlyMatch = cell.match(/^(\d+[\s–-]*\d*)\s*(?:გამეორებ(?:ის|ების|ა|ებ)?|reps?)$/i);
      const setPhraseMatch = cell.match(/(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?[:\s]*(\d+)/i) ||
                             cell.match(/(\d+)\s*(?:მისვლ(?:ის|ების|ა|ებ)?|სეტ(?:ის|ების|ი|ებ)?)\s*რაოდენობ(?:ა|ის)?/i);

      if (setsMatch) {
        defaultSets = parseInt(setsMatch[1], 10) || 3;
        defaultReps = setsMatch[2].trim();
        setsReps = `${defaultSets}×${defaultReps}`;
        setsExplicitlyFound = true;
        repsExplicitlyFound = true;
        continue;
      } else if (timedMatch) {
        setsReps = timedMatch[0].trim();
        defaultSets = 1;
        defaultReps = setsReps;
        setsExplicitlyFound = true;
        repsExplicitlyFound = true;
        continue;
      } else if (setPhraseMatch) {
        defaultSets = parseInt(setPhraseMatch[1], 10) || 3;
        setsExplicitlyFound = true;
        setsReps = `${defaultSets}×${defaultReps}`;
        continue;
      } else if (setsOnlyMatch) {
        defaultSets = parseInt(setsOnlyMatch[1], 10) || 3;
        setsExplicitlyFound = true;
        setsReps = `${defaultSets}×${defaultReps}`;
        continue;
      } else if (repsOnlyMatch) {
        defaultReps = repsOnlyMatch[1].trim();
        repsExplicitlyFound = true;
        setsReps = `${defaultSets}×${defaultReps}`;
        continue;
      }

      // Check if weights column: "20kg, 30kg...", "20, 30, 40", "20კგ"
      const parsedWeights = extractWeights(cell);
      if (parsedWeights && parsedWeights.length > 0) {
        suggestedWeights = parsedWeights;
        continue;
      }

      // Check if muscle group keyword
      if (/^(მკერდი|ზურგი|ფეხები|მხრები|ბიცეფსი|ტრიცეფსი|მუცელი|პრესი|კარდიო)$/i.test(cell)) {
        muscleGroup = cell;
        continue;
      }

      // If cell is just an isolated number (e.g. column 2 is 4, column 3 is 10)
      if (/^\d+$/.test(cell)) {
        const num = parseInt(cell, 10);
        if (!setsExplicitlyFound && num <= 10) {
          defaultSets = num;
          setsExplicitlyFound = true;
          setsReps = `${defaultSets}×${defaultReps}`;
          continue;
        } else if (!repsExplicitlyFound) {
          defaultReps = cell;
          repsExplicitlyFound = true;
          setsReps = `${defaultSets}×${defaultReps}`;
          continue;
        }
      }

      // Otherwise, it could be the exercise name! Clean it so only pure title remains
      if (!name) {
        const cleanedTitle = cleanExerciseTitle(cell);
        if (cleanedTitle.cleanName && cleanedTitle.cleanName !== 'რაოდენობა' && cleanedTitle.cleanName !== 'მისვლები') {
          name = cleanedTitle.cleanName;
          if (cleanedTitle.extractedSets && !setsExplicitlyFound) {
            defaultSets = cleanedTitle.extractedSets;
            setsExplicitlyFound = true;
          }
          if (cleanedTitle.extractedReps && !repsExplicitlyFound) {
            defaultReps = cleanedTitle.extractedReps;
            repsExplicitlyFound = true;
          }
          if (cleanedTitle.extractedWeights && !suggestedWeights) {
            suggestedWeights = cleanedTitle.extractedWeights;
          }
          setsReps = `${defaultSets}×${defaultReps}`;
        }
      }
    }

    if (!name) {
      const fallbackClean = cleanExerciseTitle(cells[0]);
      name = fallbackClean.cleanName || cells[0].replace(/^[-*•\d+.)]\s*/, '').trim();
    }

    // Final clean to ensure zero extra info or set count remains in name
    const finalClean = cleanExerciseTitle(name);
    name = finalClean.cleanName || 'ახალი ვარჯიში';

    return {
      name,
      setsReps,
      defaultSets,
      defaultReps,
      videoUrl,
      exrxUrl,
      suggestedWeights,
      muscleGroup: muscleGroup || guessMuscleGroup(name),
    };
  }



  // Handle Standard text line (e.g. "Chest Press 4x10 20kg, 30kg, 40kg https://...")
  cleaned = cleaned.replace(/^[-*•\d+.)]\s*/, '').trim();
  if (!cleaned) return null;

  // Extract ExRx or video URL if present
  let videoUrl: string | undefined;
  let exrxUrl: string | undefined;
  const urlMatches = cleaned.match(/https?:\/\/[^\s]+/gi);
  if (urlMatches) {
    for (const u of urlMatches) {
      if (u.includes('exrx.net')) {
        exrxUrl = u;
      } else {
        videoUrl = u;
      }
      cleaned = cleaned.replace(u, '').trim();
    }
  }

  // Extract weights if written like "წონა: 20kg, 30kg..." or "წონები: 20, 30, 40"
  let suggestedWeights: string[] | undefined;
  const weightsMatch = cleaned.match(/წონ(ებ)?ი?[:\s]+([\d.,\s\wkgკგ/]+)/i) || cleaned.match(/\[([\d.,\s\wkgკგ/]+)\]/);
  if (weightsMatch) {
    suggestedWeights = extractWeights(weightsMatch[0]);
    cleaned = cleaned.replace(weightsMatch[0], '').trim();
  } else {
    // Check if trailing numbers with kg exist, e.g. "20kg, 30kg, 40kg, 40kg"
    const trailingWeightsMatch = cleaned.match(/(\d+(?:\.\d+)?\s*(?:kg|კგ)(?:[,\s/]+\d+(?:\.\d+)?\s*(?:kg|კგ))*)/i);
    if (trailingWeightsMatch) {
      suggestedWeights = extractWeights(trailingWeightsMatch[0]);
      cleaned = cleaned.replace(trailingWeightsMatch[0], '').trim();
    }
  }

  // Extract sets & reps: "3x12", "3×12", "4*10", "3x30 წამი", "20 წუთი"
  let setsReps = '3×12';
  let defaultSets = 3;
  let defaultReps = '12';

  const setsRepsMatch = cleaned.match(/(\d+)\s*[xX×*]\s*(\d+[\s\wა-ჰ]*)/);
  const timedMatch = cleaned.match(/(\d+[\s–-]*\d*)\s*(წუთი|წამი|min|sec)/i);

  if (setsRepsMatch) {
    defaultSets = parseInt(setsRepsMatch[1], 10) || 3;
    defaultReps = setsRepsMatch[2].trim();
    setsReps = `${defaultSets}×${defaultReps}`;
    cleaned = cleaned.replace(setsRepsMatch[0], '').trim();
  } else if (timedMatch) {
    setsReps = timedMatch[0].trim();
    defaultSets = 1;
    defaultReps = setsReps;
    cleaned = cleaned.replace(timedMatch[0], '').trim();
  }

  // Clean title so only pure exercise name remains (no sets, reps, visit counts or extra info)
  const cleanedTitle = cleanExerciseTitle(cleaned);
  const name = cleanedTitle.cleanName || 'ახალი ვარჯიში';

  if (cleanedTitle.extractedSets && !setsRepsMatch && !timedMatch) {
    defaultSets = cleanedTitle.extractedSets;
  }
  if (cleanedTitle.extractedReps && !setsRepsMatch && !timedMatch) {
    defaultReps = cleanedTitle.extractedReps;
  }
  if (cleanedTitle.extractedWeights && !suggestedWeights) {
    suggestedWeights = cleanedTitle.extractedWeights;
  }
  if (!timedMatch) {
    setsReps = `${defaultSets}×${defaultReps}`;
  }

  return {
    name,
    setsReps,
    defaultSets,
    defaultReps,
    videoUrl,
    exrxUrl,
    suggestedWeights,
    muscleGroup: guessMuscleGroup(name),
  };
}

export interface ParseResult {
  title: string;
  program: WorkoutProgram;
  totalExercises: number;
  activeDaysCount: number;
}

/**
 * Parses raw text or Excel copy-paste table into a full 7-day WorkoutProgram
 */
export function parseTextToProgram(rawText: string, defaultTitle = 'ჩემი ახალი კოლექცია'): ParseResult {
  const lines = rawText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);

  let programTitle = defaultTitle;
  let hasFoundExplicitTitle = false;

  // Structure by dayId
  const dayBuckets: Record<string, { title: string; exercises: Exercise[] }> = {
    monday: { title: 'სავარჯიშო დღე 1', exercises: [] },
    tuesday: { title: 'სავარჯიშო დღე 2', exercises: [] },
    wednesday: { title: 'დასვენება', exercises: [] },
    thursday: { title: 'სავარჯიშო დღე 3', exercises: [] },
    friday: { title: 'სავარჯიშო დღე 4', exercises: [] },
    saturday: { title: 'დასვენება', exercises: [] },
    sunday: { title: 'დასვენება', exercises: [] },
  };

  let currentDayId: string | null = null;
  let fallbackExercises: Exercise[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    // Check if line specifies program title
    if (!hasFoundExplicitTitle && (line.startsWith('სათაური:') || line.startsWith('პროგრამა:') || line.startsWith('კოლექცია:'))) {
      const parts = line.split(':');
      if (parts[1]?.trim()) {
        programTitle = parts[1].trim();
        hasFoundExplicitTitle = true;
        continue;
      }
    } else if (
      !hasFoundExplicitTitle &&
      i === 0 &&
      !line.includes('\t') &&
      !Object.keys(DAY_KEYWORDS).some((kw) => line.toLowerCase().includes(kw))
    ) {
      // First line might be the title
      programTitle = line.replace(/^[#*–—\s]+/, '').trim();
      hasFoundExplicitTitle = true;
      continue;
    }

    // Check if line matches a Day header or if first cell in TSV is a day
    const lower = line.toLowerCase();
    let detectedDayId: string | null = null;
    let dayTitleExtracted: string | null = null;

    // If tab-separated, check first cell first
    if (line.includes('\t')) {
      const firstCell = line.split('\t')[0].trim().toLowerCase();
      for (const [kw, dayId] of Object.entries(DAY_KEYWORDS)) {
        if (firstCell === kw || firstCell.startsWith(kw) || firstCell.includes(kw)) {
          detectedDayId = dayId;
          break;
        }
      }

      // If the entire row was just the day name or day + focus
      const cells = line.split('\t').map((c) => c.trim()).filter(Boolean);
      if (detectedDayId && cells.length <= 2) {
        currentDayId = detectedDayId;
        if (cells.length === 2 && !/^\d+[xX×*]/.test(cells[1])) {
          dayBuckets[currentDayId].title = cells[1];
        }
        continue;
      }
    }

    // Check line for Day Heading
    if (!detectedDayId) {
      for (const [kw, dayId] of Object.entries(DAY_KEYWORDS)) {
        const regex = new RegExp(`(^|[#*–—\\s])${kw}([\\s:—–-]|$)`, 'i');
        if (regex.test(lower)) {
          detectedDayId = dayId;
          break;
        }
      }
    }

    // If it's a day heading line (not a full exercise row)
    const hasSetsReps = /\d+\s*[xX×*]\s*\d+/.test(line);
    if (detectedDayId && !hasSetsReps) {
      currentDayId = detectedDayId;
      // Extract custom day title if present, e.g. "ორშაბათი — მკერდი + ტრიცეფსი"
      const separatorMatch = line.split(/[:—–-]/);
      let dayTitle = 'სავარჯიშო დღე';
      if (separatorMatch.length > 1 && separatorMatch[1].trim()) {
        dayTitle = separatorMatch.slice(1).join(' ').trim();
      }
      dayBuckets[currentDayId].title = dayTitle;
      continue;
    }

    // If row starts with day name but also contains exercise data:
    // e.g. "ორშაბათი \t Bench Press \t 4x10..."
    let lineToParse = line;
    if (detectedDayId && hasSetsReps && line.includes('\t')) {
      currentDayId = detectedDayId;
      // Remove first cell (day name) so the rest is parsed as exercise
      const cells = line.split('\t');
      lineToParse = cells.slice(1).join('\t');
    }

    // It's an exercise line
    const parsedEx = parseExerciseLine(lineToParse);
    if (parsedEx) {
      const exObj: Exercise = {
        id: `ex_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: parsedEx.name,
        setsReps: parsedEx.setsReps,
        defaultSets: parsedEx.defaultSets,
        defaultReps: parsedEx.defaultReps,
        videoUrl: parsedEx.videoUrl || '',
        suggestedWeights: parsedEx.suggestedWeights,
        muscleGroup: parsedEx.muscleGroup,
        custom: true,
      };

      if (currentDayId) {
        dayBuckets[currentDayId].exercises.push(exObj);
      } else {
        fallbackExercises.push(exObj);
      }
    }
  }

  // If no day headings were found, assign fallback exercises to Monday
  if (fallbackExercises.length > 0) {
    if (!currentDayId) {
      dayBuckets['monday'].title = programTitle || 'სავარჯიშო დღე';
      dayBuckets['monday'].exercises = fallbackExercises;
    } else {
      dayBuckets[currentDayId].exercises.push(...fallbackExercises);
    }
  }

  // Build full 7-day array
  const fullDays: WorkoutDay[] = BASE_WEEK_DAYS.map((bd) => {
    const bucket = dayBuckets[bd.id];
    // Sanitize exercises to ensure strictly pure titles without 'მისვლის რაოდენობა' or header artifacts
    const cleanedExercises = bucket.exercises
      .map((ex) => {
        const cleaned = cleanExerciseTitle(ex.name);
        return {
          ...ex,
          name: cleaned.cleanName || ex.name,
        };
      })
      .filter((ex) => {
        const lower = ex.name.toLowerCase().trim();
        if (!lower) return false;
        if (/^(?:დასახელება|ვარჯიშის დასახელება|მისვლის რაოდენობა|გამეორების რაოდენობა|სეტების რაოდენობა|რაოდენობა)$/i.test(lower)) {
          return false;
        }
        return true;
      });

    const hasExercises = cleanedExercises.length > 0;
    return {
      id: bd.id,
      dayIndex: bd.dayIndex,
      name: bd.name,
      shortName: bd.shortName,
      isRestDay: !hasExercises,
      title: hasExercises ? bucket.title : 'დასვენება',
      exercises: cleanedExercises,
    };
  });

  const activeDaysCount = fullDays.filter((d) => !d.isRestDay).length;
  const totalExercises = fullDays.reduce((acc, d) => acc + d.exercises.length, 0);

  const programId = `custom_prog_${Date.now()}`;
  const program: WorkoutProgram = {
    id: programId,
    title: programTitle,
    tagline: `${activeDaysCount} სავარჯიშო დღე · ${totalExercises} ვარჯიში`,
    badge: 'იმპორტირებული სპლიტი',
    goal: 'პერსონალური 4-დღიანი რეჟიმი',
    intensity: 'საშუალო',
    daysPerWeek: activeDaysCount || 4,
    durationWeeks: '8-12 კვირა',
    description: `თქვენ მიერ ექსელის ან ტექსტის იმპორტით შექმნილი სავარჯიშო კოლექცია: ${programTitle}.`,
    suitableFor: 'ყველა დონისთვის',
    iconName: 'Dumbbell',
    days: fullDays,
    custom: true,
  };

  return {
    title: programTitle,
    program,
    totalExercises,
    activeDaysCount,
  };
}
