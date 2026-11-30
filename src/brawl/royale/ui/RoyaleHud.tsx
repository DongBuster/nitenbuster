import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crown,
  Flame,
  Gamepad2,
  LogOut,
  Radio,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { AnimalAvatar } from '../../../components/AnimalAvatar';
import { RoyaleWeaponArt } from './RoyaleWeaponArt';
import type { RoyaleTouchAction } from '../render/RoyaleCanvas';
import {
  ROYALE_COMBOS,
  ROYALE_DASH_CD,
  ROYALE_MAX_LEVEL,
  ROYALE_SKILLS,
  ROYALE_WEAPONS,
  getXpForNextLevel,
} from '../sim/catalog';
import { computeDerivedStats } from '../sim/skills';
import type {
  RoyaleHudSnapshot,
  RoyaleSkillId,
} from '../sim/types';

export interface RoyaleHudProps {
  hud: RoyaleHudSnapshot | null;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onPickSkill: (skillId: RoyaleSkillId) => void;
  onVirtualMove: (x: number, y: number) => void;
  onVirtualAction: (action: RoyaleTouchAction, pressed: boolean) => void;
  onTriggerAction: (action: RoyaleTouchAction) => void;
  sfxEnabled?: boolean;
  onToggleSfx?: () => void;
  onExit?: () => void;
  exitLabel?: string;
  isOnline?: boolean;
  roomCode?: string;
  transportMode?: 'p2p' | 'hybrid' | 'relay';
  countdownSec?: number;
}

const OFFER_DURATION_SEC = 10;
const JOYSTICK_PAD_SIZE = 116;
const JOYSTICK_MAX_RADIUS = 36;

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCdSeconds(sec: number): string {
  if (sec <= 0) return '';
  return sec >= 1 ? `${sec.toFixed(1)}s` : `${sec.toFixed(1)}`;
}

function detectTouchOrNarrow(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(max-width: 767px)').matches
  );
}

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [thumb, setThumb] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<boolean>(false);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > JOYSTICK_MAX_RADIUS) {
        dx = (dx / dist) * JOYSTICK_MAX_RADIUS;
        dy = (dy / dist) * JOYSTICK_MAX_RADIUS;
      }
      setThumb({ x: dx, y: dy });
      onMove(dx / JOYSTICK_MAX_RADIUS, dy / JOYSTICK_MAX_RADIUS);
    },
    [onMove],
  );

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    setDragging(false);
    setThumb({ x: 0, y: 0 });
    onMove(0, 0);
  }, [onMove]);

  useEffect(() => {
    return () => {
      onMove(0, 0);
    };
  }, [onMove]);

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Cần điều khiển di chuyển ảo"
      onPointerDown={(e) => {
        if (activePointerIdRef.current !== null) return;
        activePointerIdRef.current = e.pointerId;
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        updateFromClientPoint(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      style={{ width: JOYSTICK_PAD_SIZE, height: JOYSTICK_PAD_SIZE }}
      className={`pointer-events-auto relative flex touch-none select-none items-center justify-center rounded-full border-2 backdrop-blur-md transition-colors ${
        dragging
          ? 'border-cyan-300/75 bg-slate-950/65 shadow-[0_0_24px_rgba(34,211,238,0.3)]'
          : 'border-white/25 bg-slate-950/45'
      }`}
    >
      {/* Directional ticks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-white/15"
      />
      <div
        aria-hidden="true"
        style={{
          transform: `translate3d(${thumb.x}px, ${thumb.y}px, 0)`,
        }}
        className={`pointer-events-none h-11 w-11 rounded-full border-2 shadow-lg transition-transform duration-75 ${
          dragging
            ? 'border-white bg-cyan-400/90'
            : 'border-white/60 bg-slate-200/35'
        }`}
      />
    </div>
  );
}

export function RoyaleHud({
  hud,
  minimapCanvasRef,
  onPickSkill,
  onVirtualMove,
  onVirtualAction,
  onTriggerAction,
  sfxEnabled = true,
  onToggleSfx,
  onExit,
  exitLabel = 'Thoát trận',
  isOnline = false,
  roomCode,
  transportMode,
  countdownSec = 0,
}: RoyaleHudProps) {
  const [autoTouchUi, setAutoTouchUi] = useState<boolean>(() =>
    detectTouchOrNarrow(),
  );
  const [manualTouchOverride, setManualTouchOverride] = useState<boolean | null>(
    null,
  );
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const narrowMq = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      setAutoTouchUi(coarseMq.matches || narrowMq.matches);
    };
    sync();
    coarseMq.addEventListener('change', sync);
    narrowMq.addEventListener('change', sync);
    return () => {
      coarseMq.removeEventListener('change', sync);
      narrowMq.removeEventListener('change', sync);
    };
  }, []);

  // Progressive roving-tabindex fallback ONLY when browser lacks native focusgroup
  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    if (typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype) {
      return;
    }

    const getButtons = (): HTMLButtonElement[] =>
      Array.from(toolbar.querySelectorAll<HTMLButtonElement>('button'));

    const initButtons = getButtons();
    initButtons.forEach((btn, idx) => {
      btn.tabIndex = idx === 0 ? 0 : -1;
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      const buttons = getButtons();
      if (buttons.length === 0) return;
      const currentIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (currentIdx === -1) return;

      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') {
        nextIdx = (currentIdx + 1) % buttons.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (currentIdx - 1 + buttons.length) % buttons.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = buttons.length - 1;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        buttons.forEach((btn, idx) => {
          btn.tabIndex = idx === nextIdx ? 0 : -1;
        });
        buttons[nextIdx]?.focus();
      }
    };

    toolbar.addEventListener('keydown', handleKeyDown);
    return () => {
      toolbar.removeEventListener('keydown', handleKeyDown);
    };
  }, [hud?.localFighter?.alive]);

  const showTouchControls =
    manualTouchOverride !== null ? manualTouchOverride : autoTouchUi;

  const localFighter = hud?.localFighter ?? null;
  const playerAlive = localFighter?.alive ?? true;
  const weapon = localFighter
    ? ROYALE_WEAPONS[localFighter.weaponId]
    : ROYALE_WEAPONS.frostblade;
  const derivedStats = localFighter ? computeDerivedStats(localFighter) : null;

  const playerInStorm = Boolean(
    hud &&
      localFighter &&
      localFighter.alive &&
      Math.hypot(
        localFighter.x - hud.storm.centerX,
        localFighter.y - hud.storm.centerY,
      ) > hud.storm.safeRadius,
  );

  const pendingOffers =
    localFighter && localFighter.alive ? localFighter.pendingOffers : [];
  const offerSecondsLeft =
    hud && localFighter?.offerExpiresAt !== null && localFighter?.offerExpiresAt !== undefined
      ? Math.max(0, Math.min(OFFER_DURATION_SEC, localFighter.offerExpiresAt - hud.elapsedSec))
      : OFFER_DURATION_SEC;

  const hpPct =
    localFighter && localFighter.maxHp > 0
      ? Math.max(0, Math.min(100, (localFighter.hp / localFighter.maxHp) * 100))
      : 100;
  const shieldPct =
    localFighter && localFighter.maxHp > 0
      ? Math.max(0, Math.min(100, (localFighter.shield / localFighter.maxHp) * 100))
      : 0;
  const xpNeeded = localFighter ? getXpForNextLevel(localFighter.level) : 80;
  const xpPct =
    localFighter && localFighter.level >= ROYALE_MAX_LEVEL
      ? 100
      : localFighter && xpNeeded > 0
        ? Math.max(0, Math.min(100, (localFighter.xp / xpNeeded) * 100))
        : 0;

  // Compute max cooldowns for radial/vertical sweep visualization
  const maxSkill1Cd = derivedStats
    ? Math.max(0.5, weapon.skill1.cooldownSec * derivedStats.skill1CooldownMult)
    : weapon.skill1.cooldownSec;
  const maxSkill2Cd = derivedStats
    ? Math.max(0.5, weapon.skill2.cooldownSec * derivedStats.skill2CooldownMult)
    : weapon.skill2.cooldownSec;
  const maxDashCd = derivedStats
    ? Math.max(0.5, ROYALE_DASH_CD * derivedStats.dashCooldownMult)
    : ROYALE_DASH_CD;

  const cdSkill1 = localFighter?.cooldowns.skill1 ?? 0;
  const cdSkill2 = localFighter?.cooldowns.skill2 ?? 0;
  const cdDash = localFighter?.cooldowns.dash ?? 0;
  const dashSilenced = Boolean(
    hud && localFighter && hud.elapsedSec < localFighter.silenceDashUntil,
  );
  const overdriveEnergy = Math.max(
    0,
    Math.min(100, Math.round(localFighter?.overdriveEnergy ?? 0)),
  );
  const hasAnyCombo = (localFighter?.combos.length ?? 0) > 0;
  const overdriveReady =
    playerAlive &&
    hasAnyCombo &&
    overdriveEnergy >= 100 &&
    (localFighter?.cooldowns.overdrive ?? 0) <= 0;

  const activeSkillsList = localFighter
    ? (Object.entries(localFighter.skills) as Array<[RoyaleSkillId, number]>).filter(
        ([, lv]) => typeof lv === 'number' && lv > 0,
      )
    : [];

  // Banner resolution (explicit world banner takes precedence, else 01:20 warning)
  const banner = hud?.alertBanner
    ? hud.alertBanner
    : hud && hud.mostWantedWarningSecLeft !== null && hud.mostWantedWarningSecLeft > 0
      ? {
          tone: 'warning' as const,
          text: `⚠️ Sắp lộ diện Kẻ Mạnh Nhất sau ${hud.mostWantedWarningSecLeft}s...`,
        }
      : null;

  const bannerToneClasses: Record<'warning' | 'danger' | 'combo' | 'info', string> = {
    warning:
      'border-amber-400/70 bg-amber-950/85 text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.35)]',
    danger:
      'border-rose-400/80 bg-rose-950/90 text-rose-100 shadow-[0_0_28px_rgba(244,63,94,0.45)] animate-pulse',
    combo:
      'border-fuchsia-400/80 bg-gradient-to-r from-violet-950/90 via-fuchsia-950/90 to-amber-950/90 text-amber-100 shadow-[0_0_28px_rgba(217,70,239,0.45)]',
    info: 'border-cyan-400/60 bg-slate-950/85 text-cyan-100 shadow-lg',
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ── TOP ROW (LEFT MINIMAP · CENTER CLOCK/BANNER · RIGHT TOP CP & KILL FEED) ── */}
      <div className="flex items-start justify-between gap-2 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))]">
        {/* TOP-LEFT: Minimap + Alive/Kills + Utility Buttons */}
        <div className="flex flex-col gap-2">
          <div className="pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-cyan-400/35 bg-[#091321]/85 p-1.5 shadow-xl backdrop-blur-md">
            <canvas
              ref={minimapCanvasRef}
              width={148}
              height={148}
              aria-label="Bản đồ thu nhỏ đấu trường"
              className="block h-[116px] w-[116px] rounded-xl bg-[#0B1626] sm:h-[148px] sm:w-[148px]"
            />
            <div className="mt-1 flex items-center justify-between px-1 text-[10px] font-bold text-slate-300">
              <span title="Kẻ Mạnh Nhất đang bị truy nã">👑 Truy Nã</span>
              <span title="Rương tiếp tế XP & Hồi máu">◆ Rương</span>
            </div>
          </div>

          {/* Alive + Kill Counters */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#091321]/85 px-2.5 py-1 text-xs font-black text-white shadow backdrop-blur-md">
              <Users className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>
                Còn sống: {hud?.aliveCount ?? 0}/{hud?.totalFighters ?? 10}
              </span>
            </div>
            <div className="inline-flex items-center gap-1 rounded-xl border border-rose-400/30 bg-[#091321]/85 px-2.5 py-1 text-xs font-black text-rose-200 shadow backdrop-blur-md">
              <Skull className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              <span>Kill: {localFighter?.kills ?? 0}</span>
            </div>
          </div>

          {/* Quick Utility Buttons + Online Chip */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {onToggleSfx && (
              <button
                type="button"
                aria-label={sfxEnabled ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}
                aria-pressed={sfxEnabled}
                onClick={onToggleSfx}
                className="touch-target inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#091321]/85 text-slate-200 shadow backdrop-blur-md transition hover:border-amber-300/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                {sfxEnabled ? (
                  <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              aria-label={
                showTouchControls
                  ? 'Ẩn cần điều khiển cảm ứng'
                  : 'Hiện cần điều khiển cảm ứng'
              }
              aria-pressed={showTouchControls}
              onClick={() => setManualTouchOverride((prev) => !(prev ?? autoTouchUi))}
              className={`touch-target inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                showTouchControls
                  ? 'border-cyan-400/60 bg-cyan-950/85 text-cyan-200'
                  : 'border-white/15 bg-[#091321]/85 text-slate-300 hover:border-white/35'
              }`}
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
            </button>

            {onExit && (
              <button
                type="button"
                aria-label={exitLabel}
                onClick={onExit}
                className="touch-target inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-950/75 px-2.5 text-[11px] font-black text-rose-100 shadow backdrop-blur-md transition hover:bg-rose-900/85 focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{exitLabel}</span>
              </button>
            )}

            {isOnline && roomCode && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/30 bg-[#091321]/85 px-2.5 py-1.5 text-[10px] font-black text-cyan-200 backdrop-blur-md">
                <Radio className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                <span>#{roomCode}</span>
                {transportMode && (
                  <span className="rounded bg-emerald-500/20 px-1 text-[9px] uppercase text-emerald-200">
                    {transportMode}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* TOP-CENTER: Match Clock, Storm Pill & Dynamic Alert Banner */}
        <div className="flex max-w-[44vw] flex-col items-center gap-1.5 sm:max-w-md">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-[#091321]/85 px-3.5 py-1.5 shadow-xl backdrop-blur-md">
            <span className="font-mono text-base font-black tracking-wider text-white sm:text-lg">
              {formatClock(hud?.elapsedSec ?? 0)}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-black transition ${
                playerInStorm
                  ? 'animate-pulse border-rose-400 bg-rose-600/85 text-white shadow-[0_0_16px_rgba(244,63,94,0.6)]'
                  : 'border-cyan-400/35 bg-cyan-950/80 text-cyan-200'
              }`}
            >
              {playerInStorm && (
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{hud?.storm.phaseLabel ?? 'Giai Đoạn Farm Sớm'}</span>
            </span>
          </div>

          {playerInStorm && hud && (
            <div className="rounded-full border border-rose-400/80 bg-rose-950/90 px-3 py-0.5 text-[11px] font-black text-rose-100 shadow-lg">
              ❄️ Ngoài Vòng An Toàn! -{Math.round(hud.storm.damagePerSec)} HP/s
            </div>
          )}

          {banner && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-2xl border px-4 py-1.5 text-center text-xs font-black tracking-wide backdrop-blur-md sm:text-sm ${bannerToneClasses[banner.tone]}`}
            >
              {banner.text}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Live Top 3 Combat Power Leaderboard + 3-Line Kill Feed */}
        <div className="flex w-[164px] flex-col items-end gap-2 sm:w-[228px]">
          <div className="w-full rounded-2xl border border-amber-400/30 bg-[#091321]/85 p-2 shadow-xl backdrop-blur-md">
            <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
              <span>Top Lực Chiến</span>
              <span>⚡ CP</span>
            </div>
            <div className="space-y-1">
              {(hud?.topCp ?? []).map((entry, idx) => {
                const isMe = entry.id === localFighter?.id;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-1.5 rounded-xl px-2 py-1 text-[11px] ${
                      entry.isMostWanted
                        ? 'border border-rose-400/50 bg-rose-950/60 text-amber-100'
                        : isMe
                          ? 'border border-amber-400/45 bg-amber-400/15 text-amber-100'
                          : 'bg-white/5 text-slate-200'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="w-3.5 shrink-0 font-mono text-[10px] font-black text-amber-300">
                        {entry.isMostWanted ? (
                          <Crown
                            className="h-3.5 w-3.5 text-amber-300"
                            aria-hidden="true"
                          />
                        ) : (
                          `#${idx + 1}`
                        )}
                      </span>
                      <AnimalAvatar animal={entry.animal} size="xs" />
                      <span className="truncate font-bold">{entry.name}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-black">
                      <span className="text-amber-300">⚡{entry.cp}</span>
                      <span className="hidden text-rose-300 sm:inline">
                        {entry.kills}K
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compact 3-line Kill Feed */}
          {hud && hud.killFeed.length > 0 && (
            <div className="flex w-full flex-col gap-1" aria-live="polite">
              {hud.killFeed.slice(0, 3).map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-end gap-1 rounded-xl border px-2.5 py-1 text-[10px] font-bold shadow backdrop-blur-md ${
                    entry.wasMostWanted
                      ? 'border-amber-400/65 bg-amber-950/85 text-amber-100'
                      : 'border-white/10 bg-[#091321]/80 text-slate-200'
                  }`}
                >
                  <span className="truncate max-w-[74px] font-black text-sky-200">
                    {entry.killerName}
                  </span>
                  <Swords className="h-3 w-3 shrink-0 text-rose-400" aria-hidden="true" />
                  {entry.wasMostWanted && (
                    <Crown
                      className="h-3 w-3 shrink-0 text-amber-300"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate max-w-[74px] text-rose-200">
                    {entry.victimName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── CENTER COUNTDOWN OVERLAY (non-blocking) ── */}
      {hud?.phase === 'countdown' && (
        <div className="pointer-events-none flex items-center justify-center">
          <div className="rounded-3xl border-2 border-amber-400/60 bg-[#091321]/85 px-8 py-4 text-center shadow-2xl backdrop-blur-md">
            <div className="text-xs font-black uppercase tracking-widest text-cyan-300">
              Chuẩn bị vào Đấu Trường
            </div>
            <div className="mt-1 font-display text-4xl font-black text-amber-300">
              {countdownSec > 0 ? Math.ceil(countdownSec) : 'CHIẾN!'}
            </div>
          </div>
        </div>
      )}

      {/* ── BOTTOM SECTION: LEVEL-UP DRAFT + TOUCH JOYSTICK + SKILL TOOLBAR ── */}
      <div className="flex w-full flex-col items-center gap-2 pr-[max(0.75rem,env(safe-area-inset-right,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))]">
        {/* Bottom-Center Stack (Draft + Combos + Spectator) */}
        <div className="flex w-full max-w-2xl flex-col items-center gap-2">
          {/* 1. NON-BLOCKING LEVEL-UP DRAFT BAR */}
          {playerAlive && pendingOffers.length > 0 && (
            <section
              aria-label="Chọn kỹ năng lên cấp"
              className="pointer-events-auto w-full rounded-2xl border-2 border-amber-400/65 bg-[#0a1525]/92 p-2.5 shadow-[0_0_32px_rgba(251,191,36,0.28)] backdrop-blur-md"
            >
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 text-xs font-black tracking-wide text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>LÊN CẤP! CHỌN KỸ NĂNG (PHÍM 1 / 2 / 3)</span>
                </div>
                <span className="font-mono text-xs font-black text-amber-200">
                  {Math.ceil(offerSecondsLeft)}s
                </span>
              </div>

              {/* 10s smooth countdown bar */}
              <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 transition-[width] duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (offerSecondsLeft / OFFER_DURATION_SEC) * 100))}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {pendingOffers.slice(0, 3).map((offer, idx) => {
                  const spec = ROYALE_SKILLS[offer.skillId];
                  const combo = offer.completesComboId
                    ? ROYALE_COMBOS[offer.completesComboId]
                    : null;
                  return (
                    <button
                      key={offer.skillId}
                      type="button"
                      onClick={() => onPickSkill(offer.skillId)}
                      className={`group flex min-h-[44px] cursor-pointer flex-col justify-between rounded-xl border-2 p-2.5 text-left transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-amber-300 ${
                        combo
                          ? 'border-fuchsia-400 bg-gradient-to-br from-violet-950/90 via-fuchsia-950/80 to-amber-950/80 shadow-[0_0_20px_rgba(232,121,249,0.4)] hover:brightness-110'
                          : 'border-sky-400/35 bg-[#102035]/95 hover:border-amber-300/75 hover:bg-[#162b46]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <kbd className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-400 font-mono text-[11px] font-black text-[#1B110B]">
                              {idx + 1}
                            </kbd>
                            <span className="text-base leading-none" aria-hidden="true">
                              {spec.icon}
                            </span>
                            <span className="truncate text-xs font-black text-white">
                              {spec.name}
                            </span>
                          </div>
                          <span className="shrink-0 rounded-md bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-cyan-200">
                            Lv.{offer.nextLevel}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-200">
                          {spec.description}
                        </p>
                      </div>

                      {combo && (
                        <div className="mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-300/60 bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                          <Zap className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                          <span className="truncate">
                            ⚡ HỢP KÍCH COMBO: {combo.name}!
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. ACTIVE COMBOS & PASSIVES STRIP */}
          {localFighter &&
            playerAlive &&
            (localFighter.combos.length > 0 || activeSkillsList.length > 0) && (
              <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
                {localFighter.combos.map((comboId) => {
                  const combo = ROYALE_COMBOS[comboId];
                  return (
                    <span
                      key={comboId}
                      title={`${combo.name}: ${combo.description}`}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-gradient-to-r from-violet-900/90 to-amber-900/85 px-2.5 py-0.5 text-[10px] font-black text-amber-200 shadow-[0_0_12px_rgba(250,204,21,0.3)]"
                    >
                      <span aria-hidden="true">{combo.icon}</span>
                      <span>{combo.name}</span>
                    </span>
                  );
                })}

                {activeSkillsList.map(([skillId, lv]) => {
                  const spec = ROYALE_SKILLS[skillId];
                  return (
                    <span
                      key={skillId}
                      title={`${spec.name} (Lv.${lv}): ${spec.description}`}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0a1525]/85 px-2 py-0.5 text-[10px] font-bold text-slate-200 backdrop-blur-sm"
                    >
                      <span aria-hidden="true">{spec.icon}</span>
                      <span className="font-mono text-cyan-300">Lv.{lv}</span>
                    </span>
                  );
                })}
              </div>
            )}

          {/* 3. SPECTATOR BAR (IF ELIMINATED WHILE MATCH CONTINUES) */}
          {localFighter && !playerAlive && hud?.phase === 'fighting' && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-rose-400/45 bg-[#091321]/90 px-4 py-2.5 text-sm font-black text-white shadow-2xl backdrop-blur-md">
              <span className="text-rose-200">
                Đang theo dõi trận đấu — Hạng #
                {localFighter.placement ?? (hud.aliveCount + 1)}
              </span>
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="btn-tactile-wood touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-400/40 px-3.5 py-1.5 text-xs font-black text-rose-100"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{exitLabel}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 4. BOTTOM CONTROL ROW: LEFT TOUCH JOYSTICK + RIGHT/CENTER PLAYER STATUS & 5-SLOT SKILL TOOLBAR */}
        {(() => {
          const isTouchRow =
            showTouchControls && playerAlive && hud?.phase !== 'matchOver';
          const btnSizeClass = isTouchRow
            ? 'min-h-[46px] min-w-[46px] sm:min-h-[52px] sm:min-w-[52px]'
            : 'min-h-[52px] min-w-[52px] sm:min-h-[56px] sm:min-w-[56px]';
          const overdriveSizeClass = isTouchRow
            ? 'min-h-[46px] min-w-[50px] sm:min-h-[52px] sm:min-w-[56px]'
            : 'min-h-[52px] min-w-[56px] sm:min-h-[56px] sm:min-w-[60px]';

          const statusAndSkillsCard =
            localFighter && playerAlive ? (
              <div
                className={`pointer-events-auto flex w-full flex-col items-stretch justify-between rounded-2xl border border-white/15 bg-[#091321]/88 shadow-2xl backdrop-blur-md ${
                  isTouchRow
                    ? 'min-w-0 flex-1 max-w-[min(100%,26rem)] gap-2 p-2 sm:p-2.5'
                    : 'max-w-2xl gap-2.5 p-2.5 sm:flex-row sm:items-center'
                }`}
              >
                {/* Left: Avatar + Level/CP + HP/Shield + XP Bars */}
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="relative shrink-0">
                    <AnimalAvatar
                      animal={localFighter.animal}
                      size="sm"
                      className={
                        localFighter.isMostWanted
                          ? 'ring-2 ring-amber-400 shadow-[0_0_14px_rgba(250,204,21,0.65)]'
                          : ''
                      }
                    />
                    {localFighter.isMostWanted && (
                      <Crown
                        className="absolute -top-2.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 text-amber-300 drop-shadow"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-black">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-cyan-500/25 px-1.5 py-0.5 font-mono text-cyan-200">
                          Lv.{localFighter.level}
                        </span>
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-amber-300">
                          ⚡{localFighter.cp}
                        </span>
                        <span
                          className="hidden truncate text-[10px] font-extrabold sm:inline"
                          style={{ color: weapon.accentColor }}
                        >
                          {weapon.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-white">
                        {Math.ceil(localFighter.hp)}/{Math.round(localFighter.maxHp)}
                        {localFighter.shield > 0 && (
                          <span className="ml-1 text-cyan-300">
                            +{Math.round(localFighter.shield)}
                          </span>
                        )}
                      </span>
                    </div>

                    {/* HP + Cyan Shield Overlay Bar */}
                    <div
                      role="progressbar"
                      aria-label="Máu và Giáp"
                      aria-valuemin={0}
                      aria-valuemax={Math.round(localFighter.maxHp)}
                      aria-valuenow={Math.ceil(localFighter.hp)}
                      className="relative mt-1 h-3 w-full overflow-hidden rounded-full bg-slate-800/95 ring-1 ring-white/10"
                    >
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          hpPct <= 30
                            ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                            : 'bg-gradient-to-r from-emerald-500 to-lime-400'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                      {shieldPct > 0 && (
                        <div
                          className="absolute inset-y-0 left-0 bg-cyan-300/65 shadow-[0_0_10px_rgba(34,211,238,0.8)] transition-[width] duration-100"
                          style={{ width: `${shieldPct}%` }}
                        />
                      )}
                    </div>

                    {/* XP Bar */}
                    <div className="mt-1 flex items-center gap-1.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400 transition-[width] duration-150"
                          style={{ width: `${xpPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[9px] font-bold text-sky-300">
                        {localFighter.level >= ROYALE_MAX_LEVEL
                          ? 'MAX'
                          : `${Math.round(localFighter.xp)}/${xpNeeded} XP`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: 5-Slot Interactive Skill Toolbar */}
                <div
                  ref={toolbarRef}
                  role="toolbar"
                  aria-label="Thanh kỹ năng chiến đấu"
                  {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
                  className={
                    isTouchRow
                      ? 'flex flex-wrap items-center justify-end gap-1.5'
                      : 'flex items-center justify-center gap-1.5 sm:justify-end'
                  }
                >
                  {/* Slot 1: Basic Attack [Left-Click] */}
                  <button
                    type="button"
                    aria-label={`Đánh thường: ${weapon.basic.name} (Click Chuột trái lên địch)`}
                    aria-disabled={!playerAlive ? 'true' : undefined}
                    onPointerDown={(e) => {
                      if (!playerAlive) return;
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      onVirtualAction('basicAttack', true);
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                      onVirtualAction('basicAttack', false);
                    }}
                    onPointerCancel={() => onVirtualAction('basicAttack', false)}
                    onClick={(e) => {
                      if (!playerAlive) return;
                      if (e.detail === 0) onTriggerAction('basicAttack');
                    }}
                    style={{
                      borderColor: weapon.accentColor,
                    }}
                    className={`relative flex ${btnSizeClass} touch-none cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 bg-[#112238] px-1.5 text-white shadow-md transition active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-300`}
                  >
                    <RoyaleWeaponArt
                      weaponId={weapon.id}
                      className="h-7 w-7"
                    />
                    <span className="-mt-0.5 text-[9px] font-black leading-none text-slate-200">
                      Đánh
                    </span>
                    <kbd className="absolute top-0.5 left-1 font-mono text-[7px] font-black text-amber-200/90">
                      LMB
                    </kbd>
                  </button>

                  {/* Slot 2: Skill 1 [Q] */}
                  {(() => {
                    const disabled = !playerAlive || cdSkill1 > 0.05;
                    const cdRatio = Math.min(1, cdSkill1 / maxSkill1Cd);
                    return (
                      <button
                        type="button"
                        aria-label={`Chiêu 1: ${weapon.skill1.name} (Phím Q)`}
                        aria-disabled={disabled ? 'true' : undefined}
                        onPointerDown={(e) => {
                          if (disabled) return;
                          e.preventDefault();
                          onTriggerAction('skill1');
                        }}
                        onClick={(e) => {
                          if (disabled) return;
                          if (e.detail === 0) onTriggerAction('skill1');
                        }}
                        className={`relative flex ${btnSizeClass} touch-none flex-col items-center justify-center overflow-hidden rounded-xl border-2 px-1.5 shadow-md transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          disabled
                            ? 'cursor-not-allowed border-slate-600/60 bg-slate-900/90 text-slate-400'
                            : 'cursor-pointer border-sky-400/80 bg-sky-950/85 text-white active:scale-95 hover:brightness-110'
                        }`}
                      >
                        {cdSkill1 > 0.05 && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
                            style={{ height: `${cdRatio * 100}%` }}
                          />
                        )}
                        <Flame className="relative z-10 h-4 w-4 text-sky-300" aria-hidden="true" />
                        <span className="relative z-10 mt-0.5 text-[9px] font-black leading-none">
                          {cdSkill1 > 0.05 ? formatCdSeconds(cdSkill1) : 'Chiêu 1'}
                        </span>
                        <kbd className="absolute top-0.5 left-1 z-10 font-mono text-[8px] font-black text-sky-200">
                          Q
                        </kbd>
                      </button>
                    );
                  })()}

                  {/* Slot 3: Skill 2 [W] */}
                  {(() => {
                    const disabled = !playerAlive || cdSkill2 > 0.05;
                    const cdRatio = Math.min(1, cdSkill2 / maxSkill2Cd);
                    return (
                      <button
                        type="button"
                        aria-label={`Chiêu 2: ${weapon.skill2.name} (Phím W)`}
                        aria-disabled={disabled ? 'true' : undefined}
                        onPointerDown={(e) => {
                          if (disabled) return;
                          e.preventDefault();
                          onTriggerAction('skill2');
                        }}
                        onClick={(e) => {
                          if (disabled) return;
                          if (e.detail === 0) onTriggerAction('skill2');
                        }}
                        className={`relative flex ${btnSizeClass} touch-none flex-col items-center justify-center overflow-hidden rounded-xl border-2 px-1.5 shadow-md transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          disabled
                            ? 'cursor-not-allowed border-slate-600/60 bg-slate-900/90 text-slate-400'
                            : 'cursor-pointer border-violet-400/80 bg-violet-950/85 text-white active:scale-95 hover:brightness-110'
                        }`}
                      >
                        {cdSkill2 > 0.05 && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
                            style={{ height: `${cdRatio * 100}%` }}
                          />
                        )}
                        <Sparkles
                          className="relative z-10 h-4 w-4 text-violet-300"
                          aria-hidden="true"
                        />
                        <span className="relative z-10 mt-0.5 text-[9px] font-black leading-none">
                          {cdSkill2 > 0.05 ? formatCdSeconds(cdSkill2) : 'Chiêu 2'}
                        </span>
                        <kbd className="absolute top-0.5 left-1 z-10 font-mono text-[8px] font-black text-violet-200">
                          W
                        </kbd>
                      </button>
                    );
                  })()}

                  {/* Slot 4: Dash [E / F] */}
                  {(() => {
                    const disabled = !playerAlive || cdDash > 0.05 || dashSilenced;
                    const cdRatio = Math.min(1, cdDash / maxDashCd);
                    return (
                      <button
                        type="button"
                        aria-label="Lướt né đòn theo hướng chuột (Phím E hoặc F)"
                        aria-disabled={disabled ? 'true' : undefined}
                        onPointerDown={(e) => {
                          if (disabled) return;
                          e.preventDefault();
                          onTriggerAction('dash');
                        }}
                        onClick={(e) => {
                          if (disabled) return;
                          if (e.detail === 0) onTriggerAction('dash');
                        }}
                        className={`relative flex ${btnSizeClass} touch-none flex-col items-center justify-center overflow-hidden rounded-xl border-2 px-1.5 shadow-md transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          disabled
                            ? 'cursor-not-allowed border-slate-600/60 bg-slate-900/90 text-slate-400'
                            : 'cursor-pointer border-emerald-400/75 bg-emerald-950/80 text-white active:scale-95 hover:brightness-110'
                        }`}
                      >
                        {cdDash > 0.05 && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
                            style={{ height: `${cdRatio * 100}%` }}
                          />
                        )}
                        {dashSilenced ? (
                          <Shield
                            className="relative z-10 h-4 w-4 text-rose-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <Wind
                            className="relative z-10 h-4 w-4 text-emerald-300"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10 mt-0.5 text-[9px] font-black leading-none">
                          {dashSilenced
                            ? 'Khóa'
                            : cdDash > 0.05
                              ? formatCdSeconds(cdDash)
                              : 'Lướt'}
                        </span>
                        <kbd className="absolute top-0.5 left-1 z-10 font-mono text-[8px] font-black text-emerald-200">
                          E
                        </kbd>
                      </button>
                    );
                  })()}

                  {/* Slot 5: Overdrive [R] */}
                  <button
                    type="button"
                    aria-label={
                      !hasAnyCombo
                        ? 'Tuyệt Kỹ Hợp Kích (Chưa mở khóa Combo)'
                        : overdriveReady
                          ? 'Kích hoạt Tuyệt Kỹ Hợp Kích (Phím R)'
                          : `Tuyệt Kỹ Hợp Kích đang nạp ${overdriveEnergy}%`
                    }
                    aria-disabled={!overdriveReady ? 'true' : undefined}
                    onPointerDown={(e) => {
                      if (!overdriveReady) return;
                      e.preventDefault();
                      onTriggerAction('overdrive');
                    }}
                    onClick={(e) => {
                      if (!overdriveReady) return;
                      if (e.detail === 0) onTriggerAction('overdrive');
                    }}
                    className={`relative flex ${overdriveSizeClass} touch-none flex-col items-center justify-center overflow-hidden rounded-xl border-2 px-1.5 shadow-md transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      !hasAnyCombo
                        ? 'cursor-not-allowed border-slate-700 bg-slate-950/90 text-slate-500'
                        : overdriveReady
                          ? 'animate-pulse cursor-pointer border-amber-300 bg-gradient-to-br from-fuchsia-600 via-violet-600 to-amber-500 text-white shadow-[0_0_24px_rgba(250,204,21,0.65)] active:scale-95'
                          : 'cursor-not-allowed border-fuchsia-500/45 bg-[#19112b] text-fuchsia-200'
                    }`}
                  >
                    {/* Energy fill backdrop */}
                    {hasAnyCombo && !overdriveReady && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-fuchsia-600/55 to-amber-400/45 transition-[height] duration-150"
                        style={{ height: `${overdriveEnergy}%` }}
                      />
                    )}
                    <Zap
                      className={`relative z-10 h-4 w-4 ${
                        overdriveReady
                          ? 'text-yellow-200'
                          : hasAnyCombo
                            ? 'text-fuchsia-300'
                            : 'text-slate-600'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="relative z-10 mt-0.5 font-mono text-[9px] font-black leading-none">
                      {!hasAnyCombo
                        ? 'Khóa'
                        : overdriveReady
                          ? 'HỢP KÍCH'
                          : `${overdriveEnergy}%`}
                    </span>
                    <kbd className="absolute top-0.5 left-1 z-10 font-mono text-[8px] font-black text-amber-200">
                      R
                    </kbd>
                  </button>
                </div>
              </div>
            ) : null;

          if (isTouchRow) {
            return (
              <div className="flex w-full items-end justify-between gap-2">
                <div className="shrink-0">
                  <VirtualJoystick onMove={onVirtualMove} />
                </div>
                {statusAndSkillsCard}
              </div>
            );
          }

          return statusAndSkillsCard;
        })()}
      </div>
    </div>
  );
}
