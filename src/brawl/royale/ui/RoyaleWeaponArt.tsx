import { useId } from 'react';
import type { RoyaleWeaponId } from '../sim/types';

export interface RoyaleWeaponArtProps {
  weaponId: RoyaleWeaponId;
  className?: string;
}

/**
 * Handcrafted multi-layered SVG weapon illustrations for the 4 PAWS Arena:
 * Weapon Royale melee weapons, matching the comic-outlined PAWS game art style.
 */
export function RoyaleWeaponArt({
  weaponId,
  className = 'h-12 w-12',
}: RoyaleWeaponArtProps) {
  const uid = useId().replace(/:/g, '');

  switch (weaponId) {
    case 'frostblade':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
          <defs>
            <radialGradient id={`fb-glow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`fb-blade-${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="48%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#e0f2fe" />
            </linearGradient>
            <linearGradient id={`fb-edge-${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
            <linearGradient id={`fb-guard-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>

          {/* Frost Aura */}
          <circle cx="34" cy="30" r="26" fill={`url(#fb-glow-${uid})`} />

          {/* Diagonal Ice Greatsword Blade */}
          <path
            d="M23 36 L49 10 L56 8 L54 15 L28 41 Z"
            fill={`url(#fb-blade-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Crystalline Bevel Highlight */}
          <path
            d="M27 35 L50 12 L53 11 L29 37 Z"
            fill={`url(#fb-edge-${uid})`}
            opacity="0.85"
          />
          {/* Central Ice Fuller Groove */}
          <path
            d="M31 33 L48 16"
            stroke="#0369a1"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Subtle Frost Notches on Blade */}
          <path
            d="M42 15 L45 12 M47 22 L50 19"
            stroke="#e0f2fe"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Curved Gold Crossguard */}
          <path
            d="M15 31 C20 33 24 37 33 49 L28 51 C21 43 17 39 13 36 Z"
            fill={`url(#fb-guard-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Sapphire Gem in Guard */}
          <polygon
            points="24,36 28,40 24,44 20,40"
            fill="#38bdf8"
            stroke="#0f172a"
            strokeWidth="1.6"
          />

          {/* Grip & Pommel */}
          <path
            d="M19 41 L11 49 L15 53 L23 45 Z"
            fill="#475569"
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M14 46 L18 50 M17 43 L21 47"
            stroke="#94a3b8"
            strokeWidth="1.4"
          />
          <circle
            cx="11"
            cy="53"
            r="4.2"
            fill={`url(#fb-guard-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.1"
          />

          {/* Sparkles */}
          <path
            d="M52 24 L53.5 27.5 L57 29 L53.5 30.5 L52 34 L50.5 30.5 L47 29 L50.5 27.5 Z"
            fill="#e0f2fe"
          />
          <circle cx="33" cy="14" r="2" fill="#bae6fd" />
        </svg>
      );

    case 'titan_shovel':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
          <defs>
            <radialGradient id={`ts-glow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`ts-head-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id={`ts-steel-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id={`ts-wood-${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>

          {/* Amber Power Glow */}
          <circle cx="34" cy="30" r="26" fill={`url(#ts-glow-${uid})`} />

          {/* Heavy Wooden/Bronze Shaft */}
          <path
            d="M15 45 L39 21 L43 25 L19 49 Z"
            fill={`url(#ts-wood-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Grip Bands */}
          <path
            d="M20 40 L24 44 M25 35 L29 39"
            stroke="#fef3c7"
            strokeWidth="1.6"
            opacity="0.8"
          />

          {/* D-Ring Shovel Handle */}
          <path
            d="M12 42 L8 46 C6 48 6 52 9 55 C12 58 16 58 18 56 L22 52 L17 47 L14 50 C13 51 12 50 11 49 C10 48 11 47 12 46 Z"
            fill={`url(#ts-head-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Reinforced Iron Collar */}
          <rect
            x="33"
            y="22"
            width="9"
            height="9"
            rx="2"
            transform="rotate(-45 37.5 26.5)"
            fill={`url(#ts-head-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
          />

          {/* Titan Battle Shovel / Warhammer Scoop Blade */}
          <path
            d="M34 17 C38 11 48 7 55 9 C57 16 53 26 47 30 L38 26 Z"
            fill={`url(#ts-steel-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Golden Armored Trim & Rivets */}
          <path
            d="M37 16 C42 12 49 10 53 11 C51 14 46 17 40 20 Z"
            fill={`url(#ts-head-${uid})`}
            opacity="0.92"
          />
          {/* Sharp Edge Gleam */}
          <path
            d="M52 12 C54 17 51 23 47 27"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="43" cy="21" r="1.7" fill="#0f172a" />
          <circle cx="47" cy="17" r="1.7" fill="#0f172a" />

          {/* Impact Spark */}
          <path
            d="M54 31 L56 35 L60 36.5 L56 38 L54 42 L52 38 L48 36.5 L52 35 Z"
            fill="#fde047"
          />
          <circle cx="29" cy="14" r="2" fill="#fcd34d" />
        </svg>
      );

    case 'twin_claws':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
          <defs>
            <radialGradient id={`tc-glow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f472b6" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`tc-blade-${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#be185d" />
              <stop offset="50%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#fdf2f8" />
            </linearGradient>
            <linearGradient id={`tc-gauntlet-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>

          {/* Neon Rose Aura */}
          <circle cx="32" cy="32" r="26" fill={`url(#tc-glow-${uid})`} />

          {/* Dynamic Dual Slash Arcs */}
          <path
            d="M11 26 C18 12 36 8 52 13"
            fill="none"
            stroke="#fbcfe8"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M14 52 C28 57 46 52 54 38"
            fill="none"
            stroke="#f472b6"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* 3 Curved Assassin Claw Blades */}
          <path
            d="M22 33 C25 21 34 12 49 10 C42 18 35 26 29 36 Z"
            fill={`url(#tc-blade-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M26 39 C31 28 41 20 56 19 C47 26 40 34 33 43 Z"
            fill={`url(#tc-blade-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M30 45 C36 37 45 32 57 32 C49 38 42 44 35 49 Z"
            fill={`url(#tc-blade-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Razor White Edge Glints */}
          <path
            d="M28 28 C33 20 39 15 46 12"
            stroke="#ffffff"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M33 34 C39 27 46 23 53 21"
            stroke="#ffffff"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Armored Gauntlet Knuckle Base */}
          <path
            d="M10 41 L21 30 L37 46 L26 56 C22 57 16 55 12 51 C9 48 9 44 10 41 Z"
            fill={`url(#tc-gauntlet-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Knuckle Armor Plates */}
          <path
            d="M18 35 L32 49"
            stroke="#f472b6"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Glowing Magenta Energy Core */}
          <circle
            cx="21"
            cy="44"
            r="4"
            fill="#f472b6"
            stroke="#fdf2f8"
            strokeWidth="1.5"
          />

          {/* Sparkles */}
          <path
            d="M16 14 L17.3 17 L20 18.2 L17.3 19.4 L16 22.4 L14.7 19.4 L12 18.2 L14.7 17 Z"
            fill="#fbcfe8"
          />
        </svg>
      );

    case 'frost_spear':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
          <defs>
            <radialGradient id={`fs-glow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#818cf8" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`fs-head-${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="50%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#e0e7ff" />
            </linearGradient>
            <linearGradient id={`fs-shaft-${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#312e81" />
              <stop offset="50%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#c7d2fe" />
            </linearGradient>
          </defs>

          {/* Indigo-Ice Aura */}
          <circle cx="34" cy="30" r="26" fill={`url(#fs-glow-${uid})`} />

          {/* Flowing Frost Ribbon Tassel */}
          <path
            d="M36 28 C33 36 39 40 44 45 C39 45 33 42 30 35 Z"
            fill="#38bdf8"
            stroke="#0f172a"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Long Ornate Spear Shaft */}
          <path
            d="M8 54 L39 23 L42 26 L11 57 Z"
            fill={`url(#fs-shaft-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Shaft Grip Rings */}
          <path
            d="M17 45 L20 48 M25 37 L28 40"
            stroke="#e0e7ff"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Butt Spike Cap */}
          <polygon
            points="6,58 11,51 14,54"
            fill="#cbd5e1"
            stroke="#0f172a"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Swept Wing Crossbar Guard */}
          <path
            d="M30 22 L38 24 L42 32 L36 30 L34 26 Z"
            fill="#fde68a"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Diamond Faceted Crystal Spearhead */}
          <path
            d="M36 24 L42 14 L57 7 L50 22 L40 28 Z"
            fill={`url(#fs-head-${uid})`}
            stroke="#0f172a"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Bright Upper Facet */}
          <path
            d="M39 23 L43 15 L55 9 L42 25 Z"
            fill="#eef2ff"
            opacity="0.82"
          />
          {/* Center Spine */}
          <path
            d="M39 25 L54 10"
            stroke="#312e81"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Frost Sparks */}
          <path
            d="M23 16 L24.5 19.5 L28 21 L24.5 22.5 L23 26 L21.5 22.5 L18 21 L21.5 19.5 Z"
            fill="#c7d2fe"
          />
          <circle cx="52" cy="31" r="2" fill="#a5b4fc" />
        </svg>
      );
  }
}
