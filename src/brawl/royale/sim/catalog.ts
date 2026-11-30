import type {
  RoyaleComboId,
  RoyaleComboSpec,
  RoyaleSkillId,
  RoyaleSkillSpec,
  RoyaleWeaponId,
  RoyaleWeaponSpec,
} from './types.ts';

export const ROYALE_MAX_LEVEL = 12;
export const ROYALE_BASE_HP = 260;
export const ROYALE_LEVEL_HP_BONUS = 24;
export const ROYALE_BASE_MOVE_SPEED = 250;
export const ROYALE_FIGHTER_RADIUS = 20;

export const ROYALE_DASH_CD = 2.6;
export const ROYALE_DASH_DISTANCE = 175;
export const ROYALE_DASH_DODGE_SEC = 0.2;

export const ROYALE_XP_ORB_VALUES = {
  small: 18,
  medium: 40,
  crystal: 90,
  chest: 180,
} as const;

export const ROYALE_XP_TABLE: readonly number[] = [
  80,  // Lv.1 -> 2
  120, // Lv.2 -> 3
  170, // Lv.3 -> 4
  230, // Lv.4 -> 5
  300, // Lv.5 -> 6
  380, // Lv.6 -> 7
  470, // Lv.7 -> 8
  570, // Lv.8 -> 9
  680, // Lv.9 -> 10
  800, // Lv.10 -> 11
  940, // Lv.11 -> 12
] as const;

export const ROYALE_WEAPONS: Record<RoyaleWeaponId, RoyaleWeaponSpec> = {
  frostblade: {
    id: 'frostblade',
    name: 'Kiếm Băng',
    role: 'Sát Thủ Cận Chiến',
    description: 'Chém 3 nhịp siêu nhanh, xoay bão kiếm và lướt trảm truy sát.',
    accentColor: '#38BDF8',
    basic: {
      name: 'Liên Trảm',
      description: 'Vung kiếm 3 nhịp hình vòng cung (26 / 28 / 38 sát thương).',
      damage: 26,
      comboDamages: [26, 28, 38],
      cooldownSec: 0.34,
      range: 86,
      arcRad: Math.PI * 0.72,
    },
    skill1: {
      name: 'Xoáy Bão Kiếm',
      description: 'Xoay 360° trong 0.8s (5 × 22 sát thương) khi di chuyển ở 85% tốc độ.',
      cooldownSec: 4.5,
      damage: 110,
      range: 115,
      radius: 115,
      durationSec: 0.8,
      tickCount: 5,
      tickDamage: 22,
    },
    skill2: {
      name: 'Lướt Trảm',
      description: 'Lướt chém 230px về phía trước, gây 54 sát thương và làm chậm 20% trong 1.2s.',
      cooldownSec: 5.5,
      damage: 54,
      range: 230,
      dashDistance: 230,
      slowRatio: 0.2,
      slowDurationSec: 1.2,
    },
  },
  titan_shovel: {
    id: 'titan_shovel',
    name: 'Đại Búa Xẻng',
    role: 'Đấu Sĩ Khống Chế',
    description: 'Quật nện nặng tay, nhảy đập gây choáng và hất tung kẻ địch.',
    accentColor: '#F59E0B',
    basic: {
      name: 'Quật Búa Nặng',
      description: 'Vung búa rộng gây 44 sát thương và đẩy lùi mục tiêu.',
      damage: 44,
      cooldownSec: 0.55,
      range: 96,
      arcRad: Math.PI * 0.85,
      knockback: 160,
    },
    skill1: {
      name: 'Đập Địa Chấn',
      description: 'Nhảy đập xuống vùng r=130px, gây 68 sát thương và Choáng 0.85s.',
      cooldownSec: 5.5,
      damage: 68,
      range: 180,
      radius: 130,
      stunDurationSec: 0.85,
    },
    skill2: {
      name: 'Hất Tung Bão Tuyết',
      description: 'Xúc hình nón r=135px, gây 56 sát thương và hất văng cực mạnh.',
      cooldownSec: 5.0,
      damage: 56,
      range: 135,
      radius: 135,
      knockback: 280,
    },
  },
  twin_claws: {
    id: 'twin_claws',
    name: 'Song Đao Móng Vuốt',
    role: 'Thích khách cận chiến siêu tốc',
    description: 'Cào chém đôi siêu tốc, tung loạn vũ dồn sát thương và vồ mồi chí mạng.',
    accentColor: '#F472B6',
    basic: {
      name: 'Song Trảo Siêu Tốc',
      description: 'Cào chém đôi 3 nhịp siêu nhanh cự ly gần (21 / 23 / 30 sát thương).',
      damage: 21,
      comboDamages: [21, 23, 30],
      cooldownSec: 0.24,
      range: 76,
      arcRad: Math.PI * 0.65,
    },
    skill1: {
      name: 'Loạn Vũ Móng Vuốt',
      description: 'Bước tới 28px tung loạt 4 nhát cào (+1 nhát mỗi cấp chiêu) hình quạt r=104px, 20 sát thương/nhát.',
      cooldownSec: 4.0,
      damage: 20,
      range: 104,
      radius: 104,
      arcRad: Math.PI * 1.05,
      hitCount: 4,
      stepDistance: 28,
    },
    skill2: {
      name: 'Vồ Mồi Bóng Đêm',
      description: 'Lao vồ 210px về phía trước, chém xé đôi r=92px gây 62 sát thương (+25% chí mạng lên địch bị làm chậm, đóng băng hoặc <50% HP).',
      cooldownSec: 5.2,
      damage: 62,
      range: 210,
      dashDistance: 210,
      radius: 92,
      critBonusRatio: 0.25,
    },
  },
  frost_spear: {
    id: 'frost_spear',
    name: 'Thương Băng Dài',
    role: 'Chiến binh thương tầm trung cận chiến',
    description: 'Đâm thương xuyên hàng tầm trung cận chiến, tạo thương trận làm chậm và quét 270° kéo kẻ địch.',
    accentColor: '#818CF8',
    basic: {
      name: 'Đâm Thương Xuyên Thấu',
      description: 'Đâm thương thẳng tầm 122px xuyên mọi kẻ địch & rương trên đường đâm gây 34 sát thương (bị chặn bởi tường).',
      damage: 34,
      cooldownSec: 0.42,
      range: 122,
      lineHalfWidth: 22,
    },
    skill1: {
      name: 'Liên Hoàn Thương Trận',
      description: 'Quay thương bùng nổ 360° r=132px (48 sát thương + làm chậm 32%) và tạo vùng băng 2.6s (26 dmg/s) ngay tại chỗ.',
      cooldownSec: 5.2,
      damage: 48,
      range: 132,
      radius: 132,
      durationSec: 2.6,
      tickDamage: 26,
      slowRatio: 0.32,
      slowDurationSec: 1.2,
    },
    skill2: {
      name: 'Quét Cán Thương 270°',
      description: 'Quét móc thương rộng 270° r=138px gây 56 sát thương và kéo giật kẻ địch lại gần tầm cận chiến.',
      cooldownSec: 5.4,
      damage: 56,
      range: 138,
      radius: 138,
      arcRad: Math.PI * 1.5,
      pullStrength: 78,
    },
  },
};

export const ROYALE_SKILLS: Record<RoyaleSkillId, RoyaleSkillSpec> = {
  weapon_skill1_up: {
    id: 'weapon_skill1_up',
    category: 'weapon_augment',
    name: 'Cường Hóa Chiêu Q',
    icon: '⚔️',
    description: '+22% sát thương, +15% bán kính/số nhát, -12% hồi chiêu Q mỗi cấp.',
    maxLevel: 3,
  },
  weapon_skill2_up: {
    id: 'weapon_skill2_up',
    category: 'weapon_augment',
    name: 'Cường Hóa Chiêu W',
    icon: '💠',
    description: '+24% sát thương, +18% tầm/khống chế/xuyên, -12% hồi chiêu W mỗi cấp.',
    maxLevel: 3,
  },
  weapon_tempo: {
    id: 'weapon_tempo',
    category: 'weapon_augment',
    name: 'Lưỡi Vũ Khí Bén',
    icon: '💨',
    description: '+16% tốc độ đánh thường và +12% tầm đánh cơ bản mỗi cấp.',
    maxLevel: 3,
  },
  weapon_resonance: {
    id: 'weapon_resonance',
    category: 'weapon_augment',
    name: 'Cộng Hưởng Đòn 3',
    icon: '✨',
    description: 'Mỗi đòn đánh thường thứ 3 phóng sóng xung kích (+35/55/75 sát thương).',
    maxLevel: 3,
  },
  passive_frost: {
    id: 'passive_frost',
    category: 'passive',
    name: 'Hàn Băng',
    icon: '❄️',
    description: 'Đòn đánh làm chậm 18%/26%/34%; đủ 4 cộng dồn đóng băng 0.75s.',
    maxLevel: 3,
  },
  passive_volt: {
    id: 'passive_volt',
    category: 'passive',
    name: 'Lôi Điện',
    icon: '⚡',
    description: 'Chiêu thức giật sét lan 2/3/4 mục tiêu gần (22/34/48 sát thương).',
    maxLevel: 3,
  },
  passive_blaze: {
    id: 'passive_blaze',
    category: 'passive',
    name: 'Hỏa Nổ',
    icon: '🔥',
    description: 'Thiêu đốt 10/16/22 dmg/s trong 3s; mục tiêu bị đốt nổ 70 sát thương khi gục.',
    maxLevel: 3,
  },
  passive_vamp: {
    id: 'passive_vamp',
    category: 'passive',
    name: 'Huyết Cuồng',
    icon: '🩸',
    description: 'Hút máu 10%/15%/20% mọi sát thương; dưới 40% HP tăng +25% tốc đánh.',
    maxLevel: 3,
  },
  passive_phantom: {
    id: 'passive_phantom',
    category: 'passive',
    name: 'Ảo Ảnh',
    icon: '👻',
    description: 'Lướt xa hơn +25%/+38%/+50%, giảm 15% hồi Lướt, tàng hình mờ 0.6s.',
    maxLevel: 3,
  },
  passive_aegis: {
    id: 'passive_aegis',
    category: 'passive',
    name: 'Giáp Tinh Thể',
    icon: '🛡️',
    description: 'Tạo giáp ảo 16%/22%/28% Max HP mỗi 12s ngoài giao tranh.',
    maxLevel: 3,
  },
  passive_magnet: {
    id: 'passive_magnet',
    category: 'passive',
    name: 'Nam Châm XP',
    icon: '🧲',
    description: 'Tăng +65%/+110%/+160% tầm hút XP và +20%/+35%/+50% lượng XP nhận.',
    maxLevel: 3,
  },
  passive_hunter: {
    id: 'passive_hunter',
    category: 'passive',
    name: 'Thợ Săn Lực Chiến',
    icon: '🎯',
    description: 'Gây thêm +16%/+24%/+32% sát thương lên đối thủ có Lực Chiến (CP) cao hơn.',
    maxLevel: 3,
  },
};

export const ROYALE_COMBOS: Record<RoyaleComboId, RoyaleComboSpec> = {
  stormblade: {
    id: 'stormblade',
    name: 'Bão Sấm Kiếm',
    icon: '⚡',
    description: 'Chiêu Q hút nhẹ kẻ địch quanh kiếm và giáng 4 tia sét liên hoàn.',
    overdriveName: 'Siêu Bão Kiếm R',
    overdriveDescription: 'Xoáy bão siêu tốc 1.6s gọi gấp đôi tia sét xung quanh.',
    weaponId: 'frostblade',
    requiredSkills: ['weapon_skill1_up', 'passive_volt'],
    bonusCp: 350,
    accentColor: '#38BDF8',
  },
  magma_quake: {
    id: 'magma_quake',
    name: 'Địa Chấn Dung Nham',
    icon: '🌋',
    description: 'Chiêu Q tạo 3 khe nứt dung nham phát nổ sau 0.5s.',
    overdriveName: 'Dung Nham Bộc Phá R',
    overdriveDescription: 'Giải phóng vòng chấn động dung nham 360° quanh bản thân.',
    weaponId: 'titan_shovel',
    requiredSkills: ['weapon_skill1_up', 'passive_blaze'],
    bonusCp: 350,
    accentColor: '#F97316',
  },
  glacial_flurry: {
    id: 'glacial_flurry',
    name: 'Móng Vuốt Đóng Băng',
    icon: '❄️',
    description: 'Chiêu Q Loạn Vũ tỏa sóng băng r=122px và đóng băng tức thì (0.85s) mọi kẻ địch trúng đòn.',
    overdriveName: 'Bão Móng Băng Tuyết R',
    overdriveDescription: 'Xoay vồ bão băng cận chiến r=165px gây 140 sát thương và đóng băng 1.1s kẻ địch xung quanh.',
    weaponId: 'twin_claws',
    requiredSkills: ['weapon_skill1_up', 'passive_frost'],
    bonusCp: 350,
    accentColor: '#60A5FA',
  },
  thunder_lance: {
    id: 'thunder_lance',
    name: 'Thương Lôi Trấn Áp',
    icon: '🌪️',
    description: 'Vùng Thương Trận Q giật sét mỗi 0.4s (+22 sát thương) và khóa lướt kẻ địch bên trong.',
    overdriveName: 'Lôi Thương Thần Phạt R',
    overdriveDescription: 'Nổ sóng lôi thương r=190px (125 sát thương) và tạo Bão Lôi Khổng Lồ kéo, giật sét & khóa lướt quanh bản thân.',
    weaponId: 'frost_spear',
    requiredSkills: ['weapon_skill1_up', 'passive_volt'],
    bonusCp: 350,
    accentColor: '#818CF8',
  },
  phantom_bomb: {
    id: 'phantom_bomb',
    name: 'Phân Thân Bộc Phá',
    icon: '👤',
    description: 'Mỗi lần Lướt để lại phân thân nổ sau 1.3s (75 dmg + choáng 0.7s).',
    overdriveName: 'Tam Ảnh Bộc Phá R',
    overdriveDescription: 'Lướt tức thì và kích nổ đồng loạt 3 phân thân xung quanh.',
    requiredSkills: ['passive_phantom', 'passive_blaze'],
    bonusCp: 320,
    accentColor: '#E879F9',
  },
  immortal_fury: {
    id: 'immortal_fury',
    name: 'Chiến Thần Bất Diệt',
    icon: '🩸',
    description: 'Vỡ giáp tạo sóng đẩy lùi và kích hoạt 3s hút máu gấp đôi.',
    overdriveName: 'Bất Diệt Cuồng Nộ R',
    overdriveDescription: 'Nhận ngay đại giáp tinh thể và trạng thái cuồng nộ 3s.',
    requiredSkills: ['passive_vamp', 'passive_aegis'],
    bonusCp: 320,
    accentColor: '#FB7185',
  },
  mist_assassin: {
    id: 'mist_assassin',
    name: 'Lưỡi Kiếm Sương Mù',
    icon: '💨',
    description: 'Chiêu W trúng địch hoàn 50% hồi chiêu và tăng tốc chạy 1s.',
    overdriveName: 'Ảo Ảnh Đoạt Mệnh R',
    overdriveDescription: 'Làm mới toàn bộ hồi chiêu Q/W/E và cường hóa đòn đánh kế.',
    requiredSkills: ['weapon_skill2_up', 'passive_phantom'],
    bonusCp: 350,
    accentColor: '#2DD4BF',
  },
  king_slayer: {
    id: 'king_slayer',
    name: 'Sát Thủ Săn Vua',
    icon: '👑',
    description: 'Gây thêm +35% sát thương lên Kẻ Mạnh Nhất & làm chậm tàn phế 45%.',
    overdriveName: 'Trảm Hành Quyết R',
    overdriveDescription: 'Lao trảm cận chiến truy sát mục tiêu mạnh nhất trong tầm, gây 110 sát thương và làm chậm 45%.',
    requiredSkills: ['passive_hunter', 'passive_frost'],
    bonusCp: 320,
    accentColor: '#FACC15',
  },
};

export const ROYALE_WEAPON_IDS = Object.keys(ROYALE_WEAPONS) as RoyaleWeaponId[];
export const ROYALE_SKILL_IDS = Object.keys(ROYALE_SKILLS) as RoyaleSkillId[];
export const ROYALE_COMBO_IDS = Object.keys(ROYALE_COMBOS) as RoyaleComboId[];

export function getWeaponSpec(id: RoyaleWeaponId): RoyaleWeaponSpec {
  return ROYALE_WEAPONS[id];
}

export function getSkillSpec(id: RoyaleSkillId): RoyaleSkillSpec {
  return ROYALE_SKILLS[id];
}

export function getComboSpec(id: RoyaleComboId): RoyaleComboSpec {
  return ROYALE_COMBOS[id];
}

export function getXpForNextLevel(level: number): number {
  if (level < 1 || level >= ROYALE_MAX_LEVEL) return 0;
  return ROYALE_XP_TABLE[level - 1] ?? 0;
}

export function getActiveCombosForFighter(
  weaponId: RoyaleWeaponId,
  skills: Partial<Record<RoyaleSkillId, number>>,
): RoyaleComboId[] {
  const active: RoyaleComboId[] = [];
  for (const comboId of ROYALE_COMBO_IDS) {
    const combo = ROYALE_COMBOS[comboId];
    if (combo.weaponId && combo.weaponId !== weaponId) continue;
    const [reqA, reqB] = combo.requiredSkills;
    if ((skills[reqA] ?? 0) >= 1 && (skills[reqB] ?? 0) >= 1) {
      active.push(comboId);
    }
  }
  return active;
}
