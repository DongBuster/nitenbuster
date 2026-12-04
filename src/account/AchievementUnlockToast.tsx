import { useEffect } from 'react';
import { Award, Crown, X } from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import { getAvatarFrameMeta } from '../blockblast/engine/avatarFrames';
import { getAchievementSpec } from '../store/achievements';
import { useProfileStore } from '../store/profileStore';

export function AchievementUnlockToast() {
  const { pendingUnlock, dismissPendingUnlock } = useProfileStore();

  useEffect(() => {
    if (!pendingUnlock) return;
    playSfx('win');
    const timer = window.setTimeout(() => {
      dismissPendingUnlock();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [pendingUnlock, dismissPendingUnlock]);

  if (!pendingUnlock) return null;

  const isFrame = pendingUnlock.kind === 'frame';
  const frameMeta = isFrame ? getAvatarFrameMeta(pendingUnlock.frameId) : null;
  const achSpec =
    !isFrame && pendingUnlock.achievementId
      ? getAchievementSpec(pendingUnlock.achievementId)
      : null;

  if (!frameMeta && !achSpec) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex max-w-sm items-center gap-3 rounded-2xl border-2 border-amber-300/75 bg-[#23140d]/95 px-4 py-3 text-amber-50 shadow-[0_16px_40px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/50 bg-amber-400/20 text-yellow-300">
        {isFrame ? (
          <Crown aria-hidden="true" className="h-5 w-5" />
        ) : (
          <Award aria-hidden="true" className="h-5 w-5" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
          {isFrame ? 'Mở khóa Khung Avatar mới!' : 'Mở khóa Thành tích mới!'}
        </div>
        <div className="truncate font-display text-sm font-black text-white">
          {frameMeta ? frameMeta.name : achSpec?.title}
        </div>
        <div className="truncate text-[11px] font-semibold text-amber-200/80">
          {frameMeta
            ? `${frameMeta.rarityLabel} · Vào Tài khoản để đeo ngay`
            : `+${achSpec?.points ?? 0} Điểm Thành Tích`}
        </div>
      </div>

      <button
        type="button"
        onClick={dismissPendingUnlock}
        aria-label="Đóng thông báo"
        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-amber-200/75 hover:bg-white/10 hover:text-white"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
