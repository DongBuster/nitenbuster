import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Flag,
  Infinity as InfinityIcon,
  Pause,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { AnimalAvatar } from '../../components/AnimalAvatar.tsx';
import {
  SKILLS,
  getGearSpec,
  getWeaponSpec,
} from '../sim/catalog.ts';
import { getSurvivalMapMeta } from '../sim/maps.ts';
import type { SurvivalHudSnapshot } from '../sim/types.ts';
import { GearArt, SkillArt, WeaponArt } from './SurvivalIcons.tsx';

export interface SurvivalHudProps {
  hud: SurvivalHudSnapshot;
  autoAim: boolean;
  onToggleAutoAim: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onPause: () => void;
  touchControlsActive?: boolean;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

function formatClock(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? Math.floor(sec) : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const SKILL_RARITY_BORDER_CLASS: Record<'common' | 'rare' | 'epic', string> = {
  common: 'border-white/20 bg-[#090e1a]/82',
  rare: 'border-cyan-400/60 bg-cyan-950/75',
  epic: 'border-amber-400/80 bg-gradient-to-b from-amber-950/80 to-fuchsia-950/80',
};

const SKILL_RARITY_LABEL: Record<'common' | 'rare' | 'epic', string> = {
  common: 'Thường',
  rare: 'Hiếm',
  epic: 'Sử Thi',
};

/**
 * Low-profile, edge-hugging 2D gameplay HUD overlay for PAWS Survival.
 * Keeps the central combat arena unobstructed, reserves top-right below 72px
 * for the 136x136 Canvas Minimap, and collapses alerts into a single priority slot.
 */
export function SurvivalHud({
  hud,
  autoAim,
  onToggleAutoAim,
  sfxEnabled,
  onToggleSfx,
  onPause,
  touchControlsActive = false,
}: SurvivalHudProps) {
  const [skillDetailsOpen, setSkillDetailsOpen] = useState(false);

  const xpRatio = Math.max(
    0,
    Math.min(1, hud.teamXp / Math.max(1, hud.xpToNext)),
  );
  const xpPct = Math.round(xpRatio * 100);

  const isEndlessHighlight =
    hud.mapId === 'endless_abyss' || hud.isEndlessActive;

  const hasNextBossCountdown =
    !hud.activeBoss &&
    typeof hud.nextBossInSec === 'number' &&
    Number.isFinite(hud.nextBossInSec) &&
    hud.nextBossInSec > 0;

  const local = hud.localPlayer;
  const localHpMax = Math.max(1, local.maxHp);
  const localHpPct = Math.max(0, Math.min(100, (local.hp / localHpMax) * 100));
  const dashReadyRatio = Math.max(
    0,
    Math.min(1, 1 - local.dashCooldownPct),
  );
  const dashReadyPct = Math.round(dashReadyRatio * 100);
  const isDashReady = local.dashCooldownPct <= 0.01;
  const localWeapon = getWeaponSpec(local.weaponId);
  const localGear = getGearSpec(local.gearId);
  const acquiredSkills = SKILLS.filter(
    (spec) => (local.skills[spec.id] ?? 0) > 0,
  );
  const secondarySkills = acquiredSkills.filter(
    (spec) => spec.category === 'secondary',
  );
  const passiveSkills = acquiredSkills.filter(
    (spec) => spec.category !== 'secondary',
  );

  const mapMeta = getSurvivalMapMeta(hud.mapId);
  const currentChapterIdx = isEndlessHighlight
    ? hud.elapsedSec >= 360
      ? 2
      : hud.elapsedSec >= 90
        ? 1
        : 0
    : Math.min(2, hud.bossesSlain);
  const activeChapter =
    mapMeta.scenario.chapters[currentChapterIdx] ?? mapMeta.scenario.chapters[0];

  const [scenarioBanner, setScenarioBanner] = useState<{
    title: string;
    subtitle: string;
    tone: 'chapter' | 'event' | 'boss';
  } | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const prevStateRef = useRef<{
    mapId: string;
    chapterIdx: number;
    sandstorm: boolean;
    activeBossName: string | null;
    initialized: boolean;
  }>({
    mapId: hud.mapId,
    chapterIdx: currentChapterIdx,
    sandstorm: hud.sandstormActive,
    activeBossName: hud.activeBoss?.name ?? null,
    initialized: false,
  });

  useEffect(() => {
    const showBanner = (
      title: string,
      subtitle: string,
      tone: 'chapter' | 'event' | 'boss',
    ) => {
      setScenarioBanner({ title, subtitle, tone });
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        bannerTimerRef.current = null;
        setScenarioBanner(null);
      }, 2600);
    };

    const prev = prevStateRef.current;
    const bossName = hud.activeBoss?.name ?? null;

    if (!prev.initialized || prev.mapId !== hud.mapId) {
      prev.initialized = true;
      prev.mapId = hud.mapId;
      prev.chapterIdx = currentChapterIdx;
      prev.sandstorm = hud.sandstormActive;
      prev.activeBossName = bossName;
      if (hud.elapsedSec < 5) {
        showBanner(activeChapter.title, activeChapter.enemyHint, 'chapter');
      }
      return;
    }

    if (bossName && bossName !== prev.activeBossName) {
      showBanner(
        hud.activeBoss?.isFinalBoss ? 'BOSS CUỐI XUẤT HIỆN' : 'BOSS XUẤT HIỆN',
        bossName,
        'boss',
      );
    } else if (hud.sandstormActive && !prev.sandstorm) {
      showBanner('Bão Cát Ngọt', 'Hòm tiếp tế xuất hiện ×2', 'event');
    } else if (currentChapterIdx > prev.chapterIdx) {
      showBanner(activeChapter.title, activeChapter.enemyHint, 'chapter');
    }

    prev.chapterIdx = currentChapterIdx;
    prev.sandstorm = hud.sandstormActive;
    prev.activeBossName = bossName;
  }, [
    hud.mapId,
    hud.elapsedSec,
    hud.sandstormActive,
    hud.activeBoss?.name,
    hud.activeBoss?.isFinalBoss,
    currentChapterIdx,
    activeChapter.title,
    activeChapter.enemyHint,
  ]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const bossHpPct = hud.activeBoss
    ? Math.max(
        0,
        Math.min(
          100,
          (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100,
        ),
      )
    : 0;

  const liveAnnouncement =
    hud.bossWarningSec > 0
      ? `Cảnh báo Boss ${hud.bossWarningName ?? 'Boss'} sắp xuất hiện`
      : scenarioBanner
        ? `${scenarioBanner.title}: ${scenarioBanner.subtitle}`
        : hud.sandstormActive
          ? 'Bão cát ngọt đang thổi qua, hòm tiếp tế nhân đôi'
          : '';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* Persistent Screen-Reader Live Region (mounted on initial load) */}
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Slim Top Full-Width XP Bar */}
      <div className="fixed inset-x-0 top-0 z-30">
        <div
          role="progressbar"
          aria-label={`Kinh nghiệm đội cấp ${hud.teamLevel}`}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, hud.xpToNext)}
          aria-valuenow={Math.max(0, Math.round(hud.teamXp))}
          className="relative h-1.5 w-full overflow-clip bg-[#070b14]/85"
        >
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 shadow-[0_0_10px_rgba(45,212,191,0.75)] transition-[width] duration-150 motion-reduce:transition-none"
            style={{ width: `${xpPct}%` }}
          />
        </div>
      </div>

      {/* Top Zone: Utilities + Unified Match/Stage Pill + Single Priority Alert Slot */}
      <div className="safe-top-bar flex flex-col gap-1.5 pt-2.5">
        <header className="grid grid-cols-1 items-start gap-1.5 md:grid-cols-[1fr_auto_1fr]">
          {/* Top-Left Utility Buttons + Compact Squad Strip */}
          <div className="flex flex-col items-start gap-1.5 justify-self-start">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  if (e.detail > 0) e.currentTarget.blur();
                  onPause();
                }}
                aria-label="Tạm dừng"
                className={`btn-tactile-wood inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl border border-amber-400/35 px-2.5 py-1 text-[11px] font-black text-amber-100 shadow-md ${FOCUS_RING_CLASS}`}
              >
                <Pause aria-hidden="true" className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden lg:inline">Tạm dừng</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  if (e.detail > 0) e.currentTarget.blur();
                  onToggleSfx();
                }}
                aria-label="Âm thanh SFX"
                aria-pressed={sfxEnabled}
                className={`btn-tactile-wood inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-xl border border-white/20 p-1.5 text-amber-100 shadow-md ${FOCUS_RING_CLASS}`}
              >
                {sfxEnabled ? (
                  <Volume2 aria-hidden="true" className="h-3.5 w-3.5 text-cyan-300" />
                ) : (
                  <VolumeX aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                aria-pressed={autoAim}
                onClick={(e) => {
                  if (e.detail > 0) e.currentTarget.blur();
                  onToggleAutoAim();
                }}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-black shadow-md backdrop-blur-sm transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                  autoAim
                    ? 'border-emerald-400/55 bg-emerald-950/78 text-emerald-200 hover:bg-emerald-900/85'
                    : 'border-amber-400/60 bg-amber-950/78 text-amber-200 hover:bg-amber-900/85'
                }`}
              >
                <Crosshair
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 ${
                    autoAim ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                />
                <span>{autoAim ? 'Tự ngắm [Q]' : 'Thủ công [Q]'}</span>
              </button>
            </div>

            {/* Compact Squad Teammates anchored in far top-left (never blocks bottom-left or center) */}
            {hud.teammates.length > 0 && (
              <section
                aria-label="Trạng thái đồng đội"
                className="flex max-w-[calc(100dvw-11rem)] flex-row flex-wrap gap-1 sm:w-[11.25rem] sm:flex-col [@media(max-height:520px)]:flex-row"
              >
                {hud.teammates.map((mate) => {
                  const mateHpMax = Math.max(1, mate.maxHp);
                  const mateHpPct = Math.max(
                    0,
                    Math.min(100, (mate.hp / mateHpMax) * 100),
                  );
                  const revivePct = Math.round(
                    Math.max(0, Math.min(1, mate.reviveProgress)) * 100,
                  );

                  return (
                    <div
                      key={mate.id}
                      className={`min-w-[6.75rem] rounded-xl border px-2 py-1 shadow-md backdrop-blur-sm sm:w-full ${
                        mate.downed
                          ? 'border-emerald-400/75 bg-emerald-950/82'
                          : 'border-white/12 bg-[#0b111f]/70'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <AnimalAvatar animal={mate.animal} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-[10px] font-black text-white">
                              {mate.name}
                            </span>
                            {mate.downed ? (
                              <span className="shrink-0 font-mono text-[9px] font-black text-emerald-200 tabular-nums">
                                CỨU {revivePct}%
                              </span>
                            ) : (
                              <span className="hidden shrink-0 font-mono text-[9px] font-bold text-slate-300 tabular-nums sm:inline">
                                {Math.max(0, Math.ceil(mate.hp))}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 h-1 w-full overflow-clip rounded-full bg-black/55">
                            <div
                              className={`h-full rounded-full transition-[width] duration-100 motion-reduce:transition-none ${
                                mate.downed ? 'bg-emerald-300' : 'bg-emerald-400'
                              }`}
                              style={{
                                width: `${mate.downed ? revivePct : mateHpPct}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            )}
          </div>

          {/* Top-Center Unified Compact Match & Scenario Pill */}
          <div className="flex max-w-[calc(100dvw-10.5rem)] flex-wrap items-center justify-start gap-1.5 justify-self-start rounded-2xl border border-white/15 bg-[#0b111f]/78 px-2.5 py-1 text-[11px] font-black text-white shadow-lg backdrop-blur-sm md:max-w-none md:justify-center md:justify-self-center">
            <span className="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-emerald-200 tabular-nums">
              <Zap aria-hidden="true" className="h-3 w-3 text-emerald-300" />
              <span>LV.{hud.teamLevel}</span>
            </span>

            {/* Integrated Compact Chapter / Boss Progress Indicator */}
            {!isEndlessHighlight ? (
              <span
                title={`${activeChapter.title} — ${activeChapter.enemyHint}`}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black text-amber-200"
              >
                <span>Ch.{Math.min(3, currentChapterIdx + 1)}/3</span>
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  {[0, 1, 2].map((bIdx) => {
                    const slain = hud.bossesSlain > bIdx;
                    const fighting =
                      Boolean(hud.activeBoss) && hud.bossesSlain === bIdx;
                    return (
                      <span
                        key={bIdx}
                        className={`h-1.5 w-1.5 rounded-full ${
                          slain
                            ? 'bg-emerald-400'
                            : fighting
                              ? 'bg-rose-400'
                              : 'bg-white/25'
                        }`}
                      />
                    );
                  })}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-300/45 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
                <InfinityIcon aria-hidden="true" className="h-3 w-3" />
                <span>B.{hud.bossesSlain}</span>
              </span>
            )}

            <span className="inline-flex items-center gap-1 font-mono text-cyan-200 tabular-nums">
              <Clock aria-hidden="true" className="h-3 w-3 text-cyan-300" />
              <span className="sr-only">Thời gian: </span>
              <span>{formatClock(hud.elapsedSec)}</span>
            </span>

            <span className="text-white/20" aria-hidden="true">
              ·
            </span>

            <span className="inline-flex items-center gap-0.5 font-mono text-amber-200 tabular-nums">
              <Sparkles aria-hidden="true" className="h-3 w-3 text-amber-300" />
              <span className="sr-only">Điểm số: </span>
              <span>{hud.score.toLocaleString('vi-VN')}</span>
            </span>

            <span className="text-white/20" aria-hidden="true">
              ·
            </span>

            <span className="inline-flex items-center gap-0.5 font-mono text-rose-200 tabular-nums">
              <Swords aria-hidden="true" className="h-3 w-3 text-rose-300" />
              <span className="sr-only">Quái đã hạ: </span>
              <span>{hud.totalKills.toLocaleString('vi-VN')}</span>
            </span>

            {hasNextBossCountdown && (
              <>
                <span className="text-white/20" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-rose-200 tabular-nums">
                  <Skull aria-hidden="true" className="h-3 w-3 text-rose-300" />
                  <span>{formatClock(Math.ceil(hud.nextBossInSec))}</span>
                </span>
              </>
            )}
          </div>

          {/* Right Spacer keeping top-right clear below 72px for the 136x136 Canvas Minimap */}
          <div className="hidden md:block" aria-hidden="true" />
        </header>

        {/* Single Priority Alert Slot (max 1 slim strip visible at a time — never stacks into center) */}
        <div
          role="region"
          aria-label="Thông báo trận đấu"
          className="flex flex-col items-start sm:items-center sm:px-40"
        >
          {hud.bossWarningSec > 0 ? (
            <div className="max-w-[calc(100dvw-10.5rem)] animate-pulse rounded-full border border-rose-400/80 bg-rose-950/88 px-3.5 py-1 text-center text-[11px] font-black text-rose-100 shadow-lg backdrop-blur-sm motion-reduce:animate-none sm:text-xs">
              <div className="flex items-center justify-center gap-1.5">
                <AlertTriangle
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-rose-300"
                />
                <span>
                  BOSS SẮP ĐẾN: {hud.bossWarningName ?? 'Boss'} ({Math.max(1, Math.ceil(hud.bossWarningSec))}s)
                </span>
              </div>
            </div>
          ) : hud.activeBoss ? (
            <div className="w-[min(calc(100dvw-10.5rem),22rem)] rounded-xl border border-rose-500/60 bg-[#190b11]/82 px-3 py-1.5 shadow-lg backdrop-blur-sm sm:w-[min(22rem,calc(100dvw-21rem))]">
              <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                <span className="inline-flex min-w-0 items-center gap-1 text-rose-100">
                  <Skull
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-rose-400"
                  />
                  <span className="truncate">
                    {hud.activeBoss.name} (B.{hud.activeBoss.tier})
                  </span>
                  {hud.sandstormActive && (
                    <Wind
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 text-amber-300"
                    />
                  )}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-rose-200 tabular-nums">
                  {hud.activeBoss.hp.toLocaleString('vi-VN')}/
                  {hud.activeBoss.maxHp.toLocaleString('vi-VN')}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`Máu Boss ${hud.activeBoss.name}`}
                aria-valuemin={0}
                aria-valuemax={Math.max(1, hud.activeBoss.maxHp)}
                aria-valuenow={Math.max(0, hud.activeBoss.hp)}
                className="mt-1 h-2 w-full overflow-clip rounded-full border border-rose-300/25 bg-black/60"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-[width] duration-100 motion-reduce:transition-none"
                  style={{ width: `${bossHpPct}%` }}
                />
              </div>
            </div>
          ) : scenarioBanner ? (
            <div
              className={`inline-flex max-w-[calc(100dvw-10.5rem)] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-black shadow-md backdrop-blur-sm ${
                scenarioBanner.tone === 'boss'
                  ? 'border-rose-400/70 bg-rose-950/82 text-rose-100'
                  : scenarioBanner.tone === 'event'
                    ? 'border-amber-400/70 bg-amber-950/82 text-amber-100'
                    : 'border-cyan-400/55 bg-[#0b1628]/82 text-cyan-100'
              }`}
            >
              <Flag aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {scenarioBanner.title}
                {scenarioBanner.subtitle ? ` · ${scenarioBanner.subtitle}` : ''}
              </span>
            </div>
          ) : hud.sandstormActive ? (
            <div className="inline-flex max-w-[calc(100dvw-10.5rem)] items-center gap-1 rounded-full border border-amber-400/55 bg-amber-950/80 px-3 py-0.5 text-[11px] font-black text-amber-200 shadow-md backdrop-blur-sm">
              <Wind aria-hidden="true" className="h-3 w-3 text-amber-300" />
              <span>Bão cát · Hòm ×2</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Edge Dock: Slim Hero Vitals (Left) + Horizontal Icon Skill Bar (Center/Right) */}
      <div
        className={`safe-bottom-bar flex flex-wrap items-end justify-between gap-2 ${
          touchControlsActive ? 'mb-36' : ''
        }`}
      >
        {/* Slim Bottom-Left Local Player Vitals Card (~64px tall) */}
        <section
          aria-label="Trạng thái nhân vật"
          className="w-[min(16.25rem,calc(100dvw-1.5rem))] rounded-2xl border border-amber-400/35 bg-[#0b111f]/78 p-2 text-white shadow-xl backdrop-blur-sm"
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <AnimalAvatar animal={local.animal} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate font-display text-xs font-black text-amber-50">
                    {local.name}
                  </span>
                  {local.downed && (
                    <span className="shrink-0 animate-pulse rounded bg-rose-500/30 px-1 py-0.25 text-[9px] font-black text-rose-200 motion-reduce:animate-none">
                      GỤC
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[9px] font-black">
                  <span
                    title={`Vũ khí: ${localWeapon.name}`}
                    className="inline-flex items-center gap-0.5 rounded border px-1 py-0.25"
                    style={{
                      borderColor: `${localWeapon.color}55`,
                      backgroundColor: `${localWeapon.color}1a`,
                      color: localWeapon.color,
                    }}
                  >
                    <WeaponArt weaponId={local.weaponId} className="h-3 w-3 shrink-0" />
                    <span className="truncate">{localWeapon.shortName}</span>
                  </span>
                  <span
                    title={`Trang bị: ${localGear.name}`}
                    className="inline-flex items-center rounded border p-0.5"
                    style={{
                      borderColor: `${localGear.color}55`,
                      backgroundColor: `${localGear.color}1a`,
                    }}
                  >
                    <GearArt gearId={local.gearId} className="h-3 w-3 shrink-0" />
                  </span>
                </div>
              </div>
            </div>

            {local.comboCount >= 3 && (
              <span className="shrink-0 rounded-lg border border-amber-300/65 bg-gradient-to-r from-amber-400 to-orange-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-[#24130a]">
                ×{local.comboCount}
              </span>
            )}
          </div>

          {/* Slim HP & Dash Bars */}
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center gap-1.5">
              <div
                role="progressbar"
                aria-label="Máu hiện tại"
                aria-valuemin={0}
                aria-valuemax={Math.ceil(localHpMax)}
                aria-valuenow={Math.max(0, Math.ceil(local.hp))}
                className="h-2 min-w-0 flex-1 overflow-clip rounded-full border border-white/10 bg-[#070b14]"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-100 motion-reduce:transition-none ${
                    localHpPct <= 30
                      ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                      : 'bg-gradient-to-r from-emerald-500 to-green-400'
                  }`}
                  style={{ width: `${localHpPct}%` }}
                />
              </div>
              <span className="shrink-0 font-mono text-[10px] font-black text-emerald-100 tabular-nums">
                {Math.max(0, Math.ceil(local.hp))}/{Math.ceil(localHpMax)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div
                role="progressbar"
                aria-label="Hồi chiêu lướt né"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={dashReadyPct}
                className="h-1.5 min-w-0 flex-1 overflow-clip rounded-full border border-white/10 bg-[#070b14]"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-75 motion-reduce:transition-none ${
                    isDashReady
                      ? 'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.75)]'
                      : 'bg-sky-700'
                  }`}
                  style={{ width: `${dashReadyPct}%` }}
                />
              </div>
              <span
                className={`shrink-0 font-mono text-[9px] font-black tabular-nums ${
                  isDashReady ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                {isDashReady ? 'Lướt [Space]' : `${dashReadyPct}%`}
              </span>
            </div>
          </div>
        </section>

        {/* Compact Horizontal Icon Skill Dock (Bottom-Center / Right, single slim row) */}
        {acquiredSkills.length > 0 && (
          <section
            aria-label="Kỹ năng đã học"
            className="relative flex max-w-[calc(100dvw-1.5rem)] flex-col items-end gap-1.5 sm:max-w-[calc(100dvw-18.5rem)] [@media(max-height:460px)]:hidden"
          >
            {/* Optional On-Demand Skill Details Popover (collapsed by default) */}
            {skillDetailsOpen && (
              <div className="pointer-events-auto max-h-44 w-[min(22rem,calc(100dvw-1.5rem))] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#0b111f]/92 p-2.5 text-white shadow-2xl backdrop-blur-md">
                {secondarySkills.length > 0 && (
                  <div className="mb-2">
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-black uppercase text-cyan-200">
                      <Zap aria-hidden="true" className="h-3 w-3" />
                      <span>Chiêu phụ tự động ({secondarySkills.length})</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {secondarySkills.map((spec) => {
                        const lv = local.skills[spec.id] ?? 0;
                        const cd = local.secondaryCooldowns?.[spec.id];
                        const statusText =
                          !cd || cd.max <= 0
                            ? 'Đang bật'
                            : cd.remaining <= 0.05
                              ? 'Sẵn sàng'
                              : `${cd.remaining.toFixed(1)}s`;
                        return (
                          <div
                            key={spec.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px]"
                          >
                            <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-slate-100">
                              <SkillArt skillId={spec.id} className="h-4 w-4 shrink-0" />
                              <span className="truncate">{spec.name}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-black text-amber-300 tabular-nums">
                              C.{lv} · {statusText}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {passiveSkills.length > 0 && (
                  <div>
                    <div className="mb-1 text-[10px] font-black uppercase text-slate-300">
                      Nội tại ({passiveSkills.length})
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {passiveSkills.map((spec) => {
                        const lv = local.skills[spec.id] ?? 0;
                        return (
                          <div
                            key={spec.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px]"
                          >
                            <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-slate-200">
                              <SkillArt skillId={spec.id} className="h-4 w-4 shrink-0" />
                              <span className="truncate">{spec.name}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-black text-amber-300 tabular-nums">
                              C.{lv}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Slim Single-Row Icon Dock */}
            <div className="flex flex-wrap items-center justify-end gap-1 rounded-2xl border border-white/12 bg-[#0b111f]/76 px-2 py-1.5 shadow-xl backdrop-blur-sm">
              {/* Auto-Secondary Cooldown Slots */}
              {secondarySkills.map((spec) => {
                const lv = local.skills[spec.id] ?? 0;
                const cd = local.secondaryCooldowns?.[spec.id];
                const isAlwaysOn = !cd || cd.max <= 0;
                const rem = cd ? Math.max(0, cd.remaining) : 0;
                const isReady = isAlwaysOn || rem <= 0.05;
                const cdPct =
                  !isAlwaysOn && cd && cd.max > 0
                    ? Math.max(0, Math.min(100, (rem / cd.max) * 100))
                    : 0;

                return (
                  <div
                    key={spec.id}
                    title={`${spec.name} · Chiêu phụ tự động (${SKILL_RARITY_LABEL[spec.rarity]}, Cấp ${lv})`}
                    className={`relative flex h-10 w-10 flex-col items-center justify-center overflow-clip rounded-xl border bg-[#090e1a]/90 ${
                      isReady
                        ? 'border-cyan-300/80 shadow-[0_0_8px_rgba(34,211,238,0.28)]'
                        : 'border-white/20'
                    }`}
                  >
                    <SkillArt skillId={spec.id} className="h-6 w-6" />

                    {!isReady && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#050811]/78 transition-[height] duration-75 motion-reduce:transition-none"
                        style={{ height: `${cdPct}%` }}
                      />
                    )}

                    <span className="absolute right-0.5 top-0.5 rounded bg-black/80 px-0.5 font-mono text-[7px] font-black leading-tight text-amber-300">
                      {lv}
                    </span>

                    <span
                      className={`relative z-10 rounded px-0.5 font-mono text-[7px] font-black leading-none tabular-nums ${
                        isAlwaysOn
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : isReady
                            ? 'bg-cyan-500/25 text-cyan-200'
                            : 'bg-black/80 text-amber-200'
                      }`}
                    >
                      {isAlwaysOn ? 'BẬT' : isReady ? 'SẴN' : `${rem.toFixed(1)}s`}
                    </span>
                  </div>
                );
              })}

              {/* Thin Divider when both groups present */}
              {secondarySkills.length > 0 && passiveSkills.length > 0 && (
                <span
                  aria-hidden="true"
                  className="mx-0.5 h-6 w-px bg-white/15"
                />
              )}

              {/* Compact Icon-Only Passive Slots */}
              {passiveSkills.map((spec) => {
                const lv = local.skills[spec.id] ?? 0;
                const shieldCd = local.secondaryCooldowns?.[spec.id];
                const hasShieldTimer = Boolean(shieldCd && shieldCd.max > 0);
                const shieldReady =
                  hasShieldTimer && (shieldCd?.remaining ?? 0) <= 0.05;

                return (
                  <div
                    key={spec.id}
                    title={`${spec.name} · Nội tại (${SKILL_RARITY_LABEL[spec.rarity]}, Cấp ${lv})`}
                    className={`relative flex h-8 w-8 items-center justify-center rounded-lg border ${SKILL_RARITY_BORDER_CLASS[spec.rarity]}`}
                  >
                    <SkillArt skillId={spec.id} className="h-5 w-5" />
                    <span className="absolute -right-0.5 -top-0.5 rounded bg-black/85 px-1 font-mono text-[7px] font-black leading-tight text-amber-300">
                      {lv}
                    </span>
                    {hasShieldTimer && (
                      <span
                        className={`absolute -bottom-0.5 left-0.5 inline-flex items-center rounded px-0.5 font-mono text-[7px] font-black leading-none tabular-nums ${
                          shieldReady
                            ? 'bg-amber-400/90 text-[#1b1106]'
                            : 'bg-black/85 text-slate-300'
                        }`}
                      >
                        {shieldReady ? (
                          <Shield aria-hidden="true" className="h-2 w-2" />
                        ) : (
                          `${shieldCd!.remaining.toFixed(0)}s`
                        )}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Toggle Full Names Popover */}
              <button
                type="button"
                aria-expanded={skillDetailsOpen}
                aria-label={
                  skillDetailsOpen ? 'Thu gọn chi tiết kỹ năng' : 'Xem tên chi tiết kỹ năng'
                }
                onClick={(e) => {
                  if (e.detail > 0) e.currentTarget.blur();
                  setSkillDetailsOpen((open) => !open);
                }}
                className={`pointer-events-auto ml-0.5 inline-flex h-8 cursor-pointer items-center gap-0.5 rounded-lg border border-white/15 bg-white/8 px-1.5 text-[10px] font-black text-slate-200 hover:border-amber-300/60 hover:text-white ${FOCUS_RING_CLASS}`}
              >
                <span className="font-mono">{acquiredSkills.length}</span>
                {skillDetailsOpen ? (
                  <ChevronDown aria-hidden="true" className="h-3 w-3" />
                ) : (
                  <ChevronUp aria-hidden="true" className="h-3 w-3" />
                )}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
