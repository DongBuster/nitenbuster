import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { playSfx, type SfxType } from '../../../audio/soundEngine';
import {
  ROYALE_SNAPSHOT_INTERVAL_MS,
  type RoyaleClientViewState,
} from '../online/protocol';
import type {
  RoyalePendingSkillPick,
  RoyaleRemoteInputsBatch,
} from '../online/useRoyaleRoom';
import { BUSH_PROXIMITY_REVEAL_RADIUS } from '../sim/botBrain';
import { getWeaponSpec } from '../sim/catalog';
import {
  applyPlayerSkillPick,
  buildHudSnapshot,
  buildMatchResult,
  createRoyaleWorld,
  stepRoyaleWorld,
} from '../sim/engine';
import { ROYALE_CENTER, ROYALE_WORLD_SIZE } from '../sim/mapLayout';
import { computeDerivedStats } from '../sim/skills';
import type {
  RoyaleDifficulty,
  RoyaleFighterConfig,
  RoyaleFighterEntity,
  RoyaleHudSnapshot,
  RoyaleInput,
  RoyaleMatchResult,
  RoyaleSkillId,
  RoyaleWorldState,
} from '../sim/types';
import {
  renderRoyaleFrame,
  type RoyaleCameraState,
  type RoyaleRenderState,
} from './canvasRenderer';
import { renderRoyaleMinimap } from './minimapRenderer';

export type RoyaleCanvasMode = 'offline' | 'online-host' | 'online-guest';

export type RoyaleTouchAction =
  | 'basicAttack'
  | 'skill1'
  | 'skill2'
  | 'dash'
  | 'overdrive';

export interface RoyaleCanvasHandle {
  /** Selects a skill from the local fighter's active non-blocking level-up offers. */
  pickSkill: (skillId: RoyaleSkillId) => void;
  /** Updates the virtual touch joystick direction vector (normalized/clamped to unit circle). */
  setVirtualMove: (x: number, y: number) => void;
  /** Sets or releases a held virtual action button (e.g., Basic Attack hold). */
  setVirtualAction: (action: RoyaleTouchAction, pressed: boolean) => void;
  /** Triggers a single-frame virtual action impulse (ideal for Q/E/Space/R tap buttons). */
  triggerVirtualAction: (action: RoyaleTouchAction) => void;
}

export interface RoyaleCanvasProps {
  mode: RoyaleCanvasMode;
  localId: string;
  /** Initial roster for offline and online-host modes. */
  roster?: RoyaleFighterConfig[];
  /** Optional deterministic seed for offline / online-host simulation. */
  seed?: number;
  /** Default bot difficulty for offline / online-host simulation. */
  difficulty?: RoyaleDifficulty;
  /** Optional countdown seconds before fighting starts (e.g. 3s for online-host). */
  initialCountdownSec?: number;
  /** Optional ref to the 148x148 minimap canvas rendered inside RoyaleHud. */
  minimapCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  /** Receives throttled (~18Hz) HUD snapshots so React UI stays smooth without 60Hz churn. */
  onHudUpdate?: (snapshot: RoyaleHudSnapshot) => void;
  /** Fires once when the simulation finishes (offline & online-host). */
  onMatchOver?: (result: RoyaleMatchResult) => void;
  /** Online-host: broadcast packed snapshot every 100ms (10Hz). */
  onHostBroadcastSnapshot?: (world: RoyaleWorldState, tick: number) => void;
  /** Online-host: fetch latest remote human inputs & disconnected peers for bot takeover. */
  getRemoteInputs?: (nowMs: number) => RoyaleRemoteInputsBatch;
  /** Online-host: drain queued remote skill picks. */
  consumeRemoteSkillPicks?: () => RoyalePendingSkillPick[];
  /** Online-guest: sample interpolated view state at current frame timestamp. */
  sampleRemoteState?: (nowMs: number) => RoyaleClientViewState | null;
  /** Online-guest: emit local input (rate-limited inside useRoyaleRoom). */
  onGuestSendInput?: (input: RoyaleInput) => void;
  /** Online-guest: emit skill pick immediately to host. */
  onGuestSendPickSkill?: (skillId: RoyaleSkillId) => void;
  /** Optional container className. */
  className?: string;
}

const FIXED_SIM_DT = 1 / 60;
const MAX_FRAME_DT = 0.05;
const MAX_SUBSTEPS = 3;
const HUD_UPDATE_INTERVAL_MS = 55; // ~18 Hz
const MINIMAP_UPDATE_INTERVAL_MS = 50; // 20 Hz
const MINIMAP_DEFAULT_SIZE = 148;
const CAMERA_LOOK_AHEAD_PX = 64;
const AUTO_AIM_ENEMY_RANGE = 560;
const AUTO_AIM_CHEST_RANGE = 320;
const CLICK_MOVE_ARRIVE_RADIUS = 14;
const CLICK_MOVE_FX_DURATION_MS = 480;

interface AttackTargetLock {
  kind: 'fighter' | 'chest';
  id: string;
}

interface InputStateRef {
  keys: Set<string>;
  mouseMoveHeld: boolean;
  moveTargetWorldX: number | null;
  moveTargetWorldY: number | null;
  attackMoveActive: boolean;
  attackTarget: AttackTargetLock | null;
  moveClickFxX: number;
  moveClickFxY: number;
  moveClickFxKind: 'move' | 'attack';
  moveClickFxUntilMs: number;
  mouseScreenX: number;
  mouseScreenY: number;
  hasMouseMoved: boolean;
  lastMouseMoveMs: number;
  virtualMoveX: number;
  virtualMoveY: number;
  virtualHeld: Record<RoyaleTouchAction, boolean>;
  impulses: {
    basicAttack: boolean;
    skill1: boolean;
    skill2: boolean;
    dash: boolean;
    overdrive: boolean;
  };
  pendingLocalPickSkillId: RoyaleSkillId | null;
  lastAimAngle: number;
}

interface AudioTrackerState {
  seenFxRemaining: Map<string, number>;
  lastPlayedBySfx: Partial<Record<SfxType, number>>;
  lastLevel: number | null;
  lastKills: number | null;
  lastTotalXp: number | null;
  lastMostWantedId: string | null;
  lastMostWantedWarned: boolean;
  lastLocalHp: number | null;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function isVisibleEnemyForAim(
  state: RoyaleRenderState,
  target: RoyaleFighterEntity,
  localFighter: RoyaleFighterEntity,
): boolean {
  if (!target.alive || target.id === localFighter.id) return false;
  if (!target.inBush) return true;
  if (target.isMostWanted || target.id === state.mostWantedId) return true;
  if (state.elapsedSec < target.revealedUntil) return true;
  const dx = target.x - localFighter.x;
  const dy = target.y - localFighter.y;
  return dx * dx + dy * dy <= BUSH_PROXIMITY_REVEAL_RADIUS * BUSH_PROXIMITY_REVEAL_RADIUS;
}

function computeAutoAimAngle(
  state: RoyaleRenderState,
  localFighter: RoyaleFighterEntity,
  moveX: number,
  moveY: number,
  fallbackAngle: number,
): number {
  let bestEnemy: RoyaleFighterEntity | null = null;
  let bestEnemyDistSq = AUTO_AIM_ENEMY_RANGE * AUTO_AIM_ENEMY_RANGE;

  for (const candidate of state.fighters) {
    if (!isVisibleEnemyForAim(state, candidate, localFighter)) continue;
    const dx = candidate.x - localFighter.x;
    const dy = candidate.y - localFighter.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestEnemyDistSq) {
      bestEnemyDistSq = distSq;
      bestEnemy = candidate;
    }
  }

  if (bestEnemy) {
    return Math.atan2(
      bestEnemy.y - localFighter.y,
      bestEnemy.x - localFighter.x,
    );
  }

  // Fallback to nearby active supply chest if no enemy is in range
  let bestChestX = 0;
  let bestChestY = 0;
  let bestChestDistSq = AUTO_AIM_CHEST_RANGE * AUTO_AIM_CHEST_RANGE;
  let foundChest = false;

  for (const chest of state.chests) {
    if (!chest.active || chest.opened) continue;
    const dx = chest.x - localFighter.x;
    const dy = chest.y - localFighter.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestChestDistSq) {
      bestChestDistSq = distSq;
      bestChestX = chest.x;
      bestChestY = chest.y;
      foundChest = true;
    }
  }

  if (foundChest) {
    return Math.atan2(
      bestChestY - localFighter.y,
      bestChestX - localFighter.x,
    );
  }

  if (Math.hypot(moveX, moveY) > 0.12) {
    return Math.atan2(moveY, moveX);
  }

  return fallbackAngle;
}

function playThrottledSfx(
  tracker: AudioTrackerState,
  type: SfxType,
  nowMs: number,
  minIntervalMs: number,
): void {
  const prev = tracker.lastPlayedBySfx[type] ?? -Infinity;
  if (nowMs - prev < minIntervalMs) return;
  tracker.lastPlayedBySfx[type] = nowMs;
  playSfx(type);
}

export const RoyaleCanvas = forwardRef<RoyaleCanvasHandle, RoyaleCanvasProps>(
  function RoyaleCanvas(props, ref) {
    const {
      mode,
      localId,
      roster,
      seed,
      difficulty,
      initialCountdownSec = 0,
      minimapCanvasRef,
      onHudUpdate,
      onMatchOver,
      onHostBroadcastSnapshot,
      getRemoteInputs,
      consumeRemoteSkillPicks,
      sampleRemoteState,
      onGuestSendInput,
      onGuestSendPickSkill,
      className,
    } = props;

    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Keep latest callbacks in refs so RAF loop never restarts on parent renders
    const callbacksRef = useRef({
      onHudUpdate,
      onMatchOver,
      onHostBroadcastSnapshot,
      getRemoteInputs,
      consumeRemoteSkillPicks,
      sampleRemoteState,
      onGuestSendInput,
      onGuestSendPickSkill,
      minimapCanvasRef,
    });
    callbacksRef.current = {
      onHudUpdate,
      onMatchOver,
      onHostBroadcastSnapshot,
      getRemoteInputs,
      consumeRemoteSkillPicks,
      sampleRemoteState,
      onGuestSendInput,
      onGuestSendPickSkill,
      minimapCanvasRef,
    };

    const inputRef = useRef<InputStateRef>({
      keys: new Set<string>(),
      mouseMoveHeld: false,
      moveTargetWorldX: null,
      moveTargetWorldY: null,
      attackMoveActive: false,
      attackTarget: null,
      moveClickFxX: 0,
      moveClickFxY: 0,
      moveClickFxKind: 'move',
      moveClickFxUntilMs: 0,
      mouseScreenX: 0,
      mouseScreenY: 0,
      hasMouseMoved: false,
      lastMouseMoveMs: -Infinity,
      virtualMoveX: 0,
      virtualMoveY: 0,
      virtualHeld: {
        basicAttack: false,
        skill1: false,
        skill2: false,
        dash: false,
        overdrive: false,
      },
      impulses: {
        basicAttack: false,
        skill1: false,
        skill2: false,
        dash: false,
        overdrive: false,
      },
      pendingLocalPickSkillId: null,
      lastAimAngle: 0,
    });

    const latestStateRef = useRef<RoyaleRenderState | null>(null);
    const spectateTargetIdRef = useRef<string | null>(null);

    const dispatchLocalSkillPick = (skillId: RoyaleSkillId): void => {
      if (mode === 'online-guest') {
        callbacksRef.current.onGuestSendPickSkill?.(skillId);
      } else {
        inputRef.current.pendingLocalPickSkillId = skillId;
      }
      playSfx('click');
    };

    useImperativeHandle(
      ref,
      () => ({
        pickSkill(skillId: RoyaleSkillId) {
          dispatchLocalSkillPick(skillId);
        },
        setVirtualMove(x: number, y: number) {
          const mag = Math.hypot(x, y);
          if (mag > 0.08) {
            inputRef.current.hasMouseMoved = false;
            inputRef.current.mouseMoveHeld = false;
            inputRef.current.moveTargetWorldX = null;
            inputRef.current.moveTargetWorldY = null;
            inputRef.current.attackMoveActive = false;
            inputRef.current.attackTarget = null;
          }
          if (mag > 1) {
            inputRef.current.virtualMoveX = x / mag;
            inputRef.current.virtualMoveY = y / mag;
          } else {
            inputRef.current.virtualMoveX = Number.isFinite(x) ? x : 0;
            inputRef.current.virtualMoveY = Number.isFinite(y) ? y : 0;
          }
        },
        setVirtualAction(action: RoyaleTouchAction, pressed: boolean) {
          if (pressed) {
            inputRef.current.hasMouseMoved = false;
          }
          const wasPressed = inputRef.current.virtualHeld[action];
          inputRef.current.virtualHeld[action] = pressed;
          if (pressed && !wasPressed) {
            inputRef.current.impulses[action] = true;
          }
        },
        triggerVirtualAction(action: RoyaleTouchAction) {
          inputRef.current.hasMouseMoved = false;
          inputRef.current.impulses[action] = true;
        },
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [mode],
    );

    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Initialize authoritative world when running offline or online-host
      let world: RoyaleWorldState | null = null;
      if (mode === 'offline' || mode === 'online-host') {
        const effectiveRoster: RoyaleFighterConfig[] =
          roster && roster.length > 0
            ? roster
            : [
                {
                  id: localId,
                  name: 'Bạn',
                  animal: 'dog',
                  weaponId: 'frostblade',
                  isBot: false,
                },
              ];
        world = createRoyaleWorld(effectiveRoster, { seed, difficulty });
        if (initialCountdownSec > 0) {
          world.phase = 'countdown';
          world.countdownSec = initialCountdownSec;
        }
        latestStateRef.current = world;
      } else {
        latestStateRef.current = null;
      }

      // Reset input latches cleanly on mount/mode restart
      const inp = inputRef.current;
      inp.keys.clear();
      inp.mouseMoveHeld = false;
      inp.moveTargetWorldX = null;
      inp.moveTargetWorldY = null;
      inp.attackMoveActive = false;
      inp.attackTarget = null;
      inp.moveClickFxKind = 'move';
      inp.moveClickFxUntilMs = 0;
      inp.virtualMoveX = 0;
      inp.virtualMoveY = 0;
      inp.virtualHeld = {
        basicAttack: false,
        skill1: false,
        skill2: false,
        dash: false,
        overdrive: false,
      };
      inp.impulses = {
        basicAttack: false,
        skill1: false,
        skill2: false,
        dash: false,
        overdrive: false,
      };
      inp.pendingLocalPickSkillId = null;

      // Camera starts centered on local fighter or arena core
      const initLocal =
        world?.fighters.find((f) => f.id === localId) ?? null;
      const camera: RoyaleCameraState = {
        x: initLocal ? initLocal.x : ROYALE_CENTER,
        y: initLocal ? initLocal.y : ROYALE_CENTER,
        shake: 0,
      };
      spectateTargetIdRef.current = null;
      let cameraInitialized = initLocal !== null;

      // Audio & shake tracking
      const audioTracker: AudioTrackerState = {
        seenFxRemaining: new Map<string, number>(),
        lastPlayedBySfx: {},
        lastLevel: initLocal ? initLocal.level : null,
        lastKills: initLocal ? initLocal.kills : null,
        lastTotalXp: initLocal ? initLocal.totalXp : null,
        lastMostWantedId: null,
        lastMostWantedWarned: false,
        lastLocalHp: initLocal ? initLocal.hp : null,
      };

      // Viewport & DPR state
      let viewWidth = Math.max(320, container.clientWidth);
      let viewHeight = Math.max(240, container.clientHeight);
      let dpr = Math.min(window.devicePixelRatio || 1, 2);

      const syncCanvasResolution = (): void => {
        const rect = container.getBoundingClientRect();
        viewWidth = Math.max(320, Math.round(rect.width));
        viewHeight = Math.max(240, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(viewWidth * dpr);
        canvas.height = Math.round(viewHeight * dpr);
        canvas.style.width = `${viewWidth}px`;
        canvas.style.height = `${viewHeight}px`;
      };
      syncCanvasResolution();

      const resizeObserver = new ResizeObserver(() => {
        syncCanvasResolution();
      });
      resizeObserver.observe(container);

      // ── Keyboard & Mouse Listeners (League of Legends / LMHT Scheme) ───
      // Right-Click ground: Move (hold to follow) | Right-Click enemy/chest: Auto-Attack lock
      // A: Attack-Move (nearest target to cursor or walk & auto-attack) | S: Stop
      // Q: Skill 1 | W: Skill 2 | E (or F/Space): Dash toward cursor | R: Overdrive | 1/2/3: Draft
      const findClickableTargetAt = (
        worldX: number,
        worldY: number,
        extraPad = 24,
      ): AttackTargetLock | null => {
        const activeState = latestStateRef.current;
        if (!activeState) return null;
        const localFighter = activeState.fighters.find(
          (f) => f.id === localId && f.alive,
        );
        if (!localFighter) return null;

        let bestFighter: { id: string; dist: number } | null = null;
        for (const other of activeState.fighters) {
          if (!isVisibleEnemyForAim(activeState, other, localFighter)) continue;
          const dist = Math.hypot(other.x - worldX, other.y - worldY);
          if (dist <= other.radius + extraPad) {
            if (!bestFighter || dist < bestFighter.dist) {
              bestFighter = { id: other.id, dist };
            }
          }
        }
        if (bestFighter) {
          return { kind: 'fighter', id: bestFighter.id };
        }

        let bestChest: { id: string; dist: number } | null = null;
        for (const chest of activeState.chests) {
          if (!chest.active || chest.opened) continue;
          const dist = Math.hypot(chest.x - worldX, chest.y - worldY);
          if (dist <= chest.radius + extraPad) {
            if (!bestChest || dist < bestChest.dist) {
              bestChest = { id: chest.id, dist };
            }
          }
        }
        if (bestChest) {
          return { kind: 'chest', id: bestChest.id };
        }
        return null;
      };

      const screenToWorldClamped = (
        screenX: number,
        screenY: number,
      ): { x: number; y: number } => {
        const rawX = camera.x - viewWidth * 0.5 + screenX;
        const rawY = camera.y - viewHeight * 0.5 + screenY;
        return {
          x: Math.max(24, Math.min(ROYALE_WORLD_SIZE - 24, rawX)),
          y: Math.max(24, Math.min(ROYALE_WORLD_SIZE - 24, rawY)),
        };
      };

      const triggerAttackMoveAtCursor = (): void => {
        if (!inp.hasMouseMoved) {
          inp.impulses.basicAttack = true;
          return;
        }
        const targetPos = screenToWorldClamped(inp.mouseScreenX, inp.mouseScreenY);
        const nearTarget = findClickableTargetAt(targetPos.x, targetPos.y, 145);
        inp.mouseMoveHeld = false;
        if (nearTarget) {
          inp.attackTarget = nearTarget;
          inp.attackMoveActive = false;
          inp.moveTargetWorldX = null;
          inp.moveTargetWorldY = null;
        } else {
          inp.attackTarget = null;
          inp.attackMoveActive = true;
          inp.moveTargetWorldX = targetPos.x;
          inp.moveTargetWorldY = targetPos.y;
        }
        inp.impulses.basicAttack = true;
        inp.moveClickFxX = targetPos.x;
        inp.moveClickFxY = targetPos.y;
        inp.moveClickFxKind = 'attack';
        inp.moveClickFxUntilMs = performance.now() + CLICK_MOVE_FX_DURATION_MS;
      };

      const handleKeyDown = (e: KeyboardEvent): void => {
        if (isEditableElement(e.target)) return;

        const code = e.code;
        if (
          code === 'Space' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight'
        ) {
          e.preventDefault();
        }

        const isFreshPress = !inp.keys.has(code);
        inp.keys.add(code);

        if (!isFreshPress) return;

        if (code === 'KeyQ') {
          inp.impulses.skill1 = true;
        } else if (code === 'KeyW') {
          inp.impulses.skill2 = true;
        } else if (
          code === 'KeyE' ||
          code === 'KeyF' ||
          code === 'Space' ||
          code === 'ShiftLeft' ||
          code === 'ShiftRight'
        ) {
          inp.impulses.dash = true;
          // Cancel stale ground click-move so dash moves crisply toward cursor (LMHT style)
          if (!inp.mouseMoveHeld) {
            inp.moveTargetWorldX = null;
            inp.moveTargetWorldY = null;
            inp.attackMoveActive = false;
          }
        } else if (code === 'KeyR') {
          inp.impulses.overdrive = true;
        } else if (code === 'KeyS') {
          // Stop command (LMHT S key)
          inp.mouseMoveHeld = false;
          inp.moveTargetWorldX = null;
          inp.moveTargetWorldY = null;
          inp.attackMoveActive = false;
          inp.attackTarget = null;
        } else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
          const offerIdx = code === 'Digit1' ? 0 : code === 'Digit2' ? 1 : 2;
          const activeState = latestStateRef.current;
          const localFighter = activeState?.fighters.find(
            (f) => f.id === localId && f.alive,
          );
          const offer = localFighter?.pendingOffers[offerIdx];
          if (offer) {
            if (mode === 'online-guest') {
              callbacksRef.current.onGuestSendPickSkill?.(offer.skillId);
            } else {
              inp.pendingLocalPickSkillId = offer.skillId;
            }
            playSfx('click');
          }
        }
      };

      const handleKeyUp = (e: KeyboardEvent): void => {
        inp.keys.delete(e.code);
      };

      const handleBlur = (): void => {
        inp.keys.clear();
        inp.mouseMoveHeld = false;
        inp.moveTargetWorldX = null;
        inp.moveTargetWorldY = null;
        inp.attackMoveActive = false;
        inp.attackTarget = null;
        inp.virtualHeld = {
          basicAttack: false,
          skill1: false,
          skill2: false,
          dash: false,
          overdrive: false,
        };
      };

      const updatePointerPosition = (clientX: number, clientY: number): void => {
        const rect = canvas.getBoundingClientRect();
        inp.mouseScreenX = clientX - rect.left;
        inp.mouseScreenY = clientY - rect.top;
        inp.hasMouseMoved = true;
        inp.lastMouseMoveMs = performance.now();
        if (inp.mouseMoveHeld) {
          const target = screenToWorldClamped(inp.mouseScreenX, inp.mouseScreenY);
          inp.moveTargetWorldX = target.x;
          inp.moveTargetWorldY = target.y;
        }
      };

      const handleMouseMove = (e: MouseEvent): void => {
        updatePointerPosition(e.clientX, e.clientY);
      };

      const handleMouseDown = (e: MouseEvent): void => {
        updatePointerPosition(e.clientX, e.clientY);
        const worldPos = screenToWorldClamped(inp.mouseScreenX, inp.mouseScreenY);

        if (e.button === 0) {
          // Left-Click: Enemy/Chest (generous hitbox) -> Lock & Auto-Attack; Ground -> Move (hold to follow)
          const clickedTarget = findClickableTargetAt(worldPos.x, worldPos.y, 36);
          if (clickedTarget) {
            inp.mouseMoveHeld = false;
            inp.attackMoveActive = false;
            inp.moveTargetWorldX = null;
            inp.moveTargetWorldY = null;
            inp.attackTarget = clickedTarget;
            inp.impulses.basicAttack = true;
            inp.moveClickFxX = worldPos.x;
            inp.moveClickFxY = worldPos.y;
            inp.moveClickFxKind = 'attack';
            inp.moveClickFxUntilMs = performance.now() + CLICK_MOVE_FX_DURATION_MS;
          } else {
            inp.attackTarget = null;
            inp.attackMoveActive = false;
            inp.mouseMoveHeld = true;
            inp.moveTargetWorldX = worldPos.x;
            inp.moveTargetWorldY = worldPos.y;
            inp.moveClickFxX = worldPos.x;
            inp.moveClickFxY = worldPos.y;
            inp.moveClickFxKind = 'move';
            inp.moveClickFxUntilMs = performance.now() + CLICK_MOVE_FX_DURATION_MS;
          }
        } else if (e.button === 2) {
          // Right-Click: quick Attack-Move toward cursor (convenient for bushes / quick swing)
          e.preventDefault();
          triggerAttackMoveAtCursor();
        }
      };

      const handleMouseUp = (e: MouseEvent): void => {
        if (e.button === 0) {
          inp.mouseMoveHeld = false;
        }
      };

      const handleContextMenu = (e: MouseEvent): void => {
        e.preventDefault();
      };

      window.addEventListener('keydown', handleKeyDown, { passive: false });
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('blur', handleBlur);
      canvas.addEventListener('mousemove', handleMouseMove);
      canvas.addEventListener('mousedown', handleMouseDown);
      window.addEventListener('mouseup', handleMouseUp);
      canvas.addEventListener('contextmenu', handleContextMenu);

      // ── Helper: Build Current Local Input ──────────────────────────────
      const buildLocalInput = (
        state: RoyaleRenderState | null,
        _nowMs: number,
        consumeImpulses: boolean,
      ): RoyaleInput => {
        const localFighter =
          state?.fighters.find((f) => f.id === localId && f.alive) ?? null;

        let moveX = 0;
        let moveY = 0;
        let autoAttackLockedInRange = false;
        let lockedTargetAimAngle: number | null = null;

        if (inp.keys.has('ArrowLeft')) moveX -= 1;
        if (inp.keys.has('ArrowRight')) moveX += 1;
        if (inp.keys.has('ArrowUp')) moveY -= 1;
        if (inp.keys.has('ArrowDown')) moveY += 1;

        if (moveX !== 0 || moveY !== 0) {
          // Arrow-key override cancels click-to-move & target lock
          inp.moveTargetWorldX = null;
          inp.moveTargetWorldY = null;
          inp.attackMoveActive = false;
          inp.attackTarget = null;
          const mag = Math.hypot(moveX, moveY);
          if (mag > 1) {
            moveX /= mag;
            moveY /= mag;
          }
        } else if (Math.hypot(inp.virtualMoveX, inp.virtualMoveY) > 0.08) {
          moveX = inp.virtualMoveX;
          moveY = inp.virtualMoveY;
        } else if (localFighter && state) {
          const weapon = getWeaponSpec(localFighter.weaponId);
          const derived = computeDerivedStats(localFighter);
          const effectiveBasicRange = weapon.basic.range * derived.basicRangeMult;

          // 1. Target-Lock Chase & Auto-Attack (Right-Click / Left-Click on enemy or chest)
          if (inp.attackTarget) {
            let targetX: number | null = null;
            let targetY: number | null = null;
            let targetRadius = 18;

            if (inp.attackTarget.kind === 'fighter') {
              const targetFighter = state.fighters.find(
                (f) => f.id === inp.attackTarget?.id,
              );
              if (
                targetFighter &&
                isVisibleEnemyForAim(state, targetFighter, localFighter)
              ) {
                targetX = targetFighter.x;
                targetY = targetFighter.y;
                targetRadius = targetFighter.radius;
              } else {
                inp.attackTarget = null;
              }
            } else {
              const targetChest = state.chests.find(
                (c) => c.id === inp.attackTarget?.id && c.active && !c.opened,
              );
              if (targetChest) {
                targetX = targetChest.x;
                targetY = targetChest.y;
                targetRadius = targetChest.radius;
              } else {
                inp.attackTarget = null;
              }
            }

            if (targetX !== null && targetY !== null) {
              const dx = targetX - localFighter.x;
              const dy = targetY - localFighter.y;
              const dist = Math.hypot(dx, dy);
              lockedTargetAimAngle = Math.atan2(dy, dx);
              const attackStopDist = Math.max(
                42,
                effectiveBasicRange + targetRadius * 0.45 - 8,
              );
              if (dist <= attackStopDist) {
                autoAttackLockedInRange = true;
              } else {
                moveX = dx / dist;
                moveY = dy / dist;
              }
            }
          }

          // 2. Ground Right-Click Move or Attack-Move (A key)
          if (!inp.attackTarget) {
            if (inp.mouseMoveHeld && inp.hasMouseMoved) {
              const target = screenToWorldClamped(inp.mouseScreenX, inp.mouseScreenY);
              inp.moveTargetWorldX = target.x;
              inp.moveTargetWorldY = target.y;
            }

            // If Attack-Move (A) is active, stop and auto-attack first visible enemy/chest in melee range
            if (inp.attackMoveActive) {
              let nearestDist = Infinity;
              let nearestAngle: number | null = null;
              for (const other of state.fighters) {
                if (!isVisibleEnemyForAim(state, other, localFighter)) continue;
                const d = Math.hypot(
                  other.x - localFighter.x,
                  other.y - localFighter.y,
                );
                if (d <= effectiveBasicRange + other.radius * 0.5 && d < nearestDist) {
                  nearestDist = d;
                  nearestAngle = Math.atan2(
                    other.y - localFighter.y,
                    other.x - localFighter.x,
                  );
                }
              }
              if (nearestAngle === null) {
                for (const chest of state.chests) {
                  if (!chest.active || chest.opened) continue;
                  const d = Math.hypot(
                    chest.x - localFighter.x,
                    chest.y - localFighter.y,
                  );
                  if (d <= effectiveBasicRange + chest.radius * 0.6 && d < nearestDist) {
                    nearestDist = d;
                    nearestAngle = Math.atan2(
                      chest.y - localFighter.y,
                      chest.x - localFighter.x,
                    );
                  }
                }
              }
              if (nearestAngle !== null) {
                autoAttackLockedInRange = true;
                lockedTargetAimAngle = nearestAngle;
              }
            }

            if (
              !autoAttackLockedInRange &&
              inp.moveTargetWorldX !== null &&
              inp.moveTargetWorldY !== null
            ) {
              const dx = inp.moveTargetWorldX - localFighter.x;
              const dy = inp.moveTargetWorldY - localFighter.y;
              const dist = Math.hypot(dx, dy);
              if (dist > CLICK_MOVE_ARRIVE_RADIUS) {
                const ease =
                  !inp.mouseMoveHeld && dist < 28 ? Math.max(0.45, dist / 28) : 1;
                moveX = (dx / dist) * ease;
                moveY = (dy / dist) * ease;
              } else if (!inp.mouseMoveHeld) {
                inp.moveTargetWorldX = null;
                inp.moveTargetWorldY = null;
                inp.attackMoveActive = false;
              }
            }
          }
        }

        let aimAngle = inp.lastAimAngle;
        const usingVirtualTouch =
          Math.hypot(inp.virtualMoveX, inp.virtualMoveY) > 0.08 ||
          inp.virtualHeld.basicAttack ||
          inp.virtualHeld.skill1 ||
          inp.virtualHeld.skill2 ||
          inp.virtualHeld.dash ||
          inp.virtualHeld.overdrive;
        if (usingVirtualTouch) {
          inp.hasMouseMoved = false;
        }
        const useMouseAim = inp.hasMouseMoved && !usingVirtualTouch;

        const skill1 = inp.impulses.skill1 || inp.virtualHeld.skill1;
        const skill2 = inp.impulses.skill2 || inp.virtualHeld.skill2;
        const dash = inp.impulses.dash || inp.virtualHeld.dash;
        const overdrive = inp.impulses.overdrive || inp.virtualHeld.overdrive;
        const castingSkill = skill1 || skill2 || dash || overdrive;

        if (localFighter) {
          if (lockedTargetAimAngle !== null && !castingSkill) {
            // Aim directly at locked enemy/chest when auto-attacking (LMHT feel)
            aimAngle = lockedTargetAimAngle;
          } else if (useMouseAim) {
            const worldMouseX = camera.x - viewWidth * 0.5 + inp.mouseScreenX;
            const worldMouseY = camera.y - viewHeight * 0.5 + inp.mouseScreenY;
            const dx = worldMouseX - localFighter.x;
            const dy = worldMouseY - localFighter.y;
            if (dx * dx + dy * dy > 16) {
              aimAngle = Math.atan2(dy, dx);
            }
          } else if (state) {
            aimAngle = computeAutoAimAngle(
              state,
              localFighter,
              moveX,
              moveY,
              inp.lastAimAngle,
            );
          }
        } else if (Math.hypot(moveX, moveY) > 0.12) {
          aimAngle = Math.atan2(moveY, moveX);
        }
        inp.lastAimAngle = aimAngle;

        // LMHT Dash (E): when pressing Dash with mouse aim, dash crisply toward the cursor
        if (dash && useMouseAim) {
          moveX = Math.cos(aimAngle);
          moveY = Math.sin(aimAngle);
        }

        const basicAttack =
          autoAttackLockedInRange ||
          inp.virtualHeld.basicAttack ||
          inp.impulses.basicAttack;
        const pickSkillId = inp.pendingLocalPickSkillId;

        if (consumeImpulses) {
          inp.impulses.basicAttack = false;
          inp.impulses.skill1 = false;
          inp.impulses.skill2 = false;
          inp.impulses.dash = false;
          inp.impulses.overdrive = false;
          inp.pendingLocalPickSkillId = null;
        }

        return {
          moveX,
          moveY,
          aimAngle,
          basicAttack,
          skill1,
          skill2,
          dash,
          overdrive,
          pickSkillId,
        };
      };

      // ── Helper: Trigger Audio & Shake from World Delta ─────────────────
      const processFeedbackFromState = (
        state: RoyaleRenderState,
        nowMs: number,
      ): void => {
        const local = state.fighters.find((f) => f.id === localId) ?? null;

        // 01:20 Warning & 01:30 Most Wanted Reveal horn
        if (state.mostWantedWarned && !audioTracker.lastMostWantedWarned) {
          audioTracker.lastMostWantedWarned = true;
          playThrottledSfx(audioTracker, 'bossWarn', nowMs, 2000);
        }
        if (
          state.mostWantedId &&
          state.mostWantedId !== audioTracker.lastMostWantedId
        ) {
          audioTracker.lastMostWantedId = state.mostWantedId;
          playThrottledSfx(audioTracker, 'bossWarn', nowMs, 1200);
          camera.shake = Math.max(camera.shake, 5.5);
        }

        if (local) {
          if (
            audioTracker.lastLevel !== null &&
            local.level > audioTracker.lastLevel
          ) {
            playThrottledSfx(audioTracker, 'levelUp', nowMs, 300);
            camera.shake = Math.max(camera.shake, 4);
          }
          audioTracker.lastLevel = local.level;

          if (
            audioTracker.lastKills !== null &&
            local.kills > audioTracker.lastKills
          ) {
            playThrottledSfx(audioTracker, 'ko', nowMs, 250);
            camera.shake = Math.max(camera.shake, 7.5);
          }
          audioTracker.lastKills = local.kills;

          if (
            audioTracker.lastTotalXp !== null &&
            local.totalXp > audioTracker.lastTotalXp
          ) {
            playThrottledSfx(audioTracker, 'pickup', nowMs, 170);
          }
          audioTracker.lastTotalXp = local.totalXp;

          if (
            audioTracker.lastLocalHp !== null &&
            local.hp < audioTracker.lastLocalHp - 10
          ) {
            camera.shake = Math.max(camera.shake, 5);
            if (!local.alive) {
              playThrottledSfx(audioTracker, 'ko', nowMs, 400);
            }
          }
          audioTracker.lastLocalHp = local.hp;
        }

        // Process newly seen or refreshed combat VFX near camera
        const activeFxIds = new Set<string>();
        for (const fx of state.fx) {
          activeFxIds.add(fx.id);
          const prevRem = audioTracker.seenFxRemaining.get(fx.id);
          const isNewOrRefreshed =
            prevRem === undefined || fx.remainingSec > prevRem + 0.05;
          audioTracker.seenFxRemaining.set(fx.id, fx.remainingSec);
          if (!isNewOrRefreshed) continue;

          const distToCam = Math.hypot(fx.x - camera.x, fx.y - camera.y);
          if (distToCam > 540) continue;

          switch (fx.kind) {
            case 'slash':
              playThrottledSfx(audioTracker, 'shoot', nowMs, 95);
              break;
            case 'spin_ring':
              playThrottledSfx(audioTracker, 'boomerang', nowMs, 190);
              break;
            case 'slam':
              playThrottledSfx(audioTracker, 'shovel', nowMs, 180);
              if (distToCam < 380) camera.shake = Math.max(camera.shake, 6.5);
              break;
            case 'lightning_arc':
              playThrottledSfx(audioTracker, 'taser', nowMs, 140);
              break;
            case 'explosion':
              playThrottledSfx(audioTracker, 'bomb', nowMs, 200);
              if (distToCam < 420) camera.shake = Math.max(camera.shake, 7.5);
              break;
            case 'hit_spark':
              playThrottledSfx(audioTracker, 'hit', nowMs, 80);
              break;
            case 'shield_break':
              playThrottledSfx(audioTracker, 'glassShatter', nowMs, 220);
              if (distToCam < 300) camera.shake = Math.max(camera.shake, 5);
              break;
            case 'combo_unlock':
              playThrottledSfx(audioTracker, 'allClear', nowMs, 400);
              camera.shake = Math.max(camera.shake, 6);
              break;
            case 'heal_ring':
              playThrottledSfx(audioTracker, 'potion', nowMs, 350);
              break;
            case 'dash_ghost':
              playThrottledSfx(audioTracker, 'roll', nowMs, 140);
              break;
            default:
              break;
          }
        }

        // Prune expired FX IDs each frame so recurring FX at same coords re-trigger
        for (const id of audioTracker.seenFxRemaining.keys()) {
          if (!activeFxIds.has(id)) {
            audioTracker.seenFxRemaining.delete(id);
          }
        }
      };

      // ── Helper: Smooth Player-Follow Camera (with Auto-Spectate) ───────
      const updateCamera = (state: RoyaleRenderState, dt: number): void => {
        const local = state.fighters.find((f) => f.id === localId) ?? null;
        let followTarget: RoyaleFighterEntity | null = null;
        let isFollowingLocal = false;

        if (local && local.alive) {
          followTarget = local;
          isFollowingLocal = true;
          spectateTargetIdRef.current = null;
        } else {
          // Sticky auto-spectate highest-CP alive fighter
          const currentSpec = spectateTargetIdRef.current
            ? state.fighters.find(
                (f) => f.id === spectateTargetIdRef.current && f.alive,
              ) ?? null
            : null;
          if (currentSpec) {
            followTarget = currentSpec;
          } else {
            let best: RoyaleFighterEntity | null = null;
            for (const f of state.fighters) {
              if (!f.alive) continue;
              if (!best || f.cp > best.cp) best = f;
            }
            followTarget = best;
            spectateTargetIdRef.current = best?.id ?? null;
          }
        }

        let targetX = camera.x;
        let targetY = camera.y;
        if (followTarget) {
          const lookAhead = isFollowingLocal ? CAMERA_LOOK_AHEAD_PX : 24;
          targetX = followTarget.x + Math.cos(followTarget.aimAngle) * lookAhead;
          targetY = followTarget.y + Math.sin(followTarget.aimAngle) * lookAhead;
        }

        // Soft clamp inside world bounds when viewport < world
        const halfW = viewWidth * 0.5;
        const halfH = viewHeight * 0.5;
        if (viewWidth < ROYALE_WORLD_SIZE) {
          targetX = Math.max(
            halfW - 60,
            Math.min(ROYALE_WORLD_SIZE - halfW + 60, targetX),
          );
        } else {
          targetX = ROYALE_CENTER;
        }
        if (viewHeight < ROYALE_WORLD_SIZE) {
          targetY = Math.max(
            halfH - 60,
            Math.min(ROYALE_WORLD_SIZE - halfH + 60, targetY),
          );
        } else {
          targetY = ROYALE_CENTER;
        }

        if (!cameraInitialized && followTarget) {
          camera.x = targetX;
          camera.y = targetY;
          cameraInitialized = true;
        } else {
          const alpha = 1 - Math.exp(-9.5 * dt);
          camera.x += (targetX - camera.x) * alpha;
          camera.y += (targetY - camera.y) * alpha;
        }

        camera.shake = Math.max(0, camera.shake - dt * 26);
      };

      // ── Helper: Synced Minimap Canvas Pass ─────────────────────────────
      const renderMinimapIfMounted = (
        state: RoyaleRenderState,
        nowSec: number,
      ): void => {
        const miniCanvas = callbacksRef.current.minimapCanvasRef?.current;
        if (!miniCanvas) return;
        const miniCtx = miniCanvas.getContext('2d');
        if (!miniCtx) return;

        const cssSize = Math.max(
          96,
          Math.round(miniCanvas.clientWidth || MINIMAP_DEFAULT_SIZE),
        );
        const miniDpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(cssSize * miniDpr);
        const targetH = Math.round(cssSize * miniDpr);
        if (miniCanvas.width !== targetW || miniCanvas.height !== targetH) {
          miniCanvas.width = targetW;
          miniCanvas.height = targetH;
        }

        miniCtx.save();
        miniCtx.setTransform(miniDpr, 0, 0, miniDpr, 0, 0);
        renderRoyaleMinimap(
          miniCtx,
          state,
          localId,
          cssSize,
          nowSec,
          spectateTargetIdRef.current,
        );
        miniCtx.restore();
      };

      // ── Main 60FPS RAF Loop ────────────────────────────────────────────
      let rafId = 0;
      let prevMs = performance.now();
      let accumulator = 0;
      let lastHudPushMs = -Infinity;
      let lastMinimapMs = -Infinity;
      let lastSnapshotBroadcastMs = -Infinity;
      let matchOverEmitted = false;
      let matchOverHudPushed = false;
      let lastPhase = world?.phase ?? 'fighting';
      let lastOfferCount = 0;

      // Send initial snapshot for online-host right away so guests render immediately
      if (mode === 'online-host' && world) {
        callbacksRef.current.onHostBroadcastSnapshot?.(world, world.tick);
        lastSnapshotBroadcastMs = prevMs;
      }

      const frame = (nowMs: number): void => {
        rafId = window.requestAnimationFrame(frame);

        const rawDt = Math.max(0, (nowMs - prevMs) / 1000);
        const dt = Math.min(MAX_FRAME_DT, rawDt);
        prevMs = nowMs;
        const nowSec = nowMs / 1000;

        let activeState: RoyaleRenderState | null = null;

        if (mode === 'offline' || mode === 'online-host') {
          if (!world) return;

          // Apply queued remote skill picks on host
          if (mode === 'online-host') {
            const remotePicks =
              callbacksRef.current.consumeRemoteSkillPicks?.() ?? [];
            for (const pick of remotePicks) {
              applyPlayerSkillPick(world, pick.peerId, pick.skillId);
            }
          }

          // Apply local skill pick immediately (non-blocking)
          if (inp.pendingLocalPickSkillId) {
            applyPlayerSkillPick(world, localId, inp.pendingLocalPickSkillId);
            inp.pendingLocalPickSkillId = null;
          }

          accumulator += dt;
          let steps = 0;
          while (accumulator >= FIXED_SIM_DT && steps < MAX_SUBSTEPS) {
            const inputsById: Record<string, RoyaleInput> = {};

            if (mode === 'online-host') {
              const remoteBatch = callbacksRef.current.getRemoteInputs?.(nowMs);
              if (remoteBatch) {
                const staleSet = new Set(remoteBatch.stalePeerIds);
                for (const fighter of world.fighters) {
                  if (fighter.isBot || fighter.id === localId) continue;
                  if (staleSet.has(fighter.id)) {
                    fighter.botTakeover = true;
                  } else if (remoteBatch.inputs[fighter.id]) {
                    fighter.botTakeover = false;
                    inputsById[fighter.id] = remoteBatch.inputs[fighter.id];
                  }
                }
              }
            }

            inputsById[localId] = buildLocalInput(world, nowMs, steps === 0);
            stepRoyaleWorld(world, inputsById, FIXED_SIM_DT);

            accumulator -= FIXED_SIM_DT;
            steps += 1;
          }
          if (steps >= MAX_SUBSTEPS && accumulator > FIXED_SIM_DT) {
            accumulator = 0;
          }

          activeState = world;

          // Host 10Hz snapshot broadcast (and immediate flush on phase transition)
          if (mode === 'online-host') {
            const phaseChanged = world.phase !== lastPhase;
            if (
              phaseChanged ||
              nowMs - lastSnapshotBroadcastMs >= ROYALE_SNAPSHOT_INTERVAL_MS
            ) {
              callbacksRef.current.onHostBroadcastSnapshot?.(world, world.tick);
              lastSnapshotBroadcastMs = nowMs;
            }
          }
          lastPhase = world.phase;

          // Emit match result once when match concludes
          if (world.phase === 'matchOver' && !matchOverEmitted) {
            matchOverEmitted = true;
            const result = buildMatchResult(world);
            callbacksRef.current.onMatchOver?.(result);
            const localWin = result.winnerId === localId;
            playSfx(localWin ? 'win' : 'lose');
          }
        } else {
          // Online-guest mode: sample interpolated snapshot & send rate-limited input
          const sampled = callbacksRef.current.sampleRemoteState?.(nowMs) ?? null;
          activeState = sampled;

          const localInput = buildLocalInput(sampled, nowMs, true);
          callbacksRef.current.onGuestSendInput?.(localInput);
        }

        latestStateRef.current = activeState;

        if (!activeState) {
          // Waiting for first host snapshot in online-guest mode
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = '#0B1626';
          ctx.fillRect(0, 0, viewWidth, viewHeight);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '600 14px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            'Đang đồng bộ chiến trường...',
            viewWidth * 0.5,
            viewHeight * 0.5,
          );
          ctx.restore();
          return;
        }

        // Update camera, feedback SFX/shake, and render 2.5D frame
        updateCamera(activeState, dt);
        processFeedbackFromState(activeState, nowMs);

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderRoyaleFrame(
          ctx,
          activeState,
          localId,
          viewWidth,
          viewHeight,
          camera,
          nowSec,
          spectateTargetIdRef.current,
        );

        // League-style ground click ripple (green move / red attack) + target-lock ring
        const camOffsetX = viewWidth * 0.5 - camera.x;
        const camOffsetY = viewHeight * 0.5 - camera.y;
        if (inp.attackTarget) {
          let lockX: number | null = null;
          let lockY: number | null = null;
          let lockR = 24;
          if (inp.attackTarget.kind === 'fighter') {
            const tf = activeState.fighters.find(
              (f) => f.id === inp.attackTarget?.id && f.alive,
            );
            if (tf) {
              lockX = tf.x;
              lockY = tf.y;
              lockR = tf.radius + 9;
            }
          } else {
            const tc = activeState.chests.find(
              (c) => c.id === inp.attackTarget?.id && c.active && !c.opened,
            );
            if (tc) {
              lockX = tc.x;
              lockY = tc.y;
              lockR = tc.radius + 9;
            }
          }
          if (lockX !== null && lockY !== null) {
            const pulse = 1 + 0.08 * Math.sin(nowSec * 9);
            ctx.save();
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.ellipse(
              lockX + camOffsetX,
              lockY + camOffsetY + 6,
              lockR * pulse,
              lockR * 0.62 * pulse,
              0,
              0,
              Math.PI * 2,
            );
            ctx.stroke();
            ctx.restore();
          }
        }
        if (
          inp.moveTargetWorldX !== null &&
          inp.moveTargetWorldY !== null &&
          !inp.mouseMoveHeld
        ) {
          const tx = inp.moveTargetWorldX + camOffsetX;
          const ty = inp.moveTargetWorldY + camOffsetY;
          const isAtkMove = inp.attackMoveActive;
          ctx.save();
          ctx.strokeStyle = isAtkMove
            ? 'rgba(244, 63, 94, 0.6)'
            : 'rgba(52, 211, 153, 0.62)';
          ctx.fillStyle = isAtkMove
            ? 'rgba(254, 205, 211, 0.8)'
            : 'rgba(167, 243, 208, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(tx, ty, 9, 5.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tx, ty, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (nowMs < inp.moveClickFxUntilMs) {
          const t =
            1 - (inp.moveClickFxUntilMs - nowMs) / CLICK_MOVE_FX_DURATION_MS;
          const rx = inp.moveClickFxX + camOffsetX;
          const ry = inp.moveClickFxY + camOffsetY;
          const alpha = Math.max(0, 1 - t);
          const radiusX = 24 - t * 14;
          const radiusY = radiusX * 0.62;
          const isAtk = inp.moveClickFxKind === 'attack';
          ctx.save();
          ctx.strokeStyle = isAtk
            ? `rgba(244, 63, 94, ${(alpha * 0.95).toFixed(3)})`
            : `rgba(52, 211, 153, ${(alpha * 0.95).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(rx, ry, Math.max(3, radiusX), Math.max(2, radiusY), 0, 0, Math.PI * 2);
          ctx.stroke();
          // 4 subtle inward MOBA click chevrons
          ctx.strokeStyle = isAtk
            ? `rgba(254, 205, 211, ${(alpha * 0.9).toFixed(3)})`
            : `rgba(209, 250, 229, ${(alpha * 0.9).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          const arrowDist = 18 - t * 9;
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2 + Math.PI / 4;
            const ax = rx + Math.cos(ang) * arrowDist;
            const ay = ry + Math.sin(ang) * arrowDist * 0.62;
            const ix = rx + Math.cos(ang) * Math.max(3, arrowDist - 6);
            const iy = ry + Math.sin(ang) * Math.max(2, arrowDist - 6) * 0.62;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ix, iy);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.restore();

        // Synced Minimap canvas pass (~20Hz)
        if (nowMs - lastMinimapMs >= MINIMAP_UPDATE_INTERVAL_MS) {
          renderMinimapIfMounted(activeState, nowSec);
          lastMinimapMs = nowMs;
        }

        // Throttled HUD snapshot push (~18Hz, or immediately when offers/phase change)
        const localFighter = activeState.fighters.find((f) => f.id === localId);
        const currentOfferCount = localFighter?.pendingOffers.length ?? 0;
        const offersChanged = currentOfferCount !== lastOfferCount;
        const justFinished = matchOverEmitted && !matchOverHudPushed;

        if (
          offersChanged ||
          justFinished ||
          nowMs - lastHudPushMs >= HUD_UPDATE_INTERVAL_MS
        ) {
          lastOfferCount = currentOfferCount;
          if (justFinished) matchOverHudPushed = true;
          lastHudPushMs = nowMs;
          const rawHud = buildHudSnapshot(activeState, localId);
          const clonedHud: RoyaleHudSnapshot = {
            ...rawHud,
            storm: { ...rawHud.storm },
            localFighter: rawHud.localFighter
              ? {
                  ...rawHud.localFighter,
                  cooldowns: { ...rawHud.localFighter.cooldowns },
                  skills: { ...rawHud.localFighter.skills },
                  combos: [...rawHud.localFighter.combos],
                  pendingOffers: [...rawHud.localFighter.pendingOffers],
                }
              : null,
          };
          callbacksRef.current.onHudUpdate?.(clonedHud);
        }
      };

      rafId = window.requestAnimationFrame(frame);

      return () => {
        window.cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('blur', handleBlur);
        canvas.removeEventListener('mousemove', handleMouseMove);
        canvas.removeEventListener('mousedown', handleMouseDown);
        window.removeEventListener('mouseup', handleMouseUp);
        canvas.removeEventListener('contextmenu', handleContextMenu);
      };
    }, [mode, localId, roster, seed, difficulty, initialCountdownSec]);

    return (
      <div
        ref={containerRef}
        className={
          className ??
          'relative h-full w-full overflow-hidden select-none touch-none bg-[#0B1626]'
        }
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full cursor-crosshair"
        />
      </div>
    );
  },
);
