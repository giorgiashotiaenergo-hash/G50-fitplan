/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { Sparkles, Minus, Plus, Power, SlidersHorizontal, MessageSquare, X } from 'lucide-react';
import {
  clampCoachScale,
  COACH_SIZE_OPTIONS,
  CoachAssistantId,
  CoachBgStyleId,
  CoachFrameShapeId,
  CoachFrameShapeOption,
  CoachMoveId,
  CoachRingStyleId,
  DEFAULT_COACH_MOVES_BY_TIER,
  getCoachAssistantDisplayName,
  getCoachAssistantOption,
  getCoachBgOption,
  getCoachFrameOption,
  getCoachRingOption,
  getSloganTextSizeOption,
  SloganTextSizeId,
} from '../types/theme';

import zhoraFrontRaw from '../assets/images/zhora_ua_center_bust_1795590385869.jpg';
import zhoraGlanceLeftRaw from '../assets/images/zhora_ua_glance_left_1795598176304.jpg';
import zhoraGlanceUpLeftRaw from '../assets/images/zhora_ua_glance_upleft_1795598176959.jpg';
import zhoraHeadMidLeftRaw from '../assets/images/zhora_ua_head_mid_left_1795599076226.jpg';
import zhoraHeadLeftRaw from '../assets/images/zhora_ua_head_left_1795598445777.jpg';
import zhoraHeadUpLeftRaw from '../assets/images/zhora_ua_head_upleft_1795598447662.jpg';
import zhoraHeadDownLeftRaw from '../assets/images/zhora_ua_head_downleft_v2_1795599076315.jpg';
import zhoraHeadMidUpRaw from '../assets/images/zhora_ua_head_mid_up_1795599096313.jpg';
import zhoraHeadUpRaw from '../assets/images/zhora_ua_head_up_1795598447106.jpg';
import zhoraHeadMidRightRaw from '../assets/images/zhora_ua_head_mid_right_1795599077464.jpg';
import zhoraSideRaw from '../assets/images/zhora_ua_side_glance_1795597706074.jpg';
import zhoraHeadDownRightRaw from '../assets/images/zhora_ua_head_downleft_1795598446769.jpg';

// Measured, cheerful & smooth multi-frame action poses
import zhoraWaveLowRaw from '../assets/images/zhora_ua_wave_low_1795599598260.jpg';
import zhoraWavePrepRaw from '../assets/images/zhora_ua_wave_prep_1795599073817.jpg';
import zhoraWaveRaw from '../assets/images/zhora_ua_cheer_wave_1795597707509.jpg';
import zhoraVictorySaluteCalmRaw from '../assets/images/zhora_ua_victory_salute_calm_1795599667516.jpg';
import zhoraDoubleFistCalmRaw from '../assets/images/zhora_ua_fist_pump_1795599600311.jpg';
import zhoraFlexRiseJoyRaw from '../assets/images/zhora_ua_flex_rise_wide_1795602726040.jpg';
import zhoraClapCalmOpenRaw from '../assets/images/zhora_ua_clap_calm_open_1795599597408.jpg';
import zhoraClapCalmClosedRaw from '../assets/images/zhora_ua_clap_calm_closed_1795599600335.jpg';
import zhoraFlexJoyRaw from '../assets/images/zhora_ua_flex_joy_wide_1795602726173.jpg';
import zhoraDumbbellLowRaw from '../assets/images/zhora_ua_dumbbell_low_left_1795599755011.jpg';
import zhoraDumbbellMidRaw from '../assets/images/zhora_ua_dumbbell_mid_1795599602042.jpg';
import zhoraDumbbellPeakRaw from '../assets/images/zhora_ua_dumbbell_peak_1795599601863.jpg';

// New 3D Character Assistant ("ლუკა") — full Zhora-style multi-frame sprites
import lukaFrontRaw from '../assets/images/friend_coach_front_1795696105048.jpg';
import lukaGlanceLeftRaw from '../assets/images/friend_glance_left_1795696170927.jpg';
import lukaGlanceUpLeftRaw from '../assets/images/friend_coach_upleft_1795696124905.jpg';
import lukaTurnLeftRaw from '../assets/images/friend_turn_left_1795696142771.jpg';
import lukaHeadUpRaw from '../assets/images/friend_head_up_1795696197520.jpg';
import lukaHeadMidRightRaw from '../assets/images/friend_coach_left_1795696122639.jpg';
import lukaSideRightRaw from '../assets/images/friend_coach_right_1795696123373.jpg';
import lukaHeadDownRightRaw from '../assets/images/friend_coach_downright_1795696125215.jpg';
import lukaWavePrepRaw from '../assets/images/friend_wave_prep_1795696169121.jpg';
import lukaWaveRaw from '../assets/images/friend_thumbs_up_1795696142030.jpg';
import lukaVictorySaluteRaw from '../assets/images/friend_victory_fist_1795696147931.jpg';
import lukaDoubleFistRaw from '../assets/images/friend_double_fist_1795696146783.jpg';
import lukaClapOpenRaw from '../assets/images/friend_clap_open_1795696147062.jpg';
import lukaClapClosedRaw from '../assets/images/friend_clap_clean_1795696193297.jpg';
import lukaFlexJoyRaw from '../assets/images/friend_flex_1795696168764.jpg';
import lukaDumbbellLowRaw from '../assets/images/friend_db_start_1795696194561.jpg';
import lukaDumbbellMidRaw from '../assets/images/friend_dumbbell_mid_1795696168364.jpg';
import lukaDumbbellPeakRaw from '../assets/images/friend_dumbbell_peak_1795696168819.jpg';

// New Female 3D Character Assistant ("ნათია მართალი") — full Zhora-style multi-frame sprites
import natiaFrontRaw from '../assets/images/natia_v7_front.jpg';
import natiaGlanceLeftRaw from '../assets/images/natia_v7_glance_left.jpg';
import natiaGlanceUpLeftRaw from '../assets/images/natia_v7_glance_upleft.jpg';
import natiaTurnLeftRaw from '../assets/images/natia_v7_turn_left.jpg';
import natiaHeadUpRaw from '../assets/images/natia_v7_head_up.jpg';
import natiaHeadMidRightRaw from '../assets/images/natia_v7_head_right.jpg';
import natiaSideRightRaw from '../assets/images/natia_v7_side_right.jpg';
import natiaHeadDownRightRaw from '../assets/images/natia_v7_head_downright.jpg';
import natiaWavePrepRaw from '../assets/images/natia_v7_wave_prep.jpg';
import natiaWaveRaw from '../assets/images/natia_v8_thumbs_up.jpg';
import natiaVictorySaluteRaw from '../assets/images/natia_v8_victory_fist.jpg';
import natiaDoubleFistRaw from '../assets/images/natia_v8_double_fist.jpg';
import natiaClapOpenRaw from '../assets/images/natia_v9_clap_open.jpg';
import natiaClapClosedRaw from '../assets/images/natia_v9_clap_closed.jpg';
import natiaFlexJoyRaw from '../assets/images/natia_v8_flex_wide.jpg';
import natiaDumbbellLowRaw from '../assets/images/natia_v9_db_low.jpg';
import natiaDumbbellMidRaw from '../assets/images/natia_v9_db_mid.jpg';
import natiaDumbbellPeakRaw from '../assets/images/natia_v8_db_peak.jpg';

export type GazePoseId =
  | 'front'
  | 'glanceLeft'
  | 'glanceUpLeft'
  | 'headMidLeft'
  | 'headLeft'
  | 'headUpLeft'
  | 'headDownLeft'
  | 'headMidUp'
  | 'headUp'
  | 'headMidRight'
  | 'side'
  | 'headDownRight';

export type CelebrationPoseId =
  | 'waveLow'
  | 'wavePrep'
  | 'wave'
  | 'victorySaluteCalm'
  | 'doubleFistCalm'
  | 'flexRiseJoy'
  | 'clapCalmOpen'
  | 'clapCalmClosed'
  | 'flexJoy'
  | 'dumbbellLow'
  | 'dumbbellMid'
  | 'dumbbellPeak';

export type ZhoraPoseId = GazePoseId | CelebrationPoseId;

export interface CoachReactionEvent {
  tick: number;
  level: 1 | 2 | 3;
}

const ZHORA_POSE_RAW_MAP: Record<ZhoraPoseId, string> = {
  front: zhoraFrontRaw,
  glanceLeft: zhoraGlanceLeftRaw,
  glanceUpLeft: zhoraGlanceUpLeftRaw,
  headMidLeft: zhoraHeadMidLeftRaw,
  headLeft: zhoraHeadLeftRaw,
  headUpLeft: zhoraHeadUpLeftRaw,
  headDownLeft: zhoraHeadDownLeftRaw,
  headMidUp: zhoraHeadMidUpRaw,
  headUp: zhoraHeadUpRaw,
  headMidRight: zhoraHeadMidRightRaw,
  side: zhoraSideRaw,
  headDownRight: zhoraHeadDownRightRaw,
  waveLow: zhoraWaveLowRaw,
  wavePrep: zhoraWavePrepRaw,
  wave: zhoraWaveRaw,
  victorySaluteCalm: zhoraVictorySaluteCalmRaw,
  doubleFistCalm: zhoraDoubleFistCalmRaw,
  flexRiseJoy: zhoraFlexRiseJoyRaw,
  clapCalmOpen: zhoraClapCalmOpenRaw,
  clapCalmClosed: zhoraClapCalmClosedRaw,
  flexJoy: zhoraFlexJoyRaw,
  dumbbellLow: zhoraDumbbellLowRaw,
  dumbbellMid: zhoraDumbbellMidRaw,
  dumbbellPeak: zhoraDumbbellPeakRaw,
};

const LUKA_POSE_RAW_MAP: Record<ZhoraPoseId, string> = {
  front: lukaFrontRaw,
  glanceLeft: lukaGlanceLeftRaw,
  glanceUpLeft: lukaGlanceUpLeftRaw,
  headMidLeft: lukaTurnLeftRaw,
  headLeft: lukaTurnLeftRaw,
  headUpLeft: lukaTurnLeftRaw,
  headDownLeft: lukaTurnLeftRaw,
  headMidUp: lukaHeadUpRaw,
  headUp: lukaHeadUpRaw,
  headMidRight: lukaHeadMidRightRaw,
  side: lukaSideRightRaw,
  headDownRight: lukaHeadDownRightRaw,
  waveLow: lukaWavePrepRaw,
  wavePrep: lukaWavePrepRaw,
  wave: lukaWaveRaw,
  victorySaluteCalm: lukaVictorySaluteRaw,
  doubleFistCalm: lukaDoubleFistRaw,
  flexRiseJoy: lukaDoubleFistRaw,
  clapCalmOpen: lukaClapOpenRaw,
  clapCalmClosed: lukaClapClosedRaw,
  flexJoy: lukaFlexJoyRaw,
  dumbbellLow: lukaDumbbellLowRaw,
  dumbbellMid: lukaDumbbellMidRaw,
  dumbbellPeak: lukaDumbbellPeakRaw,
};

const NATIA_POSE_RAW_MAP: Record<ZhoraPoseId, string> = {
  front: natiaFrontRaw,
  glanceLeft: natiaGlanceLeftRaw,
  glanceUpLeft: natiaGlanceUpLeftRaw,
  headMidLeft: natiaTurnLeftRaw,
  headLeft: natiaTurnLeftRaw,
  headUpLeft: natiaTurnLeftRaw,
  headDownLeft: natiaTurnLeftRaw,
  headMidUp: natiaHeadUpRaw,
  headUp: natiaHeadUpRaw,
  headMidRight: natiaHeadMidRightRaw,
  side: natiaSideRightRaw,
  headDownRight: natiaHeadDownRightRaw,
  waveLow: natiaWavePrepRaw,
  wavePrep: natiaWavePrepRaw,
  wave: natiaWaveRaw,
  victorySaluteCalm: natiaVictorySaluteRaw,
  doubleFistCalm: natiaDoubleFistRaw,
  flexRiseJoy: natiaDoubleFistRaw,
  clapCalmOpen: natiaClapOpenRaw,
  clapCalmClosed: natiaClapClosedRaw,
  flexJoy: natiaFlexJoyRaw,
  dumbbellLow: natiaDumbbellLowRaw,
  dumbbellMid: natiaDumbbellMidRaw,
  dumbbellPeak: natiaDumbbellPeakRaw,
};

const SPRITE_POSE_MAPS: Record<'zhora' | 'luka' | 'natia', Record<ZhoraPoseId, string>> = {
  zhora: ZHORA_POSE_RAW_MAP,
  luka: LUKA_POSE_RAW_MAP,
  natia: NATIA_POSE_RAW_MAP,
};

// Ordered gaze chains from center ('front') outward so every turn steps through intermediate frames
const GAZE_CHAINS: GazePoseId[][] = [
  ['front', 'glanceLeft', 'headMidLeft', 'headLeft'],
  ['front', 'glanceUpLeft', 'headUpLeft'],
  ['front', 'glanceLeft', 'headMidLeft', 'headDownLeft'],
  ['front', 'headMidUp', 'headUp'],
  ['front', 'headMidRight', 'side'],
  ['front', 'headMidRight', 'headDownRight'],
];

const ADJACENT_GAZE_MAP: Partial<Record<GazePoseId, GazePoseId[]>> = {
  glanceLeft: ['glanceUpLeft', 'headMidLeft'],
  glanceUpLeft: ['glanceLeft', 'headMidLeft', 'headMidUp', 'headUpLeft'],
  headMidLeft: ['headUpLeft', 'headDownLeft', 'glanceUpLeft'],
  headLeft: ['headUpLeft', 'headDownLeft'],
  headUpLeft: ['headLeft', 'headMidLeft', 'glanceUpLeft', 'headUp', 'headMidUp'],
  headDownLeft: ['headLeft', 'headMidLeft'],
  headMidUp: ['glanceUpLeft', 'headUpLeft', 'headMidRight'],
  headUp: ['headUpLeft'],
  headMidRight: ['headDownRight', 'side', 'headMidUp'],
  side: ['headDownRight'],
  headDownRight: ['side', 'headMidRight'],
};

function getNextGazeStep(current: GazePoseId, target: GazePoseId): GazePoseId {
  if (current === target) return current;

  if (ADJACENT_GAZE_MAP[current]?.includes(target)) {
    return target;
  }

  const sameChain = GAZE_CHAINS.find((c) => c.includes(current) && c.includes(target));
  if (sameChain) {
    const ci = sameChain.indexOf(current);
    const ti = sameChain.indexOf(target);
    return sameChain[ci + (ti > ci ? 1 : -1)];
  }

  const currentChain = GAZE_CHAINS.find((c) => c.includes(current));
  if (currentChain) {
    const ci = currentChain.indexOf(current);
    if (ci > 0) return currentChain[ci - 1];
  }

  const targetChain = GAZE_CHAINS.find((c) => c.includes(target));
  if (targetChain && targetChain.length > 1) {
    return targetChain[1];
  }

  return target;
}

interface TimelineStep {
  delayMs: number;
  frame: CelebrationPoseId | null;
}

/**
 * Clean, purposeful choreography per movement:
 * - Only clapping ('clap') and dumbbell curls repeat frames dynamically.
 * - All static celebratory poses ('thumbs_up', 'victory_fist', 'double_fist', 'flex')
 *   raise smoothly through intermediate frames and STAY steady until the celebration ends,
 *   then lower smoothly back inside the ring — zero redundant pumping.
 */
function buildMoveTimeline(moveId: CoachMoveId, repsOverride?: number): TimelineStep[] {
  switch (moveId) {
    case 'thumbs_up':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 75, frame: 'wavePrep' },
        { delayMs: 150, frame: 'wave' },
        { delayMs: 1800, frame: 'wavePrep' },
        { delayMs: 1885, frame: 'waveLow' },
        { delayMs: 1965, frame: null },
      ];

    case 'victory_fist':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 75, frame: 'wavePrep' },
        { delayMs: 150, frame: 'victorySaluteCalm' },
        { delayMs: 1800, frame: 'wavePrep' },
        { delayMs: 1885, frame: 'waveLow' },
        { delayMs: 1965, frame: null },
      ];

    case 'double_fist':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 70, frame: 'wavePrep' },
        { delayMs: 145, frame: 'doubleFistCalm' },
        { delayMs: 225, frame: 'flexRiseJoy' },
        { delayMs: 1850, frame: 'doubleFistCalm' },
        { delayMs: 1930, frame: 'wavePrep' },
        { delayMs: 2010, frame: 'waveLow' },
        { delayMs: 2085, frame: null },
      ];

    case 'clap':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 65, frame: 'wavePrep' },
        { delayMs: 130, frame: 'clapCalmOpen' },
        { delayMs: 260, frame: 'clapCalmClosed' },
        { delayMs: 390, frame: 'clapCalmOpen' },
        { delayMs: 520, frame: 'clapCalmClosed' },
        { delayMs: 650, frame: 'clapCalmOpen' },
        { delayMs: 780, frame: 'clapCalmClosed' },
        { delayMs: 910, frame: 'clapCalmOpen' },
        { delayMs: 1040, frame: 'clapCalmClosed' },
        { delayMs: 1170, frame: 'clapCalmOpen' },
        { delayMs: 1300, frame: 'clapCalmClosed' },
        { delayMs: 1430, frame: 'clapCalmOpen' },
        { delayMs: 1560, frame: 'wavePrep' },
        { delayMs: 1645, frame: 'waveLow' },
        { delayMs: 1725, frame: null },
      ];

    case 'flex':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 65, frame: 'wavePrep' },
        { delayMs: 135, frame: 'doubleFistCalm' },
        { delayMs: 215, frame: 'flexRiseJoy' },
        { delayMs: 300, frame: 'flexJoy' },
        { delayMs: 2100, frame: 'flexRiseJoy' },
        { delayMs: 2185, frame: 'wavePrep' },
        { delayMs: 2265, frame: 'waveLow' },
        { delayMs: 2345, frame: null },
      ];

    case 'dumbbell_curl': {
      const reps = repsOverride ?? 1;
      const steps: TimelineStep[] = [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 75, frame: 'dumbbellLow' },
      ];
      let t = 160;
      for (let i = 0; i < reps; i++) {
        steps.push({ delayMs: t, frame: 'dumbbellMid' });
        t += 90;
        steps.push({ delayMs: t, frame: 'dumbbellPeak' });
        t += 420;
        steps.push({ delayMs: t, frame: 'dumbbellMid' });
        t += 90;
        steps.push({ delayMs: t, frame: 'dumbbellLow' });
        t += 130;
      }
      steps.push({ delayMs: t, frame: 'waveLow' });
      steps.push({ delayMs: t + 85, frame: null });
      return steps;
    }
  }
}

/**
 * Entry-and-hold sequence for static Settings preview poses so they raise once and stay held.
 */
function buildPreviewHoldSteps(moveId: CoachMoveId): TimelineStep[] {
  switch (moveId) {
    case 'thumbs_up':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 70, frame: 'wavePrep' },
        { delayMs: 145, frame: 'wave' },
      ];
    case 'victory_fist':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 70, frame: 'wavePrep' },
        { delayMs: 145, frame: 'victorySaluteCalm' },
      ];
    case 'double_fist':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 70, frame: 'wavePrep' },
        { delayMs: 145, frame: 'doubleFistCalm' },
        { delayMs: 225, frame: 'flexRiseJoy' },
      ];
    case 'flex':
      return [
        { delayMs: 0, frame: 'waveLow' },
        { delayMs: 70, frame: 'wavePrep' },
        { delayMs: 140, frame: 'doubleFistCalm' },
        { delayMs: 215, frame: 'flexRiseJoy' },
        { delayMs: 295, frame: 'flexJoy' },
      ];
    default:
      return [];
  }
}

const bustCache = new Map<string, string>();
const bustPromises = new Map<string, Promise<string>>();

/**
 * High-precision transparent portrait processor:
 * 1. Flood-fills pure white studio background from outer borders (preserving centered white UA logo).
 * 2. Applies a 3px boundary color decontamination pass so hair, hands, dumbbells, and arms have zero white halo.
 * 3. Preserves original symmetric square horizontal alignment so all keyframes align seamlessly.
 */
export function buildTransparentBustCutout(src: string): Promise<string> {
  const cacheKey = `${src}::v9_unified_600x420`;
  const cached = bustCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const existing = bustPromises.get(cacheKey);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const aspect =
          img.naturalWidth > 0 && img.naturalHeight > 0
            ? img.naturalWidth / img.naturalHeight
            : 1;
        const drawH = 400;
        const drawW = Math.max(drawH, Math.round(drawH * aspect));

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = drawW;
        tempCanvas.height = drawH;
        const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
        if (!tempCtx) {
          resolve(src);
          return;
        }

        tempCtx.drawImage(img, 0, 0, drawW, drawH);
        const imageData = tempCtx.getImageData(0, 0, drawW, drawH);
        const data = imageData.data;

        const isNearWhite = (idx: number) => {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const lum = (r + g + b) / 3;
          return lum > 214 && maxC - minC < 26;
        };

        const bgMask = new Uint8Array(drawW * drawH);
        const queue = new Int32Array(drawW * drawH);
        let head = 0;
        let tail = 0;

        const enqueueIfWhite = (x: number, y: number) => {
          if (x < 0 || x >= drawW || y < 0 || y >= drawH) return;
          const pos = y * drawW + x;
          if (bgMask[pos]) return;
          if (isNearWhite(pos * 4)) {
            bgMask[pos] = 1;
            queue[tail++] = pos;
          }
        };

        for (let x = 0; x < drawW; x++) {
          enqueueIfWhite(x, 0);
          enqueueIfWhite(x, drawH - 1);
        }
        for (let y = 0; y < drawH; y++) {
          enqueueIfWhite(0, y);
          enqueueIfWhite(drawW - 1, y);
        }

        while (head < tail) {
          const pos = queue[head++];
          const px = pos % drawW;
          const py = (pos - px) / drawW;
          data[pos * 4 + 3] = 0;
          if (px > 0) enqueueIfWhite(px - 1, py);
          if (px + 1 < drawW) enqueueIfWhite(px + 1, py);
          if (py > 0) enqueueIfWhite(px, py - 1);
          if (py + 1 < drawH) enqueueIfWhite(px, py + 1);
        }

        const dist = new Uint8Array(drawW * drawH);
        for (let i = 0; i < drawW * drawH; i++) {
          dist[i] = bgMask[i] ? 0 : 255;
        }
        for (let pass = 1; pass <= 3; pass++) {
          for (let y = 1; y < drawH - 1; y++) {
            for (let x = 1; x < drawW - 1; x++) {
              const pos = y * drawW + x;
              if (dist[pos] !== 255) continue;
              if (
                dist[pos - 1] === pass - 1 ||
                dist[pos + 1] === pass - 1 ||
                dist[pos - drawW] === pass - 1 ||
                dist[pos + drawW] === pass - 1
              ) {
                dist[pos] = pass;
              }
            }
          }
        }

        for (let y = 1; y < drawH - 1; y++) {
          for (let x = 1; x < drawW - 1; x++) {
            const pos = y * drawW + x;
            const d = dist[pos];
            if (d === 0 || d > 3) continue;

            const idx = pos * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const lum = (r + g + b) / 3;
            const chroma = maxC - minC;

            if (d === 1) {
              if (lum > 175 && chroma < 30) {
                data[idx + 3] = Math.round(data[idx + 3] * Math.max(0.05, 1 - (lum - 145) / 85));
              }
              if (lum > 120 && chroma < 32) {
                const darken = 0.45;
                data[idx] = Math.round(r * darken);
                data[idx + 1] = Math.round(g * darken);
                data[idx + 2] = Math.round(b * darken);
              }
            } else if (d === 2 && lum > 160 && chroma < 28) {
              data[idx + 3] = Math.round(data[idx + 3] * Math.max(0.3, 1 - (lum - 160) / 110));
              const darken = 0.68;
              data[idx] = Math.round(r * darken);
              data[idx + 1] = Math.round(g * darken);
              data[idx + 2] = Math.round(b * darken);
            } else if (d === 3 && lum > 192 && chroma < 24) {
              const darken = 0.84;
              data[idx] = Math.round(r * darken);
              data[idx + 1] = Math.round(g * darken);
              data[idx + 2] = Math.round(b * darken);
            }
          }
        }

        tempCtx.putImageData(imageData, 0, 0);

        // Blit into unified 600x420 bottom-anchored canvas so 1:1 and 4:3 wide frames keep identical torso height
        const outW = 600;
        const outH = 420;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(tempCanvas.toDataURL('image/png'));
          return;
        }
        const dx = Math.round((outW - drawW) / 2);
        const dy = outH - drawH;
        outCtx.drawImage(tempCanvas, dx, dy, drawW, drawH);

        const url = outCanvas.toDataURL('image/png');
        bustCache.set(cacheKey, url);
        resolve(url);
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  });

  bustPromises.set(cacheKey, promise);
  return promise;
}

function buildInitialPosesMap(spriteId: 'zhora' | 'luka' | 'natia'): Record<ZhoraPoseId, string> {
  const poseMap = SPRITE_POSE_MAPS[spriteId];
  const initial = {} as Record<ZhoraPoseId, string>;
  (Object.keys(poseMap) as ZhoraPoseId[]).forEach((k) => {
    const raw = poseMap[k];
    initial[k] = bustCache.get(`${raw}::v9_unified_600x420`) || raw;
  });
  return initial;
}

function usePreloadedPoses(spriteId: 'zhora' | 'luka' | 'natia') {
  const [poses, setPoses] = useState<Record<ZhoraPoseId, string>>(() =>
    buildInitialPosesMap(spriteId)
  );

  useEffect(() => {
    setPoses(buildInitialPosesMap(spriteId));
    let mounted = true;
    const poseMap = SPRITE_POSE_MAPS[spriteId];
    (Object.keys(poseMap) as ZhoraPoseId[]).forEach((poseId) => {
      buildTransparentBustCutout(poseMap[poseId]).then((url) => {
        if (!mounted) return;
        setPoses((prev) => (prev[poseId] === url ? prev : { ...prev, [poseId]: url }));
      });
    });
    return () => {
      mounted = false;
    };
  }, [spriteId]);

  return poses;
}

export function getAssistantPortraitSrc(
  assistantId?: CoachAssistantId,
  customAvatarImage?: string
): string | null {
  if (assistantId === 'custom') return customAvatarImage || zhoraFrontRaw;
  return null;
}

interface CustomCutoutResult {
  src: string;
  hasCutout: boolean;
}

const customCutoutCache = new Map<string, CustomCutoutResult>();
const customCutoutPromises = new Map<string, Promise<CustomCutoutResult>>();

/**
 * Safely prepares an uploaded assistant photo for Zhora-style animation:
 * - Preserves native transparent PNGs cleanly on a 420x420 bottom-anchored canvas.
 * - Only removes background when the outer border is a genuinely uniform studio backdrop,
 *   never punching jagged flood-fill holes into real-world scene photos.
 */
export function buildCustomAnimatedCutout(src: string): Promise<CustomCutoutResult> {
  if (!src) return Promise.resolve({ src, hasCutout: false });
  const cacheKey = `${src}::custom_v2_420`;
  const cached = customCutoutCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const existing = customCutoutPromises.get(cacheKey);
  if (existing) return existing;

  const promise = new Promise<CustomCutoutResult>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const aspect =
          img.naturalWidth > 0 && img.naturalHeight > 0
            ? img.naturalWidth / img.naturalHeight
            : 1;
        const drawH = 400;
        const drawW = Math.min(420, Math.max(240, Math.round(drawH * aspect)));

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = drawW;
        tempCanvas.height = drawH;
        const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
        if (!tempCtx) {
          resolve({ src, hasCutout: false });
          return;
        }

        tempCtx.drawImage(img, 0, 0, drawW, drawH);
        const imageData = tempCtx.getImageData(0, 0, drawW, drawH);
        const data = imageData.data;

        // Check if image already has native alpha transparency
        let existingTransparentCount = 0;
        for (let i = 3; i < data.length; i += 16) {
          if (data[i] < 200) existingTransparentCount++;
        }
        const totalSampled = Math.max(1, Math.floor(data.length / 16));
        const hasNativeAlpha = existingTransparentCount / totalSampled > 0.06;

        let removedPixels = existingTransparentCount * 4;
        let canCutUniformStudioBg = false;
        let studioR = 255;
        let studioG = 255;
        let studioB = 255;

        if (!hasNativeAlpha) {
          // Sample outer top-left / top-right corners & upper border to test for a single uniform studio background
          const cornerSamples: [number, number, number][] = [];
          const samplePx = (x: number, y: number) => {
            const cx = Math.max(0, Math.min(drawW - 1, x));
            const cy = Math.max(0, Math.min(drawH - 1, y));
            const idx = (cy * drawW + cx) * 4;
            cornerSamples.push([data[idx], data[idx + 1], data[idx + 2]]);
          };

          for (let x = 2; x < drawW - 2; x += Math.max(4, Math.floor(drawW / 24))) {
            samplePx(x, 2);
          }
          for (let y = 2; y < Math.floor(drawH * 0.55); y += Math.max(4, Math.floor(drawH / 16))) {
            samplePx(2, y);
            samplePx(drawW - 3, y);
          }

          if (cornerSamples.length >= 12) {
            const tl = cornerSamples[0];
            const trIdx = Math.min(cornerSamples.length - 1, Math.floor(cornerSamples.length * 0.45));
            const tr = cornerSamples[trIdx];
            const cornerDiff = Math.hypot(tl[0] - tr[0], tl[1] - tr[1], tl[2] - tr[2]);

            // Only treat as removable studio backdrop if top-left & top-right match closely
            if (cornerDiff < 24) {
              studioR = Math.round((tl[0] + tr[0]) / 2);
              studioG = Math.round((tl[1] + tr[1]) / 2);
              studioB = Math.round((tl[2] + tr[2]) / 2);

              let matchingSamples = 0;
              for (const [r, g, b] of cornerSamples) {
                if (Math.hypot(r - studioR, g - studioG, b - studioB) < 24) {
                  matchingSamples++;
                }
              }
              canCutUniformStudioBg = matchingSamples / cornerSamples.length >= 0.84;
            }
          }
        }

        if (!hasNativeAlpha && canCutUniformStudioBg) {
          const matchesStudio = (x: number, y: number) => {
            const idx = (y * drawW + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            // Protect core center face/body box unless almost exact studio color
            const inCoreSubject =
              x > drawW * 0.25 &&
              x < drawW * 0.75 &&
              y > drawH * 0.14 &&
              y < drawH * 0.86;
            const dist = Math.hypot(r - studioR, g - studioG, b - studioB);
            return inCoreSubject ? dist < 12 : dist < 24;
          };

          const bgMask = new Uint8Array(drawW * drawH);
          const queue = new Int32Array(drawW * drawH);
          let head = 0;
          let tail = 0;

          const enqueueIfBg = (x: number, y: number) => {
            if (x < 0 || x >= drawW || y < 0 || y >= drawH) return;
            const pos = y * drawW + x;
            if (bgMask[pos]) return;
            if (matchesStudio(x, y)) {
              bgMask[pos] = 1;
              queue[tail++] = pos;
            }
          };

          for (let x = 0; x < drawW; x++) {
            enqueueIfBg(x, 0);
          }
          for (let y = 0; y < drawH; y++) {
            enqueueIfBg(0, y);
            enqueueIfBg(drawW - 1, y);
          }

          while (head < tail) {
            const pos = queue[head++];
            const px = pos % drawW;
            const py = (pos - px) / drawW;
            data[pos * 4 + 3] = 0;
            removedPixels++;
            if (px > 0) enqueueIfBg(px - 1, py);
            if (px + 1 < drawW) enqueueIfBg(px + 1, py);
            if (py > 0) enqueueIfBg(px, py - 1);
            if (py + 1 < drawH) enqueueIfBg(px, py + 1);
          }

          // Smooth 2px alpha feather around foreground boundary
          const dist = new Uint8Array(drawW * drawH);
          for (let i = 0; i < drawW * drawH; i++) {
            dist[i] = bgMask[i] ? 0 : 255;
          }
          for (let pass = 1; pass <= 2; pass++) {
            for (let y = 1; y < drawH - 1; y++) {
              for (let x = 1; x < drawW - 1; x++) {
                const pos = y * drawW + x;
                if (dist[pos] !== 255) continue;
                if (
                  dist[pos - 1] === pass - 1 ||
                  dist[pos + 1] === pass - 1 ||
                  dist[pos - drawW] === pass - 1 ||
                  dist[pos + drawW] === pass - 1
                ) {
                  dist[pos] = pass;
                  if (pass === 1) {
                    data[pos * 4 + 3] = Math.round(data[pos * 4 + 3] * 0.65);
                  } else {
                    data[pos * 4 + 3] = Math.round(data[pos * 4 + 3] * 0.88);
                  }
                }
              }
            }
          }

          tempCtx.putImageData(imageData, 0, 0);
        }

        const removedRatio = removedPixels / (drawW * drawH);
        const hasCutout = hasNativeAlpha || (canCutUniformStudioBg && removedRatio > 0.08 && removedRatio < 0.78);

        if (!hasCutout) {
          const result: CustomCutoutResult = { src, hasCutout: false };
          customCutoutCache.set(cacheKey, result);
          resolve(result);
          return;
        }

        const outW = 420;
        const outH = 420;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          const fallback: CustomCutoutResult = {
            src: tempCanvas.toDataURL('image/png'),
            hasCutout: true,
          };
          customCutoutCache.set(cacheKey, fallback);
          resolve(fallback);
          return;
        }

        const dx = Math.round((outW - drawW) / 2);
        const dy = outH - drawH;
        outCtx.drawImage(tempCanvas, dx, dy, drawW, drawH);

        const result: CustomCutoutResult = {
          src: outCanvas.toDataURL('image/png'),
          hasCutout: true,
        };
        customCutoutCache.set(cacheKey, result);
        resolve(result);
      } catch {
        resolve({ src, hasCutout: false });
      }
    };

    img.onerror = () => resolve({ src, hasCutout: false });
    img.src = src;
  });

  customCutoutPromises.set(cacheKey, promise);
  return promise;
}

function useCustomAnimatedPortrait(src: string | null): CustomCutoutResult {
  const [res, setRes] = useState<CustomCutoutResult>(() => {
    if (!src) return { src: '', hasCutout: false };
    return customCutoutCache.get(`${src}::custom_v2_420`) || { src, hasCutout: false };
  });

  useEffect(() => {
    if (!src) {
      setRes({ src: '', hasCutout: false });
      return;
    }
    let mounted = true;
    buildCustomAnimatedCutout(src).then((processed) => {
      if (mounted) setRes(processed);
    });
    return () => {
      mounted = false;
    };
  }, [src]);

  return res;
}

function getMoveBadgeAccent(moveId: CoachMoveId | null, isIdleWorkout: boolean): {
  emoji: string;
  animate: Record<string, number | number[]>;
  duration: number;
} | null {
  if (moveId) {
    switch (moveId) {
      case 'thumbs_up':
        return {
          emoji: '👍',
          animate: { y: [4, -5, -2, -5, 4], scale: [0.85, 1.18, 1.08, 1.16, 0.9], rotate: [-10, 8, -4, 6, 0] },
          duration: 1.3,
        };
      case 'victory_fist':
        return {
          emoji: '✊',
          animate: { y: [6, -7, -3, -7, 6], scale: [0.85, 1.2, 1.1, 1.2, 0.9], rotate: [-6, 10, -4, 8, 0] },
          duration: 1.2,
        };
      case 'double_fist':
        return {
          emoji: '🔥',
          animate: { y: [3, -6, 0, -6, 3], scale: [0.9, 1.22, 1.05, 1.22, 0.9] },
          duration: 0.95,
        };
      case 'clap':
        return {
          emoji: '👏',
          animate: { scale: [0.9, 1.25, 0.92, 1.25, 0.9], rotate: [-12, 12, -12, 12, 0] },
          duration: 0.65,
        };
      case 'flex':
        return {
          emoji: '💪',
          animate: { scale: [0.92, 1.26, 1.12, 1.26, 0.95], rotate: [-8, 10, 4, 10, -4] },
          duration: 1.15,
        };
      case 'dumbbell_curl':
        return {
          emoji: '🏋️',
          animate: { y: [2, -6, 2, -6, 2], rotate: [-6, 8, -6, 8, -6] },
          duration: 0.9,
        };
    }
  }
  if (isIdleWorkout) {
    return {
      emoji: '🏋️',
      animate: { y: [2, -4, 2], rotate: [-5, 6, -5] },
      duration: 1.1,
    };
  }
  return null;
}

function getCustomPortraitMotion(moveId: CoachMoveId | null, isIdleWorkout: boolean, hasCutout: boolean) {
  const baseScale = hasCutout ? 1.05 : 1.03;
  if (moveId) {
    switch (moveId) {
      case 'clap':
        return {
          animate: {
            y: [0, -5, 0, -5, 0],
            scale: [baseScale, baseScale + 0.08, baseScale + 0.02, baseScale + 0.08, baseScale],
            rotate: [-2.5, 2.5, -2.5, 2.5, 0],
          },
          transition: { duration: 0.68, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'double_fist':
        return {
          animate: {
            y: [0, -8, -2, -9, 0],
            scale: [baseScale, baseScale + 0.1, baseScale + 0.04, baseScale + 0.12, baseScale],
            rotate: [0, -3, 2, -3, 0],
          },
          transition: { duration: 1.05, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'flex':
        return {
          animate: {
            y: [0, -6, -4, -6, 0],
            scale: [baseScale, baseScale + 0.13, baseScale + 0.09, baseScale + 0.13, baseScale],
            rotate: [0, -2, 2, -2, 0],
          },
          transition: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'victory_fist':
        return {
          animate: {
            y: [0, -9, -4, -8, 0],
            scale: [baseScale, baseScale + 0.11, baseScale + 0.06, baseScale + 0.11, baseScale],
            rotate: [0, 3.5, 1, 3.5, 0],
          },
          transition: { duration: 1.25, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'dumbbell_curl':
        return {
          animate: {
            y: [0, -5, 0, -5, 0],
            scale: [baseScale, baseScale + 0.07, baseScale, baseScale + 0.07, baseScale],
            rotate: [-2, 3, -2, 3, -2],
          },
          transition: { duration: 0.95, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'thumbs_up':
      default:
        return {
          animate: {
            y: [0, -6, -2, -5, 0],
            scale: [baseScale, baseScale + 0.09, baseScale + 0.05, baseScale + 0.09, baseScale],
            rotate: [0, -3, 2, -2, 0],
          },
          transition: { duration: 1.35, repeat: Infinity, ease: 'easeInOut' as const },
        };
    }
  }
  if (isIdleWorkout) {
    return {
      animate: {
        y: [0, -4, 0, -4, 0],
        scale: [baseScale, baseScale + 0.05, baseScale, baseScale + 0.05, baseScale],
        rotate: [-1.5, 2, -1.5, 2, -1.5],
      },
      transition: { duration: 1.25, repeat: Infinity, ease: 'easeInOut' as const },
    };
  }
  // Calm subtle living breathing animation
  return {
    animate: {
      y: [0, -1.8, 0],
      scale: [baseScale, baseScale + 0.022, baseScale],
      rotate: [0, 0.8, 0, -0.8, 0],
    },
    transition: { duration: 4.4, repeat: Infinity, ease: 'easeInOut' as const },
  };
}

function buildStageClipPaths(
  frameOpt: CoachFrameShapeOption,
  stageW: number,
  stageH: number,
  innerD: number,
  bezelPad: number
): { fullClipD: string; popOutClipD: string } {
  const x0 = (stageW - innerD - bezelPad * 2) / 2 + bezelPad;
  const y0 = stageH - innerD - bezelPad;
  const sx = (nx: number) => +(x0 + (nx / 100) * innerD).toFixed(2);
  const sy = (ny: number) => +(y0 + (ny / 100) * innerD).toFixed(2);
  const r = innerD / 2;
  const cx = x0 + r;
  const cy = y0 + r;

  switch (frameOpt.id) {
    case 'squircle': {
      const rad = innerD * 0.24;
      const fullClipD = `M ${sx(24)} ${sy(0)} L ${sx(76)} ${sy(0)} Q ${sx(100)} ${sy(0)} ${sx(100)} ${sy(24)} L ${sx(100)} ${sy(76)} Q ${sx(100)} ${sy(100)} ${sx(76)} ${sy(100)} L ${sx(24)} ${sy(100)} Q ${sx(0)} ${sy(100)} ${sx(0)} ${sy(76)} L ${sx(0)} ${sy(24)} Q ${sx(0)} ${sy(0)} ${sx(24)} ${sy(0)} Z`;
      const yRim = sy(92);
      const popOutClipD = `M 0 ${yRim} L 0 0 L ${stageW} 0 L ${stageW} ${yRim} L ${sx(94)} ${yRim} Q ${sx(90)} ${sy(100)} ${(sx(100) - rad).toFixed(2)} ${sy(100)} L ${(sx(0) + rad).toFixed(2)} ${sy(100)} Q ${sx(10)} ${sy(100)} ${sx(6)} ${yRim} Z`;
      return { fullClipD, popOutClipD };
    }
    case 'square': {
      const fullClipD = `M ${sx(10)} ${sy(0)} L ${sx(90)} ${sy(0)} Q ${sx(100)} ${sy(0)} ${sx(100)} ${sy(10)} L ${sx(100)} ${sy(90)} Q ${sx(100)} ${sy(100)} ${sx(90)} ${sy(100)} L ${sx(10)} ${sy(100)} Q ${sx(0)} ${sy(100)} ${sx(0)} ${sy(90)} L ${sx(0)} ${sy(10)} Q ${sx(0)} ${sy(0)} ${sx(10)} ${sy(0)} Z`;
      const yRim = sy(94);
      const popOutClipD = `M 0 ${yRim} L 0 0 L ${stageW} 0 L ${stageW} ${yRim} L ${sx(98)} ${yRim} Q ${sx(96)} ${sy(100)} ${sx(90)} ${sy(100)} L ${sx(10)} ${sy(100)} Q ${sx(4)} ${sy(100)} ${sx(2)} ${yRim} Z`;
      return { fullClipD, popOutClipD };
    }
    case 'octagon': {
      const fullClipD = `M ${sx(29)} ${sy(0)} L ${sx(71)} ${sy(0)} L ${sx(100)} ${sy(29)} L ${sx(100)} ${sy(71)} L ${sx(71)} ${sy(100)} L ${sx(29)} ${sy(100)} L ${sx(0)} ${sy(71)} L ${sx(0)} ${sy(29)} Z`;
      const yRim = sy(90);
      const popOutClipD = `M 0 ${yRim} L 0 0 L ${stageW} 0 L ${stageW} ${yRim} L ${sx(81)} ${yRim} L ${sx(71)} ${sy(100)} L ${sx(29)} ${sy(100)} L ${sx(19)} ${yRim} Z`;
      return { fullClipD, popOutClipD };
    }
    case 'hexagon': {
      const fullClipD = `M ${sx(50)} ${sy(0)} L ${sx(96)} ${sy(25)} L ${sx(96)} ${sy(75)} L ${sx(50)} ${sy(100)} L ${sx(4)} ${sy(75)} L ${sx(4)} ${sy(25)} Z`;
      const yRim = sy(84);
      const popOutClipD = `M 0 ${yRim} L 0 0 L ${stageW} 0 L ${stageW} ${yRim} L ${sx(79.4)} ${yRim} L ${sx(50)} ${sy(100)} L ${sx(20.6)} ${yRim} Z`;
      return { fullClipD, popOutClipD };
    }
    case 'shield': {
      const fullClipD = `M ${sx(50)} ${sy(0)} L ${sx(96)} ${sy(14)} L ${sx(92)} ${sy(62)} L ${sx(50)} ${sy(100)} L ${sx(8)} ${sy(62)} L ${sx(4)} ${sy(14)} Z`;
      const yRim = sy(82);
      const popOutClipD = `M 0 ${yRim} L 0 0 L ${stageW} 0 L ${stageW} ${yRim} L ${sx(69.9)} ${yRim} L ${sx(50)} ${sy(100)} L ${sx(30.1)} ${yRim} Z`;
      return { fullClipD, popOutClipD };
    }
    case 'circle':
    default: {
      const fullClipD = `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
      const yRim = cy + r * 0.86;
      const dxRim = Math.sqrt(Math.max(0, r * r - (yRim - cy) * (yRim - cy)));
      const popOutClipD = `M 0 ${yRim} L 0 0 L ${stageW} 0 L ${stageW} ${yRim} L ${cx + dxRim} ${yRim} A ${r} ${r} 0 0 1 ${cx - dxRim} ${yRim} Z`;
      return { fullClipD, popOutClipD };
    }
  }
}

/**
 * Reusable Coach Medallion Badge for AI Chat Modal, Quick Menu, Statistics & Settings Preview.
 * Supports optional pop-out clip stage (used in Settings Preview) so hands/biceps are never cut off.
 */
export const ZhoraAvatarBadge: React.FC<{
  mood?: 'idle' | 'thinking' | 'cheer';
  isSpeaking?: boolean;
  celebrationLevel?: 0 | 1 | 2 | 3;
  previewMove?: CoachMoveId;
  easyMove?: CoachMoveId;
  mediumMove?: CoachMoveId;
  hardMove?: CoachMoveId;
  allowPopOut?: boolean;
  size?: 'sm' | 'md' | 'lg';
  frameShape?: CoachFrameShapeId;
  ringStyle?: CoachRingStyleId;
  ringColor?: string;
  bgStyle?: CoachBgStyleId;
  bgColor?: string;
  bgImage?: string;
  assistantId?: CoachAssistantId;
  assistantNames?: Partial<Record<CoachAssistantId, string>>;
  customAssistantName?: string;
  customAvatarImage?: string;
  className?: string;
}> = ({
  mood = 'idle',
  isSpeaking = false,
  celebrationLevel = 0,
  previewMove,
  easyMove = DEFAULT_COACH_MOVES_BY_TIER.easy,
  mediumMove = DEFAULT_COACH_MOVES_BY_TIER.medium,
  hardMove = DEFAULT_COACH_MOVES_BY_TIER.hard,
  allowPopOut = false,
  size = 'md',
  frameShape = 'circle',
  ringStyle = 'ember',
  ringColor,
  bgStyle = 'studio_dark',
  bgColor,
  bgImage,
  assistantId = 'zhora',
  assistantNames,
  customAssistantName,
  customAvatarImage,
  className = '',
}) => {
  const spriteId: 'zhora' | 'luka' | 'natia' =
    assistantId === 'luka' ? 'luka' : assistantId === 'natia' ? 'natia' : 'zhora';
  const poses = usePreloadedPoses(spriteId);
  const [seqPose, setSeqPose] = useState<ZhoraPoseId>('front');
  const rawUid = useId();
  const clipId = useMemo(() => `zhora-badge-clip-${rawUid.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawUid]);
  const portraitSrc = getAssistantPortraitSrc(assistantId, customAvatarImage);
  const customAnimated = useCustomAnimatedPortrait(portraitSrc);
  const isCustomPortrait = Boolean(portraitSrc);
  const assistantDisplayName = getCoachAssistantDisplayName(
    assistantId,
    assistantNames,
    customAssistantName
  );

  const resolvedMove: CoachMoveId | null = previewMove
    ? previewMove
    : celebrationLevel === 1
    ? easyMove
    : celebrationLevel === 2
    ? mediumMove
    : celebrationLevel === 3
    ? hardMove
    : null;

  useEffect(() => {
    if (!resolvedMove) {
      setSeqPose(mood === 'cheer' ? 'wave' : 'front');
      return;
    }

    let cancelled = false;
    const timers: number[] = [];

    if (resolvedMove === 'clap' || resolvedMove === 'dumbbell_curl') {
      const runDynamicLoop = () => {
        if (cancelled) return;
        const steps = buildMoveTimeline(resolvedMove, resolvedMove === 'dumbbell_curl' ? 2 : undefined);
        const lastDelay = steps[steps.length - 1]?.delayMs ?? 1700;

        steps.forEach((step) => {
          timers.push(
            window.setTimeout(() => {
              if (!cancelled) {
                setSeqPose(step.frame ?? 'front');
              }
            }, step.delayMs)
          );
        });

        timers.push(
          window.setTimeout(() => {
            if (!cancelled) runDynamicLoop();
          }, lastDelay + 350)
        );
      };
      runDynamicLoop();
    } else {
      // Static celebratory pose: raise smoothly once and stay held until user changes/toggles off
      const holdSteps = buildPreviewHoldSteps(resolvedMove);
      holdSteps.forEach((step) => {
        if (step.delayMs === 0) {
          setSeqPose(step.frame ?? 'front');
        } else {
          timers.push(
            window.setTimeout(() => {
              if (!cancelled) setSeqPose(step.frame ?? 'front');
            }, step.delayMs)
          );
        }
      });
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [resolvedMove, mood]);

  const activePose: ZhoraPoseId =
    resolvedMove ? seqPose : mood === 'cheer' ? 'wave' : 'front';

  const frameOpt = getCoachFrameOption(frameShape);
  const ringOpt = getCoachRingOption(ringStyle, ringColor);
  const bgOpt = getCoachBgOption(bgStyle, bgColor);
  const activeVoice =
    isSpeaking || mood === 'cheer' || mood === 'thinking' || Boolean(resolvedMove);

  const dims =
    size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';

  const isBadgePoppedOut =
    allowPopOut &&
    ((!isCustomPortrait && activePose !== 'front') ||
      (isCustomPortrait && customAnimated.hasCutout && Boolean(resolvedMove)));
  const frameScale = isBadgePoppedOut ? 1.14 : activePose === 'front' ? 1.04 : 1.08;

  // Normalized 0..100 SVG clip for allowPopOut mode
  const stageLeftPct = -95;
  const stageTopPct = -85;
  const stageRightPct = 195;
  const stageBottomPct = 100;
  const yRimPct = frameOpt.rimYNormalized;
  const popOutBadgeClipPathD = `M ${stageLeftPct} ${yRimPct} L ${stageLeftPct} ${stageTopPct} L ${stageRightPct} ${stageTopPct} L ${stageRightPct} ${yRimPct} ${frameOpt.popOutBottomPathNormalized}`;

  const customMotion = isCustomPortrait
    ? getCustomPortraitMotion(resolvedMove, false, customAnimated.hasCutout)
    : null;
  const customMoveAccent = isCustomPortrait ? getMoveBadgeAccent(resolvedMove, false) : null;

  return (
    <div
      className={`${dims} relative p-[2.5px] shrink-0 shadow-md ${className}`}
      style={{
        borderRadius: frameOpt.outerRadiusCss,
        boxShadow: activeVoice ? `0 0 18px ${ringOpt.glowHex}55` : undefined,
      }}
    >
      {/* Clipped Metallic Frame Border Layer */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{
          borderRadius: frameOpt.outerRadiusCss,
          clipPath: frameOpt.clipPathCss,
        }}
      >
        <motion.div
          animate={activeVoice ? { rotate: 360 } : { rotate: 0 }}
          transition={
            activeVoice
              ? { duration: 6, repeat: Infinity, ease: 'linear' }
              : { duration: 0.4 }
          }
          className="absolute -inset-[48%] rounded-full"
          style={{
            background: activeVoice ? ringOpt.speakingGradient : ringOpt.idleGradient,
          }}
        />
      </div>

      {activeVoice && (
        <motion.span
          animate={{ scale: [1, 1.24], opacity: [0.46, 0] }}
          transition={{ duration: 1.85, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-0 border-2 pointer-events-none"
          style={{
            borderColor: ringOpt.glowHex,
            borderRadius: frameOpt.outerRadiusCss,
            clipPath: frameOpt.clipPathCss,
          }}
        />
      )}

      {/* Inner Clipped Studio Background Frame */}
      <div
        className="w-full h-full overflow-hidden relative"
        style={{
          background: bgOpt.backdropCss,
          borderRadius: frameOpt.innerRadiusCss,
          clipPath: frameOpt.clipPathCss,
        }}
      >
        {bgImage && (
          <>
            <img
              src={bgImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 45%, rgba(2,6,23,0.12) 0%, rgba(2,6,23,0.48) 100%)',
              }}
            />
          </>
        )}

        {isCustomPortrait && portraitSrc && (!allowPopOut || !customAnimated.hasCutout) && (
          <motion.img
            src={customAnimated.src || portraitSrc}
            alt={assistantDisplayName}
            referrerPolicy="no-referrer"
            animate={customMotion?.animate}
            transition={customMotion?.transition}
            className={`w-full h-full ${
              customAnimated.hasCutout
                ? 'object-contain object-bottom'
                : 'object-cover object-[50%_20%]'
            }`}
          />
        )}

        {!isCustomPortrait && !allowPopOut && (
          <motion.div
            animate={{
              scale: frameScale,
              y: activePose === 'front' ? '1%' : '-2%',
            }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="w-[150%] h-[105%] absolute bottom-0 left-1/2 -translate-x-1/2 flex items-end justify-center"
            style={{ transformOrigin: '50% 100%' }}
          >
            <AnimatePresence mode="sync">
              <motion.img
                key={activePose}
                src={poses[activePose]}
                alt={assistantDisplayName}
                referrerPolicy="no-referrer"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1, delay: 0.025 } }}
                transition={{ duration: 0.08, ease: 'easeOut' }}
                className="absolute inset-0 w-full h-full object-contain object-bottom"
              />
            </AnimatePresence>
          </motion.div>
        )}

        <div
          className="absolute inset-x-0 bottom-0 h-[14%] pointer-events-none"
          style={{
            background: `linear-gradient(to top, ${bgOpt.rimBlendRgba} 0%, transparent 100%)`,
          }}
        />
      </div>

      {/* Unclipped Pop-Out Overlay Stage for Settings Preview (Zhora & Clean Cutouts) */}
      {allowPopOut && (!isCustomPortrait || customAnimated.hasCutout) && (
        <div
          className="absolute inset-[2.5px] pointer-events-none"
          style={{
            overflow: isBadgePoppedOut ? 'visible' : 'hidden',
            borderRadius: frameOpt.innerRadiusCss,
            clipPath: isBadgePoppedOut ? undefined : frameOpt.clipPathCss,
          }}
        >
          <svg
            viewBox={`${stageLeftPct} ${stageTopPct} ${stageRightPct - stageLeftPct} ${stageBottomPct - stageTopPct}`}
            className="w-full h-full overflow-visible pointer-events-none"
          >
            <defs>
              <clipPath id={clipId}>
                {isBadgePoppedOut ? (
                  <path d={popOutBadgeClipPathD} />
                ) : (
                  <path d={frameOpt.fullPathNormalized} />
                )}
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <foreignObject
                x={stageLeftPct}
                y={stageTopPct}
                width={stageRightPct - stageLeftPct}
                height={stageBottomPct - stageTopPct}
              >
                <div className="w-full h-full relative flex items-end justify-center">
                  <div
                    className="relative flex items-end justify-center"
                    style={{
                      width: `${((isCustomPortrait ? 102 : 150) / (stageRightPct - stageLeftPct)) * 100}%`,
                      height: `${((isCustomPortrait ? 102 : 105) / (stageBottomPct - stageTopPct)) * 100}%`,
                    }}
                  >
                    {isCustomPortrait && portraitSrc ? (
                      <motion.div
                        animate={customMotion?.animate}
                        transition={customMotion?.transition}
                        className="w-full h-full relative flex items-end justify-center"
                        style={{ transformOrigin: '50% 100%' }}
                      >
                        <img
                          src={customAnimated.src || portraitSrc}
                          alt={assistantDisplayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain object-bottom"
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        animate={{ scale: frameScale, y: 0 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="w-full h-full relative flex items-end justify-center"
                        style={{ transformOrigin: '50% 100%' }}
                      >
                        <AnimatePresence mode="sync">
                          <motion.img
                            key={activePose}
                            src={poses[activePose]}
                            alt={assistantDisplayName}
                            referrerPolicy="no-referrer"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, transition: { duration: 0.1, delay: 0.025 } }}
                            transition={{ duration: 0.08, ease: 'easeOut' }}
                            className="absolute inset-0 w-full h-full object-contain object-bottom"
                          />
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </div>
                </div>
              </foreignObject>
            </g>
          </svg>
        </div>
      )}

      {/* Animated Action Accent Pop for Custom Portrait Preview */}
      {allowPopOut && customMoveAccent && (
        <motion.span
          animate={customMoveAccent.animate}
          transition={{ duration: customMoveAccent.duration, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-2.5 -right-2 text-lg leading-none drop-shadow-md pointer-events-none select-none"
        >
          {customMoveAccent.emoji}
        </motion.span>
      )}
    </div>
  );
};

interface AnimatedCoachProps {
  enabled: boolean;
  reactionTick?: number;
  reactionLevel?: 1 | 2 | 3;
  easyMove?: CoachMoveId;
  mediumMove?: CoachMoveId;
  hardMove?: CoachMoveId;
  idleWorkoutEnabled?: boolean;
  position?: { xRatio: number; yRatio: number };
  onPositionChange?: (pos: { xRatio: number; yRatio: number }) => void;
  activeSlogan?: { id: number; text: string } | null;
  onDismissSlogan?: () => void;
  onOpenCoachMenu?: () => void;
  onOpenAIAssistant?: () => void;
  isAIAssistantOpen?: boolean;
  coachScale?: number;
  onChangeCoachScale?: (scale: number) => void;
  onDisableCoach?: () => void;
  frameShape?: CoachFrameShapeId;
  ringStyle?: CoachRingStyleId;
  ringColor?: string;
  bgStyle?: CoachBgStyleId;
  bgColor?: string;
  bgImage?: string;
  sloganTextSize?: SloganTextSizeId;
  assistantId?: CoachAssistantId;
  assistantNames?: Partial<Record<CoachAssistantId, string>>;
  customAssistantName?: string;
  customAvatarImage?: string;
}

export const AnimatedCoach: React.FC<AnimatedCoachProps> = ({
  enabled,
  reactionTick = 0,
  reactionLevel = 1,
  easyMove = DEFAULT_COACH_MOVES_BY_TIER.easy,
  mediumMove = DEFAULT_COACH_MOVES_BY_TIER.medium,
  hardMove = DEFAULT_COACH_MOVES_BY_TIER.hard,
  idleWorkoutEnabled = true,
  position,
  onPositionChange,
  activeSlogan,
  onDismissSlogan,
  onOpenCoachMenu,
  onOpenAIAssistant,
  isAIAssistantOpen = false,
  coachScale = 1,
  onChangeCoachScale,
  onDisableCoach,
  frameShape = 'circle',
  ringStyle = 'ember',
  ringColor,
  bgStyle = 'studio_dark',
  bgColor,
  bgImage,
  sloganTextSize = 'lg',
  assistantId = 'zhora',
  assistantNames,
  customAssistantName,
  customAvatarImage,
}) => {
  const customPortraitSrc = getAssistantPortraitSrc(assistantId, customAvatarImage);
  const customAnimated = useCustomAnimatedPortrait(customPortraitSrc);
  const isCustomPortrait = Boolean(customPortraitSrc);
  const assistantDisplayName = getCoachAssistantDisplayName(
    assistantId,
    assistantNames,
    customAssistantName
  );
  const spriteId: 'zhora' | 'luka' | 'natia' =
    assistantId === 'luka' ? 'luka' : assistantId === 'natia' ? 'natia' : 'zhora';
  const poses = usePreloadedPoses(spriteId);
  const rawUid = useId();
  const clipId = useMemo(() => `zhora-pop-clip-${rawUid.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawUid]);
  const prefersReducedMotion = useReducedMotion();

  const medallionRef = useRef<HTMLButtonElement>(null);
  const quickPopoverRef = useRef<HTMLDivElement>(null);
  const lingerTimerRef = useRef<number | null>(null);
  const isTouchHeldRef = useRef(false);
  const idleWorkoutTimersRef = useRef<number[]>([]);
  const isTrackingGazeRef = useRef(false);
  const isDraggingCoachRef = useRef(false);
  const suppressClickRef = useRef(false);

  const [celebrationFrame, setCelebrationFrame] = useState<CelebrationPoseId | null>(null);
  const [idleWorkoutFrame, setIdleWorkoutFrame] = useState<CelebrationPoseId | null>(null);
  const [targetGazePose, setTargetGazePose] = useState<GazePoseId>('front');
  const [displayedGazePose, setDisplayedGazePose] = useState<GazePoseId>('front');
  const [isTrackingGaze, setIsTrackingGaze] = useState(false);
  const [isDraggingCoach, setIsDraggingCoach] = useState(false);
  const [dragCoords, setDragCoords] = useState<{ left: number; top: number } | null>(null);
  const [isQuickControlsOpen, setIsQuickControlsOpen] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 400, h: 800 }
  );

  isTrackingGazeRef.current = isTrackingGaze;

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const safeScale = clampCoachScale(coachScale);
  const ringPx = Math.round(78 * safeScale);
  const ringPxRef = useRef(ringPx);
  ringPxRef.current = ringPx;

  const edgeMargin = 16;
  const minLeft = edgeMargin;
  const maxLeft = Math.max(minLeft, viewport.w - edgeMargin - ringPx);
  const minTop = edgeMargin;
  const maxTop = Math.max(minTop, viewport.h - edgeMargin - ringPx);

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const xRatio = clamp01(position?.xRatio ?? 1);
  const yRatio = clamp01(position?.yRatio ?? 1);
  const baseLeft = Math.round(minLeft + xRatio * (maxLeft - minLeft));
  const baseTop = Math.round(minTop + yRatio * (maxTop - minTop));
  const currentLeft = dragCoords ? dragCoords.left : baseLeft;
  const currentTop = dragCoords ? dragCoords.top : baseTop;

  const targetNx = useMotionValue(0);
  const targetNy = useMotionValue(0);
  const springCfg = { stiffness: 175, damping: 24, mass: 0.7 };
  const smoothNx = useSpring(targetNx, springCfg);
  const smoothNy = useSpring(targetNy, springCfg);

  const gazeShiftX = useTransform(smoothNx, (nx) =>
    prefersReducedMotion ? 0 : nx * ringPxRef.current * 0.032
  );
  const gazeShiftY = useTransform(smoothNy, (ny) =>
    prefersReducedMotion ? 0 : ny * ringPxRef.current * 0.024
  );
  const gazeRotateY = useTransform(smoothNx, (nx) =>
    prefersReducedMotion ? 0 : nx * 16
  );
  const gazeRotateX = useTransform(smoothNy, (ny) =>
    prefersReducedMotion ? 0 : -ny * 12
  );
  const bgParallaxX = useTransform(smoothNx, (nx) =>
    prefersReducedMotion ? 0 : -nx * ringPxRef.current * 0.06
  );
  const bgParallaxY = useTransform(smoothNy, (ny) =>
    prefersReducedMotion ? 0 : -ny * ringPxRef.current * 0.05
  );

  const clearIdleWorkout = () => {
    idleWorkoutTimersRef.current.forEach((id) => window.clearTimeout(id));
    idleWorkoutTimersRef.current = [];
    setIdleWorkoutFrame(null);
  };

  // Smooth multi-frame stepper between gaze poses so head turns never skip angles
  useEffect(() => {
    if (celebrationFrame !== null || idleWorkoutFrame !== null) return;
    if (displayedGazePose === targetGazePose) return;

    const timer = window.setTimeout(() => {
      setDisplayedGazePose((curr) => getNextGazeStep(curr, targetGazePose));
    }, 52);

    return () => window.clearTimeout(timer);
  }, [displayedGazePose, targetGazePose, celebrationFrame, idleWorkoutFrame]);

  // Global screen touch & pointer tracking (stays still until touched/moved)
  useEffect(() => {
    if (!enabled || isAIAssistantOpen) return;

    const clearLingerTimer = () => {
      if (lingerTimerRef.current !== null) {
        window.clearTimeout(lingerTimerRef.current);
        lingerTimerRef.current = null;
      }
    };

    const scheduleReturnToCenter = (delayMs: number) => {
      clearLingerTimer();
      lingerTimerRef.current = window.setTimeout(() => {
        isTouchHeldRef.current = false;
        setIsTrackingGaze(false);
        setTargetGazePose('front');
        targetNx.set(0);
        targetNy.set(0);
      }, delayMs);
    };

    const resolveGazePose = (nx: number, ny: number): GazePoseId => {
      if (nx < -0.18 && ny < -0.18) {
        if (nx > -0.36 && ny > -0.44) return 'glanceUpLeft';
        return 'headUpLeft';
      }
      if (nx < -0.25 && ny > 0.22) {
        return 'headDownLeft';
      }
      if (nx <= -0.52) return 'headLeft';
      if (nx <= -0.28) return 'headMidLeft';
      if (nx <= -0.11) return 'glanceLeft';

      if (ny <= -0.48 && Math.abs(nx) <= 0.26) return 'headUp';
      if (ny <= -0.18 && Math.abs(nx) <= 0.26) return 'headMidUp';

      if (nx > 0.25 && ny > 0.22) return 'headDownRight';

      if (nx >= 0.44) return 'side';
      if (nx >= 0.14) return 'headMidRight';

      return 'front';
    };

    const updateGazeFromPoint = (clientX: number, clientY: number, isTouchHeld: boolean) => {
      if (celebrationFrame !== null || isDraggingCoachRef.current) return;
      clearIdleWorkout();
      const btn = medallionRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const eyeOriginX = rect.left + rect.width * 0.5;
      const eyeOriginY = rect.top + rect.height * 0.34;

      const dx = clientX - eyeOriginX;
      const dy = clientY - eyeOriginY;
      const nx = Math.tanh(dx / 210);
      const ny = Math.tanh(dy / 210);

      targetNx.set(nx);
      targetNy.set(ny);
      setIsTrackingGaze(true);
      setTargetGazePose(resolveGazePose(nx, ny));

      if (isTouchHeld) {
        clearLingerTimer();
      } else {
        scheduleReturnToCenter(1800);
      }
    };

    const isEventOnCoach = (target: EventTarget | null) =>
      Boolean(
        target instanceof Node &&
          (medallionRef.current?.contains(target) || quickPopoverRef.current?.contains(target))
      );

    const onTouchStart = (e: TouchEvent) => {
      if (isDraggingCoachRef.current || isEventOnCoach(e.target)) return;
      const t = e.touches[0];
      if (!t) return;
      isTouchHeldRef.current = true;
      updateGazeFromPoint(t.clientX, t.clientY, true);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isDraggingCoachRef.current) return;
      const t = e.touches[0];
      if (!t) return;
      isTouchHeldRef.current = true;
      updateGazeFromPoint(t.clientX, t.clientY, true);
    };

    const onTouchEnd = () => {
      if (!isTouchHeldRef.current) return;
      isTouchHeldRef.current = false;
      scheduleReturnToCenter(1500);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isDraggingCoachRef.current || isEventOnCoach(e.target)) return;
      if (e.pointerType === 'touch') {
        isTouchHeldRef.current = true;
        updateGazeFromPoint(e.clientX, e.clientY, true);
      } else {
        updateGazeFromPoint(e.clientX, e.clientY, e.buttons > 0);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingCoachRef.current) return;
      if (e.pointerType === 'touch') {
        isTouchHeldRef.current = true;
        updateGazeFromPoint(e.clientX, e.clientY, true);
      } else {
        updateGazeFromPoint(e.clientX, e.clientY, e.buttons > 0);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        isTouchHeldRef.current = false;
        scheduleReturnToCenter(1500);
      } else {
        scheduleReturnToCenter(1800);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        scheduleReturnToCenter(1500);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    window.addEventListener('touchmove', onTouchMove, { capture: true, passive: true });
    window.addEventListener('touchend', onTouchEnd, { capture: true, passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: true });
    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    window.addEventListener('pointerup', onPointerUp, { capture: true, passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { capture: true, passive: true });

    return () => {
      clearLingerTimer();
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
      window.removeEventListener('touchcancel', onTouchEnd, { capture: true });
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('pointermove', onPointerMove, { capture: true });
      window.removeEventListener('pointerup', onPointerUp, { capture: true });
      window.removeEventListener('pointercancel', onPointerCancel, { capture: true });
    };
  }, [enabled, isAIAssistantOpen, celebrationFrame, targetNx, targetNy]);

  // Separate single movement per set tier (easy / medium / hard)
  useEffect(() => {
    if (reactionTick <= 0) return;

    clearIdleWorkout();
    targetNx.set(0);
    targetNy.set(0);
    setIsTrackingGaze(false);
    setTargetGazePose('front');
    setDisplayedGazePose('front');

    const selectedMove: CoachMoveId =
      reactionLevel === 1 ? easyMove : reactionLevel === 2 ? mediumMove : hardMove;

    const steps = buildMoveTimeline(selectedMove);
    const timers: number[] = [];

    steps.forEach((step) => {
      if (step.delayMs === 0) {
        setCelebrationFrame(step.frame);
      } else {
        timers.push(window.setTimeout(() => setCelebrationFrame(step.frame), step.delayMs));
      }
    });

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [reactionTick, reactionLevel, easyMove, mediumMove, hardMove, targetNx, targetNy]);

  // Optional calm idle dumbbell workout so Zhora exercises when untouched & idle
  useEffect(() => {
    if (
      !enabled ||
      !idleWorkoutEnabled ||
      prefersReducedMotion ||
      isAIAssistantOpen ||
      celebrationFrame !== null ||
      isTrackingGaze ||
      activeSlogan
    ) {
      return;
    }

    let cancelled = false;
    const scheduleCycle = (waitMs: number) => {
      const waitTimer = window.setTimeout(() => {
        if (cancelled || isTrackingGazeRef.current) return;
        const steps = buildMoveTimeline('dumbbell_curl', 2);
        const lastDelay = steps[steps.length - 1]?.delayMs ?? 1500;

        steps.forEach((step) => {
          idleWorkoutTimersRef.current.push(
            window.setTimeout(() => {
              if (!cancelled && !isTrackingGazeRef.current) {
                setIdleWorkoutFrame(step.frame);
              }
            }, step.delayMs)
          );
        });

        idleWorkoutTimersRef.current.push(
          window.setTimeout(() => {
            if (!cancelled) {
              scheduleCycle(18000);
            }
          }, lastDelay + 300)
        );
      }, waitMs);

      idleWorkoutTimersRef.current.push(waitTimer);
    };

    scheduleCycle(10500);

    return () => {
      cancelled = true;
      clearIdleWorkout();
    };
  }, [
    enabled,
    idleWorkoutEnabled,
    prefersReducedMotion,
    isAIAssistantOpen,
    celebrationFrame,
    isTrackingGaze,
    activeSlogan,
  ]);

  useEffect(() => {
    if (!activeSlogan || !onDismissSlogan) return;
    const timer = window.setTimeout(() => onDismissSlogan(), 5200);
    return () => window.clearTimeout(timer);
  }, [activeSlogan?.id, onDismissSlogan]);

  useEffect(() => {
    if (!enabled || isAIAssistantOpen || activeSlogan) {
      setIsQuickControlsOpen(false);
    }
  }, [enabled, isAIAssistantOpen, activeSlogan]);

  if (!enabled || isAIAssistantOpen) return null;

  const frameOpt = getCoachFrameOption(frameShape);
  const ringOpt = getCoachRingOption(ringStyle, ringColor);
  const bgOpt = getCoachBgOption(bgStyle, bgColor);
  const textSizeOpt = getSloganTextSizeOption(sloganTextSize);

  const selectedReactionMove: CoachMoveId =
    reactionLevel === 1 ? easyMove : reactionLevel === 2 ? mediumMove : hardMove;

  const isCelebrating = celebrationFrame !== null;
  const isIdleWorkingOut = !isCelebrating && idleWorkoutFrame !== null;
  const isPoppedOut =
    (!isCustomPortrait && (isCelebrating || isIdleWorkingOut)) ||
    (isCustomPortrait && customAnimated.hasCutout && (isCelebrating || isIdleWorkingOut));
  const isSpeaking = Boolean(activeSlogan) || isCelebrating;
  const activePose: ZhoraPoseId =
    celebrationFrame ?? idleWorkoutFrame ?? displayedGazePose;

  // Ring & Stage geometry aligned cleanly to the selected frame shape
  const bezelPad = 3.5;
  const innerD = ringPx - bezelPad * 2;
  const extraX = Math.round(ringPx * 0.95);
  const extraTop = Math.round(ringPx * 0.9);
  const stageW = ringPx + extraX * 2;
  const stageH = ringPx + extraTop - bezelPad;

  const { fullClipD: fullShapeClipPathD, popOutClipD: popOutShapeClipPathD } = buildStageClipPaths(
    frameOpt,
    stageW,
    stageH,
    innerD,
    bezelPad
  );
  const activeClipPathD = isPoppedOut ? popOutShapeClipPathD : fullShapeClipPathD;

  // Unified character box: 1:1 clean fit for custom cutouts, 4:3 wide fit for Zhora action poses
  const charW = Math.round(innerD * (isCustomPortrait ? 1.02 : 1.5));
  const charH = Math.round(innerD * (isCustomPortrait ? 1.02 : 1.05));

  const bustPoseStyle = isPoppedOut
    ? {
        scale: activePose === 'flexJoy' ? 1.13 : 1.11,
        y: 0,
      }
    : {
        scale: 1.04,
        y: Math.round(ringPx * 0.015),
      };

  const customMotion = isCustomPortrait
    ? getCustomPortraitMotion(
        isCelebrating ? selectedReactionMove : null,
        isIdleWorkingOut,
        customAnimated.hasCutout
      )
    : null;
  const customMoveAccent = isCustomPortrait
    ? getMoveBadgeAccent(isCelebrating ? selectedReactionMove : null, isIdleWorkingOut)
    : null;

  const handleCoachPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = currentLeft;
    const startTop = currentTop;
    let moved = false;
    let latestLeft = startLeft;
    let latestTop = startTop;

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true;
        isDraggingCoachRef.current = true;
        setIsDraggingCoach(true);
        setIsQuickControlsOpen(false);
        clearIdleWorkout();
        setIsTrackingGaze(false);
        setTargetGazePose('front');
        targetNx.set(0);
        targetNy.set(0);
      }

      if (moved) {
        latestLeft = Math.round(Math.max(minLeft, Math.min(maxLeft, startLeft + dx)));
        latestTop = Math.round(Math.max(minTop, Math.min(maxTop, startTop + dy)));
        setDragCoords({ left: latestLeft, top: latestTop });
      }
    };

    const handleEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);

      if (moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 100);

        const spanX = maxLeft - minLeft;
        const spanY = maxTop - minTop;
        onPositionChange?.({
          xRatio: spanX > 0 ? clamp01((latestLeft - minLeft) / spanX) : 1,
          yRatio: spanY > 0 ? clamp01((latestTop - minTop) / spanY) : 1,
        });
      }

      isDraggingCoachRef.current = false;
      setIsDraggingCoach(false);
      setDragCoords(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
  };

  // Smart edge-aware pop-out shift so raised hands/elbows/head never clip at any screen edge
  const popOutShiftX = (() => {
    if (!isPoppedOut) return 0;
    if (maxLeft - currentLeft < ringPx * 0.38) return -Math.round(ringPx * 0.24);
    if (currentLeft - minLeft < ringPx * 0.38) return Math.round(ringPx * 0.24);
    return 0;
  })();

  const popOutShiftY = (() => {
    if (isPoppedOut && currentTop < ringPx * 0.65) return Math.round(ringPx * 0.34);
    if (isCelebrating) return -3;
    return 0;
  })();

  // Smart slogan speech bubble & inline quick-controls anchoring
  const bubbleBelow = currentTop < 185;
  const bubbleAlignRight = currentLeft + ringPx / 2 > viewport.w / 2;
  const bubbleGap = isPoppedOut ? Math.round(ringPx * 0.24) + 12 : 12;

  const quickCardPlaceAbove = currentTop >= 230;
  const quickCardPlaceBelow = !quickCardPlaceAbove && viewport.h - (currentTop + ringPx) >= 220;

  return (
    <div className="fixed inset-0 z-[65] pointer-events-none select-none" aria-live="polite">
      {/* Outside-tap dismiss layer when quick controls are open */}
      {isQuickControlsOpen && !activeSlogan && (
        <div
          className="fixed inset-0 pointer-events-auto"
          onClick={() => setIsQuickControlsOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Inline Quick Controls Popover right beside Zhora (Size & Disable) */}
      <AnimatePresence>
        {isQuickControlsOpen && !activeSlogan && (
          <motion.div
            ref={quickPopoverRef}
            key="coach-quick-controls"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: quickCardPlaceAbove ? 10 : -10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: quickCardPlaceAbove ? 6 : -6, scale: 0.95 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="pointer-events-auto fixed w-[264px] max-w-[calc(100vw-24px)] rounded-2xl border bg-slate-900/95 text-white p-3 shadow-2xl backdrop-blur-md space-y-2.5"
            style={{
              borderColor: `${ringOpt.glowHex}66`,
              ...(quickCardPlaceAbove
                ? { bottom: Math.max(12, viewport.h - currentTop + 12) }
                : quickCardPlaceBelow
                ? { top: Math.min(viewport.h - 220, currentTop + ringPx + 12) }
                : { top: Math.max(12, Math.round((viewport.h - 210) / 2)) }),
              ...(bubbleAlignRight
                ? { right: Math.max(12, viewport.w - (currentLeft + ringPx)) }
                : { left: Math.max(12, currentLeft) }),
            }}
          >
            {/* Header + Close */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black tracking-tight text-white truncate">
                {assistantDisplayName}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {onOpenAIAssistant && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsQuickControlsOpen(false);
                      onOpenAIAssistant();
                    }}
                    className="h-7 px-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
                    title="AI საუბარი"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>AI</span>
                  </button>
                )}
                {onOpenCoachMenu && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsQuickControlsOpen(false);
                      onOpenCoachMenu();
                    }}
                    className="h-7 px-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors"
                    title="ასისტენტის მენიუ"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>მენიუ</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsQuickControlsOpen(false)}
                  aria-label="დახურვა"
                  className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Size Controls */}
            {onChangeCoachScale && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-300">ზომა</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onChangeCoachScale(clampCoachScale(safeScale - 0.15))}
                      disabled={safeScale <= 0.55}
                      aria-label="ზომის შემცირება"
                      className="w-7 h-7 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 flex items-center justify-center transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="min-w-[42px] text-center text-[11px] font-black tabular-nums text-white">
                      {Math.round(safeScale * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeCoachScale(clampCoachScale(safeScale + 0.15))}
                      disabled={safeScale >= 2.5}
                      aria-label="ზომის გაზრდა"
                      className="w-7 h-7 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 flex items-center justify-center transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1">
                  {COACH_SIZE_OPTIONS.map((opt) => {
                    const isSelected = Math.abs(safeScale - opt.scale) < 0.08;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeCoachScale(opt.scale)}
                        title={opt.name}
                        className={`h-7 rounded-lg text-[10px] font-black transition-colors border ${
                          isSelected
                            ? 'bg-orange-600 border-orange-400 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Disable Coach Button */}
            {onDisableCoach && (
              <button
                type="button"
                onClick={() => {
                  setIsQuickControlsOpen(false);
                  onDisableCoach();
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
              >
                <Power className="w-3.5 h-3.5 shrink-0" />
                <span>გათიშვა</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Motivational Slogan Speech Bubble */}
      <AnimatePresence>
        {activeSlogan && (
          <motion.div
            key={activeSlogan.id}
            role="button"
            tabIndex={0}
            aria-label="სლოგანის დახურვა"
            onClick={(e) => {
              e.stopPropagation();
              onDismissSlogan?.();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onDismissSlogan?.();
              }
            }}
            initial={{ opacity: 0, y: bubbleBelow ? -10 : 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: bubbleBelow ? -6 : 6, scale: 0.96 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className={`pointer-events-auto cursor-pointer active:scale-98 fixed ${textSizeOpt.bubbleMaxWidthClass} rounded-2xl border bg-slate-900/95 dark:bg-slate-950/95 text-white px-4 py-3.5 shadow-2xl backdrop-blur-md`}
            style={{
              borderColor: `${ringOpt.glowHex}77`,
              ...(bubbleBelow
                ? { top: currentTop + ringPx + bubbleGap }
                : { bottom: Math.max(16, viewport.h - currentTop + bubbleGap) }),
              ...(bubbleAlignRight
                ? { right: Math.max(12, viewport.w - (currentLeft + ringPx)) }
                : { left: Math.max(12, currentLeft) }),
            }}
          >
            <div className="flex items-start gap-2.5">
              <Sparkles
                className="w-5 h-5 shrink-0 mt-1"
                style={{ color: ringOpt.glowHex }}
              />
              <p className={`${textSizeOpt.bubbleTextClass} font-black leading-snug text-white tracking-tight`}>
                {activeSlogan.text}
              </p>
            </div>
            <div
              className={`absolute w-3 h-3 rotate-45 bg-slate-900 dark:bg-slate-950 ${
                bubbleBelow ? '-top-1.5 border-l border-t' : '-bottom-1.5 border-r border-b'
              } ${bubbleAlignRight ? 'right-7' : 'left-7'}`}
              style={{ borderColor: `${ringOpt.glowHex}77` }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Draggable Circular Studio Medallion Ring */}
      <motion.button
        ref={medallionRef}
        type="button"
        onPointerDown={handleCoachPointerDown}
        onClick={() => {
          if (suppressClickRef.current) return;
          if (activeSlogan && onDismissSlogan) {
            onDismissSlogan();
            return;
          }
          if (onChangeCoachScale || onDisableCoach) {
            setIsQuickControlsOpen((prev) => !prev);
            return;
          }
          if (onOpenCoachMenu) {
            onOpenCoachMenu();
          } else {
            onOpenAIAssistant?.();
          }
        }}
        whileHover={isDraggingCoach ? undefined : { scale: 1.04 }}
        whileTap={isDraggingCoach ? undefined : { scale: 0.97 }}
        animate={
          isDraggingCoach
            ? { x: 0, y: 0, scale: 1.04 }
            : isCelebrating
            ? { x: popOutShiftX, y: popOutShiftY, scale: isCustomPortrait ? 1.06 : 1.02 }
            : isIdleWorkingOut
            ? { x: popOutShiftX, y: popOutShiftY, scale: 1 }
            : { x: 0, y: 0, scale: 1 }
        }
        transition={{ duration: isDraggingCoach ? 0.08 : 0.22, ease: 'easeOut' }}
        title={
          activeSlogan
            ? 'დააჭირე სლოგანის გასათიშად'
            : `${assistantDisplayName} · დაჭერით იხსნება მენიუ`
        }
        aria-label={
          activeSlogan
            ? 'სლოგანის გათიშვა'
            : `${assistantDisplayName} — ასისტენტის მენიუ`
        }
        className={`pointer-events-auto fixed group focus:outline-none overflow-visible ${
          isDraggingCoach ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          left: currentLeft,
          top: currentTop,
          width: ringPx,
          height: ringPx,
          borderRadius: frameOpt.outerRadiusCss,
          touchAction: 'none',
        }}
      >
        <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
          <defs>
            <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
              <path d={activeClipPathD} />
            </clipPath>
          </defs>
        </svg>

        {/* Acoustic Halo Ripples ONLY when Speaking or Celebrating */}
        {isSpeaking && (
          <>
            <motion.div
              animate={{
                scale: celebrationFrame === 'flexJoy' ? [1, 1.34] : [1, 1.24],
                opacity: [celebrationFrame === 'flexJoy' ? 0.62 : 0.45, 0],
              }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 border-2 pointer-events-none"
              style={{
                borderColor: ringOpt.glowHex,
                borderRadius: frameOpt.outerRadiusCss,
                clipPath: frameOpt.clipPathCss,
              }}
            />
            <motion.div
              animate={{
                scale: celebrationFrame === 'flexJoy' ? [1, 1.25] : [1, 1.16],
                opacity: [0.36, 0],
              }}
              transition={{
                duration: 1.8,
                delay: 0.9,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              className="absolute inset-0 border-2 pointer-events-none"
              style={{
                borderColor: ringOpt.previewHex,
                borderRadius: frameOpt.outerRadiusCss,
                clipPath: frameOpt.clipPathCss,
              }}
            />
          </>
        )}

        {/* Outer Glow */}
        <div
          className="absolute -inset-1 blur-md pointer-events-none transition-opacity duration-300"
          style={{
            backgroundColor: `${ringOpt.glowHex}55`,
            borderRadius: frameOpt.outerRadiusCss,
            clipPath: frameOpt.clipPathCss,
            opacity: isCelebrating ? 0.78 : isSpeaking ? 0.58 : isIdleWorkingOut ? 0.4 : 0.26,
          }}
        />

        {/* Metallic Energy Frame Bezel (gradient disc rotates cleanly inside any shape!) */}
        <div
          className="absolute inset-0 overflow-hidden shadow-[0_10px_26px_rgba(0,0,0,0.52)] pointer-events-none"
          style={{
            borderRadius: frameOpt.outerRadiusCss,
            clipPath: frameOpt.clipPathCss,
          }}
        >
          <motion.div
            animate={isSpeaking ? { rotate: 360 } : { rotate: 0 }}
            transition={
              isSpeaking
                ? { duration: isCelebrating ? 5 : 7, repeat: Infinity, ease: 'linear' }
                : { duration: 0.4 }
            }
            className="absolute -inset-[48%] rounded-full"
            style={{
              background: isSpeaking ? ringOpt.speakingGradient : ringOpt.idleGradient,
            }}
          />
          <div
            className="absolute inset-[3.5px] bg-slate-950"
            style={{
              borderRadius: frameOpt.innerRadiusCss,
              clipPath: frameOpt.clipPathCss,
            }}
          />
        </div>

        {/* Inner Clipped Studio Backdrop Frame */}
        <div
          className="absolute inset-[3.5px] overflow-hidden border border-white/15 pointer-events-none"
          style={{
            background: bgOpt.backdropCss,
            borderRadius: frameOpt.innerRadiusCss,
            clipPath: frameOpt.clipPathCss,
          }}
        >
          {bgImage && (
            <>
              <img
                src={bgImage}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(2,6,23,0.12) 0%, rgba(2,6,23,0.48) 100%)',
                }}
              />
            </>
          )}

          <motion.div
            className="absolute inset-x-[10%] top-[6%] h-[62%] rounded-full blur-md pointer-events-none transition-opacity duration-300"
            style={{
              x: isPoppedOut ? 0 : bgParallaxX,
              y: isPoppedOut ? 0 : bgParallaxY,
              background: bgOpt.backlightCss,
              opacity: isSpeaking || isTrackingGaze ? 0.92 : 0.68,
            }}
          />

          {isCustomPortrait && customPortraitSrc && !customAnimated.hasCutout && customMotion && (
            <motion.div
              className="absolute inset-0 pointer-events-none"
              style={{
                x: gazeShiftX,
                y: gazeShiftY,
              }}
            >
              <motion.img
                src={customPortraitSrc}
                alt={assistantDisplayName}
                referrerPolicy="no-referrer"
                draggable={false}
                animate={customMotion.animate}
                transition={customMotion.transition}
                className="w-full h-full object-cover object-[50%_20%]"
                style={{ transformOrigin: '50% 60%' }}
              />
            </motion.div>
          )}

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              borderRadius: frameOpt.innerRadiusCss,
              boxShadow:
                'inset 0 2px 5px rgba(255,255,255,0.2), inset 0 -4px 12px rgba(2, 6, 23, 0.68)',
            }}
          />
        </div>

        {/* Character Stage (Zhora multi-pose & transparent custom cutouts with SVG pop-out) */}
        {(!isCustomPortrait || customAnimated.hasCutout) && (
          <div
            className="absolute pointer-events-none"
            style={{
              left: -extraX,
              top: -extraTop,
              width: stageW,
              height: stageH,
              clipPath: `url(#${clipId})`,
              WebkitClipPath: `url(#${clipId})`,
            }}
          >
            <div
              className="absolute bottom-0 flex items-end justify-center"
              style={{
                left: Math.round((stageW - charW) / 2),
                width: charW,
                height: charH,
              }}
            >
              <motion.div
                className="w-full h-full relative flex items-end justify-center"
                style={{
                  x: isPoppedOut ? 0 : gazeShiftX,
                  y: isPoppedOut ? 0 : gazeShiftY,
                }}
              >
                {isCustomPortrait && customPortraitSrc && customMotion ? (
                  <motion.div
                    animate={customMotion.animate}
                    transition={customMotion.transition}
                    className="w-full h-full relative flex items-end justify-center"
                    style={{
                      transformOrigin: '50% 100%',
                      filter: isPoppedOut
                        ? 'drop-shadow(0 10px 16px rgba(0,0,0,0.52))'
                        : 'drop-shadow(0 5px 10px rgba(0,0,0,0.4))',
                    }}
                  >
                    <img
                      src={customAnimated.src || customPortraitSrc}
                      alt={assistantDisplayName}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-contain object-bottom"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    animate={bustPoseStyle}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="w-full h-full relative flex items-end justify-center"
                    style={{
                      transformOrigin: '50% 100%',
                      filter: isPoppedOut
                        ? 'drop-shadow(0 10px 16px rgba(0,0,0,0.52))'
                        : 'drop-shadow(0 5px 10px rgba(0,0,0,0.4))',
                    }}
                  >
                    <AnimatePresence mode="sync">
                      <motion.img
                        key={activePose}
                        src={poses[activePose]}
                        alt={assistantDisplayName}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, transition: { duration: 0.1, delay: 0.025 } }}
                        transition={{ duration: 0.08, ease: 'easeOut' }}
                        className="absolute inset-0 w-full h-full object-contain object-bottom"
                      />
                    </AnimatePresence>
                  </motion.div>
                )}
              </motion.div>
            </div>

            <div
              className="absolute bottom-0 pointer-events-none"
              style={{
                left: (stageW - innerD) / 2,
                width: innerD,
                height: Math.round(innerD * 0.14),
                background: `linear-gradient(to top, ${bgOpt.rimBlendRgba} 0%, transparent 100%)`,
              }}
            />
          </div>
        )}

        {/* Dynamic Gesture Accent Overlay when Custom Portrait Celebrates / Exercises */}
        {customMoveAccent && (
          <motion.span
            animate={customMoveAccent.animate}
            transition={{
              duration: customMoveAccent.duration,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute -top-2 -right-1.5 text-xl sm:text-2xl leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.65)] pointer-events-none select-none"
          >
            {customMoveAccent.emoji}
          </motion.span>
        )}
      </motion.button>
    </div>
  );
};
