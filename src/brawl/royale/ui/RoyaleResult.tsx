import {
  ArrowLeft,
  Bot,
  Clock,
  Cookie,
  Crown,
  Flame,
  RotateCcw,
  Settings,
  Skull,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { playSfx } from '../../../audio/soundEngine';
import { AnimalAvatar } from '../../../components/AnimalAvatar';
import { RoyaleWeaponArt } from './RoyaleWeaponArt';
import { ROYALE_COMBOS, ROYALE_WEAPONS } from '../sim/catalog';
import type { RoyaleMatchResult } from '../sim/types';

export interface RoyaleResultProps {
  result: RoyaleMatchResult;
  localFighterId: string;
  cookiesEarned: number;
  onPlayAgain: () => void;
  onSecondaryAction: () => void;
  onBackToModeSelect: () => void;
  isOnline?: boolean;
  isHost?: boolean;
  primaryLabel?: string;
  secondaryLabel?: string;
  exitLabel?: string;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RoyaleResult({
  result,
  localFighterId,
  cookiesEarned,
  onPlayAgain,
  onSecondaryAction,
  onBackToModeSelect,
  isOnline = false,
  isHost = true,
  primaryLabel,
  secondaryLabel,
  exitLabel,
}: RoyaleResultProps) {
  const totalFighters = result.rankings.length;
  const champion = result.rankings[0] ?? null;
  const localSummary =
    result.rankings.find((entry) => entry.id === localFighterId) ?? null;
  const localPlacement = localSummary?.placement ?? totalFighters;
  const isWinner = localPlacement === 1;

  const resolvedPrimaryLabel =
    primaryLabel ?? (isOnline ? 'Chơi Trận Mới' : 'Chơi Lại');
  const resolvedSecondaryLabel =
    secondaryLabel ?? (isOnline ? 'Về Phòng Chờ' : 'Đổi Vũ Khí / Cài Đặt');
  const resolvedExitLabel =
    exitLabel ?? (isOnline ? 'Rời Phòng' : 'Đổi Chế Độ');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/80 px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] text-white backdrop-blur-md">
      <div className="my-auto w-full max-w-2xl rounded-3xl border-2 border-amber-400/50 bg-[#111e30] p-5 shadow-2xl sm:p-7">
        {/* Placement Hero */}
        <div className="text-center">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border shadow-inner ${
              isWinner
                ? 'border-amber-300/70 bg-amber-400/20 text-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.35)]'
                : 'border-sky-400/35 bg-sky-500/15 text-sky-300'
            }`}
          >
            {isWinner ? (
              <Trophy className="h-8 w-8 text-amber-300" aria-hidden="true" />
            ) : (
              <Crown className="h-8 w-8 text-sky-300" aria-hidden="true" />
            )}
          </div>

          <h2 className="mt-3 font-display text-2xl font-black text-balance text-amber-300 sm:text-3xl">
            {isWinner
              ? '#1 VÔ ĐỊCH ĐẤU TRƯỜNG!'
              : `Hạng #${localPlacement} / ${totalFighters}`}
          </h2>

          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-300">
            {champion && (
              <span>
                Quán quân: <strong className="text-white">{champion.name}</strong> (
                {champion.kills} KO · ⚡{champion.peakCp} CP)
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-cyan-200">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatDuration(result.durationSec)}
            </span>
          </div>

          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-amber-400/15 px-4 py-1 text-sm font-black text-amber-200">
            <Cookie className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>+{cookiesEarned} 🍪 Cookies đã cộng vào ví!</span>
          </div>
        </div>

        {/* Local Fighter Summary Strip */}
        {localSummary && (
          <div className="mt-5 rounded-2xl border border-amber-400/30 bg-[#0b1523] p-3.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl bg-white/5 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Hạ Gục
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-base font-black text-rose-300">
                  <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                  {localSummary.kills}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Đỉnh Lực Chiến
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-base font-black text-amber-300">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {localSummary.peakCp}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Cấp Cuối
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-base font-black text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Lv.{localSummary.level}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sát Thương
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-base font-black text-orange-300">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  {localSummary.damageDealt.toLocaleString()}
                </div>
              </div>
            </div>

            {localSummary.combos.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 border-t border-white/10 pt-2.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-300">
                  Hợp Kích Đã Mở:
                </span>
                {localSummary.combos.map((comboId) => {
                  const combo = ROYALE_COMBOS[comboId];
                  return (
                    <span
                      key={comboId}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-gradient-to-r from-violet-900/80 to-amber-900/75 px-2.5 py-0.5 text-[11px] font-black text-amber-200"
                    >
                      <span aria-hidden="true">{combo.icon}</span>
                      <span>{combo.name}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Full Scrollable Standings Table */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-black uppercase tracking-wider text-sky-300">
            <span>Bảng Xếp Hạng Trận Đấu</span>
            <span>Cấp · KO · Đỉnh CP</span>
          </div>
          <div className="max-h-[32dvh] space-y-1.5 overflow-y-auto pr-1">
            {result.rankings.map((entry) => {
              const isMe = entry.id === localFighterId;
              const weapon = ROYALE_WEAPONS[entry.weaponId] ?? ROYALE_WEAPONS.frostblade;
              return (
                <div
                  key={entry.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs font-bold ${
                    isMe
                      ? 'border-amber-400/65 bg-amber-400/15 text-amber-100'
                      : entry.placement === 1
                        ? 'border-yellow-400/35 bg-yellow-400/8 text-slate-100'
                        : 'border-white/10 bg-white/5 text-slate-200'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`w-7 shrink-0 text-center font-mono text-sm font-black ${
                        entry.placement === 1
                          ? 'text-amber-300'
                          : entry.placement <= 3
                            ? 'text-cyan-300'
                            : 'text-slate-400'
                      }`}
                    >
                      #{entry.placement}
                    </span>
                    <AnimalAvatar animal={entry.animal} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-black text-white">
                          {entry.name}
                        </span>
                        {isMe && (
                          <span className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
                            Bạn
                          </span>
                        )}
                        {entry.isBot && (
                          <Bot
                            className="h-3 w-3 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-black"
                          style={{
                            borderColor: `${weapon.accentColor}55`,
                            color: weapon.accentColor,
                            backgroundColor: `${weapon.accentColor}16`,
                          }}
                        >
                          <RoyaleWeaponArt
                            weaponId={weapon.id}
                            className="h-3.5 w-3.5 shrink-0"
                          />
                          {weapon.name}
                        </span>
                        {entry.combos.map((comboId) => {
                          const combo = ROYALE_COMBOS[comboId];
                          return (
                            <span
                              key={comboId}
                              title={combo.name}
                              className="inline-flex items-center rounded bg-violet-500/25 px-1 text-[10px]"
                            >
                              {combo.icon}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-black">
                    <span className="rounded-lg bg-cyan-500/15 px-2 py-0.5 text-cyan-200">
                      Lv.{entry.level}
                    </span>
                    <span className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-rose-200">
                      {entry.kills} KO
                    </span>
                    <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-amber-200">
                      ⚡{entry.peakCp}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        {isOnline && !isHost ? (
          <div className="mt-5 flex flex-col items-center gap-3">
            <div className="w-full rounded-2xl border border-sky-400/30 bg-sky-950/50 px-4 py-3 text-center text-xs font-bold text-sky-200">
              Chờ chủ phòng bắt đầu trận mới hoặc quay về phòng chờ...
            </div>
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onBackToModeSelect();
              }}
              className="btn-tactile-wood touch-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 px-5 py-3 text-sm font-bold text-slate-200 sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>{resolvedExitLabel}</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onPlayAgain();
              }}
              className="btn-tactile-amber touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black text-[#1B110B]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{resolvedPrimaryLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onSecondaryAction();
              }}
              className="btn-tactile-wood touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 px-4 py-3 text-sm font-bold text-white"
            >
              <Settings className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>{resolvedSecondaryLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onBackToModeSelect();
              }}
              className="btn-tactile-wood touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 px-4 py-3 text-sm font-bold text-slate-200"
            >
              <ArrowLeft className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>{resolvedExitLabel}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
