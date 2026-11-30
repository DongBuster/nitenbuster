import { useCallback, useEffect, useRef, useState } from 'react';
import { playSfx, setAudioPreferences } from '../../../audio/soundEngine';
import { useProfileStore } from '../../../store/profileStore';
import { useRoyaleRoom } from '../online/useRoyaleRoom';
import {
  RoyaleCanvas,
  type RoyaleCanvasHandle,
  type RoyaleTouchAction,
} from '../render/RoyaleCanvas';
import type {
  RoyaleHudSnapshot,
  RoyaleSkillId,
  RoyaleWeaponId,
} from '../sim/types';
import { RoyaleHud } from './RoyaleHud';
import { RoyaleLobby } from './RoyaleLobby';
import { RoyaleResult } from './RoyaleResult';

export interface RoyaleOnlineContainerProps {
  initialRoomCode?: string;
  selectedWeapon?: RoyaleWeaponId;
  onSelectWeapon?: (weapon: RoyaleWeaponId) => void;
  onSwitchToOffline: () => void;
  onBackToModeSelect: () => void;
  /**
   * Optional custom reward handler invoked once per finished online match.
   * Defaults to `useProfileStore().recordBrawlResult(placement)`.
   */
  onRecordResult?: (
    placement: number,
    totalFighters: number,
    kills: number,
  ) => number;
}

const ONLINE_COUNTDOWN_SEC = 3;

export function RoyaleOnlineContainer({
  initialRoomCode = '',
  selectedWeapon: controlledWeapon,
  onSelectWeapon: onControlledSelectWeapon,
  onSwitchToOffline,
  onBackToModeSelect,
  onRecordResult,
}: RoyaleOnlineContainerProps) {
  const {
    cookies,
    selectedAnimal,
    settings,
    selectAnimal,
    updateSettings,
    recordBrawlResult,
  } = useProfileStore();

  const [internalWeapon, setInternalWeapon] =
    useState<RoyaleWeaponId>('frostblade');
  const selectedWeapon = controlledWeapon ?? internalWeapon;
  const handleSelectWeapon = useCallback(
    (weapon: RoyaleWeaponId) => {
      if (onControlledSelectWeapon) {
        onControlledSelectWeapon(weapon);
      } else {
        setInternalWeapon(weapon);
      }
    },
    [onControlledSelectWeapon],
  );

  const room = useRoyaleRoom();
  const canvasRef = useRef<RoyaleCanvasHandle | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [hud, setHud] = useState<RoyaleHudSnapshot | null>(null);
  const [countdownDisplay, setCountdownDisplay] = useState<number>(
    ONLINE_COUNTDOWN_SEC,
  );
  const [cookiesEarned, setCookiesEarned] = useState<number>(0);
  const recordedMatchKeyRef = useRef<string>('');
  const lastPlayedCountdownRef = useRef<string>('');

  // Keep sound engine in sync with user settings
  useEffect(() => {
    setAudioPreferences({ sfxEnabled: settings.sfxEnabled });
  }, [settings.sfxEnabled]);

  // Reset per-match HUD & reward state whenever returning to idle/lobby or starting a new match
  useEffect(() => {
    if (room.phase === 'idle' || room.matchNonce === 0) {
      recordedMatchKeyRef.current = '';
      lastPlayedCountdownRef.current = '';
    }
    if (room.phase === 'idle' || room.phase === 'lobby') {
      setHud(null);
      setCookiesEarned(0);
    } else if (room.phase === 'countdown') {
      setHud(null);
      setCookiesEarned(0);
      setCountdownDisplay(ONLINE_COUNTDOWN_SEC);
    } else if (room.phase === 'fighting') {
      setCountdownDisplay(0);
      playSfx('roundStart');
    }
  }, [room.phase, room.matchNonce]);

  // Smooth local countdown number ticker while waiting for countdown -> fighting
  useEffect(() => {
    if (room.phase !== 'countdown') return;
    const interval = window.setInterval(() => {
      setCountdownDisplay((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [room.phase, room.matchNonce]);

  // Play countdown tick SFX in a dedicated effect (StrictMode-safe, no side effect in state updater)
  useEffect(() => {
    if (room.phase !== 'countdown' || countdownDisplay <= 0) return;
    const countdownKey = `${room.roomCode}:${room.matchNonce}:${countdownDisplay}`;
    if (lastPlayedCountdownRef.current === countdownKey) return;
    lastPlayedCountdownRef.current = countdownKey;
    playSfx('countdown');
  }, [countdownDisplay, room.matchNonce, room.phase, room.roomCode]);

  // Record online match result & award Cookies once per finished room match
  useEffect(() => {
    const matchKey = `${room.roomCode}:${room.matchNonce}`;
    if (
      room.phase !== 'matchOver' ||
      !room.matchResult ||
      recordedMatchKeyRef.current === matchKey
    ) {
      return;
    }

    recordedMatchKeyRef.current = matchKey;
    const totalFighters = room.matchResult.rankings.length;
    const localSummary = room.matchResult.rankings.find(
      (entry) => entry.id === room.myPeerId,
    );
    const placement = localSummary?.placement ?? Math.max(1, totalFighters);
    const kills = localSummary?.kills ?? 0;

    if (!room.isHost) {
      playSfx(placement === 1 ? 'win' : 'lose');
    }

    const earned = onRecordResult
      ? onRecordResult(placement, totalFighters, kills)
      : recordBrawlResult(placement);
    setCookiesEarned(earned);
  }, [
    onRecordResult,
    recordBrawlResult,
    room.isHost,
    room.matchNonce,
    room.matchResult,
    room.myPeerId,
    room.phase,
    room.roomCode,
  ]);

  const handlePickSkill = useCallback((skillId: RoyaleSkillId) => {
    canvasRef.current?.pickSkill(skillId);
  }, []);

  const handleVirtualMove = useCallback((x: number, y: number) => {
    canvasRef.current?.setVirtualMove(x, y);
  }, []);

  const handleVirtualAction = useCallback(
    (action: RoyaleTouchAction, pressed: boolean) => {
      canvasRef.current?.setVirtualAction(action, pressed);
    },
    [],
  );

  const handleTriggerAction = useCallback((action: RoyaleTouchAction) => {
    canvasRef.current?.triggerVirtualAction(action);
  }, []);

  const handleToggleSfx = useCallback(() => {
    updateSettings({ sfxEnabled: !settings.sfxEnabled });
  }, [settings.sfxEnabled, updateSettings]);

  const handleChangeLobbyMode = useCallback(
    (nextMode: 'offline' | 'online') => {
      if (nextMode === 'offline') {
        room.leaveRoom();
        onSwitchToOffline();
      }
    },
    [onSwitchToOffline, room],
  );

  // ── PHASE 1: IDLE OR WAITING ROOM LOBBY ──
  if (room.phase === 'idle' || room.phase === 'lobby') {
    return (
      <RoyaleLobby
        mode="online"
        selectedAnimal={selectedAnimal}
        selectedWeapon={selectedWeapon}
        cookies={cookies}
        onSelectAnimal={selectAnimal}
        onSelectWeapon={handleSelectWeapon}
        onChangeMode={handleChangeLobbyMode}
        onBackToModeSelect={onBackToModeSelect}
        room={room}
        initialRoomCode={initialRoomCode}
      />
    );
  }

  // ── PHASE 2: MATCH OVER RESULT SCREEN ──
  if (room.phase === 'matchOver' && room.matchResult) {
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-[#0B1626] select-none">
        <RoyaleResult
          result={room.matchResult}
          localFighterId={room.myPeerId}
          cookiesEarned={cookiesEarned}
          onPlayAgain={room.startMatch}
          onSecondaryAction={room.returnToLobby}
          onBackToModeSelect={room.leaveRoom}
          isOnline={true}
          isHost={room.isHost}
          primaryLabel="Chơi Trận Mới"
          secondaryLabel="Về Phòng Chờ"
          exitLabel="Rời Phòng"
        />
      </div>
    );
  }

  // ── PHASE 3: COUNTDOWN & FIGHTING LIVE ARENA ──
  const canvasKey = `${room.roomCode || 'online'}_${room.matchNonce}`;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0B1626] select-none">
      <RoyaleCanvas
        key={canvasKey}
        ref={canvasRef}
        mode={room.isHost ? 'online-host' : 'online-guest'}
        localId={room.myPeerId}
        roster={room.isHost ? room.roster : undefined}
        seed={room.matchSeed}
        difficulty={room.settings.difficulty}
        initialCountdownSec={room.isHost ? ONLINE_COUNTDOWN_SEC : 0}
        minimapCanvasRef={minimapCanvasRef}
        onHudUpdate={setHud}
        onMatchOver={room.isHost ? room.broadcastMatchOver : undefined}
        onHostBroadcastSnapshot={
          room.isHost ? room.broadcastSnapshot : undefined
        }
        getRemoteInputs={room.isHost ? room.getRemoteInputs : undefined}
        consumeRemoteSkillPicks={
          room.isHost ? room.consumePendingSkillPicks : undefined
        }
        sampleRemoteState={
          !room.isHost ? room.sampleInterpolatedSnapshot : undefined
        }
        onGuestSendInput={!room.isHost ? room.sendInput : undefined}
        onGuestSendPickSkill={!room.isHost ? room.sendPickSkill : undefined}
      />

      <RoyaleHud
        hud={hud}
        minimapCanvasRef={minimapCanvasRef}
        onPickSkill={handlePickSkill}
        onVirtualMove={handleVirtualMove}
        onVirtualAction={handleVirtualAction}
        onTriggerAction={handleTriggerAction}
        sfxEnabled={settings.sfxEnabled}
        onToggleSfx={handleToggleSfx}
        onExit={room.leaveRoom}
        exitLabel="Rời Phòng"
        isOnline={true}
        roomCode={room.roomCode}
        transportMode={room.transportStats.mode}
        countdownSec={countdownDisplay}
      />
    </div>
  );
}
