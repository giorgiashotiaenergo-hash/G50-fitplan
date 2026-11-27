/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Mapping of exercise names to verified YouTube tutorial video IDs
export const EXERCISE_VIDEO_MAP: Record<string, string> = {
  // Monday: Chest & Triceps
  'chest press': 'rT7DgCr-3pg',
  'incline chest press': '8iPEnn-ltC8',
  'pec deck': 'eGjt4lkGeZ4',
  'triceps pushdown': '2-LAMcpzODU',
  'overhead triceps extension': '_gsUwh3hmFw',
  'მკერდის პრესი': 'rT7DgCr-3pg',
  'ტრიცეფსი': '2-LAMcpzODU',

  // Tuesday: Back & Biceps
  'lat pulldown': 'CAwf7n6Luuc',
  'seated cable row': 'GZbfZ033f74',
  'straight arm pulldown': 'jS8w-n3J2h4',
  'dumbbell biceps curl': 'ykJmrZ5v0Oo',
  'hammer curl': 'zC3nLlEvin4',
  'ზურგი': 'CAwf7n6Luuc',
  'ბიცეფსი': 'ykJmrZ5v0Oo',

  // Thursday: Legs & Abs
  'leg press': 'IZxyjW7MPJQ',
  'leg extension': 'YyvSfV64228',
  'leg curl': '1Tq3QdYUuHs',
  'calf raises': 'gwLzBJYoWlI',
  'abdominal crunch': '5ER58d-ZsAg',
  'plank': 'ASdvN_XEl_c',
  'ფეხის პრესი': 'IZxyjW7MPJQ',
  'პრესი': '5ER58d-ZsAg',
  'პლანკა': 'ASdvN_XEl_c',

  // Saturday: Shoulders & Full Body
  'goblet squat': 'MeIiIdhvXT4',
  'shoulder press': 'qEwKCR5JCog',
  'seated row': 'GZbfZ033f74',
  'dumbbell lunges': 'D7KaRcUTQeE',
  'lateral raises': '3VcKaXpzqRo',
  'მხრების პრესი': 'qEwKCR5JCog',
  'განტელებით აწევა': '3VcKaXpzqRo',

  // Common cardio & functional
  'კარდიო': 'ml6cT4AZdqI',
  'cardio': 'ml6cT4AZdqI',
  'treadmill': 'ml6cT4AZdqI',
  'bench press': 'rT7DgCr-3pg',
  'push-ups': 'IODxDxX7oi4',
  'აზიდვები': 'IODxDxX7oi4',
  'pull-ups': 'eGo4IYlbE5g',
  'ტურნიკი': 'eGo4IYlbE5g',
  'dips': '2z8JmcrW-As',
  'squats': 'aclHkVaku9U',
  'ჩაჯდომები': 'aclHkVaku9U',
  'jumping jacks': 'iSSAk4XCsRA',
  'mountain climbers': 'nmwgirg11KU',
  'burpees': 'dZgVxmf6jkA',

  // FitPass Georgia Activities
  'ცურვა': 'pFN2n7CRqhw',
  'swimming': 'pFN2n7CRqhw',
  'იოგა': 'v7AYKMP6rOE',
  'yoga': 'v7AYKMP6rOE',
  'პილატესი': '1f8yoFFdkLU',
  'pilates': '1f8yoFFdkLU',
  'ბოქსი': '5sI_w2N8b4w',
  'boxing': '5sI_w2N8b4w',
  'პადელი': 'zB1N7bLh-pA',
  'padel': 'zB1N7bLh-pA',
  'სპინინგი': 'r3U_pA9K56k',
  'spinning': 'r3U_pA9K56k',
  'კროსფიტი': 'tzD9BkXGJ1M',
  'crossfit': 'tzD9BkXGJ1M',
  'საუნა': '35p_Z_fD4yY',
};

export function extractYoutubeId(input?: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([a-zA-Z0-9_-]{11})/i);
  return match ? match[1] : null;
}

export function getExerciseVideoId(exerciseName: string, explicitId?: string, videoUrl?: string): string {
  // If videoUrl is a YouTube / Shorts link, extract the ID
  if (videoUrl) {
    const fromUrl = extractYoutubeId(videoUrl);
    if (fromUrl) return fromUrl;
  }

  if (explicitId) return explicitId;

  const normalized = exerciseName.toLowerCase().trim();
  if (EXERCISE_VIDEO_MAP[normalized]) {
    return EXERCISE_VIDEO_MAP[normalized];
  }

  // Partial match search
  for (const [key, videoId] of Object.entries(EXERCISE_VIDEO_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return videoId;
    }
  }

  // Sensible fallback: Chest Press / Form tutorial
  return 'rT7DgCr-3pg';
}

