import { useId } from 'react';
import {
  Award,
  Cookie,
  Crown,
  Flame,
  LayoutGrid,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import { getAvatarFrameMeta } from '../blockblast/engine/avatarFrames';
import { NativeModalShell } from '../blockblast/ui/BlockBlastModals';
import { AnimalAvatar } from '../components/AnimalAvatar';
import { ANIMALS } from '../engine/types';
import { formatEquippedSummary } from '../scene3d/accessoryCatalog';
import { ACHIEVEMENTS } from '../store/achievements';
import type { LeaderboardEntry } from './accountTypes';

export interface PlayerInspectModalProps {
  entry: LeaderboardEntry | null;
  onClose: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function PlayerInspectModal({
  entry,
  onClose,
}: PlayerInspectModalProps) {
  const titleId = useId();
  const descId = useId();

  const animalMeta = entry
    ? (ANIMALS.find((a) => a.id === entry.selectedAnimal) ?? ANIMALS[0])
    : ANIMALS[0];
  const frameMeta = entry ? getAvatarFrameMeta(entry.equippedAvatarFrame) : null;
  const accessorySummary = entry
    ? formatEquippedSummary(entry.equippedAccessory[entry.selectedAnimal])
    : null;
  const unlockedAchievementCount = entry
    ? Object.keys(entry.achievements).length
    : 0;
  const winRate =
    entry && entry.gamesPlayed > 0
      ? Math.round((entry.gamesWon / entry.gamesPlayed) * 100)
      : 0;

  return (
    <NativeModalShell
      open={entry !== null}
      titleId={titleId}
      describedById={descId}
      dialogClassName="m-auto max-h-[88dvh] w-[min(94vw,32rem)] overflow-y-auto rounded-3xl border-2 border-amber-400/45 bg-[#20120c] p-0 text-[#FFF9F0] shadow-2xl"
      onResult={() => onClose()}
    >
      {entry && (
        <div className="flex flex-col gap-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="pl-1 pt-1">
                <AnimalAvatar
                  animal={entry.selectedAnimal}
                  size="xl"
                  frameId={entry.equippedAvatarFrame}
                />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-black text-amber-200">
                  <Trophy aria-hidden="true" className="h-3 w-3 text-yellow-300" />
                  <span>Hạng #{entry.rank}</span>
                </div>
                <h1
                  id={titleId}
                  className="mt-1 truncate font-display text-xl font-black text-white"
                >
                  {entry.displayName}
                </h1>
                <p id={descId} className="text-xs font-bold text-amber-200/75">
                  @{entry.username} · {animalMeta.name}
                  {accessorySummary ? ` · ${accessorySummary.primaryName}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onClose();
              }}
              aria-label="Đóng hồ sơ người chơi"
              className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-amber-800/60 bg-[#150c08] text-amber-200 hover:border-amber-400/60 ${FOCUS_RING_CLASS}`}
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          {/* Frame & Achievement Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-[#160d09] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Crown aria-hidden="true" className="h-4 w-4 text-yellow-300" />
              <span className="font-bold text-amber-100">
                {frameMeta ? frameMeta.name : 'Chưa đeo khung'}
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-black text-amber-200">
                {entry.unlockedAvatarFrames.length}/9 khung
              </span>
            </div>
            <div className="inline-flex items-center gap-1 font-black text-amber-300">
              <Award aria-hidden="true" className="h-4 w-4" />
              <span>
                {entry.achievementPoints}đ ({unlockedAchievementCount}/{ACHIEVEMENTS.length})
              </span>
            </div>
          </div>

          {/* Stats Grid */}
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-amber-500/20 bg-black/30 p-3">
              <dt className="flex items-center gap-1 text-[11px] font-bold text-amber-200/70">
                <Cookie aria-hidden="true" className="h-3.5 w-3.5 text-amber-400" />
                <span>Cookies</span>
              </dt>
              <dd className="mt-1 font-display text-lg font-black text-amber-200">
                {entry.cookies.toLocaleString()}
              </dd>
            </div>

            <div className="rounded-2xl border border-sky-500/20 bg-black/30 p-3">
              <dt className="flex items-center gap-1 text-[11px] font-bold text-sky-200/70">
                <Trophy aria-hidden="true" className="h-3.5 w-3.5 text-sky-400" />
                <span>Chiến thắng</span>
              </dt>
              <dd className="mt-1 font-display text-lg font-black text-sky-100">
                {entry.gamesWon}
                <span className="ml-1 text-xs font-bold text-sky-200/65">
                  ({winRate}%)
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-emerald-500/20 bg-black/30 p-3">
              <dt className="flex items-center gap-1 text-[11px] font-bold text-emerald-200/70">
                <LayoutGrid aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
                <span>Block Blast</span>
              </dt>
              <dd className="mt-1 font-display text-base font-black text-emerald-200">
                {entry.blockBlastBestScore.toLocaleString()}
                <span className="block text-[10px] font-bold text-emerald-300/75">
                  Stage {entry.blockBlastBestStage}
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-fuchsia-500/20 bg-black/30 p-3">
              <dt className="flex items-center gap-1 text-[11px] font-bold text-fuchsia-200/70">
                <Flame aria-hidden="true" className="h-3.5 w-3.5 text-fuchsia-400" />
                <span>Survival 2D</span>
              </dt>
              <dd className="mt-1 font-display text-base font-black text-fuchsia-200">
                {entry.survivalBestScore.toLocaleString()}
                <span className="block text-[10px] font-bold text-fuchsia-300/75">
                  {entry.survivalWins} thắng · {formatClock(entry.survivalBestTimeSec)}
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-cyan-500/20 bg-black/30 p-3">
              <dt className="flex items-center gap-1 text-[11px] font-bold text-cyan-200/70">
                <Star aria-hidden="true" className="h-3.5 w-3.5 text-cyan-400" />
                <span>Duo Co-op</span>
              </dt>
              <dd className="mt-1 font-display text-lg font-black text-cyan-200">
                {entry.coopTotalStars}★
              </dd>
            </div>

            <div className="rounded-2xl border border-amber-500/20 bg-black/30 p-3">
              <dt className="flex items-center gap-1 text-[11px] font-bold text-amber-200/70">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-yellow-300" />
                <span>Tổng số ván</span>
              </dt>
              <dd className="mt-1 font-display text-lg font-black text-white">
                {entry.gamesPlayed}
              </dd>
            </div>
          </dl>

          {/* Unlocked Achievements Pills */}
          <div>
            <h2 className="text-xs font-black uppercase tracking-wider text-amber-300/85">
              Thành tích nổi bật ({unlockedAchievementCount}/{ACHIEVEMENTS.length})
            </h2>
            {unlockedAchievementCount === 0 ? (
              <p className="mt-2 rounded-2xl border border-white/10 bg-black/25 px-3.5 py-3 text-xs text-amber-100/60">
                Người chơi này chưa mở khóa thành tích nào.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ACHIEVEMENTS.filter((a) => Boolean(entry.achievements[a.id])).map(
                  (ach) => (
                    <span
                      key={ach.id}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-950/70 px-2.5 py-1 text-[11px] font-bold text-amber-100"
                    >
                      <Award aria-hidden="true" className="h-3 w-3 text-yellow-300" />
                      <span>{ach.title}</span>
                    </span>
                  ),
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </NativeModalShell>
  );
}
