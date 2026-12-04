import { Award, Cloud, CloudOff, Crown, Loader2, LogIn, Trophy } from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import { AnimalAvatar } from '../components/AnimalAvatar';
import { ANIMALS } from '../engine/types';
import { useProfileStore } from '../store/profileStore';
import { useAccountStore } from './accountStore';

export type AccountModalInitialTab = 'account' | 'frames' | 'achievements';

export interface AccountPillButtonProps {
  onOpenAccount: (tab?: AccountModalInitialTab) => void;
  onOpenLeaderboard: () => void;
  compact?: boolean;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

export function AccountPillButton({
  onOpenAccount,
  onOpenLeaderboard,
  compact = false,
}: AccountPillButtonProps) {
  const {
    selectedAnimal,
    equippedAvatarFrame,
    achievementPoints,
    unlockedAvatarFrames,
  } = useProfileStore();
  const { status, user, syncStatus } = useAccountStore();

  const animalMeta =
    ANIMALS.find((a) => a.id === selectedAnimal) ?? ANIMALS[0];

  const isAuthed = status === 'authenticated' && user !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Interactive Account / Profile Pill */}
      <button
        type="button"
        onClick={() => {
          playSfx('click');
          onOpenAccount('account');
        }}
        className={`group inline-flex cursor-pointer items-center gap-2.5 rounded-2xl border border-amber-400/35 bg-black/40 px-3 py-1.5 text-left text-xs font-extrabold text-amber-100 shadow-inner transition-colors hover:border-amber-300/75 hover:bg-black/55 ${FOCUS_RING_CLASS}`}
      >
        <AnimalAvatar
          animal={animalMeta.id}
          size="sm"
          frameId={equippedAvatarFrame}
        />
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="max-w-[9rem] truncate font-black text-white">
              {isAuthed ? user.displayName : 'Tài khoản Khách'}
            </span>
            {isAuthed ? (
              syncStatus === 'syncing' ? (
                <Loader2
                  aria-label="Đang đồng bộ"
                  className="h-3 w-3 animate-spin text-sky-300"
                />
              ) : syncStatus === 'error' ? (
                <CloudOff
                  aria-label="Lỗi đồng bộ"
                  className="h-3 w-3 text-rose-400"
                />
              ) : (
                <Cloud
                  aria-label="Đã đồng bộ Cloud"
                  className="h-3 w-3 text-emerald-400"
                />
              )
            ) : (
              <LogIn aria-hidden="true" className="h-3 w-3 text-amber-300" />
            )}
          </div>
          {!compact && (
            <div className="mt-0.5 flex items-center gap-2 text-[10px] font-bold text-amber-200/75">
              <span>{isAuthed ? `@${user.username}` : 'Đăng nhập để lưu Cloud'}</span>
              <span className="inline-flex items-center gap-0.5 text-amber-300">
                <Award aria-hidden="true" className="h-2.5 w-2.5" />
                {achievementPoints}đ
              </span>
            </div>
          )}
        </div>
      </button>

      {/* Quick Avatar Frames Trigger */}
      {!compact && (
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            onOpenAccount('frames');
          }}
          className={`btn-tactile-wood inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-400/30 px-3 py-2 text-xs font-extrabold text-amber-100 ${FOCUS_RING_CLASS}`}
          title="Chọn Khung Avatar & Thành tích"
        >
          <Crown aria-hidden="true" className="h-3.5 w-3.5 text-yellow-300" />
          <span>Khung ({unlockedAvatarFrames.length}/9)</span>
        </button>
      )}

      {/* Global Leaderboard Trigger */}
      <button
        type="button"
        onClick={() => {
          playSfx('click');
          onOpenLeaderboard();
        }}
        className={`btn-tactile-amber inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-black text-[#26160b] shadow-md ${FOCUS_RING_CLASS}`}
      >
        <Trophy aria-hidden="true" className="h-3.5 w-3.5" />
        <span>Bảng Xếp Hạng</span>
      </button>
    </div>
  );
}
