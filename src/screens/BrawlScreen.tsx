import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playSfx, setAudioPreferences } from '../audio/soundEngine';
import {
  RoyaleCanvas,
  type RoyaleCanvasHandle,
  type RoyaleTouchAction,
} from '../brawl/royale/render/RoyaleCanvas';
import { ROYALE_WEAPON_IDS } from '../brawl/royale/sim/catalog';
import type {
  RoyaleDifficulty,
  RoyaleFighterConfig,
  RoyaleHudSnapshot,
  RoyaleMatchResult,
  RoyaleSkillId,
  RoyaleWeaponId,
} from '../brawl/royale/sim/types';
import { RoyaleHud } from '../brawl/royale/ui/RoyaleHud';
import { RoyaleLobby } from '../brawl/royale/ui/RoyaleLobby';
import { RoyaleOnlineContainer } from '../brawl/royale/ui/RoyaleOnlineContainer';
import { RoyaleResult } from '../brawl/royale/ui/RoyaleResult';
import { BOT_ANIMAL_TITLES } from '../brawl/sim/constants';
import { ANIMALS, type AnimalId } from '../engine/types';
import { useProfileStore } from '../store/profileStore';

export interface BrawlScreenProps {
  initialRoomCode?: string;
  onBackToModeSelect: () => void;
}

type OfflinePhase = 'lobby' | 'playing' | 'matchOver';

const LOCAL_OFFLINE_ID = 'player';

function createMatchSeed(): number {
  return ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
}

function buildOfflineRoster(
  humanAnimal: AnimalId,
  humanWeapon: RoyaleWeaponId,
  totalFighters: 8 | 10 | 12,
  difficulty: RoyaleDifficulty,
): RoyaleFighterConfig[] {
  const roster: RoyaleFighterConfig[] = [
    {
      id: LOCAL_OFFLINE_ID,
      name: 'Bạn',
      animal: humanAnimal,
      weaponId: humanWeapon,
      isBot: false,
    },
  ];

  const allAnimals = ANIMALS.map((entry) => entry.id);
  const unusedAnimals = allAnimals.filter((id) => id !== humanAnimal);
  const botAnimalPool = [...unusedAnimals, humanAnimal];
  const weaponOffset =
    Math.max(0, ROYALE_WEAPON_IDS.indexOf(humanWeapon)) + 1;

  const botCount = Math.max(1, totalFighters - 1);
  for (let i = 0; i < botCount; i++) {
    const animal = botAnimalPool[i % botAnimalPool.length];
    const weaponId =
      ROYALE_WEAPON_IDS[(weaponOffset + i) % ROYALE_WEAPON_IDS.length];
    const baseTitle = BOT_ANIMAL_TITLES[animal] ?? `Bot ${i + 1}`;
    const cycle = Math.floor(i / botAnimalPool.length);
    const name = cycle > 0 ? `${baseTitle} ${cycle + 1}` : baseTitle;

    roster.push({
      id: `bot_${i + 1}`,
      name,
      animal,
      weaponId,
      isBot: true,
      difficulty,
    });
  }

  return roster;
}

export function BrawlScreen({
  initialRoomCode = '',
  onBackToModeSelect,
}: BrawlScreenProps) {
  const [playMode, setPlayMode] = useState<'offline' | 'online'>(() =>
    initialRoomCode ? 'online' : 'offline',
  );
  const {
    cookies,
    selectedAnimal,
    settings,
    selectAnimal,
    updateSettings,
    recordBrawlResult,
  } = useProfileStore();

  const [selectedWeapon, setSelectedWeapon] =
    useState<RoyaleWeaponId>('frostblade');
  const [offlineFighterCount, setOfflineFighterCount] = useState<8 | 10 | 12>(
    10,
  );
  const [difficulty, setDifficulty] = useState<RoyaleDifficulty>(
    () => settings.difficulty,
  );
  const [offlinePhase, setOfflinePhase] = useState<OfflinePhase>('lobby');
  const [matchNonce, setMatchNonce] = useState<number>(1);
  const [matchSeed, setMatchSeed] = useState<number>(() => createMatchSeed());
  const [hud, setHud] = useState<RoyaleHudSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<RoyaleMatchResult | null>(
    null,
  );
  const [cookiesEarned, setCookiesEarned] = useState<number>(0);

  const canvasRef = useRef<RoyaleCanvasHandle | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const recordedMatchNonceRef = useRef<number>(0);

  useEffect(() => {
    setAudioPreferences({ sfxEnabled: settings.sfxEnabled });
  }, [settings.sfxEnabled]);

  const roster = useMemo(
    () =>
      buildOfflineRoster(
        selectedAnimal,
        selectedWeapon,
        offlineFighterCount,
        difficulty,
      ),
    [difficulty, offlineFighterCount, selectedAnimal, selectedWeapon],
  );

  const handleChangeDifficulty = useCallback(
    (nextDifficulty: RoyaleDifficulty) => {
      setDifficulty(nextDifficulty);
      updateSettings({ difficulty: nextDifficulty });
    },
    [updateSettings],
  );

  const handleStartOffline = useCallback(() => {
    setMatchNonce((n) => n + 1);
    setMatchSeed(createMatchSeed());
    setHud(null);
    setMatchResult(null);
    setCookiesEarned(0);
    setOfflinePhase('playing');
    playSfx('roundStart');
  }, []);

  const handleReturnToLobby = useCallback(() => {
    setOfflinePhase('lobby');
    setHud(null);
    setMatchResult(null);
    setCookiesEarned(0);
  }, []);

  const handleOfflineMatchOver = useCallback(
    (result: RoyaleMatchResult) => {
      if (recordedMatchNonceRef.current !== matchNonce) {
        recordedMatchNonceRef.current = matchNonce;
        const localSummary = result.rankings.find(
          (entry) => entry.id === LOCAL_OFFLINE_ID,
        );
        const localPlacement =
          localSummary?.placement ?? Math.max(1, result.rankings.length);
        // RoyaleCanvas already plays win/lose SFX when emitting onMatchOver.
        const reward = recordBrawlResult(localPlacement);
        setCookiesEarned(reward);
      }
      setMatchResult(result);
      setOfflinePhase('matchOver');
    },
    [matchNonce, recordBrawlResult],
  );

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

  const handleSwitchToOffline = useCallback(() => {
    setOfflinePhase('lobby');
    setPlayMode('offline');
  }, []);

  if (playMode === 'online') {
    return (
      <RoyaleOnlineContainer
        initialRoomCode={initialRoomCode}
        selectedWeapon={selectedWeapon}
        onSelectWeapon={setSelectedWeapon}
        onSwitchToOffline={handleSwitchToOffline}
        onBackToModeSelect={onBackToModeSelect}
      />
    );
  }

  if (offlinePhase === 'lobby') {
    return (
      <RoyaleLobby
        mode="offline"
        selectedAnimal={selectedAnimal}
        selectedWeapon={selectedWeapon}
        cookies={cookies}
        offlineFighterCount={offlineFighterCount}
        offlineDifficulty={difficulty}
        onSelectAnimal={selectAnimal}
        onSelectWeapon={setSelectedWeapon}
        onChangeOfflineFighterCount={setOfflineFighterCount}
        onChangeOfflineDifficulty={handleChangeDifficulty}
        onChangeMode={setPlayMode}
        onStartOfflineMatch={handleStartOffline}
        onBackToModeSelect={onBackToModeSelect}
      />
    );
  }

  if (offlinePhase === 'matchOver' && matchResult) {
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-[#0B1626] select-none">
        <RoyaleResult
          result={matchResult}
          localFighterId={LOCAL_OFFLINE_ID}
          cookiesEarned={cookiesEarned}
          onPlayAgain={handleStartOffline}
          onSecondaryAction={handleReturnToLobby}
          onBackToModeSelect={onBackToModeSelect}
        />
      </div>
    );
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0B1626] select-none">
      <RoyaleCanvas
        key={`offline_${matchNonce}`}
        ref={canvasRef}
        mode="offline"
        localId={LOCAL_OFFLINE_ID}
        roster={roster}
        seed={matchSeed}
        difficulty={difficulty}
        minimapCanvasRef={minimapRef}
        onHudUpdate={setHud}
        onMatchOver={handleOfflineMatchOver}
      />

      <RoyaleHud
        hud={hud}
        minimapCanvasRef={minimapRef}
        onPickSkill={handlePickSkill}
        onVirtualMove={handleVirtualMove}
        onVirtualAction={handleVirtualAction}
        onTriggerAction={handleTriggerAction}
        sfxEnabled={settings.sfxEnabled}
        onToggleSfx={handleToggleSfx}
        onExit={handleReturnToLobby}
        exitLabel="Về sảnh"
      />
    </div>
  );
}

export default BrawlScreen;
