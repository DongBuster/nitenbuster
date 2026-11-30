import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { AnimalId } from '../../../engine/types';
import {
  HostStarTransport,
  type StarTransportStats,
} from '../../../online/p2p/starTransport';
import { generateRoomCode, normalizeRoomCode } from '../../../online/sanitize';
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from '../../../online/supabaseClient';
import { ROYALE_WEAPON_IDS } from '../sim/catalog';
import type {
  RoyaleFighterConfig,
  RoyaleInput,
  RoyaleMatchResult,
  RoyalePhase,
  RoyaleSkillId,
  RoyaleWeaponId,
  RoyaleWorldState,
} from '../sim/types';
import {
  DEFAULT_ROYALE_ROOM_SETTINGS,
  ROYALE_DISCONNECT_BOT_MS,
  ROYALE_INPUT_INTERVAL_MS,
  ROYALE_MAX_HUMANS,
  ROYALE_SNAPSHOT_INTERVAL_MS,
  buildOnlineRoyaleRoster,
  canStartRoyaleRoom,
  electRoyaleHost,
  isValidMatchSyncPayload,
  isValidPackedSnapshot,
  isValidRoomConfigPayload,
  packRoyaleSnapshot,
  sanitizeWireInputPayload,
  sanitizeWirePickSkillPayload,
  shouldSendRoyaleInput,
  sortRoyaleRoomMembers,
  unpackRoyaleSnapshot,
  type RoyaleClientViewState,
  type RoyaleFighterMeta,
  type RoyaleInputPayload,
  type RoyaleMatchSyncPayload,
  type RoyalePickSkillPayload,
  type RoyaleRoomConfigPayload,
  type RoyaleRoomMember,
  type RoyaleRoomSettings,
} from './protocol';
import { RoyaleSnapshotInterpolator } from './snapshotInterpolation';

export type RoyaleConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export type RoyaleRoomPhase = 'idle' | RoyalePhase;

export interface RoyalePendingSkillPick {
  peerId: string;
  skillId: RoyaleSkillId;
}

export interface RoyaleRemoteInputsBatch {
  inputs: Record<string, RoyaleInput>;
  stalePeerIds: string[];
}

const ROYALE_PEER_STORAGE_KEY = 'paws_brawl_royale_peer_id_v1';

const VALID_ANIMALS = new Set<AnimalId>([
  'dog',
  'cat',
  'duck',
  'shark',
  'dino',
  'panda',
  'chicken',
  'bunny',
]);

const VALID_WEAPONS = new Set<RoyaleWeaponId>(ROYALE_WEAPON_IDS);

const NEUTRAL_INPUT: RoyaleInput = {
  moveX: 0,
  moveY: 0,
  aimAngle: 0,
  basicAttack: false,
  skill1: false,
  skill2: false,
  dash: false,
  overdrive: false,
  pickSkillId: null,
};

const INITIAL_TRANSPORT_STATS: StarTransportStats = {
  mode: 'relay',
  p2pPeers: 0,
  totalPeers: 0,
};

function getOrCreatePeerId(): string {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const existing = window.sessionStorage.getItem(ROYALE_PEER_STORAGE_KEY);
      if (existing && existing.trim().length > 0) return existing;
      const generated = `royale-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(ROYALE_PEER_STORAGE_KEY, generated);
      return generated;
    } catch {
      // Fallback below
    }
  }
  return `royale-${Math.random().toString(36).slice(2, 10)}`;
}

function parsePresenceMembers(
  presenceState: Record<string, unknown[]>,
): RoyaleRoomMember[] {
  const byPeer = new Map<string, RoyaleRoomMember>();
  for (const entries of Object.values(presenceState)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      if (!raw || typeof raw !== 'object') continue;
      const m = raw as Partial<RoyaleRoomMember>;
      if (typeof m.peerId !== 'string' || typeof m.name !== 'string') continue;

      const animal: AnimalId =
        typeof m.animal === 'string' && VALID_ANIMALS.has(m.animal as AnimalId)
          ? (m.animal as AnimalId)
          : 'dog';
      const weaponId: RoyaleWeaponId =
        typeof m.weaponId === 'string' &&
        VALID_WEAPONS.has(m.weaponId as RoyaleWeaponId)
          ? (m.weaponId as RoyaleWeaponId)
          : 'frostblade';

      const candidate: RoyaleRoomMember = {
        peerId: m.peerId,
        name: m.name,
        animal,
        weaponId,
        ready: Boolean(m.ready),
        joinedAt: typeof m.joinedAt === 'number' ? m.joinedAt : Date.now(),
        ...(typeof m.isHost === 'boolean' ? { isHost: m.isHost } : {}),
      };

      const existing = byPeer.get(m.peerId);
      if (!existing || candidate.joinedAt <= existing.joinedAt) {
        byPeer.set(m.peerId, candidate);
      }
    }
  }
  return sortRoyaleRoomMembers(Array.from(byPeer.values()));
}

function buildFighterMetaMap(
  roster: readonly RoyaleFighterConfig[],
): Record<string, RoyaleFighterMeta> {
  const map: Record<string, RoyaleFighterMeta> = {};
  for (const f of roster) {
    map[f.id] = {
      name: f.name,
      animal: f.animal,
      weaponId: f.weaponId,
      isBot: f.isBot,
    };
  }
  return map;
}

export function useRoyaleRoom() {
  const myPeerId = useMemo(() => getOrCreatePeerId(), []);
  const configured = isSupabaseConfigured();

  const [status, setStatus] = useState<RoyaleConnectionStatus>('disconnected');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string>('');
  const [phase, setPhase] = useState<RoyaleRoomPhase>('idle');
  const [members, setMembers] = useState<RoyaleRoomMember[]>([]);
  const [settings, setSettings] = useState<RoyaleRoomSettings>(
    DEFAULT_ROYALE_ROOM_SETTINGS,
  );
  const [roster, setRoster] = useState<RoyaleFighterConfig[]>([]);
  const [matchNonce, setMatchNonce] = useState<number>(0);
  const [matchSeed, setMatchSeed] = useState<number>(0);
  const [matchResult, setMatchResult] = useState<RoyaleMatchResult | null>(null);
  const [lockedHostPeerId, setLockedHostPeerId] = useState<string | null>(null);
  const [transportStats, setTransportStats] = useState<StarTransportStats>(
    INITIAL_TRANSPORT_STATS,
  );

  const channelRef = useRef<RealtimeChannel | null>(null);
  const transportRef = useRef<HostStarTransport | null>(null);
  const myProfileRef = useRef<RoyaleRoomMember | null>(null);

  const settingsRef = useRef<RoyaleRoomSettings>(settings);
  settingsRef.current = settings;
  const phaseRef = useRef<RoyaleRoomPhase>(phase);
  phaseRef.current = phase;
  const membersRef = useRef<RoyaleRoomMember[]>(members);
  membersRef.current = members;
  const rosterRef = useRef<RoyaleFighterConfig[]>(roster);
  rosterRef.current = roster;
  const fighterMetaByIdRef = useRef<Record<string, RoyaleFighterMeta>>({});
  const matchNonceRef = useRef<number>(matchNonce);
  matchNonceRef.current = matchNonce;
  const matchSeedRef = useRef<number>(matchSeed);
  matchSeedRef.current = matchSeed;
  const matchResultRef = useRef<RoyaleMatchResult | null>(matchResult);
  matchResultRef.current = matchResult;
  const matchStartedAtMsRef = useRef<number>(0);
  const isHostRef = useRef<boolean>(false);

  const interpolatorRef = useRef<RoyaleSnapshotInterpolator>(
    new RoyaleSnapshotInterpolator(),
  );
  const remoteInputsRef = useRef<
    Record<string, { input: RoyaleInput; seq: number; receivedAtMs: number }>
  >({});
  const pendingSkillPicksRef = useRef<RoyalePendingSkillPick[]>([]);
  const lastSentInputRef = useRef<RoyaleInput | null>(null);
  const lastSentInputAtRef = useRef<number>(-Infinity);
  const inputSeqRef = useRef<number>(0);
  const pickSeqRef = useRef<number>(0);

  const isInActiveMatch = phase === 'countdown' || phase === 'fighting';

  const hostPeerId = useMemo(
    () =>
      isInActiveMatch && lockedHostPeerId
        ? lockedHostPeerId
        : electRoyaleHost(members),
    [isInActiveMatch, lockedHostPeerId, members],
  );
  const isHost = hostPeerId !== null && hostPeerId === myPeerId;
  isHostRef.current = isHost;

  const canStart = useMemo(
    () => isHost && canStartRoyaleRoom(members, settings),
    [isHost, members, settings],
  );

  const broadcast = useCallback((event: string, payload: unknown) => {
    const ch = channelRef.current;
    if (!ch) return;
    void ch.send({
      type: 'broadcast',
      event,
      payload,
    });
  }, []);

  const resetSessionTransientState = useCallback(() => {
    remoteInputsRef.current = {};
    pendingSkillPicksRef.current = [];
    lastSentInputRef.current = null;
    lastSentInputAtRef.current = -Infinity;
    inputSeqRef.current = 0;
    pickSeqRef.current = 0;
    interpolatorRef.current.reset();
  }, []);

  const cleanupChannel = useCallback(() => {
    transportRef.current?.dispose();
    transportRef.current = null;
    const ch = channelRef.current;
    channelRef.current = null;
    if (ch) {
      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase.removeChannel(ch);
      } else {
        void ch.unsubscribe();
      }
    }
    resetSessionTransientState();
    setTransportStats(INITIAL_TRANSPORT_STATS);
  }, [resetSessionTransientState]);

  useEffect(() => {
    return () => {
      cleanupChannel();
    };
  }, [cleanupChannel]);

  const connectToRoom = useCallback(
    (
      rawCode: string,
      playerName: string,
      animal: AnimalId,
      weaponId: RoyaleWeaponId,
      asHost = false,
    ) => {
      if (!configured) {
        setErrorMessage(
          'Chưa cấu hình Supabase Realtime (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).',
        );
        setStatus('error');
        return;
      }

      const cleanCode = normalizeRoomCode(rawCode);
      if (cleanCode.length < 4) {
        setErrorMessage('Mã phòng cần ít nhất 4 ký tự.');
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        setErrorMessage('Không thể khởi tạo kết nối Supabase Realtime.');
        setStatus('error');
        return;
      }

      cleanupChannel();
      phaseRef.current = 'lobby';
      rosterRef.current = [];
      fighterMetaByIdRef.current = {};
      matchNonceRef.current = 0;
      matchSeedRef.current = 0;
      matchResultRef.current = null;
      setLockedHostPeerId(null);
      setErrorMessage(null);
      setStatus('connecting');
      setRoomCode(cleanCode);
      setPhase('lobby');
      setRoster([]);
      setMatchNonce(0);
      setMatchSeed(0);
      setMatchResult(null);

      const profile: RoyaleRoomMember = {
        peerId: myPeerId,
        name: playerName.trim() || 'Người chơi',
        animal: VALID_ANIMALS.has(animal) ? animal : 'dog',
        weaponId: VALID_WEAPONS.has(weaponId) ? weaponId : 'frostblade',
        ready: false,
        joinedAt: Date.now(),
        isHost: asHost,
      };
      myProfileRef.current = profile;

      const channel = supabase.channel(`paws-brawl-royale:${cleanCode}`, {
        config: {
          broadcast: { self: false },
          presence: { key: myPeerId },
        },
      });
      channelRef.current = channel;

      const transport = new HostStarTransport({
        channel,
        myPeerId,
        fallbackBaseSnapshotIntervalMs: ROYALE_SNAPSHOT_INTERVAL_MS,
        fallbackBaseInputIntervalMs: ROYALE_INPUT_INTERVAL_MS,
      });
      transportRef.current = transport;

      channel.on('presence', { event: 'sync' }, () => {
        const parsed = parsePresenceMembers(channel.presenceState());
        setMembers(parsed);
      });

      channel.on('broadcast', { event: 'royale_room_config' }, ({ payload }) => {
        if (isHostRef.current) return;
        if (!isValidRoomConfigPayload(payload)) return;
        setSettings(payload.settings);
      });

      channel.on('broadcast', { event: 'royale_match_sync' }, ({ payload }) => {
        if (isHostRef.current) return;
        if (!isValidMatchSyncPayload(payload)) return;
        const data = payload;

        if (
          data.matchNonce !== matchNonceRef.current ||
          data.phase !== phaseRef.current
        ) {
          if (data.phase === 'countdown' || data.phase === 'lobby') {
            resetSessionTransientState();
          }
        }

        matchNonceRef.current = data.matchNonce;
        matchSeedRef.current = data.seed;
        phaseRef.current = data.phase;
        rosterRef.current = data.roster ?? [];
        fighterMetaByIdRef.current = buildFighterMetaMap(data.roster ?? []);
        matchResultRef.current = data.result ?? null;

        if (data.settings) {
          setSettings(data.settings);
        }

        if (
          (data.phase === 'countdown' || data.phase === 'fighting') &&
          data.hostPeerId
        ) {
          setLockedHostPeerId(data.hostPeerId);
        } else if (data.phase === 'lobby') {
          setLockedHostPeerId(null);
        }

        setMatchNonce(data.matchNonce);
        setMatchSeed(data.seed);
        setRoster(data.roster ?? []);
        setMatchResult(data.result ?? null);
        setPhase(data.phase);
      });

      transport.onMessage('royale_snapshot', (payload) => {
        if (isHostRef.current) return;
        if (!isValidPackedSnapshot(payload)) return;
        if (
          phaseRef.current !== 'countdown' &&
          phaseRef.current !== 'fighting'
        ) {
          return;
        }
        const unpacked = unpackRoyaleSnapshot(
          payload,
          fighterMetaByIdRef.current,
        );
        if (phaseRef.current === 'countdown' && unpacked.phase === 'fighting') {
          phaseRef.current = 'fighting';
          setPhase('fighting');
        }
        interpolatorRef.current.push(unpacked, performance.now());
      });

      transport.onMessage('royale_input', (payload) => {
        if (!isHostRef.current) return;
        const evt = sanitizeWireInputPayload(payload);
        if (!evt || evt.peerId === myPeerId) return;
        if (evt.matchNonce !== matchNonceRef.current) return;
        const nowMs = performance.now();
        const prev = remoteInputsRef.current[evt.peerId];
        if (prev && evt.seq <= prev.seq) {
          const gapMs = nowMs - prev.receivedAtMs;
          const isReconnectReset =
            gapMs > ROYALE_DISCONNECT_BOT_MS ||
            (evt.seq === 1 && gapMs > 1500);
          if (!isReconnectReset) return;
        }
        remoteInputsRef.current[evt.peerId] = {
          input: evt.input,
          seq: evt.seq,
          receivedAtMs: nowMs,
        };
        if (evt.input.pickSkillId) {
          pendingSkillPicksRef.current.push({
            peerId: evt.peerId,
            skillId: evt.input.pickSkillId,
          });
        }
      });

      transport.onMessage('royale_pick_skill', (payload) => {
        if (!isHostRef.current) return;
        const evt = sanitizeWirePickSkillPayload(payload);
        if (!evt || evt.peerId === myPeerId) return;
        if (evt.matchNonce !== matchNonceRef.current) return;
        pendingSkillPicksRef.current.push({
          peerId: evt.peerId,
          skillId: evt.skillId,
        });
      });

      channel.on('broadcast', { event: 'royale_sync_request' }, () => {
        if (!isHostRef.current) return;
        broadcast('royale_room_config', {
          settings: settingsRef.current,
        } satisfies RoyaleRoomConfigPayload);
        if (phaseRef.current !== 'idle' && phaseRef.current !== 'lobby') {
          broadcast('royale_match_sync', {
            matchNonce: matchNonceRef.current,
            hostPeerId: myPeerId,
            phase: phaseRef.current,
            seed: matchSeedRef.current,
            roster: rosterRef.current,
            settings: settingsRef.current,
            result: matchResultRef.current,
          } satisfies RoyaleMatchSyncPayload);
        }
      });

      channel.subscribe((subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          const currentMembers = parsePresenceMembers(channel.presenceState());
          if (
            currentMembers.length >= ROYALE_MAX_HUMANS &&
            !currentMembers.some((m) => m.peerId === myPeerId)
          ) {
            setErrorMessage(
              `Phòng đã đủ tối đa ${ROYALE_MAX_HUMANS} người chơi.`,
            );
            setStatus('error');
            setPhase('idle');
            cleanupChannel();
            return;
          }
          setStatus('connected');
          void channel.track(profile).then(() => {
            broadcast('royale_sync_request', { peerId: myPeerId });
          });
        } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
          setStatus('error');
          setErrorMessage('Mất kết nối tới phòng đấu. Vui lòng thử lại.');
        }
      });
    },
    [broadcast, cleanupChannel, configured, myPeerId, resetSessionTransientState],
  );

  const createRoom = useCallback(
    (playerName: string, animal: AnimalId, weaponId: RoyaleWeaponId) => {
      const code = generateRoomCode(6);
      connectToRoom(code, playerName, animal, weaponId, true);
    },
    [connectToRoom],
  );

  const joinRoom = useCallback(
    (
      code: string,
      playerName: string,
      animal: AnimalId,
      weaponId: RoyaleWeaponId,
    ) => {
      connectToRoom(code, playerName, animal, weaponId, false);
    },
    [connectToRoom],
  );

  const leaveRoom = useCallback(() => {
    cleanupChannel();
    myProfileRef.current = null;
    phaseRef.current = 'idle';
    rosterRef.current = [];
    fighterMetaByIdRef.current = {};
    matchResultRef.current = null;
    setLockedHostPeerId(null);
    setStatus('disconnected');
    setErrorMessage(null);
    setRoomCode('');
    setPhase('idle');
    setMembers([]);
    setRoster([]);
    setMatchNonce(0);
    setMatchSeed(0);
    setMatchResult(null);
  }, [cleanupChannel]);

  const setAnimal = useCallback((animal: AnimalId) => {
    const prev = myProfileRef.current;
    if (!prev || !channelRef.current) return;
    if (!VALID_ANIMALS.has(animal)) return;
    const next: RoyaleRoomMember = { ...prev, animal };
    myProfileRef.current = next;
    void channelRef.current.track(next);
  }, []);

  const setWeapon = useCallback((weaponId: RoyaleWeaponId) => {
    const prev = myProfileRef.current;
    if (!prev || !channelRef.current) return;
    if (!VALID_WEAPONS.has(weaponId)) return;
    const next: RoyaleRoomMember = { ...prev, weaponId };
    myProfileRef.current = next;
    void channelRef.current.track(next);
  }, []);

  const setReady = useCallback((ready?: boolean) => {
    const prev = myProfileRef.current;
    if (!prev || !channelRef.current) return;
    const next: RoyaleRoomMember = {
      ...prev,
      ready: typeof ready === 'boolean' ? ready : !prev.ready,
    };
    myProfileRef.current = next;
    void channelRef.current.track(next);
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<RoyaleRoomSettings>) => {
      if (!isHostRef.current) return;
      setSettings((prev) => {
        const next: RoyaleRoomSettings = {
          ...prev,
          ...partial,
          targetFighters: Math.min(
            12,
            Math.max(2, Math.round(partial.targetFighters ?? prev.targetFighters)),
          ),
        };
        settingsRef.current = next;
        broadcast('royale_room_config', {
          settings: next,
        } satisfies RoyaleRoomConfigPayload);
        return next;
      });
    },
    [broadcast],
  );

  const startMatch = useCallback(() => {
    if (!isHostRef.current) return;
    if (!canStartRoyaleRoom(membersRef.current, settingsRef.current)) return;

    const nextRoster = buildOnlineRoyaleRoster(
      membersRef.current,
      settingsRef.current,
    );
    const nextNonce = matchNonceRef.current + 1;
    const nextSeed = Math.floor(Math.random() * 0x7fffffff) + 1;

    resetSessionTransientState();
    matchStartedAtMsRef.current = performance.now();
    matchNonceRef.current = nextNonce;
    matchSeedRef.current = nextSeed;
    rosterRef.current = nextRoster;
    fighterMetaByIdRef.current = buildFighterMetaMap(nextRoster);
    matchResultRef.current = null;
    phaseRef.current = 'countdown';

    setLockedHostPeerId(myPeerId);
    setMatchNonce(nextNonce);
    setMatchSeed(nextSeed);
    setRoster(nextRoster);
    setMatchResult(null);
    setPhase('countdown');

    broadcast('royale_match_sync', {
      matchNonce: nextNonce,
      hostPeerId: myPeerId,
      phase: 'countdown',
      seed: nextSeed,
      roster: nextRoster,
      settings: settingsRef.current,
      result: null,
    } satisfies RoyaleMatchSyncPayload);
  }, [broadcast, myPeerId, resetSessionTransientState]);

  const returnToLobby = useCallback(() => {
    if (!isHostRef.current) return;
    resetSessionTransientState();
    phaseRef.current = 'lobby';
    rosterRef.current = [];
    fighterMetaByIdRef.current = {};
    matchResultRef.current = null;

    setLockedHostPeerId(null);
    setPhase('lobby');
    setRoster([]);
    setMatchResult(null);

    broadcast('royale_match_sync', {
      matchNonce: matchNonceRef.current,
      hostPeerId: myPeerId,
      phase: 'lobby',
      seed: 0,
      roster: [],
      settings: settingsRef.current,
      result: null,
    } satisfies RoyaleMatchSyncPayload);
  }, [broadcast, myPeerId, resetSessionTransientState]);

  useEffect(() => {
    if (status !== 'connected' || !hostPeerId) return;
    transportRef.current?.syncPeers({
      isHost,
      hostPeerId,
      peerIds: members.map((m) => m.peerId),
    });
    const nextStats = transportRef.current?.getStats();
    if (nextStats) {
      setTransportStats((prev) =>
        prev.mode === nextStats.mode &&
        prev.p2pPeers === nextStats.p2pPeers &&
        prev.totalPeers === nextStats.totalPeers
          ? prev
          : nextStats,
      );
    }
  }, [hostPeerId, isHost, members, status]);

  useEffect(() => {
    if (status !== 'connected') return;
    const timer = window.setInterval(() => {
      const nextStats = transportRef.current?.getStats();
      if (!nextStats) return;
      setTransportStats((prev) =>
        prev.mode === nextStats.mode &&
        prev.p2pPeers === nextStats.p2pPeers &&
        prev.totalPeers === nextStats.totalPeers
          ? prev
          : nextStats,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const sendInput = useCallback(
    (input: RoyaleInput) => {
      if (isHostRef.current) return;
      const transport = transportRef.current;
      if (!transport) return;

      const nowMs = performance.now();
      const prev = lastSentInputRef.current;
      const elapsedMs = Number.isFinite(lastSentInputAtRef.current)
        ? Math.max(0, nowMs - lastSentInputAtRef.current)
        : Infinity;

      if (!shouldSendRoyaleInput(prev, input, elapsedMs)) {
        return;
      }

      const isUrgentAction =
        !prev ||
        (input.basicAttack && !prev.basicAttack) ||
        (input.skill1 && !prev.skill1) ||
        (input.skill2 && !prev.skill2) ||
        (input.dash && !prev.dash) ||
        (input.overdrive && !prev.overdrive) ||
        Boolean(input.pickSkillId && input.pickSkillId !== prev.pickSkillId);

      inputSeqRef.current += 1;
      const payload: RoyaleInputPayload = {
        matchNonce: matchNonceRef.current,
        peerId: myPeerId,
        seq: inputSeqRef.current,
        input: { ...input, seq: inputSeqRef.current },
      };

      let sendResult = transport.sendToHost('royale_input', payload);
      if (isUrgentAction && (sendResult === 'throttled' || sendResult === 'dropped')) {
        sendResult = transport.sendToHost('royale_input', payload, {
          forceFallback: true,
        });
      }

      if (sendResult !== 'throttled' && sendResult !== 'dropped') {
        lastSentInputRef.current = {
          ...input,
          skill1: false,
          skill2: false,
          dash: false,
          overdrive: false,
          pickSkillId: null,
        };
        lastSentInputAtRef.current = nowMs;
      }
    },
    [myPeerId],
  );

  const sendPickSkill = useCallback(
    (skillId: RoyaleSkillId) => {
      if (isHostRef.current) {
        pendingSkillPicksRef.current.push({ peerId: myPeerId, skillId });
        return;
      }
      const transport = transportRef.current;
      if (!transport) return;

      pickSeqRef.current += 1;
      const payload: RoyalePickSkillPayload = {
        matchNonce: matchNonceRef.current,
        peerId: myPeerId,
        skillId,
        seq: pickSeqRef.current,
      };
      const sendResult = transport.sendToHost('royale_pick_skill', payload);
      if (sendResult === 'throttled') {
        transport.sendToHost('royale_pick_skill', payload, {
          forceFallback: true,
        });
      }
    },
    [myPeerId],
  );

  const broadcastSnapshot = useCallback(
    (world: RoyaleWorldState, tick: number) => {
      if (!isHostRef.current) return;
      if (phaseRef.current === 'countdown' && world.phase === 'fighting') {
        phaseRef.current = 'fighting';
        setPhase('fighting');
        broadcast('royale_match_sync', {
          matchNonce: matchNonceRef.current,
          hostPeerId: myPeerId,
          phase: 'fighting',
          seed: matchSeedRef.current,
          roster: rosterRef.current,
          settings: settingsRef.current,
          result: null,
        } satisfies RoyaleMatchSyncPayload);
      }
      const packed = packRoyaleSnapshot(world, tick);
      transportRef.current?.sendFromHost('royale_snapshot', packed);
    },
    [broadcast, myPeerId],
  );

  const broadcastMatchOver = useCallback(
    (result: RoyaleMatchResult) => {
      if (!isHostRef.current) return;
      phaseRef.current = 'matchOver';
      matchResultRef.current = result;
      setPhase('matchOver');
      setMatchResult(result);

      broadcast('royale_match_sync', {
        matchNonce: matchNonceRef.current,
        hostPeerId: myPeerId,
        phase: 'matchOver',
        seed: matchSeedRef.current,
        roster: rosterRef.current,
        settings: settingsRef.current,
        result,
      } satisfies RoyaleMatchSyncPayload);
    },
    [broadcast, myPeerId],
  );

  const getRemoteInputs = useCallback(
    (nowMs: number = performance.now()): RoyaleRemoteInputsBatch => {
      const inputs: Record<string, RoyaleInput> = {};
      const stalePeerIds: string[] = [];

      for (const fighter of rosterRef.current) {
        if (fighter.isBot || fighter.id === myPeerId) continue;
        const rec = remoteInputsRef.current[fighter.id];

        if (!rec) {
          if (
            matchStartedAtMsRef.current > 0 &&
            nowMs - matchStartedAtMsRef.current > ROYALE_DISCONNECT_BOT_MS
          ) {
            stalePeerIds.push(fighter.id);
          } else {
            inputs[fighter.id] = NEUTRAL_INPUT;
          }
          continue;
        }

        if (nowMs - rec.receivedAtMs > ROYALE_DISCONNECT_BOT_MS) {
          stalePeerIds.push(fighter.id);
          continue;
        }

        inputs[fighter.id] = rec.input;
        // Consume one-shot action impulses after one 60Hz host step
        remoteInputsRef.current[fighter.id] = {
          ...rec,
          input: {
            ...rec.input,
            skill1: false,
            skill2: false,
            dash: false,
            overdrive: false,
            pickSkillId: null,
          },
        };
      }

      return { inputs, stalePeerIds };
    },
    [myPeerId],
  );

  const consumePendingSkillPicks = useCallback((): RoyalePendingSkillPick[] => {
    if (pendingSkillPicksRef.current.length === 0) return [];
    const batch = pendingSkillPicksRef.current;
    pendingSkillPicksRef.current = [];
    return batch;
  }, []);

  const sampleInterpolatedSnapshot = useCallback(
    (nowMs: number = performance.now()): RoyaleClientViewState | null => {
      return interpolatorRef.current.sample(nowMs);
    },
    [],
  );

  const myMember = useMemo(
    () => members.find((m) => m.peerId === myPeerId) ?? null,
    [members, myPeerId],
  );

  return {
    configured,
    myPeerId,
    status,
    errorMessage,
    roomCode,
    phase,
    members,
    myMember,
    hostPeerId,
    isHost,
    settings,
    canStart,
    roster,
    matchNonce,
    matchSeed,
    matchResult,
    transportStats,
    interpolatorRef,
    createRoom,
    joinRoom,
    leaveRoom,
    setAnimal,
    setWeapon,
    setReady,
    updateSettings,
    startMatch,
    returnToLobby,
    sendInput,
    sendPickSkill,
    broadcastSnapshot,
    broadcastMatchOver,
    getRemoteInputs,
    consumePendingSkillPicks,
    sampleInterpolatedSnapshot,
  };
}

export type RoyaleRoomHandle = ReturnType<typeof useRoyaleRoom>;
