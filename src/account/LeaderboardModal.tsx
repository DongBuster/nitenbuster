import { useCallback, useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CloudOff,
  Cookie,
  Crown,
  Flame,
  LayoutGrid,
  Loader2,
  LogIn,
  Medal,
  RefreshCw,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import { NativeModalShell } from '../blockblast/ui/BlockBlastModals';
import { AnimalAvatar } from '../components/AnimalAvatar';
import { ANIMALS } from '../engine/types';
import { isSupabaseConfigured } from '../online/supabaseClient';
import {
  fetchGlobalLeaderboard,
  fetchUserLeaderboardRank,
} from './accountService';
import { useAccountStore } from './accountStore';
import {
  LEADERBOARD_CATEGORIES,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type UserRankSummary,
} from './accountTypes';
import { PlayerInspectModal } from './PlayerInspectModal';

export interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  onOpenLogin?: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

function getCategoryIcon(cat: LeaderboardCategory) {
  switch (cat) {
    case 'achievements':
      return <Award aria-hidden="true" className="h-3.5 w-3.5" />;
    case 'cookies':
      return <Cookie aria-hidden="true" className="h-3.5 w-3.5" />;
    case 'blockblast':
      return <LayoutGrid aria-hidden="true" className="h-3.5 w-3.5" />;
    case 'survival':
      return <Flame aria-hidden="true" className="h-3.5 w-3.5" />;
    case 'coop':
      return <Star aria-hidden="true" className="h-3.5 w-3.5" />;
    case 'wins':
      return <Trophy aria-hidden="true" className="h-3.5 w-3.5" />;
  }
}

function formatPrimaryMetric(
  entry: LeaderboardEntry,
  category: LeaderboardCategory,
): { primary: string; secondary: string } {
  switch (category) {
    case 'achievements':
      return {
        primary: `${entry.achievementPoints.toLocaleString()}đ`,
        secondary: `${Object.keys(entry.achievements).length} thành tích`,
      };
    case 'cookies':
      return {
        primary: `${entry.cookies.toLocaleString()} 🍪`,
        secondary: `${entry.unlockedAvatarFrames.length}/9 khung`,
      };
    case 'blockblast':
      return {
        primary: `${entry.blockBlastBestScore.toLocaleString()} đ`,
        secondary: `Stage ${entry.blockBlastBestStage}`,
      };
    case 'survival':
      return {
        primary: `${entry.survivalBestScore.toLocaleString()} đ`,
        secondary: `${entry.survivalWins} chiến thắng`,
      };
    case 'coop':
      return {
        primary: `${entry.coopTotalStars}★`,
        secondary:
          entry.glassBestTimeSec !== null
            ? `Nhanh nhất ${entry.glassBestTimeSec.toFixed(1)}s`
            : 'Duo Co-op 3D',
      };
    case 'wins': {
      const rate =
        entry.gamesPlayed > 0
          ? Math.round((entry.gamesWon / entry.gamesPlayed) * 100)
          : 0;
      return {
        primary: `${entry.gamesWon.toLocaleString()} thắng`,
        secondary: `${entry.gamesPlayed} ván (${rate}%)`,
      };
    }
  }
}

export function LeaderboardModal({
  open,
  onClose,
  onOpenLogin,
}: LeaderboardModalProps) {
  const titleId = useId();
  const descId = useId();

  const { status, user } = useAccountStore();
  const [category, setCategory] = useState<LeaderboardCategory>('achievements');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<UserRankSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspectEntry, setInspectEntry] = useState<LeaderboardEntry | null>(
    null,
  );

  const configured = isSupabaseConfigured();
  const activeMeta =
    LEADERBOARD_CATEGORIES.find((c) => c.id === category) ??
    LEADERBOARD_CATEGORIES[0];

  const loadLeaderboard = useCallback(async () => {
    if (!configured) {
      setEntries([]);
      setMyRank(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [lbRes, rankRes] = await Promise.all([
        fetchGlobalLeaderboard(category, 50, 0),
        user ? fetchUserLeaderboardRank(user.id, category) : Promise.resolve(null),
      ]);

      if (!lbRes.ok) {
        setError(lbRes.error);
        setEntries([]);
      } else {
        setEntries(lbRes.data);
      }

      if (rankRes && rankRes.ok) {
        setMyRank(rankRes.data);
      } else {
        setMyRank(null);
      }
    } finally {
      setLoading(false);
    }
  }, [category, configured, user]);

  useEffect(() => {
    if (open) {
      void loadLeaderboard();
    }
  }, [open, loadLeaderboard]);

  const top3 = entries.slice(0, 3);

  return (
    <>
      <NativeModalShell
        open={open}
        titleId={titleId}
        describedById={descId}
        dialogClassName="m-auto max-h-[90dvh] w-[min(96vw,48rem)] overflow-y-auto rounded-3xl border-2 border-amber-400/45 bg-[#1c100b] p-0 text-[#FFF9F0] shadow-2xl"
        onResult={() => onClose()}
      >
        <div className="flex flex-col gap-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[11px] font-black text-amber-200">
                <Trophy aria-hidden="true" className="h-3.5 w-3.5 text-yellow-300" />
                <span>PAWS Global Hall of Fame</span>
              </span>
              <h1
                id={titleId}
                className="mt-1.5 font-display text-xl font-black text-white sm:text-2xl"
              >
                Bảng Xếp Hạng Toàn Bộ User
              </h1>
              <p id={descId} className="text-xs text-amber-100/75">
                {activeMeta.description}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {configured && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    void loadLeaderboard();
                  }}
                  disabled={loading}
                  aria-label="Làm mới bảng xếp hạng"
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-800/60 bg-[#150c08] text-amber-200 hover:border-amber-400/60 disabled:opacity-50 ${FOCUS_RING_CLASS}`}
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onClose();
                }}
                aria-label="Đóng bảng xếp hạng"
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-800/60 bg-[#150c08] text-amber-200 hover:border-amber-400/60 ${FOCUS_RING_CLASS}`}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 6 Category Tabs */}
          <div
            role="tablist"
            aria-label="Danh mục bảng xếp hạng"
            className="flex flex-wrap gap-1.5 rounded-2xl border border-amber-500/20 bg-[#130a07] p-1.5"
          >
            {LEADERBOARD_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playSfx('click');
                    setCategory(cat.id);
                  }}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-black transition-all ${FOCUS_RING_CLASS} ${
                    active
                      ? 'btn-tactile-amber text-[#26160b]'
                      : 'text-amber-100/75 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {getCategoryIcon(cat.id)}
                  <span>{cat.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Unconfigured State */}
          {!configured && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-950/45 p-5 text-center">
              <CloudOff
                aria-hidden="true"
                className="mx-auto h-8 w-8 text-amber-300"
              />
              <h2 className="mt-2 font-display text-base font-black text-amber-100">
                Chưa kết nối Supabase Cloud
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/75">
                Cấu hình <code>VITE_SUPABASE_URL</code> & <code>VITE_SUPABASE_ANON_KEY</code> trong <code>.env.local</code> và chạy file SQL <code>supabase/migrations/001_user_accounts_and_leaderboard.sql</code> để bật Bảng Xếp Hạng toàn bộ người chơi.
              </p>
            </div>
          )}

          {/* Loading State */}
          {configured && loading && (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-amber-500/20 bg-black/25 py-12 text-xs font-bold text-amber-200">
              <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-amber-300" />
              <span>Đang tải bảng xếp hạng {activeMeta.label}...</span>
            </div>
          )}

          {/* Error State */}
          {configured && !loading && error && (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-rose-400/40 bg-rose-950/50 p-5 text-center">
              <AlertTriangle aria-hidden="true" className="h-6 w-6 text-rose-300" />
              <div className="text-xs font-bold text-rose-100">{error}</div>
              <button
                type="button"
                onClick={() => void loadLeaderboard()}
                className={`cursor-pointer rounded-xl border border-rose-300/40 bg-rose-500/20 px-3.5 py-1.5 text-xs font-black text-rose-100 hover:bg-rose-500/30 ${FOCUS_RING_CLASS}`}
              >
                Thử tải lại
              </button>
            </div>
          )}

          {/* Empty State */}
          {configured && !loading && !error && entries.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-black/25 p-8 text-center">
              <Trophy
                aria-hidden="true"
                className="mx-auto h-8 w-8 text-amber-300/60"
              />
              <h2 className="mt-2 font-display text-base font-black text-white">
                Chưa có người chơi trên bảng xếp hạng
              </h2>
              <p className="mt-1 text-xs text-amber-100/70">
                Hãy là người đầu tiên đăng ký tài khoản để ghi danh lên bảng vàng PAWS!
              </p>
            </div>
          )}

          {/* Top 3 Podium + Full Table */}
          {configured && !loading && !error && entries.length > 0 && (
            <>
              {top3.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {top3.map((entry, idx) => {
                    const metric = formatPrimaryMetric(entry, category);
                    const animalMeta =
                      ANIMALS.find((a) => a.id === entry.selectedAnimal) ??
                      ANIMALS[0];
                    const podiumStyle =
                      idx === 0
                        ? 'border-yellow-300/75 bg-gradient-to-b from-amber-500/20 to-[#160d09]'
                        : idx === 1
                          ? 'border-slate-300/55 bg-gradient-to-b from-slate-400/15 to-[#160d09]'
                          : 'border-orange-400/55 bg-gradient-to-b from-orange-500/15 to-[#160d09]';
                    const badgeColor =
                      idx === 0
                        ? 'text-yellow-300'
                        : idx === 1
                          ? 'text-slate-200'
                          : 'text-orange-300';

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          playSfx('click');
                          setInspectEntry(entry);
                        }}
                        className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 p-3.5 text-center transition-transform hover:-translate-y-0.5 ${podiumStyle} ${FOCUS_RING_CLASS}`}
                      >
                        <div className={`inline-flex items-center gap-1 text-xs font-black ${badgeColor}`}>
                          {idx === 0 ? (
                            <Crown aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <Medal aria-hidden="true" className="h-4 w-4" />
                          )}
                          <span>TOP {entry.rank}</span>
                        </div>

                        <div className="pt-1">
                          <AnimalAvatar
                            animal={entry.selectedAnimal}
                            size="lg"
                            frameId={entry.equippedAvatarFrame}
                          />
                        </div>

                        <div className="w-full min-w-0">
                          <div className="truncate font-display text-sm font-black text-white">
                            {entry.displayName}
                          </div>
                          <div className="truncate text-[10px] font-bold text-amber-200/70">
                            @{entry.username} · {animalMeta.name}
                          </div>
                        </div>

                        <div className="mt-auto rounded-xl bg-black/35 px-3 py-1 text-center">
                          <div className={`font-display text-sm font-black ${activeMeta.accentClass}`}>
                            {metric.primary}
                          </div>
                          <div className="text-[10px] font-bold text-amber-100/65">
                            {metric.secondary}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Full Ranked List */}
              <div className="overflow-hidden rounded-2xl border border-amber-500/20 bg-[#140b07]">
                <div className="max-h-[42dvh] overflow-y-auto divide-y divide-white/5">
                  {entries.map((entry) => {
                    const isMe = user?.id === entry.id;
                    const metric = formatPrimaryMetric(entry, category);
                    const animalMeta =
                      ANIMALS.find((a) => a.id === entry.selectedAnimal) ??
                      ANIMALS[0];

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          playSfx('click');
                          setInspectEntry(entry);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/6 ${FOCUS_RING_CLASS} ${
                          isMe ? 'bg-amber-400/12' : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`w-7 shrink-0 text-center font-display text-sm font-black ${
                              entry.rank === 1
                                ? 'text-yellow-300'
                                : entry.rank === 2
                                  ? 'text-slate-200'
                                  : entry.rank === 3
                                    ? 'text-orange-300'
                                    : 'text-amber-200/60'
                            }`}
                          >
                            #{entry.rank}
                          </span>

                          <AnimalAvatar
                            animal={entry.selectedAnimal}
                            size="md"
                            frameId={entry.equippedAvatarFrame}
                          />

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-black text-white">
                                {entry.displayName}
                              </span>
                              {isMe && (
                                <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-black text-amber-200">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px] font-semibold text-amber-200/65">
                              @{entry.username} · {animalMeta.name}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className={`font-display text-sm font-black ${activeMeta.accentClass}`}>
                            {metric.primary}
                          </div>
                          <div className="text-[10px] font-bold text-amber-100/60">
                            {metric.secondary}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Sticky My Rank Footer Bar */}
          {configured && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-[#2c170e] to-[#1a1019] px-4 py-3">
              {status === 'authenticated' && user && myRank ? (
                <>
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl bg-amber-400/20 px-2.5 py-1 font-display text-sm font-black text-amber-200">
                      #{myRank.rank} / {myRank.totalUsers}
                    </span>
                    <AnimalAvatar
                      animal={myRank.selectedAnimal}
                      size="sm"
                      frameId={myRank.equippedAvatarFrame}
                    />
                    <div className="text-xs">
                      <div className="font-black text-white">
                        Vị trí của bạn ({myRank.displayName})
                      </div>
                      <div className="text-[11px] font-semibold text-amber-200/75">
                        {formatPrimaryMetric(myRank, category).primary} ·{' '}
                        {formatPrimaryMetric(myRank, category).secondary}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setInspectEntry(myRank);
                    }}
                    className={`cursor-pointer rounded-xl border border-amber-300/45 bg-amber-400/15 px-3 py-1.5 text-xs font-black text-amber-100 hover:bg-amber-400/25 ${FOCUS_RING_CLASS}`}
                  >
                    Xem hồ sơ
                  </button>
                </>
              ) : (
                <>
                  <div className="text-xs font-semibold text-amber-100/85">
                    Đăng nhập tài khoản để ghi danh lên Bảng Xếp Hạng toàn server!
                  </div>
                  {onOpenLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('click');
                        onClose();
                        onOpenLogin();
                      }}
                      className={`btn-tactile-amber inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black text-[#26160b] ${FOCUS_RING_CLASS}`}
                    >
                      <LogIn aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Đăng nhập / Đăng ký</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </NativeModalShell>

      <PlayerInspectModal
        entry={inspectEntry}
        onClose={() => setInspectEntry(null)}
      />
    </>
  );
}
