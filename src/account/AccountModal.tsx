import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Cloud,
  CloudOff,
  Cookie,
  Crown,
  Flame,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Sparkles,
  Star,
  Trophy,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import {
  ALL_AVATAR_FRAMES,
  getAvatarFrameMeta,
  type AvatarFrameId,
} from '../blockblast/engine/avatarFrames';
import { NativeModalShell } from '../blockblast/ui/BlockBlastModals';
import { AnimalAvatar } from '../components/AnimalAvatar';
import { countTotalCoopLevelStars, MAX_COOP_STARS } from '../coop/maps/registry';
import { ANIMALS } from '../engine/types';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_RARITY_STYLES,
  type AchievementCategory,
} from '../store/achievements';
import { useProfileStore } from '../store/profileStore';
import type { AccountModalInitialTab } from './AccountPillButton';
import { useAccountStore } from './accountStore';

export interface AccountModalProps {
  open: boolean;
  initialTab?: AccountModalInitialTab;
  onClose: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

const INPUT_CLASS =
  'w-full rounded-xl border border-amber-500/30 bg-[#140b07] px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-amber-200/40 focus:border-amber-300 focus:outline-none';

function formatUnlockedDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function AccountModal({
  open,
  initialTab = 'account',
  onClose,
}: AccountModalProps) {
  const titleId = useId();
  const descId = useId();

  const {
    profile,
    selectedAnimal,
    cookies,
    gamesPlayed,
    gamesWon,
    blockBlastBestScore,
    blockBlastBestStage,
    survivalBestScore,
    survivalWins,
    coopLevelRecords,
    unlockedAvatarFrames,
    equippedAvatarFrame,
    achievements,
    achievementPoints,
    equipAvatarFrame,
  } = useProfileStore();

  const {
    status,
    user,
    syncStatus,
    syncError,
    register,
    login,
    logout,
    updateDisplayName,
    changePassword,
    syncNow,
  } = useAccountStore();

  const [activeTab, setActiveTab] = useState<AccountModalInitialTab>(initialTab);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [usernameInput, setUsernameInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<{
    kind: 'error' | 'success';
    text: string;
  } | null>(null);

  const [editDisplayName, setEditDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    AchievementCategory | 'all'
  >('all');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setAuthMessage(null);
      if (user) {
        setEditDisplayName(user.displayName);
      }
    }
  }, [open, initialTab, user]);

  const animalMeta =
    ANIMALS.find((a) => a.id === selectedAnimal) ?? ANIMALS[0];
  const unlockedFrameSet = new Set<AvatarFrameId>(unlockedAvatarFrames);
  const coopStars = countTotalCoopLevelStars(coopLevelRecords);
  const unlockedAchCount = Object.keys(achievements).length;
  const winRate =
    gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

  // Base points (excluding meta achievement) for paws_legend progress display
  const basePointsForLegend = ACHIEVEMENTS.reduce((sum, spec) => {
    if (spec.id === 'paws_legend') return sum;
    return achievements[spec.id] ? sum + spec.points : sum;
  }, 0);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthMessage(null);

    if (authMode === 'register' && passwordInput !== confirmPasswordInput) {
      setAuthMessage({
        kind: 'error',
        text: 'Mật khẩu nhập lại không khớp.',
      });
      return;
    }

    setAuthBusy(true);
    try {
      const res =
        authMode === 'login'
          ? await login(usernameInput, passwordInput)
          : await register(
              usernameInput,
              displayNameInput || usernameInput,
              passwordInput,
            );

      if (!res.ok) {
        setAuthMessage({ kind: 'error', text: res.error });
      } else {
        playSfx('win');
        setPasswordInput('');
        setConfirmPasswordInput('');
        setAuthMessage({
          kind: 'success',
          text:
            authMode === 'login'
              ? `Chào mừng trở lại, ${res.data.displayName}!`
              : `Đăng ký thành công! Dữ liệu khách đã được gộp vào @${res.data.username}.`,
        });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveDisplayName = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const res = await updateDisplayName(editDisplayName);
      if (!res.ok) {
        setAuthMessage({ kind: 'error', text: res.error });
      } else {
        playSfx('click');
        setAuthMessage({
          kind: 'success',
          text: `Đã đổi tên hiển thị thành "${res.data}".`,
        });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    if (newPassword !== confirmNewPassword) {
      setAuthMessage({
        kind: 'error',
        text: 'Mật khẩu mới nhập lại không khớp.',
      });
      return;
    }
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const res = await changePassword(newPassword);
      if (!res.ok) {
        setAuthMessage({ kind: 'error', text: res.error });
      } else {
        playSfx('click');
        setNewPassword('');
        setConfirmNewPassword('');
        setAuthMessage({
          kind: 'success',
          text: 'Đã cập nhật mật khẩu thành công!',
        });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const res = await logout();
      if (!res.ok) {
        setAuthMessage({ kind: 'error', text: res.error });
      } else {
        playSfx('click');
        setAuthMessage({
          kind: 'success',
          text: 'Đã đăng xuất và khôi phục chế độ Khách.',
        });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const filteredAchievements =
    categoryFilter === 'all'
      ? ACHIEVEMENTS
      : ACHIEVEMENTS.filter((a) => a.category === categoryFilter);

  return (
    <NativeModalShell
      open={open}
      titleId={titleId}
      describedById={descId}
      dialogClassName="m-auto max-h-[90dvh] w-[min(95vw,44rem)] overflow-y-auto rounded-3xl border-2 border-amber-400/45 bg-[#20120c] p-0 text-[#FFF9F0] shadow-2xl"
      onResult={() => onClose()}
    >
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="pl-1 pt-1">
              <AnimalAvatar
                animal={animalMeta.id}
                size="lg"
                frameId={equippedAvatarFrame}
              />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[11px] font-black text-amber-200">
                <User aria-hidden="true" className="h-3 w-3 text-amber-300" />
                <span>
                  {status === 'authenticated' && user
                    ? `@${user.username} · Cloud Sync`
                    : 'Chế độ Khách (Lưu máy)'}
                </span>
              </span>
              <h1
                id={titleId}
                className="mt-1 font-display text-xl font-black text-white sm:text-2xl"
              >
                {status === 'authenticated' && user
                  ? user.displayName
                  : 'Tài Khoản & Hồ Sơ PAWS'}
              </h1>
              <p id={descId} className="text-xs text-amber-100/75">
                {achievementPoints} Điểm Thành Tích · {unlockedAvatarFrames.length}/9 Khung · {cookies.toLocaleString()} Cookies
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onClose();
            }}
            aria-label="Đóng cửa sổ tài khoản"
            className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-amber-800/60 bg-[#150c08] text-amber-200 hover:border-amber-400/60 ${FOCUS_RING_CLASS}`}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Main Tabs */}
        <div
          role="tablist"
          aria-label="Danh mục hồ sơ"
          className="grid grid-cols-3 gap-1.5 rounded-2xl border border-amber-500/20 bg-[#140b07] p-1"
        >
          {(
            [
              {
                id: 'account',
                label: 'Tài khoản',
                icon: <User aria-hidden="true" className="h-3.5 w-3.5" />,
              },
              {
                id: 'frames',
                label: `Khung (${unlockedAvatarFrames.length}/9)`,
                icon: <Crown aria-hidden="true" className="h-3.5 w-3.5" />,
              },
              {
                id: 'achievements',
                label: `Thành tích (${unlockedAchCount}/${ACHIEVEMENTS.length})`,
                icon: <Award aria-hidden="true" className="h-3.5 w-3.5" />,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playSfx('click');
                  setActiveTab(tab.id);
                }}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-black transition-all ${FOCUS_RING_CLASS} ${
                  active
                    ? 'btn-tactile-amber text-[#26160b]'
                    : 'text-amber-100/80 hover:bg-white/8 hover:text-white'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: ACCOUNT */}
        {activeTab === 'account' && (
          <div className="flex flex-col gap-4">
            {authMessage && (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${
                  authMessage.kind === 'error'
                    ? 'border-rose-400/45 bg-rose-950/70 text-rose-100'
                    : 'border-emerald-400/45 bg-emerald-950/70 text-emerald-100'
                }`}
              >
                {authMessage.kind === 'error' ? (
                  <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                ) : (
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                )}
                <span>{authMessage.text}</span>
              </div>
            )}

            {status === 'unconfigured' && (
              <div className="rounded-2xl border border-amber-400/35 bg-amber-950/50 p-4 text-xs leading-relaxed text-amber-100">
                <div className="flex items-center gap-2 font-black text-amber-200">
                  <CloudOff aria-hidden="true" className="h-4 w-4 text-amber-300" />
                  <span>Chưa cấu hình Supabase Cloud</span>
                </div>
                <p className="mt-1.5 text-amber-100/80">
                  Hệ thống đang lưu toàn bộ Khung Avatar, Thành tích và Cookies trên máy cục bộ. Để bật đăng ký tài khoản đồng bộ đa thiết bị và Bảng Xếp Hạng toàn server, hãy cấu hình <code>.env.local</code> và chạy file SQL <code>supabase/migrations/001_user_accounts_and_leaderboard.sql</code> theo hướng dẫn trong <code>SUPABASE_SETUP.md</code>.
                </p>
              </div>
            )}

            {status === 'loading' && (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/20 bg-black/25 py-8 text-xs font-bold text-amber-200">
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                <span>Đang kiểm tra phiên đăng nhập...</span>
              </div>
            )}

            {status === 'guest' && (
              <div className="rounded-2xl border border-amber-500/25 bg-[#160d09] p-4">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/35 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setAuthMode('login');
                      setAuthMessage(null);
                    }}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-black transition-colors ${
                      authMode === 'login'
                        ? 'bg-amber-400/25 text-amber-200'
                        : 'text-amber-100/65 hover:text-white'
                    }`}
                  >
                    <LogIn aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Đăng Nhập</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setAuthMode('register');
                      setAuthMessage(null);
                    }}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-black transition-colors ${
                      authMode === 'register'
                        ? 'bg-emerald-400/25 text-emerald-200'
                        : 'text-amber-100/65 hover:text-white'
                    }`}
                  >
                    <UserPlus aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Đăng Ký Nhanh</span>
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="mt-4 flex flex-col gap-3">
                  <div>
                    <label
                      htmlFor="paws-auth-username"
                      className="mb-1 block text-xs font-bold text-amber-200/85"
                    >
                      Tên đăng nhập (Username)
                    </label>
                    <input
                      id="paws-auth-username"
                      type="text"
                      autoComplete="username"
                      required
                      minLength={3}
                      maxLength={20}
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="vd: corgi_pro_99 (chữ thường, số, _)"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {authMode === 'register' && (
                    <div>
                      <label
                        htmlFor="paws-auth-displayname"
                        className="mb-1 block text-xs font-bold text-amber-200/85"
                      >
                        Tên hiển thị trên Bảng Xếp Hạng
                      </label>
                      <input
                        id="paws-auth-displayname"
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={displayNameInput}
                        onChange={(e) => setDisplayNameInput(e.target.value)}
                        placeholder="vd: Corgi Siêu Cấp"
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="paws-auth-password"
                      className="mb-1 block text-xs font-bold text-amber-200/85"
                    >
                      Mật khẩu (tối thiểu 6 ký tự)
                    </label>
                    <input
                      id="paws-auth-password"
                      type="password"
                      autoComplete={
                        authMode === 'login' ? 'current-password' : 'new-password'
                      }
                      required
                      minLength={6}
                      maxLength={72}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {authMode === 'register' && (
                    <div>
                      <label
                        htmlFor="paws-auth-confirm"
                        className="mb-1 block text-xs font-bold text-amber-200/85"
                      >
                        Nhập lại mật khẩu
                      </label>
                      <input
                        id="paws-auth-confirm"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        maxLength={72}
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        placeholder="••••••••"
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  {authMode === 'register' && (
                    <p className="rounded-xl border border-emerald-400/25 bg-emerald-950/40 px-3 py-2 text-[11px] font-semibold text-emerald-200/90">
                      Toàn bộ Cookies ({cookies.toLocaleString()}), khung ({unlockedAvatarFrames.length}/9) và kỷ lục khách hiện tại sẽ được tự động gộp lên tài khoản mới.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className={`btn-tactile-amber mt-1 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black text-[#26160b] disabled:opacity-60 ${FOCUS_RING_CLASS}`}
                  >
                    {authBusy ? (
                      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                    ) : authMode === 'login' ? (
                      <LogIn aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <UserPlus aria-hidden="true" className="h-4 w-4" />
                    )}
                    <span>
                      {authMode === 'login'
                        ? 'Đăng Nhập Tài Khoản'
                        : 'Tạo Tài Khoản & Lưu Cloud'}
                    </span>
                  </button>
                </form>
              </div>
            )}

            {status === 'authenticated' && user && (
              <div className="flex flex-col gap-3.5">
                {/* Cloud sync bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-950/35 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 font-bold text-emerald-200">
                    {syncStatus === 'syncing' ? (
                      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-sky-300" />
                    ) : syncStatus === 'error' ? (
                      <CloudOff aria-hidden="true" className="h-4 w-4 text-rose-400" />
                    ) : (
                      <Cloud aria-hidden="true" className="h-4 w-4 text-emerald-400" />
                    )}
                    <span>
                      {syncStatus === 'syncing'
                        ? 'Đang đồng bộ dữ liệu lên Cloud...'
                        : syncStatus === 'error'
                          ? `Lỗi đồng bộ: ${syncError ?? 'Mất kết nối'}`
                          : 'Dữ liệu đã đồng bộ lên Cloud & Bảng Xếp Hạng'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      void syncNow();
                    }}
                    disabled={syncStatus === 'syncing'}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-900/50 px-3 py-1.5 text-[11px] font-black text-emerald-100 hover:bg-emerald-800/60 disabled:opacity-60 ${FOCUS_RING_CLASS}`}
                  >
                    <RefreshCw aria-hidden="true" className="h-3 w-3" />
                    <span>Đồng bộ ngay</span>
                  </button>
                </div>

                {/* Edit Display Name */}
                <form
                  onSubmit={handleSaveDisplayName}
                  className="rounded-2xl border border-amber-500/20 bg-[#160d09] p-4"
                >
                  <label
                    htmlFor="paws-edit-displayname"
                    className="block text-xs font-black uppercase tracking-wider text-amber-300"
                  >
                    Đổi tên hiển thị
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      id="paws-edit-displayname"
                      type="text"
                      required
                      minLength={2}
                      maxLength={24}
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      className={INPUT_CLASS}
                    />
                    <button
                      type="submit"
                      disabled={authBusy}
                      className={`btn-tactile-amber shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-black text-[#26160b] disabled:opacity-60 ${FOCUS_RING_CLASS}`}
                    >
                      Lưu tên
                    </button>
                  </div>
                </form>

                {/* Change Password */}
                <form
                  onSubmit={handleChangePassword}
                  className="rounded-2xl border border-amber-500/20 bg-[#160d09] p-4"
                >
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                    <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Đổi mật khẩu</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={72}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mật khẩu mới (≥ 6 ký tự)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={72}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className={`mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-black text-amber-100 hover:bg-amber-500/25 disabled:opacity-60 ${FOCUS_RING_CLASS}`}
                  >
                    Cập nhật mật khẩu
                  </button>
                </form>

                {/* Sign out */}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={authBusy}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-950/60 px-4 py-2 text-xs font-black text-rose-200 hover:bg-rose-900/70 disabled:opacity-60 ${FOCUS_RING_CLASS}`}
                  >
                    <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: AVATAR FRAMES (ALL 9 FRAMES) */}
        {activeTab === 'frames' && (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-[#160d09] px-4 py-3">
              <div className="flex items-center gap-3.5">
                <div className="pl-1 pt-1">
                  <AnimalAvatar
                    animal={animalMeta.id}
                    size="xl"
                    frameId={equippedAvatarFrame}
                  />
                </div>
                <div>
                  <div className="text-[11px] font-extrabold text-amber-300/80">
                    Đang trang bị
                  </div>
                  <div className="font-display text-base font-black text-white">
                    {getAvatarFrameMeta(equippedAvatarFrame)?.name ??
                      'Mặc định (Không khung)'}
                  </div>
                </div>
              </div>

              {equippedAvatarFrame !== null && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    equipAvatarFrame(null);
                  }}
                  className={`cursor-pointer rounded-xl border border-amber-800/60 bg-[#25150d] px-3 py-1.5 text-xs font-black text-amber-200 hover:border-amber-400/50 ${FOCUS_RING_CLASS}`}
                >
                  Gỡ khung
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ALL_AVATAR_FRAMES.map((frame) => {
                const isUnlocked = unlockedFrameSet.has(frame.id);
                const isEquipped = equippedAvatarFrame === frame.id;

                return (
                  <button
                    key={frame.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => {
                      if (!isUnlocked) return;
                      playSfx('click');
                      equipAvatarFrame(isEquipped ? null : frame.id);
                    }}
                    className={`flex flex-col items-start gap-2.5 rounded-2xl border-2 p-3.5 text-left transition-all ${FOCUS_RING_CLASS} ${
                      isEquipped
                        ? 'border-yellow-300/85 bg-amber-500/15 shadow-[0_0_20px_rgba(250,204,21,0.2)]'
                        : isUnlocked
                          ? 'cursor-pointer border-amber-500/30 bg-[#1a0f0a] hover:border-amber-300/60'
                          : 'cursor-not-allowed border-white/10 bg-[#140c08]/80 opacity-75'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="relative pl-1 pt-1">
                        <AnimalAvatar
                          animal={animalMeta.id}
                          size="lg"
                          frameId={frame.id}
                        />
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${frame.badgeClass}`}
                      >
                        <Sparkles aria-hidden="true" className="h-2.5 w-2.5" />
                        <span>{frame.rarityLabel}</span>
                      </span>
                    </div>

                    <div>
                      <div className="text-sm font-black text-amber-50">
                        {frame.name}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-amber-100/70">
                        {frame.description}
                      </p>
                    </div>

                    <div className="mt-auto flex w-full items-center justify-between pt-1 text-[11px] font-black">
                      {isEquipped ? (
                        <span className="inline-flex items-center gap-1 text-yellow-200">
                          <Check aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Đang đeo (Bấm để gỡ)</span>
                        </span>
                      ) : isUnlocked ? (
                        <span className="text-emerald-300">
                          Đã mở khóa · Bấm để đeo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-200/60">
                          <Lock aria-hidden="true" className="h-3 w-3 shrink-0" />
                          <span>{frame.unlockLabel}</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ACHIEVEMENTS & STATS */}
        {activeTab === 'achievements' && (
          <div className="flex flex-col gap-3.5">
            {/* Cross-Game Summary Cards */}
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-2xl border border-amber-500/20 bg-black/30 p-2.5">
                <dt className="flex items-center gap-1 text-[10px] font-bold text-amber-200/70">
                  <Cookie aria-hidden="true" className="h-3 w-3 text-amber-400" />
                  <span>Cookies</span>
                </dt>
                <dd className="mt-0.5 font-display text-base font-black text-amber-200">
                  {cookies.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-2xl border border-sky-500/20 bg-black/30 p-2.5">
                <dt className="flex items-center gap-1 text-[10px] font-bold text-sky-200/70">
                  <Trophy aria-hidden="true" className="h-3 w-3 text-sky-400" />
                  <span>Thắng ({winRate}%)</span>
                </dt>
                <dd className="mt-0.5 font-display text-base font-black text-sky-100">
                  {gamesWon}/{gamesPlayed}
                </dd>
              </div>
              <div className="rounded-2xl border border-emerald-500/20 bg-black/30 p-2.5">
                <dt className="flex items-center gap-1 text-[10px] font-bold text-emerald-200/70">
                  <LayoutGrid aria-hidden="true" className="h-3 w-3 text-emerald-400" />
                  <span>Block Blast</span>
                </dt>
                <dd className="mt-0.5 font-display text-sm font-black text-emerald-200">
                  {blockBlastBestScore.toLocaleString()} · S{blockBlastBestStage}
                </dd>
              </div>
              <div className="rounded-2xl border border-fuchsia-500/20 bg-black/30 p-2.5">
                <dt className="flex items-center gap-1 text-[10px] font-bold text-fuchsia-200/70">
                  <Flame aria-hidden="true" className="h-3 w-3 text-fuchsia-400" />
                  <span>Survival</span>
                </dt>
                <dd className="mt-0.5 font-display text-sm font-black text-fuchsia-200">
                  {survivalBestScore.toLocaleString()} ({survivalWins}W)
                </dd>
              </div>
              <div className="rounded-2xl border border-cyan-500/20 bg-black/30 p-2.5">
                <dt className="flex items-center gap-1 text-[10px] font-bold text-cyan-200/70">
                  <Star aria-hidden="true" className="h-3 w-3 text-cyan-400" />
                  <span>Duo Co-op</span>
                </dt>
                <dd className="mt-0.5 font-display text-base font-black text-cyan-200">
                  {coopStars}/{MAX_COOP_STARS}★
                </dd>
              </div>
            </dl>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {(
                ['all', 'general', 'blockblast', 'survival', 'coop', 'collection'] as const
              ).map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setCategoryFilter(cat);
                    }}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-black transition-colors ${FOCUS_RING_CLASS} ${
                      active
                        ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                        : 'border-white/10 bg-black/25 text-amber-100/70 hover:bg-white/10'
                    }`}
                  >
                    {cat === 'all' ? 'Tất cả' : ACHIEVEMENT_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            {/* Achievement List */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredAchievements.map((spec) => {
                const unlockedIso = achievements[spec.id];
                const prog = spec.getProgress(
                  profile,
                  spec.id === 'paws_legend' ? basePointsForLegend : undefined,
                );
                const isDone = Boolean(unlockedIso) || prog.unlocked;
                const pct =
                  prog.target > 0
                    ? Math.min(100, Math.round((prog.current / prog.target) * 100))
                    : 0;
                const rarityStyle = ACHIEVEMENT_RARITY_STYLES[spec.rarity];
                const rewardFrame = spec.rewardFrameId
                  ? getAvatarFrameMeta(spec.rewardFrameId)
                  : null;

                return (
                  <div
                    key={spec.id}
                    className={`flex flex-col gap-2 rounded-2xl border p-3 ${
                      isDone
                        ? 'border-amber-400/45 bg-amber-500/10'
                        : 'border-white/10 bg-[#140c08]/85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Award
                            aria-hidden="true"
                            className={`h-4 w-4 shrink-0 ${
                              isDone ? 'text-yellow-300' : 'text-amber-200/40'
                            }`}
                          />
                          <h2 className="truncate text-xs font-black text-white">
                            {spec.title}
                          </h2>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-amber-100/70">
                          {spec.description}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-black ${rarityStyle.badgeClass}`}
                      >
                        +{spec.points}đ
                      </span>
                    </div>

                    {rewardFrame && (
                      <div className="inline-flex w-fit items-center gap-1 rounded-full border border-yellow-300/35 bg-yellow-500/10 px-2 py-0.5 text-[10px] font-bold text-yellow-200">
                        <Crown aria-hidden="true" className="h-2.5 w-2.5" />
                        <span>Thưởng: {rewardFrame.name}</span>
                      </div>
                    )}

                    <div className="mt-auto">
                      <div className="flex items-center justify-between text-[10px] font-bold text-amber-200/70">
                        <span>
                          {isDone
                            ? unlockedIso
                              ? `Đã đạt · ${formatUnlockedDate(unlockedIso)}`
                              : 'Đã hoàn thành'
                            : `${prog.current.toLocaleString()} / ${prog.target.toLocaleString()}`}
                        </span>
                        <span>{isDone ? '100%' : `${pct}%`}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isDone ? 'bg-amber-400' : 'bg-sky-400/80'
                          }`}
                          style={{ width: `${isDone ? 100 : pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </NativeModalShell>
  );
}
