export type ThemeId =
  | 'system'
  | 'orange'
  | 'emerald'
  | 'cyan'
  | 'purple'
  | 'crimson'
  | 'amber'
  | 'rose'
  | 'slate';

export type MenuStyle = 'classic' | 'tinted' | 'vibrant' | 'dark';

export type FontFamilyId =
  | 'sport_pair'
  | 'firago'
  | 'fira'
  | 'calibri';

export interface FontFamilyOption {
  id: FontFamilyId;
  name: string;
  fontFamilyCss: string;
  headingFontFamilyCss?: string;
  monoFontFamilyCss?: string;
  tagline: string;
}

export const FONT_FAMILY_OPTIONS: FontFamilyOption[] = [
  {
    id: 'sport_pair',
    name: 'ALK Sanet + Barlow & Roboto',
    fontFamilyCss: '"Noto Sans Georgian", "Roboto", sans-serif',
    headingFontFamilyCss: '"ALK Sanet", "Barlow Condensed", "Noto Sans Georgian", sans-serif',
    monoFontFamilyCss: '"Barlow Condensed", "Roboto", "Noto Sans Georgian", sans-serif',
    tagline: 'მთავარი სპორტული სტილი: მთავრული სათაურები + მკაფიო ტექსტი',
  },
  {
    id: 'firago',
    name: 'FiraGO',
    fontFamilyCss: '"FiraGO", "Noto Sans Georgian", sans-serif',
    headingFontFamilyCss: '"FiraGO", "Noto Sans Georgian", sans-serif',
    monoFontFamilyCss: '"FiraGO", "Noto Sans Georgian", sans-serif',
    tagline: 'ერთიანი ქართული/ინგლისური გეომეტრია + Tabular ციფრები',
  },
  {
    id: 'fira',
    name: 'Fira Code',
    fontFamilyCss: '"Fira Code", "Noto Sans Georgian", monospace',
    tagline: 'კოდისა და სპორტული მონაცემების ტექნიკური დიზაინი',
  },
  {
    id: 'calibri',
    name: 'Calibri',
    fontFamilyCss: '"Calibri", "Carlito", "Noto Sans Georgian", sans-serif',
    tagline: 'კლასიკური და კომფორტული შრიფტი',
  },
];

export interface ThemeOption {
  id: ThemeId;
  name: string;
  tagline: string;
  primaryHex: string;
  accentHex: string;
  badge: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'system',
    name: 'სისტემის ფერი',
    tagline: 'ტელეფონის სისტემური პალიტრა (Material You)',
    primaryHex: '#2563eb',
    accentHex: '#3b82f6',
    badge: 'სისტემური',
  },
  {
    id: 'orange',
    name: 'ნარინჯისფერი',
    tagline: 'კლასიკური ენერგია და ძალა',
    primaryHex: '#ea580c',
    accentHex: '#f97316',
    badge: 'კლასიკური',
  },
  {
    id: 'emerald',
    name: 'ზურმუხტისფერი',
    tagline: 'ჯანმრთელობა, ბუნება და სიცოცხლე',
    primaryHex: '#059669',
    accentHex: '#10b981',
    badge: 'პოპულარული',
  },
  {
    id: 'cyan',
    name: 'ოკეანისფერი',
    tagline: 'სუფთა ცისფერი, ელექტრო ენერგია',
    primaryHex: '#0891b2',
    accentHex: '#06b6d4',
    badge: 'თანამედროვე',
  },
  {
    id: 'purple',
    name: 'იასამნისფერი',
    tagline: 'სამეფო იასამნისფერი & ნეონი',
    primaryHex: '#9333ea',
    accentHex: '#a855f7',
    badge: 'პრემიუმი',
  },
  {
    id: 'crimson',
    name: 'ცეცხლოვანი წითელი',
    tagline: 'მაღალი ადრენალინი & ინტენსივობა',
    primaryHex: '#dc2626',
    accentHex: '#ef4444',
    badge: 'ინტენსიური',
  },
  {
    id: 'amber',
    name: 'ოქროსფერი ქარვა',
    tagline: 'ჩემპიონის ოქრო და მოტივაცია',
    primaryHex: '#d97706',
    accentHex: '#f59e0b',
    badge: 'ჩემპიონი',
  },
  {
    id: 'rose',
    name: 'ნეონ ვარდისფერი',
    tagline: 'კაშკაშა, ექსპრესიული სტილი',
    primaryHex: '#e11d48',
    accentHex: '#f43f5e',
    badge: 'კაშკაშა',
  },
  {
    id: 'slate',
    name: 'მინიმალისტური გრაფიტი',
    tagline: 'მკაცრი, დახვეწილი მონოქრომი',
    primaryHex: '#475569',
    accentHex: '#64748b',
    badge: 'მინიმალისტური',
  },
];

export interface MenuStyleOption {
  id: MenuStyle;
  name: string;
  description: string;
}

export const MENU_STYLE_OPTIONS: MenuStyleOption[] = [
  {
    id: 'classic',
    name: 'კლასიკური',
    description: 'სუფთა მინიმალისტური ფონი ფერადი აქცენტებითა და ლოგოთი',
  },
  {
    id: 'tinted',
    name: 'შეფერილი მინა',
    description: 'რბილი, ელეგანტური ფერადი მინის ეფექტი და განათება',
  },
  {
    id: 'vibrant',
    name: 'მკვეთრი ფერადი',
    description: 'სრულად ფერადი მენიუს ზოლი თეთრი კონტრასტული ელემენტებით',
  },
  {
    id: 'dark',
    name: 'ღამის გრაფიტი',
    description: 'ღრმა მუქი მენიუ ნეონის ფერადი კონტურითა და დეტალებით',
  },
];

export interface CoachSizeOption {
  id: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
  shortLabel: string;
  name: string;
  scale: number;
}

export const COACH_SIZE_OPTIONS: CoachSizeOption[] = [
  { id: 'xs', shortLabel: 'XS', name: 'მინი', scale: 0.65 },
  { id: 'sm', shortLabel: 'S', name: 'პატარა', scale: 0.85 },
  { id: 'md', shortLabel: 'M', name: 'საშუალო', scale: 1.0 },
  { id: 'lg', shortLabel: 'L', name: 'დიდი', scale: 1.35 },
  { id: 'xl', shortLabel: 'XL', name: 'ძალიან დიდი', scale: 1.8 },
  { id: 'xxl', shortLabel: 'XXL', name: 'მაქსიმალური', scale: 2.3 },
];

export function clampCoachScale(scale?: number): number {
  if (typeof scale !== 'number' || Number.isNaN(scale)) return 1.0;
  return Math.round(Math.max(0.55, Math.min(2.5, scale)) * 100) / 100;
}

export type CoachFrameShapeId =
  | 'circle'
  | 'squircle'
  | 'square'
  | 'octagon'
  | 'hexagon'
  | 'shield';

export interface CoachFrameShapeOption {
  id: CoachFrameShapeId;
  name: string;
  outerRadiusCss: string;
  innerRadiusCss: string;
  clipPathCss?: string;
  /** Bottom half SVG path in normalized 0..100 coordinates for pop-out clip */
  popOutBottomPathNormalized: string;
  /** Full 0..100 SVG path for non-pop-out clip */
  fullPathNormalized: string;
  /** Percentage of width occupied by bottom waist/rim */
  rimYNormalized: number;
}

export const COACH_FRAME_OPTIONS: CoachFrameShapeOption[] = [
  {
    id: 'circle',
    name: 'მრგვალი',
    outerRadiusCss: '9999px',
    innerRadiusCss: '9999px',
    rimYNormalized: 92,
    fullPathNormalized: 'M 0 50 A 50 50 0 1 0 100 50 A 50 50 0 1 0 0 50 Z',
    popOutBottomPathNormalized: 'L 77.1 92 A 50 50 0 0 1 22.9 92 Z',
  },
  {
    id: 'squircle',
    name: 'რბილი კვადრატი',
    outerRadiusCss: '26%',
    innerRadiusCss: '24%',
    rimYNormalized: 92,
    fullPathNormalized:
      'M 26 0 L 74 0 Q 100 0 100 26 L 100 74 Q 100 100 74 100 L 26 100 Q 0 100 0 74 L 0 26 Q 0 0 26 0 Z',
    popOutBottomPathNormalized: 'L 92 92 Q 86 100 74 100 L 26 100 Q 14 100 8 92 Z',
  },
  {
    id: 'square',
    name: 'კვადრატი',
    outerRadiusCss: '12px',
    innerRadiusCss: '9px',
    rimYNormalized: 94,
    fullPathNormalized:
      'M 12 0 L 88 0 Q 100 0 100 12 L 100 88 Q 100 100 88 100 L 12 100 Q 0 100 0 88 L 0 12 Q 0 0 12 0 Z',
    popOutBottomPathNormalized: 'L 97 94 Q 94 100 88 100 L 12 100 Q 6 100 3 94 Z',
  },
  {
    id: 'octagon',
    name: 'რვაკუთხედი',
    outerRadiusCss: '0px',
    innerRadiusCss: '0px',
    clipPathCss:
      'polygon(29% 0%, 71% 0%, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0% 71%, 0% 29%)',
    rimYNormalized: 90,
    fullPathNormalized:
      'M 29 0 L 71 0 L 100 29 L 100 71 L 71 100 L 29 100 L 0 71 L 0 29 Z',
    popOutBottomPathNormalized: 'L 81 90 L 71 100 L 29 100 L 19 90 Z',
  },
  {
    id: 'hexagon',
    name: 'ექვსკუთხედი',
    outerRadiusCss: '0px',
    innerRadiusCss: '0px',
    clipPathCss: 'polygon(50% 0%, 96% 25%, 96% 75%, 50% 100%, 4% 75%, 4% 25%)',
    rimYNormalized: 84,
    fullPathNormalized: 'M 50 0 L 96 25 L 96 75 L 50 100 L 4 75 L 4 25 Z',
    popOutBottomPathNormalized: 'L 79 84 L 50 100 L 21 84 Z',
  },
  {
    id: 'shield',
    name: 'ფარი',
    outerRadiusCss: '0px',
    innerRadiusCss: '0px',
    clipPathCss: 'polygon(50% 0%, 96% 14%, 92% 62%, 50% 100%, 8% 62%, 4% 14%)',
    rimYNormalized: 82,
    fullPathNormalized: 'M 50 0 L 96 14 L 92 62 L 50 100 L 8 62 L 4 14 Z',
    popOutBottomPathNormalized: 'L 70 82 L 50 100 L 30 82 Z',
  },
];

export function getCoachFrameOption(id?: CoachFrameShapeId | string): CoachFrameShapeOption {
  return COACH_FRAME_OPTIONS.find((o) => o.id === id) || COACH_FRAME_OPTIONS[0];
}

export interface PaletteColorSwatch {
  hex: string;
  name: string;
}

export const COACH_FRAME_COLOR_PALETTE: PaletteColorSwatch[] = [
  { hex: '#f97316', name: 'ნარინჯისფერი' },
  { hex: '#eab308', name: 'ოქროსფერი' },
  { hex: '#ef4444', name: 'წითელი' },
  { hex: '#ec4899', name: 'ვარდისფერი' },
  { hex: '#a855f7', name: 'იასამნისფერი' },
  { hex: '#6366f1', name: 'ინდიგო' },
  { hex: '#3b82f6', name: 'ლურჯი' },
  { hex: '#06b6d4', name: 'ცისფერი' },
  { hex: '#10b981', name: 'ზურმუხტი' },
  { hex: '#84cc16', name: 'ლაიმი' },
  { hex: '#f8fafc', name: 'თეთრი' },
  { hex: '#64748b', name: 'ტიტანი' },
];

export const COACH_BG_COLOR_PALETTE: PaletteColorSwatch[] = [
  { hex: '#0f172a', name: 'ღამის ლურჯი' },
  { hex: '#18181b', name: 'გრაფიტი' },
  { hex: '#1e1b4b', name: 'ღრმა ინდიგო' },
  { hex: '#064e3b', name: 'მუქი ზურმუხტი' },
  { hex: '#7c2d12', name: 'ბრინჯაო' },
  { hex: '#7f1d1d', name: 'ბორდო' },
  { hex: '#581c87', name: 'მუქი იასამანი' },
  { hex: '#0c4a6e', name: 'ოკეანე' },
  { hex: '#ea580c', name: 'ცეცხლოვანი' },
  { hex: '#10b981', name: 'ნეონ მწვანე' },
  { hex: '#e2e8f0', name: 'ღია მარგალიტი' },
  { hex: '#ffffff', name: 'სუფთა თეთრი' },
];

function normalizeHexColor(hex?: string): string | null {
  if (!hex || typeof hex !== 'string') return null;
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  return null;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  rgb: [number, number, number],
  target: [number, number, number],
  amount: number
): string {
  const r = Math.round(rgb[0] + (target[0] - rgb[0]) * amount);
  const g = Math.round(rgb[1] + (target[1] - rgb[1]) * amount);
  const b = Math.round(rgb[2] + (target[2] - rgb[2]) * amount);
  return `rgb(${r}, ${g}, ${b})`;
}

export type CoachRingStyleId =
  | 'ember'
  | 'gold'
  | 'emerald'
  | 'cyber'
  | 'crimson'
  | 'titanium';

export interface CoachRingOption {
  id: CoachRingStyleId;
  name: string;
  idleGradient: string;
  speakingGradient: string;
  glowHex: string;
  previewHex: string;
}

export const COACH_RING_OPTIONS: CoachRingOption[] = [
  {
    id: 'ember',
    name: 'ცეცხლოვანი ნარინჯი',
    idleGradient: 'conic-gradient(from 0deg, #ea580c, #334155, #fb923c, #1e293b, #ea580c)',
    speakingGradient: 'conic-gradient(from 0deg, #fbbf24, #f97316, #ea580c, #fde68a, #f97316, #fbbf24)',
    glowHex: '#f97316',
    previewHex: '#f97316',
  },
  {
    id: 'gold',
    name: 'ჩემპიონის ოქრო',
    idleGradient: 'conic-gradient(from 0deg, #d97706, #451a03, #fbbf24, #292524, #d97706)',
    speakingGradient: 'conic-gradient(from 0deg, #fef08a, #fbbf24, #d97706, #fde047, #f59e0b, #fef08a)',
    glowHex: '#fbbf24',
    previewHex: '#eab308',
  },
  {
    id: 'emerald',
    name: 'ზურმუხტის ენერგია',
    idleGradient: 'conic-gradient(from 0deg, #059669, #1e293b, #34d399, #0f172a, #059669)',
    speakingGradient: 'conic-gradient(from 0deg, #6ee7b7, #10b981, #06b6d4, #a7f3d0, #10b981, #6ee7b7)',
    glowHex: '#10b981',
    previewHex: '#10b981',
  },
  {
    id: 'cyber',
    name: 'კიბერ ნეონი',
    idleGradient: 'conic-gradient(from 0deg, #06b6d4, #1e1b4b, #818cf8, #0f172a, #06b6d4)',
    speakingGradient: 'conic-gradient(from 0deg, #67e8f9, #06b6d4, #6366f1, #a5f3fc, #38bdf8, #67e8f9)',
    glowHex: '#06b6d4',
    previewHex: '#06b6d4',
  },
  {
    id: 'crimson',
    name: 'წითელი არენა',
    idleGradient: 'conic-gradient(from 0deg, #dc2626, #27272a, #fb7185, #18181b, #dc2626)',
    speakingGradient: 'conic-gradient(from 0deg, #fda4af, #f43f5e, #dc2626, #fecdd3, #ef4444, #fda4af)',
    glowHex: '#f43f5e',
    previewHex: '#ef4444',
  },
  {
    id: 'titanium',
    name: 'ტიტანის სტუდია',
    idleGradient: 'conic-gradient(from 0deg, #cbd5e1, #334155, #f8fafc, #1e293b, #cbd5e1)',
    speakingGradient: 'conic-gradient(from 0deg, #ffffff, #cbd5e1, #94a3b8, #f1f5f9, #e2e8f0, #ffffff)',
    glowHex: '#cbd5e1',
    previewHex: '#94a3b8',
  },
];

export type CoachBgStyleId =
  | 'studio_dark'
  | 'midnight_indigo'
  | 'carbon_stealth'
  | 'emerald_aura'
  | 'sunset_arena'
  | 'light_pearl';

export interface CoachBgOption {
  id: CoachBgStyleId;
  name: string;
  backdropCss: string;
  backlightCss: string;
  rimBlendRgba: string;
  previewCss: string;
}

export const COACH_BG_OPTIONS: CoachBgOption[] = [
  {
    id: 'studio_dark',
    name: 'სტუდიური ცეცხლი',
    backdropCss: 'radial-gradient(circle at 50% 34%, rgba(249, 115, 22, 0.36) 0%, rgba(30, 41, 59, 0.96) 56%, rgba(2, 6, 23, 1) 100%)',
    backlightCss: 'radial-gradient(circle, rgba(251, 191, 36, 0.42), transparent 70%)',
    rimBlendRgba: 'rgba(2, 6, 23, 0.65)',
    previewCss: 'radial-gradient(circle at 50% 35%, #f97316 0%, #1e293b 65%, #020617 100%)',
  },
  {
    id: 'midnight_indigo',
    name: 'ღამის ინდიგო',
    backdropCss: 'radial-gradient(circle at 50% 32%, rgba(99, 102, 241, 0.44) 0%, rgba(30, 27, 75, 0.96) 58%, rgba(3, 7, 18, 1) 100%)',
    backlightCss: 'radial-gradient(circle, rgba(129, 140, 248, 0.45), transparent 70%)',
    rimBlendRgba: 'rgba(3, 7, 18, 0.68)',
    previewCss: 'radial-gradient(circle at 50% 35%, #6366f1 0%, #1e1b4b 65%, #030712 100%)',
  },
  {
    id: 'carbon_stealth',
    name: 'კარბონი / გრაფიტი',
    backdropCss: 'radial-gradient(circle at 50% 34%, rgba(148, 163, 184, 0.24) 0%, rgba(30, 41, 59, 0.95) 55%, rgba(9, 9, 11, 1) 100%)',
    backlightCss: 'radial-gradient(circle, rgba(226, 232, 240, 0.3), transparent 70%)',
    rimBlendRgba: 'rgba(9, 9, 11, 0.68)',
    previewCss: 'radial-gradient(circle at 50% 35%, #64748b 0%, #1e293b 65%, #09090b 100%)',
  },
  {
    id: 'emerald_aura',
    name: 'მწვანე აურა',
    backdropCss: 'radial-gradient(circle at 50% 34%, rgba(16, 185, 129, 0.36) 0%, rgba(6, 78, 59, 0.92) 55%, rgba(2, 16, 14, 1) 100%)',
    backlightCss: 'radial-gradient(circle, rgba(52, 211, 153, 0.42), transparent 70%)',
    rimBlendRgba: 'rgba(2, 16, 14, 0.68)',
    previewCss: 'radial-gradient(circle at 50% 35%, #10b981 0%, #064e3b 65%, #022c22 100%)',
  },
  {
    id: 'sunset_arena',
    name: 'არენის მზის ჩასვლა',
    backdropCss: 'radial-gradient(circle at 50% 34%, rgba(244, 63, 94, 0.4) 0%, rgba(124, 45, 18, 0.92) 56%, rgba(17, 7, 10, 1) 100%)',
    backlightCss: 'radial-gradient(circle, rgba(251, 146, 60, 0.45), transparent 70%)',
    rimBlendRgba: 'rgba(17, 7, 10, 0.68)',
    previewCss: 'radial-gradient(circle at 50% 35%, #f43f5e 0%, #7c2d12 65%, #11070a 100%)',
  },
  {
    id: 'light_pearl',
    name: 'ნათელი სტუდია',
    backdropCss: 'radial-gradient(circle at 50% 32%, rgba(255, 255, 255, 1) 0%, rgba(226, 232, 240, 1) 64%, rgba(148, 163, 184, 0.95) 100%)',
    backlightCss: 'radial-gradient(circle, rgba(249, 115, 22, 0.25), transparent 70%)',
    rimBlendRgba: 'rgba(100, 116, 139, 0.35)',
    previewCss: 'radial-gradient(circle at 50% 35%, #ffffff 0%, #e2e8f0 65%, #94a3b8 100%)',
  },
];

export function getCoachRingOption(
  id?: CoachRingStyleId,
  customColorHex?: string
): CoachRingOption {
  const validHex = normalizeHexColor(customColorHex);
  if (validHex) {
    const rgb = hexToRgbTuple(validHex);
    const bright = mixRgb(rgb, [255, 255, 255], 0.52);
    const deep = mixRgb(rgb, [15, 23, 42], 0.58);
    return {
      id: id || 'ember',
      name: 'მორგებული ფერი',
      idleGradient: `conic-gradient(from 0deg, ${validHex}, ${deep}, ${bright}, ${deep}, ${validHex})`,
      speakingGradient: `conic-gradient(from 0deg, ${bright}, ${validHex}, #ffffff, ${validHex}, ${bright})`,
      glowHex: validHex,
      previewHex: validHex,
    };
  }
  return COACH_RING_OPTIONS.find((o) => o.id === id) || COACH_RING_OPTIONS[0];
}

export function getCoachBgOption(
  id?: CoachBgStyleId,
  customColorHex?: string
): CoachBgOption {
  const validHex = normalizeHexColor(customColorHex);
  if (validHex) {
    const rgb = hexToRgbTuple(validHex);
    const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    const highlight = mixRgb(rgb, [255, 255, 255], lum > 0.72 ? 0.5 : 0.28);
    const edge = mixRgb(rgb, [2, 6, 23], lum > 0.72 ? 0.26 : 0.62);
    const rimRgb = mixRgb(rgb, [2, 6, 23], lum > 0.72 ? 0.35 : 0.72);
    return {
      id: id || 'studio_dark',
      name: 'მორგებული ფონი',
      backdropCss: `radial-gradient(circle at 50% 34%, ${highlight} 0%, ${validHex} 58%, ${edge} 100%)`,
      backlightCss: `radial-gradient(circle, rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.42), transparent 70%)`,
      rimBlendRgba: rimRgb.replace('rgb(', 'rgba(').replace(')', ', 0.62)'),
      previewCss: `radial-gradient(circle at 50% 35%, ${highlight} 0%, ${validHex} 65%, ${edge} 100%)`,
    };
  }
  return COACH_BG_OPTIONS.find((o) => o.id === id) || COACH_BG_OPTIONS[0];
}

export type SloganTextSizeId = 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

export interface SloganTextSizeOption {
  id: SloganTextSizeId;
  shortLabel: string;
  name: string;
  bubbleTextClass: string;
  bubbleMaxWidthClass: string;
  toastTextClass: string;
}

export const SLOGAN_TEXT_SIZE_OPTIONS: SloganTextSizeOption[] = [
  {
    id: 'sm',
    shortLabel: 'S',
    name: 'პატარა',
    bubbleTextClass: 'text-sm sm:text-base',
    bubbleMaxWidthClass: 'max-w-[270px] sm:max-w-[320px]',
    toastTextClass: 'text-2xl sm:text-4xl md:text-5xl',
  },
  {
    id: 'md',
    shortLabel: 'M',
    name: 'საშუალო',
    bubbleTextClass: 'text-base sm:text-lg',
    bubbleMaxWidthClass: 'max-w-[290px] sm:max-w-[360px]',
    toastTextClass: 'text-3xl sm:text-5xl md:text-6xl',
  },
  {
    id: 'lg',
    shortLabel: 'L',
    name: 'დიდი',
    bubbleTextClass: 'text-lg sm:text-xl',
    bubbleMaxWidthClass: 'max-w-[310px] sm:max-w-[400px]',
    toastTextClass: 'text-4xl sm:text-6xl md:text-7xl',
  },
  {
    id: 'xl',
    shortLabel: 'XL',
    name: 'ძალიან დიდი',
    bubbleTextClass: 'text-xl sm:text-2xl',
    bubbleMaxWidthClass: 'max-w-[330px] sm:max-w-[440px]',
    toastTextClass: 'text-5xl sm:text-7xl md:text-8xl',
  },
  {
    id: 'xxl',
    shortLabel: 'XXL',
    name: 'მაქსიმალური',
    bubbleTextClass: 'text-2xl sm:text-3xl',
    bubbleMaxWidthClass: 'max-w-[350px] sm:max-w-[480px]',
    toastTextClass: 'text-5xl sm:text-7xl md:text-8xl',
  },
];

export function getSloganTextSizeOption(id?: SloganTextSizeId): SloganTextSizeOption {
  return SLOGAN_TEXT_SIZE_OPTIONS.find((o) => o.id === id) || SLOGAN_TEXT_SIZE_OPTIONS[2];
}

export type CoachMoveId =
  | 'thumbs_up'
  | 'victory_fist'
  | 'double_fist'
  | 'clap'
  | 'flex'
  | 'dumbbell_curl';

export interface CoachMoveOption {
  id: CoachMoveId;
  name: string;
  shortDesc: string;
}

export const COACH_MOVE_OPTIONS: CoachMoveOption[] = [
  {
    id: 'thumbs_up',
    name: 'მოწონება (👍)',
    shortDesc: 'მშვიდი ხელის აწევა და მოწონება',
  },
  {
    id: 'victory_fist',
    name: 'გამარჯვების ჟესტი',
    shortDesc: 'ცალი ხელის მაღლა აწევა',
  },
  {
    id: 'double_fist',
    name: 'ორმაგი მხარდაჭერა',
    shortDesc: 'ორივე მუშტის ენერგიული აწევა',
  },
  {
    id: 'clap',
    name: 'ტაში და აპლოდისმენტი',
    shortDesc: 'უწყვეტი ტაშის დაკვრა რგოლიდან',
  },
  {
    id: 'flex',
    name: 'კუნთების ჩვენება',
    shortDesc: 'ძალისა და ბიცეფსის დემონსტრაცია',
  },
  {
    id: 'dumbbell_curl',
    name: 'ჰანტელით ვარჯიში',
    shortDesc: 'ბიცეფსის აწევები ჰანტელით',
  },
];

export const DEFAULT_COACH_MOVES_BY_TIER: {
  easy: CoachMoveId;
  medium: CoachMoveId;
  hard: CoachMoveId;
} = {
  easy: 'thumbs_up',
  medium: 'clap',
  hard: 'flex',
};

export function getCoachMoveOption(id?: CoachMoveId): CoachMoveOption {
  return COACH_MOVE_OPTIONS.find((m) => m.id === id) || COACH_MOVE_OPTIONS[0];
}

export type CoachAssistantId = 'zhora' | 'luka' | 'natia' | 'custom';

export interface CoachAssistantOption {
  id: CoachAssistantId;
  name: string;
  role: string;
  description: string;
  personaPrompt: string;
}

export const COACH_ASSISTANT_OPTIONS: CoachAssistantOption[] = [
  {
    id: 'zhora',
    name: 'ჟორა',
    role: 'უნივერსალური AI მწვრთნელი',
    description: 'მხიარული, ენერგიული და ინტერაქტიული მწვრთნელი ანიმაციებით',
    personaPrompt:
      'შენ ხარ ჟორა — ენერგიული, მეგობრული და მოტივატორი პირადი ფიტნეს მწვრთნელი. უპასუხე ხალისიანად და მკაფიოდ.',
  },
  {
    id: 'luka',
    name: 'კოჭოია ლაშა',
    role: '3D პერსონაჟი მწვრთნელი',
    description: '3D ანიმაციური ასისტენტი სრული ჟესტებითა და ემოციებით',
    personaPrompt:
      'შენ ხარ კოჭოია ლაშა — თავდაჯერებული, მეგობრული და ძლიერი პირადი ფიტნეს მწვრთნელი. უპასუხე მოტივაციურად, მკაფიოდ და ზუსტად.',
  },
  {
    id: 'natia',
    name: 'ნათია მართალი',
    role: '3D ქალი მწვრთნელი',
    description: 'ენერგიული 3D ქალი ასისტენტი სრული ჟესტებითა და ემოციებით',
    personaPrompt:
      'შენ ხარ ნათია მართალი — ენერგიული, ყურადღებიანი, თავდაჯერებული და მეგობრული პირადი ფიტნეს მწვრთნელი ქალი. უპასუხე მოტივაციურად, მკაფიოდ და ზუსტად.',
  },
  {
    id: 'custom',
    name: 'საკუთარი ასისტენტი',
    role: 'პერსონალური პროფილი',
    description: 'დაარქვი სასურველი სახელი და ატვირთე საკუთარი ფოტო',
    personaPrompt:
      'შენ ხარ მომხმარებლის პერსონალური ფიტნეს მწვრთნელი და ასისტენტი. უპასუხე პროფესიონალურად, ზუსტად და მეგობრულად.',
  },
];

export function getCoachAssistantOption(id?: CoachAssistantId | string): CoachAssistantOption {
  return COACH_ASSISTANT_OPTIONS.find((a) => a.id === id) || COACH_ASSISTANT_OPTIONS[0];
}

export function getCoachAssistantDisplayName(
  id?: CoachAssistantId | string,
  customNames?: Partial<Record<CoachAssistantId, string>>,
  legacyCustomName?: string
): string {
  const opt = getCoachAssistantOption(id);
  const mapped = customNames?.[opt.id]?.trim();
  if (mapped) return mapped;
  if (opt.id === 'custom') {
    const legacy = legacyCustomName?.trim();
    if (legacy) return legacy;
  }
  return opt.name;
}
