import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Cookie,
  Copy,
  Crown,
  Link2,
  LogOut,
  Plus,
  Radio,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Users,
  Wifi,
} from 'lucide-react';
import { playSfx } from '../../../audio/soundEngine';
import { AnimalAvatar } from '../../../components/AnimalAvatar';
import { ANIMALS, type AnimalId } from '../../../engine/types';
import { normalizeRoomCode } from '../../../online/sanitize';
import {
  ROYALE_MAX_HUMANS,
  buildOnlineRoyaleRoster,
} from '../online/protocol';
import type { RoyaleRoomHandle } from '../online/useRoyaleRoom';
import { RoyaleWeaponArt } from './RoyaleWeaponArt';
import {
  ROYALE_WEAPONS,
  ROYALE_WEAPON_IDS,
} from '../sim/catalog';
import type {
  RoyaleDifficulty,
  RoyaleWeaponId,
} from '../sim/types';

export type RoyaleLobbyMode = 'offline' | 'online';

export interface RoyaleLobbyProps {
  mode: RoyaleLobbyMode;
  selectedAnimal: AnimalId;
  selectedWeapon: RoyaleWeaponId;
  cookies: number;
  onSelectAnimal: (animal: AnimalId) => void;
  onSelectWeapon: (weapon: RoyaleWeaponId) => void;
  onChangeMode: (mode: RoyaleLobbyMode) => void;
  onBackToModeSelect: () => void;

  // Offline setup controls
  offlineFighterCount?: 8 | 10 | 12;
  offlineDifficulty?: RoyaleDifficulty;
  onChangeOfflineFighterCount?: (count: 8 | 10 | 12) => void;
  onChangeOfflineDifficulty?: (difficulty: RoyaleDifficulty) => void;
  onStartOfflineMatch?: () => void;

  // Online room state & deep-link code
  room?: RoyaleRoomHandle;
  initialRoomCode?: string;
}

const NAME_STORAGE_KEY = 'paws_brawl_player_name_v1';
const OFFLINE_FIGHTER_COUNTS = [8, 10, 12] as const;
const ONLINE_TARGET_COUNTS = [6, 8, 10, 12] as const;
const DIFFICULTIES: ReadonlyArray<{ id: RoyaleDifficulty; label: string }> = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

function readSavedPlayerName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(NAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function formatTransportLabel(mode: 'p2p' | 'hybrid' | 'relay'): string {
  if (mode === 'p2p') return 'P2P';
  if (mode === 'hybrid') return 'P2P + Relay';
  return 'Relay';
}

export function RoyaleLobby({
  mode,
  selectedAnimal,
  selectedWeapon,
  cookies,
  onSelectAnimal,
  onSelectWeapon,
  onChangeMode,
  onBackToModeSelect,
  offlineFighterCount = 10,
  offlineDifficulty = 'medium',
  onChangeOfflineFighterCount,
  onChangeOfflineDifficulty,
  onStartOfflineMatch,
  room,
  initialRoomCode = '',
}: RoyaleLobbyProps) {
  const [playerName, setPlayerName] = useState<string>(() => {
    const saved = readSavedPlayerName();
    if (saved.trim()) return saved;
    const meta = ANIMALS.find((a) => a.id === selectedAnimal) ?? ANIMALS[0];
    return meta.name;
  });
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() =>
    normalizeRoomCode(initialRoomCode),
  );
  const [copiedMode, setCopiedMode] = useState<'code' | 'link' | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCodeInput(normalizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  const inOnlineWaitingRoom = mode === 'online' && room?.phase === 'lobby';
  const activeWeapon = ROYALE_WEAPONS[selectedWeapon];

  const previewOnlineRoster = useMemo(() => {
    if (!inOnlineWaitingRoom || !room) return [];
    return buildOnlineRoyaleRoster(room.members, room.settings);
  }, [inOnlineWaitingRoom, room]);

  const botPreviewCount = previewOnlineRoster.filter((f) => f.isBot).length;
  const unreadyGuestCount = room
    ? room.members.filter((m) => m.peerId !== room.hostPeerId && !m.ready).length
    : 0;

  const savePlayerName = (name: string) => {
    setPlayerName(name);
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, name);
    } catch {
      // Ignore localStorage quota/private mode errors
    }
  };

  const handleSelectAnimal = (animal: AnimalId) => {
    playSfx('click');
    onSelectAnimal(animal);
    if (inOnlineWaitingRoom && room) {
      room.setAnimal(animal);
    }
  };

  const handleSelectWeapon = (weaponId: RoyaleWeaponId) => {
    playSfx('click');
    onSelectWeapon(weaponId);
    if (inOnlineWaitingRoom && room) {
      room.setWeapon(weaponId);
    }
  };

  const handleCopyInvite = async (kind: 'code' | 'link') => {
    if (!room?.roomCode || typeof navigator === 'undefined') return;
    const text =
      kind === 'code'
        ? room.roomCode
        : `${window.location.origin}${window.location.pathname}?brawlRoom=${room.roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(kind);
      setStatusAnnouncement(
        kind === 'code'
          ? `Đã sao chép mã phòng ${room.roomCode} vào bộ nhớ tạm.`
          : `Đã sao chép liên kết mời phòng ${room.roomCode} vào bộ nhớ tạm.`,
      );
      playSfx('click');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedMode(null);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setStatusAnnouncement('Không thể sao chép tự động. Vui lòng chọn và chép thủ công.');
    }
  };

  return (
    <div className="min-h-dvh bg-[#0c1522] bg-[radial-gradient(circle_at_50%_0%,_#1e3652_0%,_#09101a_70%)] text-[#F8FAFC] selection:bg-amber-300 selection:text-[#1B110B]">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-between px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {inOnlineWaitingRoom && room ? (
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  room.leaveRoom();
                }}
                className="btn-tactile-wood touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-rose-400/35 px-3.5 py-2 text-xs font-black text-rose-100 shadow-md focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <LogOut className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                <span>Rời Phòng</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onBackToModeSelect();
                }}
                className="btn-tactile-wood touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-sky-400/30 px-3.5 py-2 text-xs font-black text-amber-100 shadow-md focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Quay lại</span>
              </button>
            )}

            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-950/70 px-3 py-0.5 text-[11px] font-bold tracking-wide text-cyan-200">
                <Snowflake className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>PAWS Arena · Weapon Royale 2.5D</span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-black tracking-tight text-balance text-white sm:text-3xl">
                {inOnlineWaitingRoom && room
                  ? `Phòng Sinh Tồn #${room.roomCode}`
                  : 'Đấu Trường Sinh Tồn Vũ Khí'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!inOnlineWaitingRoom && (
              <div
                role="group"
                aria-label="Chọn chế độ chơi"
                className="inline-flex rounded-2xl border border-sky-400/25 bg-[#0b1523]/90 p-1 shadow-inner"
              >
                <button
                  type="button"
                  aria-pressed={mode === 'offline'}
                  onClick={() => {
                    if (mode === 'offline') return;
                    playSfx('click');
                    onChangeMode('offline');
                  }}
                  className={`touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    mode === 'offline'
                      ? 'btn-tactile-amber text-[#1B110B]'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chơi Offline (Bot)</span>
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'online'}
                  onClick={() => {
                    if (mode === 'online') return;
                    playSfx('click');
                    onChangeMode('online');
                  }}
                  className={`touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    mode === 'online'
                      ? 'btn-tactile-sky text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Phòng Online (2–4 người + Bot)</span>
                </button>
              </div>
            )}

            <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/30 bg-[#142030]/90 px-4 py-2 text-sm font-black text-amber-200 shadow-md">
              <Cookie className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>{cookies.toLocaleString()} Cookies</span>
            </div>
          </div>
        </header>

        {/* Online Error / Supabase Config Warning */}
        {mode === 'online' && room && (room.errorMessage || !room.configured) && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-2xl border border-rose-400/50 bg-rose-950/75 px-4 py-3 text-xs font-bold text-rose-100 shadow-lg"
          >
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-rose-300"
              aria-hidden="true"
            />
            <span>
              {room.errorMessage ||
                'Chế độ Online cần cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY. Bạn vẫn có thể chơi Offline với Bot ngay lập tức.'}
            </span>
          </div>
        )}

        {/* ── VIEW A: OFFLINE SETUP ───────────────────────────────────────── */}
        {mode === 'offline' && (
          <main className="my-5 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Animal + 4 Weapons */}
            <section className="flex flex-col justify-between gap-5 rounded-3xl border-2 border-sky-900/45 bg-[#122032] p-5 shadow-2xl sm:p-6 lg:col-span-8">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-black uppercase tracking-wider text-sky-300">
                    1. Chọn Chiến Binh Thú Cưng
                  </h2>
                  <span className="text-xs font-bold text-slate-400">
                    {ANIMALS.find((a) => a.id === selectedAnimal)?.name}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {ANIMALS.map((a) => {
                    const active = a.id === selectedAnimal;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectAnimal(a.id)}
                        className={`touch-target flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          active
                            ? 'btn-tactile-amber border-amber-300'
                            : 'border-sky-900/40 bg-black/25 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <AnimalAvatar
                          animal={a.id}
                          size="lg"
                          className={active ? 'ring-amber-950/35' : ''}
                        />
                        <span
                          className={`truncate text-[11px] font-black ${
                            active ? 'text-[#26160b]' : 'text-white'
                          }`}
                        >
                          {a.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 4 Weapons Grid */}
                <div className="mt-6 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-black uppercase tracking-wider text-amber-300">
                    2. Chọn Vũ Khí Cận Chiến (4 Vũ Khí)
                  </h2>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-black text-slate-950"
                    style={{ backgroundColor: activeWeapon.accentColor }}
                  >
                    {activeWeapon.name}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ROYALE_WEAPON_IDS.map((weaponId) => {
                    const w = ROYALE_WEAPONS[weaponId];
                    const active = weaponId === selectedWeapon;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectWeapon(w.id)}
                        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          active
                            ? 'bg-[#0d1c2f] shadow-lg'
                            : 'border-white/10 bg-[#0b1523]/80 hover:border-white/25 hover:bg-[#0f1d30]'
                        }`}
                        style={
                          active
                            ? {
                                borderColor: w.accentColor,
                                boxShadow: `0 0 22px ${w.accentColor}30`,
                              }
                            : undefined
                        }
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <span
                                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 bg-[#081322] shadow-lg"
                                style={{
                                  borderColor: active ? w.accentColor : `${w.accentColor}55`,
                                  boxShadow: active
                                    ? `0 0 18px ${w.accentColor}40, inset 0 0 14px ${w.accentColor}26`
                                    : `inset 0 0 10px ${w.accentColor}1c`,
                                }}
                              >
                                <RoyaleWeaponArt weaponId={w.id} className="h-12 w-12" />
                              </span>
                              <div>
                                <div className="font-display text-base font-black text-white">
                                  {w.name}
                                </div>
                                <div
                                  className="text-[11px] font-extrabold"
                                  style={{ color: w.accentColor }}
                                >
                                  {w.role}
                                </div>
                              </div>
                            </div>
                            {active && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
                                <Check className="h-3 w-3" aria-hidden="true" />
                                Đã chọn
                              </span>
                            )}
                          </div>

                          <div className="mt-3 space-y-1.5 text-[11px] leading-snug text-slate-300">
                            <div className="flex items-start gap-1.5">
                              <kbd className="mt-0.5 shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-100">
                                LMB
                              </kbd>
                              <span>
                                <strong className="text-white">{w.basic.name}:</strong>{' '}
                                {w.basic.damage} dmg · {w.basic.cooldownSec}s
                              </span>
                            </div>
                            <div className="flex items-start gap-1.5">
                              <kbd className="mt-0.5 shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-200">
                                Q
                              </kbd>
                              <span>
                                <strong className="text-sky-100">{w.skill1.name}:</strong>{' '}
                                {w.skill1.description}
                              </span>
                            </div>
                            <div className="flex items-start gap-1.5">
                              <kbd className="mt-0.5 shrink-0 rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-violet-200">
                                W
                              </kbd>
                              <span>
                                <strong className="text-violet-100">{w.skill2.name}:</strong>{' '}
                                {w.skill2.description}
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Right: Offline Match Settings & Start CTA */}
            <section className="flex flex-col justify-between gap-5 rounded-3xl border-2 border-amber-400/30 bg-[#122032] p-5 shadow-2xl sm:p-6 lg:col-span-4">
              <div className="space-y-5">
                <div>
                  <h2 className="text-xs font-black uppercase tracking-wider text-amber-300">
                    3. Cài Đặt Trận Sinh Tồn
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Farm XP, chọn thẻ kỹ năng nhanh bằng phím <kbd className="rounded bg-white/10 px-1 font-mono">1</kbd>{' '}
                    <kbd className="rounded bg-white/10 px-1 font-mono">2</kbd>{' '}
                    <kbd className="rounded bg-white/10 px-1 font-mono">3</kbd> và kích hoạt 8 Hợp Kích Combo!
                  </p>
                </div>

                {/* Fighter Count */}
                <div>
                  <div className="text-xs font-black text-sky-200">
                    Tổng Số Đấu Thủ ({offlineFighterCount} đấu thủ)
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {OFFLINE_FIGHTER_COUNTS.map((count) => {
                      const active = offlineFighterCount === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            playSfx('click');
                            onChangeOfflineFighterCount?.(count);
                          }}
                          className={`touch-target cursor-pointer rounded-xl py-2.5 text-sm font-black transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                            active
                              ? 'btn-tactile-amber text-[#1B110B]'
                              : 'border border-sky-900/45 bg-black/25 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {count}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bot Difficulty */}
                <div>
                  <div className="text-xs font-black text-sky-200">
                    Độ Khó Bot AI
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {DIFFICULTIES.map((diff) => {
                      const active = offlineDifficulty === diff.id;
                      return (
                        <button
                          key={diff.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            playSfx('click');
                            onChangeOfflineDifficulty?.(diff.id);
                          }}
                          className={`touch-target cursor-pointer rounded-xl py-2.5 text-xs font-black transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                            active
                              ? 'btn-tactile-sky text-white'
                              : 'border border-sky-900/45 bg-black/25 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {diff.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactical Highlights */}
                <div className="space-y-2.5 rounded-2xl border border-cyan-400/20 bg-[#0b1523] p-4 text-xs text-slate-200">
                  <div className="flex items-center gap-2 font-black text-cyan-300">
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Luật Chơi Weapon Royale</span>
                  </div>
                  <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-300">
                    <li>
                      • <strong className="text-white">5 Vùng Bản Đồ:</strong> Rừng Thông Ẩn Thân, Di Tích Băng, Hồ Trượt Tăng Tốc, Mỏ Pha Lê & Đấu Trường Trung Tâm.
                    </li>
                    <li>
                      • <strong className="text-amber-200">01:30 Truy Nã Kẻ Mạnh Nhất:</strong> Top 1 Lực Chiến (CP) lộ vị trí toàn bản đồ — hạ gục nhận 100% XP + hồi 50% HP + +1 Cấp tức thì!
                    </li>
                    <li>
                      • <strong className="text-violet-200">Điều Khiển:</strong> Chuột Trái di chuyển (đất) hoặc đánh địch/rương, <kbd className="rounded bg-white/10 px-1 font-mono">Q</kbd>/<kbd className="rounded bg-white/10 px-1 font-mono">W</kbd> Chiêu, <kbd className="rounded bg-white/10 px-1 font-mono">E</kbd> Lướt, <kbd className="rounded bg-white/10 px-1 font-mono">R</kbd> Chiêu cuối, <kbd className="rounded bg-white/10 px-1 font-mono">S</kbd> Dừng.
                    </li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onStartOfflineMatch?.();
                }}
                className="btn-tactile-amber touch-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black text-[#1B110B] focus-visible:outline-2 focus-visible:outline-white"
              >
                <Swords className="h-5 w-5" aria-hidden="true" />
                <span>Bắt Đầu Sinh Tồn</span>
              </button>
            </section>
          </main>
        )}

        {/* ── VIEW B: ONLINE IDLE (CREATE OR JOIN ROOM) ───────────────────── */}
        {mode === 'online' && room && room.phase === 'idle' && (
          <main className="my-5 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Name + Animal + Weapon Selection */}
            <section className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-sky-900/45 bg-[#122032] p-5 shadow-2xl sm:p-6 lg:col-span-7">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-sky-300">
                  Tên Hiển Thị Trong Phòng
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => savePlayerName(e.target.value)}
                    placeholder="Nhập tên của bạn..."
                    className="mt-2 w-full rounded-2xl border border-sky-400/30 bg-[#0b1523] px-4 py-3 text-sm font-bold text-white outline-none transition focus:border-amber-300"
                  />
                </label>

                <h2 className="mt-5 text-xs font-black uppercase tracking-wider text-sky-300">
                  Chọn Chiến Binh Thú Cưng
                </h2>
                <div className="mt-2.5 grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {ANIMALS.map((a) => {
                    const active = a.id === selectedAnimal;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectAnimal(a.id)}
                        className={`touch-target flex cursor-pointer flex-col items-center gap-1 rounded-2xl border p-2 text-center transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          active
                            ? 'btn-tactile-amber border-amber-300'
                            : 'border-sky-900/40 bg-black/25 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <AnimalAvatar
                          animal={a.id}
                          size="lg"
                          className={active ? 'ring-amber-950/35' : ''}
                        />
                        <span
                          className={`truncate text-[10px] font-black ${
                            active ? 'text-[#26160b]' : 'text-white'
                          }`}
                        >
                          {a.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <h2 className="mt-5 text-xs font-black uppercase tracking-wider text-amber-300">
                  Chọn Vũ Khí Cận Chiến (4 Vũ Khí)
                </h2>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ROYALE_WEAPON_IDS.map((weaponId) => {
                    const w = ROYALE_WEAPONS[weaponId];
                    const active = weaponId === selectedWeapon;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectWeapon(w.id)}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border-2 p-3 text-left transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          active
                            ? 'bg-[#0d1c2f]'
                            : 'border-white/10 bg-[#0b1523]/80 hover:border-white/25'
                        }`}
                        style={
                          active
                            ? {
                                borderColor: w.accentColor,
                                boxShadow: `0 0 18px ${w.accentColor}28`,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-[#081322] shadow"
                          style={{
                            borderColor: active ? w.accentColor : `${w.accentColor}50`,
                            boxShadow: `inset 0 0 10px ${w.accentColor}22`,
                          }}
                        >
                          <RoyaleWeaponArt weaponId={w.id} className="h-10 w-10" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-display text-sm font-black text-white">
                              {w.name}
                            </span>
                            <span
                              className="shrink-0 text-[10px] font-bold"
                              style={{ color: w.accentColor }}
                            >
                              {w.role}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-[11px] text-slate-300">
                            <strong className="text-sky-200">Q:</strong> {w.skill1.name} ·{' '}
                            <strong className="text-violet-200">W:</strong> {w.skill2.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-950/35 px-3.5 py-2.5 text-xs font-bold text-emerald-200">
                <Shield className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>
                  Tối ưu Supabase Free: tối đa {ROYALE_MAX_HUMANS} người thật + Bot bù 10 đấu thủ (P2P ưu tiên, tự dự phòng Relay).
                </span>
              </div>
            </section>

            {/* Right: Create or Join */}
            <section className="flex flex-col justify-between gap-5 rounded-3xl border-2 border-cyan-500/30 bg-[#122032] p-5 shadow-2xl sm:p-6 lg:col-span-5">
              <div className="space-y-5">
                <div className="rounded-2xl border border-amber-400/30 bg-[#0d1828] p-5">
                  <h2 className="font-display text-lg font-black text-amber-300">
                    Tạo Phòng Mới
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Nhận mã phòng 6 ký tự và link mời bạn bè vào đấu trường Weapon Royale 10 đấu thủ.
                  </p>
                  <button
                    type="button"
                    disabled={!room.configured || room.status === 'connecting'}
                    onClick={() => {
                      playSfx('click');
                      room.createRoom(playerName, selectedAnimal, selectedWeapon);
                    }}
                    className="btn-tactile-amber touch-target mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-black text-[#1B110B] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {room.status === 'connecting'
                        ? 'Đang tạo phòng...'
                        : 'TẠO PHÒNG WEAPON ROYALE'}
                    </span>
                  </button>
                </div>

                <div className="rounded-2xl border border-sky-400/30 bg-[#0d1828] p-5">
                  <h2 className="font-display text-lg font-black text-sky-300">
                    Tham Gia Bằng Mã Phòng
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Nhập mã phòng 6 ký tự từ chủ phòng (VD:{' '}
                    <span className="font-mono text-amber-200">PAWS99</span>).
                  </p>
                  <form
                    className="mt-3 flex flex-col gap-2.5 sm:flex-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      playSfx('click');
                      room.joinRoom(
                        joinCodeInput,
                        playerName,
                        selectedAnimal,
                        selectedWeapon,
                      );
                    }}
                  >
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCodeInput}
                      onChange={(e) =>
                        setJoinCodeInput(normalizeRoomCode(e.target.value))
                      }
                      aria-label="Mã phòng"
                      placeholder="NHẬP MÃ PHÒNG..."
                      className="flex-1 rounded-2xl border border-sky-400/35 bg-[#08101c] px-4 py-3 font-mono text-base font-black tracking-widest text-amber-200 uppercase outline-none focus:border-sky-300"
                    />
                    <button
                      type="submit"
                      disabled={
                        !room.configured ||
                        room.status === 'connecting' ||
                        joinCodeInput.length < 4
                      }
                      className="btn-tactile-sky touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Swords className="h-4 w-4" aria-hidden="true" />
                      <span>Vào Phòng</span>
                    </button>
                  </form>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5 text-[11px] leading-relaxed text-slate-300">
                <strong className="text-amber-200">Kết nối thông minh:</strong> Chủ phòng chạy mô phỏng 60Hz và phát đồng bộ 10Hz. Nếu có thành viên rớt mạng quá 5s, Bot AI tự động tiếp quản để trận đấu không bao giờ bị gián đoạn.
              </div>
            </section>
          </main>
        )}

        {/* ── VIEW C: ONLINE WAITING ROOM (LOBBY) ─────────────────────────── */}
        {inOnlineWaitingRoom && room && (
          <main className="my-5 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Room Code, Members Roster, Quick Animal & Weapon Switcher */}
            <section className="flex flex-col justify-between gap-5 rounded-3xl border-2 border-cyan-500/35 bg-[#122032] p-5 shadow-2xl sm:p-6 lg:col-span-7">
              <div>
                {/* Room Code Hero & Copy Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/30 bg-[#0b1523] p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                      <span>Mã Phòng Mời Bạn Bè</span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                        <Radio className="h-3 w-3" aria-hidden="true" />
                        {formatTransportLabel(room.transportStats.mode)}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-3xl font-black tracking-[0.2em] text-amber-300">
                      {room.roomCode}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('code')}
                      className="btn-tactile-wood touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 px-3 py-2 text-xs font-black text-amber-100"
                    >
                      {copiedMode === 'code' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      )}
                      <span>{copiedMode === 'code' ? 'Đã chép mã' : 'Chép Mã'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('link')}
                      className="btn-tactile-sky touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black text-white"
                    >
                      {copiedMode === 'link' ? (
                        <Check className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      )}
                      <span>{copiedMode === 'link' ? 'Đã chép link!' : 'Link Mời'}</span>
                    </button>
                  </div>
                </div>

                {/* Live accessibility feedback for copy actions */}
                <p
                  role="status"
                  aria-live="polite"
                  className={`mt-2 min-h-[1rem] text-[11px] font-bold text-emerald-300 transition-opacity ${
                    statusAnnouncement ? 'opacity-100' : 'sr-only'
                  }`}
                >
                  {statusAnnouncement}
                </p>

                {/* Supabase Free Compact Notice */}
                <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/20 bg-sky-950/40 px-3 py-1.5 text-[11px] font-bold text-sky-200">
                  <Shield className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  <span>
                    Tối ưu Supabase Free: tối đa {ROYALE_MAX_HUMANS} người thật + Bot bù {room.settings.targetFighters} đấu thủ
                  </span>
                </div>

                {/* Members Roster */}
                <div className="mt-4 flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-300">
                    <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    <span>
                      Người Chơi ({room.members.length}/{ROYALE_MAX_HUMANS})
                      {botPreviewCount > 0 ? ` · +${botPreviewCount} Bot AI` : ''}
                    </span>
                  </h2>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    {room.status === 'connected' ? 'Đã kết nối' : 'Đang đồng bộ...'}
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {room.members.map((m) => {
                    const meta = ANIMALS.find((a) => a.id === m.animal) ?? ANIMALS[0];
                    const wSpec = ROYALE_WEAPONS[m.weaponId] ?? ROYALE_WEAPONS.frostblade;
                    const isMemberHost = m.peerId === room.hostPeerId;
                    const isMe = m.peerId === room.myPeerId;
                    return (
                      <div
                        key={m.peerId}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-sm ${
                          isMe
                            ? 'border-amber-400/55 bg-amber-400/12'
                            : 'border-white/10 bg-black/25'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <AnimalAvatar animal={m.animal} size="md" />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 font-black text-white">
                              <span>{m.name}</span>
                              {isMe && (
                                <span className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
                                  Bạn
                                </span>
                              )}
                              {isMemberHost && (
                                <span className="inline-flex items-center gap-1 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                                  <Crown className="h-3 w-3" aria-hidden="true" />
                                  Chủ phòng
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-400">
                              <span>{meta.name}</span>
                              <span
                                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black"
                                style={{
                                  borderColor: `${wSpec.accentColor}60`,
                                  color: wSpec.accentColor,
                                  backgroundColor: `${wSpec.accentColor}15`,
                                }}
                              >
                                <RoyaleWeaponArt weaponId={wSpec.id} className="h-4 w-4 shrink-0" />
                                {wSpec.name}
                              </span>
                            </div>
                          </div>
                        </div>

                        {isMemberHost ? (
                          <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-[11px] font-black text-amber-200">
                            Sẵn sàng mở trận
                          </span>
                        ) : m.ready ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-3 py-1 text-[11px] font-black text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Sẵn sàng
                          </span>
                        ) : (
                          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-slate-300">
                            Đang chờ...
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Animal + Weapon Switcher inside Lobby */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                    Đổi Thú Cưng Nhanh
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                    {ANIMALS.map((a) => {
                      const active = a.id === selectedAnimal;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectAnimal(a.id)}
                          title={a.name}
                          className={`touch-target flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-1.5 text-[10px] font-black transition ${
                            active
                              ? 'btn-tactile-amber border-amber-300 text-[#26160b]'
                              : 'border-white/10 bg-black/25 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          <AnimalAvatar
                            animal={a.id}
                            size="sm"
                            className={active ? 'ring-amber-950/35' : ''}
                          />
                          <span className="truncate">{a.name.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    Đổi Vũ Khí Nhanh
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ROYALE_WEAPON_IDS.map((weaponId) => {
                      const w = ROYALE_WEAPONS[weaponId];
                      const active = weaponId === selectedWeapon;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectWeapon(w.id)}
                          className={`touch-target flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-black transition ${
                            active
                              ? 'bg-[#0e1e33] text-white shadow'
                              : 'border-white/10 bg-black/25 text-slate-300 hover:bg-white/10'
                          }`}
                          style={
                            active
                              ? { borderColor: w.accentColor }
                              : undefined
                          }
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-[#081322]"
                            style={{ borderColor: `${w.accentColor}65` }}
                          >
                            <RoyaleWeaponArt weaponId={w.id} className="h-7 w-7" />
                          </span>
                          <span className="truncate">{w.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Host Room Settings & Start/Ready CTA */}
            <section className="flex flex-col justify-between gap-5 rounded-3xl border-2 border-sky-900/45 bg-[#122032] p-5 shadow-2xl sm:p-6 lg:col-span-5">
              <div className="space-y-4">
                <h2 className="text-xs font-black uppercase tracking-wider text-sky-300">
                  Cài Đặt Phòng Đấu {room.isHost ? '(Chủ phòng)' : '(Chỉ xem)'}
                </h2>

                {/* Fill with Bots toggle */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b1523] p-3.5">
                  <div>
                    <div className="text-xs font-black text-white">
                      Tự bù Bot đủ {room.settings.targetFighters} đấu thủ
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Bot mô phỏng cục bộ trên máy Chủ phòng (0 gói mạng dư thừa)
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!room.isHost}
                    aria-pressed={room.settings.fillWithBots}
                    onClick={() => {
                      playSfx('click');
                      room.updateSettings({
                        fillWithBots: !room.settings.fillWithBots,
                      });
                    }}
                    className={`touch-target shrink-0 cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      room.settings.fillWithBots
                        ? 'btn-tactile-emerald'
                        : 'border border-white/20 bg-white/10 text-slate-300'
                    }`}
                  >
                    {room.settings.fillWithBots ? 'Đang Bật' : 'Đang Tắt'}
                  </button>
                </div>

                {room.settings.fillWithBots && (
                  <>
                    <div>
                      <div className="text-xs font-black text-sky-200">
                        Tổng Số Đấu Thủ ({room.settings.targetFighters} đấu thủ)
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-2">
                        {ONLINE_TARGET_COUNTS.map((n) => (
                          <button
                            key={n}
                            type="button"
                            disabled={!room.isHost}
                            aria-pressed={room.settings.targetFighters === n}
                            onClick={() => {
                              playSfx('click');
                              room.updateSettings({ targetFighters: n });
                            }}
                            className={`touch-target cursor-pointer rounded-xl py-2 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-60 ${
                              room.settings.targetFighters === n
                                ? 'btn-tactile-amber text-[#1B110B]'
                                : 'border border-sky-900/40 bg-black/25 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-black text-sky-200">
                        Độ Khó Bot AI
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {DIFFICULTIES.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            disabled={!room.isHost}
                            aria-pressed={room.settings.difficulty === d.id}
                            onClick={() => {
                              playSfx('click');
                              room.updateSettings({ difficulty: d.id });
                            }}
                            className={`touch-target cursor-pointer rounded-xl py-2.5 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-60 ${
                              room.settings.difficulty === d.id
                                ? 'btn-tactile-sky text-white'
                                : 'border border-sky-900/40 bg-black/25 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Selected Weapon Preview Box */}
                <div className="rounded-2xl border border-amber-400/25 bg-[#0e1724] p-3.5 text-xs text-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-amber-300">
                      Vũ Khí Của Bạn: {activeWeapon.name}
                    </span>
                    <span
                      className="text-[11px] font-bold"
                      style={{ color: activeWeapon.accentColor }}
                    >
                      {activeWeapon.role}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                    <strong>Q:</strong> {activeWeapon.skill1.name} ·{' '}
                    <strong>E:</strong> {activeWeapon.skill2.name} ·{' '}
                    <strong>R:</strong> Tuyệt Kỹ Hợp Kích khi ghép đủ Combo!
                  </p>
                </div>
              </div>

              {/* Start (Host) or Ready (Guest) */}
              <div className="space-y-2">
                {room.isHost ? (
                  <>
                    <button
                      type="button"
                      disabled={!room.canStart}
                      onClick={() => {
                        playSfx('click');
                        room.startMatch();
                      }}
                      className="btn-tactile-amber touch-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black text-[#1B110B] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Swords className="h-5 w-5" aria-hidden="true" />
                      <span>
                        Bắt Đầu Trận ({previewOnlineRoster.length} Đấu Thủ)
                      </span>
                    </button>
                    {!room.canStart && (
                      <p className="text-center text-xs font-semibold text-amber-200/90">
                        {unreadyGuestCount > 0
                          ? `Còn ${unreadyGuestCount} người chơi chưa bấm Sẵn sàng.`
                          : 'Cần ít nhất 2 đấu thủ — bật Tự bù Bot hoặc mời thêm bạn.'}
                      </p>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      room.setReady();
                    }}
                    className={`touch-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black ${
                      room.myMember?.ready
                        ? 'btn-tactile-wood border border-emerald-400/45 text-emerald-200'
                        : 'btn-tactile-emerald text-white'
                    }`}
                  >
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span>
                      {room.myMember?.ready
                        ? 'Đã Sẵn Sàng (Bấm để hủy)'
                        : 'Sẵn Sàng'}
                    </span>
                  </button>
                )}
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
