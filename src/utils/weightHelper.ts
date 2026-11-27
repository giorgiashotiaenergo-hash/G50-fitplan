/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Extracts numeric weight from strings like "20kg", "30 kg", "25.5", "40კგ"
 */
export function parseWeightNumber(weightStr?: string): number | undefined {
  if (!weightStr) return undefined;
  const match = weightStr.match(/(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : undefined;
}

/**
 * Gets the suggested weight for a given set index.
 * If suggestedWeights has ['20kg', '30kg', '40kg', '40kg']:
 * set 0 -> 20
 * set 1 -> 30
 * set 2 -> 40
 * set 3 -> 40
 * If fewer weights than sets are defined, uses the last available weight.
 */
export function getSuggestedWeightForSet(suggestedWeights?: string[], setIdx: number = 0): number | undefined {
  if (!suggestedWeights || suggestedWeights.length === 0) return undefined;
  const targetStr = suggestedWeights[setIdx] ?? suggestedWeights[suggestedWeights.length - 1];
  return parseWeightNumber(targetStr);
}

export const COMMON_WEIGHT_OPTIONS = Array.from({ length: 221 }, (_, i) => i);

/**
 * Extracts numeric reps from strings like "12", "10-12", "15 გამ."
 */
export function parseRepsNumber(repsStr?: string): number | undefined {
  if (!repsStr) return undefined;
  const match = repsStr.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : undefined;
}

export const COMMON_REPS_OPTIONS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 30, 35, 40, 45, 50,
];

