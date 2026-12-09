import {
  getNativeSystemThemeColors,
  isNativeAndroidWorkoutSupported,
} from './nativeWorkoutNotification';

export interface SystemThemePalette {
  primary: string;
  accent: string;
  c50: string;
  c100: string;
  c200: string;
  c300: string;
  c400: string;
  c500: string;
  c600: string;
  c700: string;
  c800: string;
  c900: string;
  c950: string;
  isDark?: boolean;
  source?: string;
}

export const DEFAULT_SYSTEM_PALETTE: SystemThemePalette = {
  primary: '#2563eb',
  accent: '#3b82f6',
  c50: '#eff6ff',
  c100: '#dbeafe',
  c200: '#bfdbfe',
  c300: '#93c5fd',
  c400: '#60a5fa',
  c500: '#3b82f6',
  c600: '#2563eb',
  c700: '#1d4ed8',
  c800: '#1e40af',
  c900: '#1e3a8a',
  c950: '#172554',
  source: 'default',
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function parseColorStringToRgb(raw: string): [number, number, number] | null {
  if (!raw) return null;
  const hexMatch = raw.trim().match(/^#([0-9a-f]{6})$/i);
  if (hexMatch) {
    const intVal = parseInt(hexMatch[1], 16);
    return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
  }
  const rgbMatch = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [
      parseInt(rgbMatch[1], 10),
      parseInt(rgbMatch[2], 10),
      parseInt(rgbMatch[3], 10),
    ];
  }
  return null;
}

function blendRgb(
  rgb: [number, number, number],
  target: [number, number, number],
  ratio: number
): string {
  const r = rgb[0] * (1 - ratio) + target[0] * ratio;
  const g = rgb[1] * (1 - ratio) + target[1] * ratio;
  const b = rgb[2] * (1 - ratio) + target[2] * ratio;
  return rgbToHex(r, g, b);
}

export function buildSystemPaletteFromHex(
  accentHex: string,
  isDark?: boolean,
  source = 'os_accent'
): SystemThemePalette {
  const rgb = parseColorStringToRgb(accentHex) || [59, 130, 246];
  const white: [number, number, number] = [255, 255, 255];
  const black: [number, number, number] = [0, 0, 0];
  const c500 = rgbToHex(rgb[0], rgb[1], rgb[2]);
  const c600 = blendRgb(rgb, black, 0.14);

  return {
    primary: c600,
    accent: c500,
    c50: blendRgb(rgb, white, 0.91),
    c100: blendRgb(rgb, white, 0.81),
    c200: blendRgb(rgb, white, 0.65),
    c300: blendRgb(rgb, white, 0.45),
    c400: blendRgb(rgb, white, 0.22),
    c500,
    c600,
    c700: blendRgb(rgb, black, 0.28),
    c800: blendRgb(rgb, black, 0.42),
    c900: blendRgb(rgb, black, 0.58),
    c950: blendRgb(rgb, black, 0.76),
    isDark,
    source,
  };
}

function detectWebOsAccentHex(): string | null {
  if (typeof document === 'undefined' || !document.body) return null;
  try {
    const probe = document.createElement('span');
    probe.style.color = 'AccentColor';
    probe.style.display = 'none';
    document.body.appendChild(probe);
    const computed = window.getComputedStyle(probe).color;
    document.body.removeChild(probe);

    const rgb = parseColorStringToRgb(computed);
    if (!rgb) return null;
    const max = Math.max(rgb[0], rgb[1], rgb[2]);
    const min = Math.min(rgb[0], rgb[1], rgb[2]);
    // Ignore neutral grayscale fallbacks returned by privacy-hardened browsers
    if (max - min < 16) return null;
    return rgbToHex(rgb[0], rgb[1], rgb[2]);
  } catch {
    return null;
  }
}

export async function resolveSystemThemePalette(): Promise<SystemThemePalette> {
  if (isNativeAndroidWorkoutSupported()) {
    const native = await getNativeSystemThemeColors();
    if (native && native.available && native.c500 && native.c600) {
      return {
        primary: native.primary || native.c600,
        accent: native.accent || native.c500,
        c50: native.c50 || DEFAULT_SYSTEM_PALETTE.c50,
        c100: native.c100 || DEFAULT_SYSTEM_PALETTE.c100,
        c200: native.c200 || DEFAULT_SYSTEM_PALETTE.c200,
        c300: native.c300 || DEFAULT_SYSTEM_PALETTE.c300,
        c400: native.c400 || DEFAULT_SYSTEM_PALETTE.c400,
        c500: native.c500,
        c600: native.c600,
        c700: native.c700 || DEFAULT_SYSTEM_PALETTE.c700,
        c800: native.c800 || DEFAULT_SYSTEM_PALETTE.c800,
        c900: native.c900 || DEFAULT_SYSTEM_PALETTE.c900,
        c950: native.c950 || DEFAULT_SYSTEM_PALETTE.c950,
        isDark: native.isDark,
        source: native.source || 'material_you',
      };
    }
  }

  const osDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const webAccent = detectWebOsAccentHex();
  if (webAccent) {
    return buildSystemPaletteFromHex(webAccent, osDark, 'browser_accent');
  }
  return { ...DEFAULT_SYSTEM_PALETTE, isDark: osDark };
}

const SYSTEM_COLOR_VARS = [
  '--color-orange-50',
  '--color-orange-100',
  '--color-orange-200',
  '--color-orange-300',
  '--color-orange-400',
  '--color-orange-500',
  '--color-orange-600',
  '--color-orange-700',
  '--color-orange-800',
  '--color-orange-900',
  '--color-orange-950',
  '--theme-primary',
  '--theme-accent',
  '--theme-gradient',
  '--theme-glow',
];

export function applySystemPaletteToDom(palette: SystemThemePalette): void {
  if (typeof document === 'undefined') return;
  const style = document.documentElement.style;
  style.setProperty('--color-orange-50', palette.c50);
  style.setProperty('--color-orange-100', palette.c100);
  style.setProperty('--color-orange-200', palette.c200);
  style.setProperty('--color-orange-300', palette.c300);
  style.setProperty('--color-orange-400', palette.c400);
  style.setProperty('--color-orange-500', palette.c500);
  style.setProperty('--color-orange-600', palette.c600);
  style.setProperty('--color-orange-700', palette.c700);
  style.setProperty('--color-orange-800', palette.c800);
  style.setProperty('--color-orange-900', palette.c900);
  style.setProperty('--color-orange-950', palette.c950);
  style.setProperty('--theme-primary', palette.primary);
  style.setProperty('--theme-accent', palette.accent);
  style.setProperty(
    '--theme-gradient',
    `linear-gradient(135deg, ${palette.primary}, ${palette.accent})`
  );
  const rgb = parseColorStringToRgb(palette.primary) || [37, 99, 235];
  style.setProperty('--theme-glow', `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.28)`);
}

export function clearSystemPaletteFromDom(): void {
  if (typeof document === 'undefined') return;
  const style = document.documentElement.style;
  SYSTEM_COLOR_VARS.forEach((v) => style.removeProperty(v));
}
