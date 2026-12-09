import type { BlockColor } from './types.ts';
import { COLOR_TOKENS } from './pieces.ts';

export type StageThemeId =
  | 'timber'
  | 'aurora'
  | 'sakura'
  | 'royal'
  | 'celestial'
  | 'inferno'
  | 'emerald_jade'
  | 'cyber_neon'
  | 'eclipse'
  | 'prism_eternal'
  | 'abyss_ocean'
  | 'golden_pharaoh'
  | 'crimson_samurai'
  | 'frost_valkyrie'
  | 'solar_phoenix'
  | 'void_nebula'
  | 'jade_dragon'
  | 'arcane_clockwork'
  | 'supernova_core'
  | 'astral_sovereign';

export type StageVfxStyle =
  | 'ember'
  | 'frost'
  | 'blossom'
  | 'royal'
  | 'slash'
  | 'cosmic';

export type StageVipTier = 1 | 2 | 3 | 4 | 5;

export interface StageColorOverride {
  readonly label?: string;
  readonly bgHex: string;
  readonly topHex: string;
  readonly borderHex: string;
  readonly shadowHex: string;
}

export interface ResolvedBlockColorToken {
  readonly label: string;
  readonly bgHex: string;
  readonly topHex: string;
  readonly borderHex: string;
  readonly shadowHex: string;
  readonly patternGlyph: string;
}

export interface BoardStageTheme {
  readonly tier: number;
  readonly id: StageThemeId;
  readonly name: string;
  readonly vipTier: StageVipTier;
  readonly vfxStyle: StageVfxStyle;
  readonly palette: readonly BlockColor[];
  readonly particleCount: number;
  readonly allClearParticleCount: number;
  readonly shockwaveRings: number;
  readonly shakeLevel: 'sm' | 'lg';
  readonly accentHex: string;
  readonly sweepColorHex: string;
  readonly frameClass: string;
  readonly frameRimClass: string;
  readonly wellClass: string;
  readonly wellAmbientClass: string;
  readonly cellEvenClass: string;
  readonly cellOddClass: string;
  readonly traySlotClass: string;
  readonly badgeClass: string;
  readonly tileFinishClass: string;
  readonly colorOverrides?: Readonly<Partial<Record<BlockColor, StageColorOverride>>>;
}

export const STAGE_THEMES: readonly BoardStageTheme[] = [
  {
    tier: 1,
    id: 'timber',
    name: 'Cabin Gỗ Ấm',
    vipTier: 1,
    vfxStyle: 'ember',
    palette: ['amber', 'orange'],
    particleCount: 10,
    allClearParticleCount: 28,
    shockwaveRings: 1,
    shakeLevel: 'sm',
    accentHex: '#FBBF24',
    sweepColorHex: '#FDE68A',
    frameClass:
      'border-[#9C6338] shadow-[0_18px_40px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(254,243,199,0.2)]',
    frameRimClass: 'bb-frame-rim-timber',
    wellClass: 'border-[#150B06] bg-[#190D07]',
    wellAmbientClass: 'bb-well-timber',
    cellEvenClass: 'border-[#784A2C]/45 bg-[#2D1B12]',
    cellOddClass: 'border-[#693F24]/45 bg-[#26160E]',
    traySlotClass:
      'border-[#9C6338]/75 bg-[linear-gradient(180deg,#3C2315,#24130B)]',
    badgeClass: 'border-amber-400/45 bg-amber-950/80 text-amber-200',
    tileFinishClass: 'bb-tile-timber',
    colorOverrides: {
      orange: {
        label: 'Cam Gỗ',
        bgHex: '#EA580C',
        topHex: '#FED7AA',
        borderHex: '#FB923C',
        shadowHex: '#9A3412',
      },
    },
  },
  {
    tier: 2,
    id: 'aurora',
    name: 'Hồ Băng Cực Quang',
    vipTier: 1,
    vfxStyle: 'frost',
    palette: ['sky', 'emerald'],
    particleCount: 14,
    allClearParticleCount: 34,
    shockwaveRings: 2,
    shakeLevel: 'sm',
    accentHex: '#38BDF8',
    sweepColorHex: '#BAE6FD',
    frameClass:
      'border-sky-400/80 shadow-[0_18px_44px_rgba(14,165,233,0.34),inset_0_1px_0_rgba(224,242,254,0.32)]',
    frameRimClass: 'bb-frame-rim-aurora',
    wellClass: 'border-[#071522] bg-[#0A1B2B]',
    wellAmbientClass: 'bb-well-aurora',
    cellEvenClass: 'border-sky-400/25 bg-[#112D46]',
    cellOddClass: 'border-sky-400/18 bg-[#0E253A]',
    traySlotClass:
      'border-sky-400/50 bg-[linear-gradient(180deg,#13334F,#0C2033)]',
    badgeClass: 'border-sky-400/50 bg-sky-950/85 text-sky-200',
    tileFinishClass: 'bb-tile-aurora',
  },
  {
    tier: 3,
    id: 'sakura',
    name: 'Đêm Kẹo Anh Đào',
    vipTier: 1,
    vfxStyle: 'blossom',
    palette: ['rose', 'violet'],
    particleCount: 18,
    allClearParticleCount: 38,
    shockwaveRings: 2,
    shakeLevel: 'lg',
    accentHex: '#F472B6',
    sweepColorHex: '#FBCFE8',
    frameClass:
      'border-pink-400/80 shadow-[0_18px_46px_rgba(236,72,153,0.34),inset_0_1px_0_rgba(251,207,232,0.32)]',
    frameRimClass: 'bb-frame-rim-sakura',
    wellClass: 'border-[#170715] bg-[#200B1E]',
    wellAmbientClass: 'bb-well-sakura',
    cellEvenClass: 'border-pink-400/25 bg-[#351632]',
    cellOddClass: 'border-purple-400/20 bg-[#2C1129]',
    traySlotClass:
      'border-pink-400/50 bg-[linear-gradient(180deg,#3C1937,#240D22)]',
    badgeClass: 'border-pink-400/50 bg-pink-950/85 text-pink-200',
    tileFinishClass: 'bb-tile-sakura',
    colorOverrides: {
      violet: {
        label: 'Tím Oải',
        bgHex: '#A855F7',
        topHex: '#F3E8FF',
        borderHex: '#C084FC',
        shadowHex: '#6B21A8',
      },
    },
  },
  {
    tier: 4,
    id: 'royal',
    name: 'Thánh Đường Hoàng Kim',
    vipTier: 2,
    vfxStyle: 'royal',
    palette: ['amber', 'rose'],
    particleCount: 22,
    allClearParticleCount: 44,
    shockwaveRings: 3,
    shakeLevel: 'lg',
    accentHex: '#FACC15',
    sweepColorHex: '#FEF08A',
    frameClass:
      'border-yellow-400/85 shadow-[0_18px_50px_rgba(250,204,21,0.38),inset_0_0_0_1px_rgba(254,240,138,0.45)]',
    frameRimClass: 'bb-frame-rim-royal',
    wellClass: 'border-[#120B03] bg-[#171007]',
    wellAmbientClass: 'bb-well-royal',
    cellEvenClass: 'border-yellow-400/25 bg-[#291D0D]',
    cellOddClass: 'border-amber-500/20 bg-[#21170A]',
    traySlotClass:
      'border-yellow-400/55 bg-[linear-gradient(180deg,#37250D,#1E1306)]',
    badgeClass: 'border-yellow-300/60 bg-amber-950/90 text-yellow-200',
    tileFinishClass: 'bb-tile-royal',
    colorOverrides: {
      amber: {
        label: 'Vàng 24K',
        bgHex: '#EAB308',
        topHex: '#FEF9C3',
        borderHex: '#FDE047',
        shadowHex: '#854D0E',
      },
      rose: {
        label: 'Ruby Đỏ',
        bgHex: '#E11D48',
        topHex: '#FFE4E6',
        borderHex: '#FB7185',
        shadowHex: '#881337',
      },
    },
  },
  {
    tier: 5,
    id: 'celestial',
    name: 'Tinh Tú Huyền Thoại',
    vipTier: 2,
    vfxStyle: 'cosmic',
    palette: ['violet', 'sky'],
    particleCount: 28,
    allClearParticleCount: 56,
    shockwaveRings: 3,
    shakeLevel: 'lg',
    accentHex: '#A78BFA',
    sweepColorHex: '#DDD6FE',
    frameClass:
      'border-violet-400/85 shadow-[0_20px_54px_rgba(139,92,246,0.46),0_0_22px_rgba(34,211,238,0.24)]',
    frameRimClass: 'bb-frame-rim-celestial',
    wellClass: 'border-[#090518] bg-[#0D0824]',
    wellAmbientClass: 'bb-well-celestial',
    cellEvenClass: 'border-violet-400/25 bg-[#1D1543]',
    cellOddClass: 'border-cyan-400/18 bg-[#161036]',
    traySlotClass:
      'border-violet-400/55 bg-[linear-gradient(180deg,#25184F,#130C30)]',
    badgeClass: 'border-violet-300/60 bg-violet-950/90 text-violet-100',
    tileFinishClass: 'bb-tile-celestial',
    colorOverrides: {
      violet: {
        label: 'Chàm Sao',
        bgHex: '#6366F1',
        topHex: '#E0E7FF',
        borderHex: '#818CF8',
        shadowHex: '#3730A3',
      },
      sky: {
        label: 'Lam Thiên',
        bgHex: '#06B6D4',
        topHex: '#CFFAFE',
        borderHex: '#22D3EE',
        shadowHex: '#155E75',
      },
    },
  },
  {
    tier: 6,
    id: 'inferno',
    name: 'Hỏa Ngục Dung Nham',
    vipTier: 2,
    vfxStyle: 'ember',
    palette: ['orange', 'rose'],
    particleCount: 32,
    allClearParticleCount: 62,
    shockwaveRings: 3,
    shakeLevel: 'lg',
    accentHex: '#FB923C',
    sweepColorHex: '#FED7AA',
    frameClass:
      'border-orange-500/90 shadow-[0_20px_56px_rgba(249,115,22,0.46),0_0_24px_rgba(244,63,94,0.28),inset_0_1px_0_rgba(254,215,170,0.4)]',
    frameRimClass: 'bb-frame-rim-inferno',
    wellClass: 'border-[#1C0704] bg-[#160604]',
    wellAmbientClass: 'bb-well-inferno',
    cellEvenClass: 'border-orange-500/25 bg-[#2B100A]',
    cellOddClass: 'border-rose-500/20 bg-[#220B08]',
    traySlotClass:
      'border-orange-400/55 bg-[linear-gradient(180deg,#3A140A,#1E0905)]',
    badgeClass: 'border-orange-400/65 bg-orange-950/90 text-orange-100',
    tileFinishClass: 'bb-tile-inferno',
    colorOverrides: {
      orange: {
        label: 'Dung Nham',
        bgHex: '#F97316',
        topHex: '#FFEDD5',
        borderHex: '#FDBA74',
        shadowHex: '#9A3412',
      },
      rose: {
        label: 'Hồng Ngọc Lửa',
        bgHex: '#F43F5E',
        topHex: '#FFE4E6',
        borderHex: '#FDA4AF',
        shadowHex: '#9F1239',
      },
    },
  },
  {
    tier: 7,
    id: 'emerald_jade',
    name: 'Đền Ngọc Lục Bảo',
    vipTier: 3,
    vfxStyle: 'blossom',
    palette: ['emerald', 'amber'],
    particleCount: 36,
    allClearParticleCount: 68,
    shockwaveRings: 4,
    shakeLevel: 'lg',
    accentHex: '#34D399',
    sweepColorHex: '#A7F3D0',
    frameClass:
      'border-emerald-400/90 shadow-[0_20px_58px_rgba(16,185,129,0.44),0_0_26px_rgba(250,204,21,0.24),inset_0_1px_0_rgba(167,243,208,0.42)]',
    frameRimClass: 'bb-frame-rim-emerald-jade',
    wellClass: 'border-[#041812] bg-[#061C15]',
    wellAmbientClass: 'bb-well-emerald-jade',
    cellEvenClass: 'border-emerald-400/25 bg-[#0D3025]',
    cellOddClass: 'border-teal-400/20 bg-[#0A261D]',
    traySlotClass:
      'border-emerald-400/55 bg-[linear-gradient(180deg,#113D2F,#081F18)]',
    badgeClass: 'border-emerald-300/65 bg-emerald-950/90 text-emerald-100',
    tileFinishClass: 'bb-tile-emerald-jade',
    colorOverrides: {
      emerald: {
        label: 'Ngọc Phỉ Thúy',
        bgHex: '#10B981',
        topHex: '#D1FAE5',
        borderHex: '#6EE7B7',
        shadowHex: '#065F46',
      },
      amber: {
        label: 'Vàng Cổ Tự',
        bgHex: '#F59E0B',
        topHex: '#FEF3C7',
        borderHex: '#FCD34D',
        shadowHex: '#92400E',
      },
    },
  },
  {
    tier: 8,
    id: 'cyber_neon',
    name: 'Phố Đêm Cyber Neon',
    vipTier: 3,
    vfxStyle: 'cosmic',
    palette: ['sky', 'rose'],
    particleCount: 40,
    allClearParticleCount: 74,
    shockwaveRings: 4,
    shakeLevel: 'lg',
    accentHex: '#22D3EE',
    sweepColorHex: '#F472B6',
    frameClass:
      'border-cyan-400/90 shadow-[0_22px_60px_rgba(6,182,212,0.48),0_0_28px_rgba(236,72,153,0.34),inset_0_1px_0_rgba(165,243,252,0.45)]',
    frameRimClass: 'bb-frame-rim-cyber-neon',
    wellClass: 'border-[#040B1A] bg-[#070E20]',
    wellAmbientClass: 'bb-well-cyber-neon',
    cellEvenClass: 'border-cyan-400/25 bg-[#101B38]',
    cellOddClass: 'border-fuchsia-400/20 bg-[#0C142B]',
    traySlotClass:
      'border-cyan-400/60 bg-[linear-gradient(180deg,#142245,#091024)]',
    badgeClass: 'border-cyan-300/70 bg-slate-950/90 text-cyan-100',
    tileFinishClass: 'bb-tile-cyber-neon',
    colorOverrides: {
      sky: {
        label: 'Cyan Điện',
        bgHex: '#06B6D4',
        topHex: '#ECFEFF',
        borderHex: '#67E8F9',
        shadowHex: '#164E63',
      },
      rose: {
        label: 'Magenta Neon',
        bgHex: '#EC4899',
        topHex: '#FCE7F3',
        borderHex: '#F9A8D4',
        shadowHex: '#831843',
      },
    },
  },
  {
    tier: 9,
    id: 'eclipse',
    name: 'Nhật Thực Huyết Nguyệt',
    vipTier: 3,
    vfxStyle: 'slash',
    palette: ['violet', 'orange'],
    particleCount: 44,
    allClearParticleCount: 80,
    shockwaveRings: 5,
    shakeLevel: 'lg',
    accentHex: '#FB923C',
    sweepColorHex: '#DDD6FE',
    frameClass:
      'border-amber-400/90 shadow-[0_22px_64px_rgba(124,58,237,0.52),0_0_32px_rgba(251,146,60,0.38),inset_0_1px_0_rgba(254,215,170,0.48)]',
    frameRimClass: 'bb-frame-rim-eclipse',
    wellClass: 'border-[#07030F] bg-[#0B0517]',
    wellAmbientClass: 'bb-well-eclipse',
    cellEvenClass: 'border-violet-400/25 bg-[#190F2E]',
    cellOddClass: 'border-orange-400/20 bg-[#130B24]',
    traySlotClass:
      'border-orange-400/60 bg-[linear-gradient(180deg,#23133D,#10081F)]',
    badgeClass: 'border-orange-300/75 bg-violet-950/95 text-amber-100',
    tileFinishClass: 'bb-tile-eclipse',
    colorOverrides: {
      violet: {
        label: 'Tím Hư Không',
        bgHex: '#7C3AED',
        topHex: '#EDE9FE',
        borderHex: '#A78BFA',
        shadowHex: '#4C1D95',
      },
      orange: {
        label: 'Vành Nhật Thực',
        bgHex: '#FB923C',
        topHex: '#FFF7ED',
        borderHex: '#FDBA74',
        shadowHex: '#9A3412',
      },
    },
  },
  {
    tier: 10,
    id: 'prism_eternal',
    name: 'Đỉnh Cao Thái Cực Prism',
    vipTier: 3,
    vfxStyle: 'cosmic',
    palette: ['amber', 'violet'],
    particleCount: 48,
    allClearParticleCount: 88,
    shockwaveRings: 5,
    shakeLevel: 'lg',
    accentHex: '#FDE047',
    sweepColorHex: '#E9D5FF',
    frameClass:
      'border-fuchsia-300/95 shadow-[0_24px_68px_rgba(168,85,247,0.56),0_0_36px_rgba(250,204,21,0.42),0_0_18px_rgba(34,211,238,0.34),inset_0_1px_0_rgba(255,255,255,0.55)]',
    frameRimClass: 'bb-frame-rim-prism-eternal',
    wellClass: 'border-[#0B061C] bg-[#0F0924]',
    wellAmbientClass: 'bb-well-prism-eternal',
    cellEvenClass: 'border-fuchsia-300/30 bg-[#211547]',
    cellOddClass: 'border-cyan-300/25 bg-[#191038]',
    traySlotClass:
      'border-yellow-300/65 bg-[linear-gradient(180deg,#2E1B5E,#140B2E)]',
    badgeClass: 'border-yellow-200/80 bg-fuchsia-950/95 text-yellow-100',
    tileFinishClass: 'bb-tile-prism-eternal',
    colorOverrides: {
      amber: {
        label: 'Bạch Kim Kim Cương',
        bgHex: '#FACC15',
        topHex: '#FEFCE8',
        borderHex: '#FEF08A',
        shadowHex: '#854D0E',
      },
      violet: {
        label: 'Thạch Anh Cực Quang',
        bgHex: '#A855F7',
        topHex: '#FAF5FF',
        borderHex: '#D8B4FE',
        shadowHex: '#581C87',
      },
    },
  },
  {
    tier: 11,
    id: 'abyss_ocean',
    name: 'Đại Dương Thẳm Sâu',
    vipTier: 4,
    vfxStyle: 'frost',
    palette: ['sky', 'emerald'],
    particleCount: 52,
    allClearParticleCount: 94,
    shockwaveRings: 5,
    shakeLevel: 'lg',
    accentHex: '#38BDF8',
    sweepColorHex: '#5EEAD4',
    frameClass:
      'border-sky-400/90 shadow-[0_24px_66px_rgba(2,132,199,0.52),0_0_32px_rgba(45,212,191,0.34),inset_0_1px_0_rgba(186,230,253,0.48)]',
    frameRimClass: 'bb-frame-rim-abyss-ocean',
    wellClass: 'border-[#020E1D] bg-[#041428]',
    wellAmbientClass: 'bb-well-abyss-ocean',
    cellEvenClass: 'border-sky-400/25 bg-[#0A2542]',
    cellOddClass: 'border-teal-400/20 bg-[#071D36]',
    traySlotClass:
      'border-sky-400/60 bg-[linear-gradient(180deg,#0C2F52,#051629)]',
    badgeClass: 'border-teal-300/75 bg-sky-950/95 text-cyan-100',
    tileFinishClass: 'bb-tile-abyss-ocean',
    colorOverrides: {
      sky: {
        label: 'Xanh Vực Thẳm',
        bgHex: '#0284C7',
        topHex: '#E0F2FE',
        borderHex: '#38BDF8',
        shadowHex: '#0C4A6E',
      },
      emerald: {
        label: 'San Hô Phát Quang',
        bgHex: '#14B8A6',
        topHex: '#CCFBF1',
        borderHex: '#5EEAD4',
        shadowHex: '#115E59',
      },
    },
  },
  {
    tier: 12,
    id: 'golden_pharaoh',
    name: 'Kim Tự Tháp Hoàng Kim',
    vipTier: 4,
    vfxStyle: 'royal',
    palette: ['amber', 'sky'],
    particleCount: 56,
    allClearParticleCount: 100,
    shockwaveRings: 5,
    shakeLevel: 'lg',
    accentHex: '#FBBF24',
    sweepColorHex: '#93C5FD',
    frameClass:
      'border-amber-300/90 shadow-[0_24px_66px_rgba(245,158,11,0.5),0_0_32px_rgba(59,130,246,0.32),inset_0_1px_0_rgba(254,243,199,0.5)]',
    frameRimClass: 'bb-frame-rim-golden-pharaoh',
    wellClass: 'border-[#161005] bg-[#1C1407]',
    wellAmbientClass: 'bb-well-golden-pharaoh',
    cellEvenClass: 'border-amber-400/25 bg-[#2E210D]',
    cellOddClass: 'border-blue-400/20 bg-[#241A0B]',
    traySlotClass:
      'border-amber-300/60 bg-[linear-gradient(180deg,#3B2A0F,#1D1406)]',
    badgeClass: 'border-amber-300/80 bg-amber-950/95 text-amber-100',
    tileFinishClass: 'bb-tile-golden-pharaoh',
    colorOverrides: {
      amber: {
        label: 'Vàng Pharaoh',
        bgHex: '#D97706',
        topHex: '#FEF3C7',
        borderHex: '#FBBF24',
        shadowHex: '#78350F',
      },
      sky: {
        label: 'Ngọc Lapis',
        bgHex: '#2563EB',
        topHex: '#DBEAFE',
        borderHex: '#60A5FA',
        shadowHex: '#1E3A8A',
      },
    },
  },
  {
    tier: 13,
    id: 'crimson_samurai',
    name: 'Huyết Kiếm Võ Sĩ',
    vipTier: 4,
    vfxStyle: 'slash',
    palette: ['rose', 'amber'],
    particleCount: 60,
    allClearParticleCount: 106,
    shockwaveRings: 5,
    shakeLevel: 'lg',
    accentHex: '#FB7185',
    sweepColorHex: '#FDE68A',
    frameClass:
      'border-rose-500/90 shadow-[0_24px_68px_rgba(225,29,72,0.54),0_0_32px_rgba(245,158,11,0.32),inset_0_1px_0_rgba(255,228,230,0.46)]',
    frameRimClass: 'bb-frame-rim-crimson-samurai',
    wellClass: 'border-[#1B0509] bg-[#21070C]',
    wellAmbientClass: 'bb-well-crimson-samurai',
    cellEvenClass: 'border-rose-400/25 bg-[#360E16]',
    cellOddClass: 'border-amber-400/20 bg-[#2A0A11]',
    traySlotClass:
      'border-rose-400/60 bg-[linear-gradient(180deg,#45111C,#21070C)]',
    badgeClass: 'border-rose-300/80 bg-rose-950/95 text-rose-100',
    tileFinishClass: 'bb-tile-crimson-samurai',
    colorOverrides: {
      rose: {
        label: 'Đỏ Son Võ Sĩ',
        bgHex: '#DC2626',
        topHex: '#FEE2E2',
        borderHex: '#F87171',
        shadowHex: '#7F1D1D',
      },
      amber: {
        label: 'Đồng Ánh Kim',
        bgHex: '#CA8A04',
        topHex: '#FEF9C3',
        borderHex: '#FACC15',
        shadowHex: '#713F12',
      },
    },
  },
  {
    tier: 14,
    id: 'frost_valkyrie',
    name: 'Băng Giáp Bắc Cực',
    vipTier: 4,
    vfxStyle: 'frost',
    palette: ['sky', 'violet'],
    particleCount: 64,
    allClearParticleCount: 112,
    shockwaveRings: 5,
    shakeLevel: 'lg',
    accentHex: '#BAE6FD',
    sweepColorHex: '#DDD6FE',
    frameClass:
      'border-sky-200/90 shadow-[0_24px_68px_rgba(125,211,252,0.5),0_0_34px_rgba(167,139,250,0.38),inset_0_1px_0_rgba(255,255,255,0.55)]',
    frameRimClass: 'bb-frame-rim-frost-valkyrie',
    wellClass: 'border-[#0B1224] bg-[#0F172E]',
    wellAmbientClass: 'bb-well-frost-valkyrie',
    cellEvenClass: 'border-sky-300/25 bg-[#19284C]',
    cellOddClass: 'border-violet-300/20 bg-[#14203F]',
    traySlotClass:
      'border-sky-300/65 bg-[linear-gradient(180deg,#203361,#101A34)]',
    badgeClass: 'border-sky-200/80 bg-indigo-950/95 text-sky-100',
    tileFinishClass: 'bb-tile-frost-valkyrie',
    colorOverrides: {
      sky: {
        label: 'Băng Bạch Kim',
        bgHex: '#38BDF8',
        topHex: '#F0F9FF',
        borderHex: '#BAE6FD',
        shadowHex: '#0369A1',
      },
      violet: {
        label: 'Cực Băng Tím',
        bgHex: '#818CF8',
        topHex: '#EEF2FF',
        borderHex: '#C7D2FE',
        shadowHex: '#3730A3',
      },
    },
  },
  {
    tier: 15,
    id: 'solar_phoenix',
    name: 'Phượng Hoàng Thái Dương',
    vipTier: 4,
    vfxStyle: 'ember',
    palette: ['orange', 'amber'],
    particleCount: 68,
    allClearParticleCount: 118,
    shockwaveRings: 6,
    shakeLevel: 'lg',
    accentHex: '#FB923C',
    sweepColorHex: '#FEF08A',
    frameClass:
      'border-orange-300/95 shadow-[0_26px_72px_rgba(249,115,22,0.58),0_0_38px_rgba(250,204,21,0.44),inset_0_1px_0_rgba(255,251,235,0.6)]',
    frameRimClass: 'bb-frame-rim-solar-phoenix',
    wellClass: 'border-[#1E0A03] bg-[#240C04]',
    wellAmbientClass: 'bb-well-solar-phoenix',
    cellEvenClass: 'border-orange-400/30 bg-[#3C1709]',
    cellOddClass: 'border-yellow-400/25 bg-[#301207]',
    traySlotClass:
      'border-amber-300/70 bg-[linear-gradient(180deg,#4E1E0B,#260D04)]',
    badgeClass: 'border-yellow-200/85 bg-orange-950/95 text-yellow-100',
    tileFinishClass: 'bb-tile-solar-phoenix',
    colorOverrides: {
      orange: {
        label: 'Lửa Phượng Hoàng',
        bgHex: '#EA580C',
        topHex: '#FFEDD5',
        borderHex: '#FB923C',
        shadowHex: '#7C2D12',
      },
      amber: {
        label: 'Hào Quang Mặt Trời',
        bgHex: '#FACC15',
        topHex: '#FEFCE8',
        borderHex: '#FEF08A',
        shadowHex: '#854D0E',
      },
    },
  },
  {
    tier: 16,
    id: 'void_nebula',
    name: 'Tinh Vân Hư Không',
    vipTier: 5,
    vfxStyle: 'cosmic',
    palette: ['violet', 'rose'],
    particleCount: 72,
    allClearParticleCount: 124,
    shockwaveRings: 6,
    shakeLevel: 'lg',
    accentHex: '#C084FC',
    sweepColorHex: '#F9A8D4',
    frameClass:
      'border-purple-400/95 shadow-[0_26px_72px_rgba(147,51,234,0.58),0_0_38px_rgba(244,114,182,0.4),inset_0_1px_0_rgba(243,232,255,0.52)]',
    frameRimClass: 'bb-frame-rim-void-nebula',
    wellClass: 'border-[#0B0418] bg-[#100621]',
    wellAmbientClass: 'bb-well-void-nebula',
    cellEvenClass: 'border-purple-400/28 bg-[#22103E]',
    cellOddClass: 'border-pink-400/22 bg-[#1A0C32]',
    traySlotClass:
      'border-purple-400/65 bg-[linear-gradient(180deg,#2D1452,#130728)]',
    badgeClass: 'border-purple-300/80 bg-purple-950/95 text-fuchsia-100',
    tileFinishClass: 'bb-tile-void-nebula',
    colorOverrides: {
      violet: {
        label: 'Hố Đen Tím',
        bgHex: '#7E22CE',
        topHex: '#F3E8FF',
        borderHex: '#C084FC',
        shadowHex: '#3B0764',
      },
      rose: {
        label: 'Hồng Tinh Vân',
        bgHex: '#DB2777',
        topHex: '#FCE7F3',
        borderHex: '#F472B6',
        shadowHex: '#831843',
      },
    },
  },
  {
    tier: 17,
    id: 'jade_dragon',
    name: 'Thanh Long Bích Ngọc',
    vipTier: 5,
    vfxStyle: 'blossom',
    palette: ['emerald', 'sky'],
    particleCount: 76,
    allClearParticleCount: 130,
    shockwaveRings: 6,
    shakeLevel: 'lg',
    accentHex: '#10B981',
    sweepColorHex: '#67E8F9',
    frameClass:
      'border-emerald-300/95 shadow-[0_26px_74px_rgba(16,185,129,0.56),0_0_38px_rgba(6,182,212,0.42),inset_0_1px_0_rgba(209,250,229,0.55)]',
    frameRimClass: 'bb-frame-rim-jade-dragon',
    wellClass: 'border-[#031A15] bg-[#05211B]',
    wellAmbientClass: 'bb-well-jade-dragon',
    cellEvenClass: 'border-emerald-400/28 bg-[#0C3B31]',
    cellOddClass: 'border-cyan-400/22 bg-[#092E27]',
    traySlotClass:
      'border-emerald-300/65 bg-[linear-gradient(180deg,#104A3D,#06241D)]',
    badgeClass: 'border-emerald-300/85 bg-emerald-950/95 text-emerald-100',
    tileFinishClass: 'bb-tile-jade-dragon',
    colorOverrides: {
      emerald: {
        label: 'Vảy Rồng Ngọc',
        bgHex: '#059669',
        topHex: '#D1FAE5',
        borderHex: '#34D399',
        shadowHex: '#064E3B',
      },
      sky: {
        label: 'Khí Thủy Lam',
        bgHex: '#0891B2',
        topHex: '#CFFAFE',
        borderHex: '#22D3EE',
        shadowHex: '#164E63',
      },
    },
  },
  {
    tier: 18,
    id: 'arcane_clockwork',
    name: 'Đồng Hồ Ma Pháp',
    vipTier: 5,
    vfxStyle: 'royal',
    palette: ['amber', 'violet'],
    particleCount: 80,
    allClearParticleCount: 136,
    shockwaveRings: 6,
    shakeLevel: 'lg',
    accentHex: '#F59E0B',
    sweepColorHex: '#C4B5FD',
    frameClass:
      'border-amber-300/95 shadow-[0_28px_76px_rgba(217,119,6,0.55),0_0_38px_rgba(139,92,246,0.42),inset_0_1px_0_rgba(254,243,199,0.56)]',
    frameRimClass: 'bb-frame-rim-arcane-clockwork',
    wellClass: 'border-[#160F06] bg-[#1B1209]',
    wellAmbientClass: 'bb-well-arcane-clockwork',
    cellEvenClass: 'border-amber-400/28 bg-[#2E2012]',
    cellOddClass: 'border-violet-400/22 bg-[#23180F]',
    traySlotClass:
      'border-amber-400/65 bg-[linear-gradient(180deg,#3B2916,#1B1209)]',
    badgeClass: 'border-amber-300/85 bg-stone-950/95 text-amber-100',
    tileFinishClass: 'bb-tile-arcane-clockwork',
    colorOverrides: {
      amber: {
        label: 'Bánh Răng Vàng',
        bgHex: '#F59E0B',
        topHex: '#FEF3C7',
        borderHex: '#FCD34D',
        shadowHex: '#78350F',
      },
      violet: {
        label: 'Ma Lực Tím',
        bgHex: '#6D28D9',
        topHex: '#EDE9FE',
        borderHex: '#A78BFA',
        shadowHex: '#3B0764',
      },
    },
  },
  {
    tier: 19,
    id: 'supernova_core',
    name: 'Lõi Siêu Tân Tinh',
    vipTier: 5,
    vfxStyle: 'cosmic',
    palette: ['rose', 'sky'],
    particleCount: 84,
    allClearParticleCount: 142,
    shockwaveRings: 6,
    shakeLevel: 'lg',
    accentHex: '#F43F5E',
    sweepColorHex: '#67E8F9',
    frameClass:
      'border-rose-300/95 shadow-[0_28px_78px_rgba(244,63,94,0.6),0_0_40px_rgba(34,211,238,0.46),inset_0_1px_0_rgba(255,255,255,0.6)]',
    frameRimClass: 'bb-frame-rim-supernova-core',
    wellClass: 'border-[#130516] bg-[#18071C]',
    wellAmbientClass: 'bb-well-supernova-core',
    cellEvenClass: 'border-rose-400/30 bg-[#2C0F33]',
    cellOddClass: 'border-cyan-400/24 bg-[#220C29]',
    traySlotClass:
      'border-rose-300/70 bg-[linear-gradient(180deg,#3B1342,#1A071E)]',
    badgeClass: 'border-rose-300/90 bg-rose-950/95 text-cyan-100',
    tileFinishClass: 'bb-tile-supernova-core',
    colorOverrides: {
      rose: {
        label: 'Plasma Đỏ',
        bgHex: '#F43F5E',
        topHex: '#FFE4E6',
        borderHex: '#FB7185',
        shadowHex: '#881337',
      },
      sky: {
        label: 'Tia Lượng Tử',
        bgHex: '#0EA5E9',
        topHex: '#E0F2FE',
        borderHex: '#7DD3FC',
        shadowHex: '#0C4A6E',
      },
    },
  },
  {
    tier: 20,
    id: 'astral_sovereign',
    name: 'Chí Tôn Ngân Hà',
    vipTier: 5,
    vfxStyle: 'cosmic',
    palette: ['amber', 'emerald'],
    particleCount: 88,
    allClearParticleCount: 150,
    shockwaveRings: 6,
    shakeLevel: 'lg',
    accentHex: '#FEF08A',
    sweepColorHex: '#6EE7B7',
    frameClass:
      'border-yellow-200 shadow-[0_30px_84px_rgba(250,204,21,0.64),0_0_46px_rgba(16,185,129,0.48),0_0_24px_rgba(168,85,247,0.4),inset_0_1px_0_rgba(255,255,255,0.72)]',
    frameRimClass: 'bb-frame-rim-astral-sovereign',
    wellClass: 'border-[#071216] bg-[#09171D]',
    wellAmbientClass: 'bb-well-astral-sovereign',
    cellEvenClass: 'border-yellow-200/32 bg-[#142D35]',
    cellOddClass: 'border-emerald-300/26 bg-[#0F242B]',
    traySlotClass:
      'border-yellow-200/75 bg-[linear-gradient(180deg,#1D3E47,#0B1C22)]',
    badgeClass: 'border-yellow-200/90 bg-emerald-950/95 text-yellow-100',
    tileFinishClass: 'bb-tile-astral-sovereign',
    colorOverrides: {
      amber: {
        label: 'Ánh Sao Vương Giả',
        bgHex: '#FACC15',
        topHex: '#FFFFFF',
        borderHex: '#FEF08A',
        shadowHex: '#854D0E',
      },
      emerald: {
        label: 'Ngọc Vũ Trụ',
        bgHex: '#10B981',
        topHex: '#ECFDF5',
        borderHex: '#6EE7B7',
        shadowHex: '#064E3B',
      },
    },
  },
];

/** Resolves the visual color token for a block under the active Stage theme, preserving its unique colorblind glyph. */
export function resolveStageColorToken(
  color: BlockColor,
  stageTheme?: BoardStageTheme,
): ResolvedBlockColorToken {
  const base = COLOR_TOKENS[color];
  const override = stageTheme?.colorOverrides?.[color];
  if (!override) return base;
  return {
    label: override.label ?? base.label,
    bgHex: override.bgHex,
    topHex: override.topHex,
    borderHex: override.borderHex,
    shadowHex: override.shadowHex,
    patternGlyph: base.patternGlyph,
  };
}

/** Returns 1-based stage number derived from total board clears. */
export function getStageNumber(allClears: number): number {
  if (!Number.isFinite(allClears) || allClears <= 0) return 1;
  return Math.floor(allClears) + 1;
}

/** Returns progressive VIP board architecture tier (1..5) for a 1-based stage number. */
export function getStageVipTier(stageNumber: number): StageVipTier {
  const safe = Number.isFinite(stageNumber) ? Math.floor(stageNumber) : 1;
  if (safe >= 16) return 5;
  if (safe >= 11) return 4;
  if (safe >= 7) return 3;
  if (safe >= 4) return 2;
  return 1;
}

/** Returns a concise Vietnamese VIP tier label for UI badges and stage transition callouts. */
export function getStageVipLabel(vipTier: StageVipTier): string {
  switch (vipTier) {
    case 5:
      return 'VIP V · Chí Tôn';
    case 4:
      return 'VIP IV · Thần Thoại';
    case 3:
      return 'VIP III · Hoàng Gia';
    case 2:
      return 'VIP II · Đúc Nổi';
    default:
      return 'VIP I · Khởi Nguyên';
  }
}

/**
 * Returns the score multiplier for a 1-based stage number:
 * Stage 1 -> 1.0x, Stage 5 -> 3.0x, Stage 10 -> 5.5x, Stage 20 -> 10.5x.
 */
export function getStageScoreMultiplier(stageNumber: number): number {
  if (!Number.isFinite(stageNumber) || stageNumber <= 1) return 1;
  return 1 + (Math.floor(stageNumber) - 1) * 0.5;
}

/** Returns the visual theme and limited color palette for the current stage. */
export function getStageTheme(allClears: number): BoardStageTheme {
  const idx = Math.min(
    STAGE_THEMES.length - 1,
    Math.max(0, getStageNumber(allClears) - 1),
  );
  return STAGE_THEMES[idx];
}
