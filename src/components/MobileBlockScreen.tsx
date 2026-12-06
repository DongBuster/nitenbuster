import { LayoutGrid, Monitor, Smartphone, Tablet, Users } from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import { AnimalAvatar } from './AnimalAvatar';

export interface MobileBlockScreenProps {
  onPlayBlockBlast: () => void;
  onPlayBlockBlastRoom: () => void;
}

/**
 * Mobile landing hub shown on touch phone viewports: unlocks Block Blast PAWS
 * (Solo & Online Room) directly on phones while explaining that 3D action/co-op
 * modes require a Tablet or PC/Laptop.
 */
export function MobileBlockScreen({
  onPlayBlockBlast,
  onPlayBlockBlastRoom,
}: MobileBlockScreenProps) {
  return (
    <main className="safe-hud-inset flex min-h-dvh w-full items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_top,_#4a2816_0%,_#24130b_55%,_#140a05_100%)] p-5 text-amber-50">
      <section
        aria-labelledby="mobile-block-title"
        className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-[#2a170e]/95 p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.6)] backdrop-blur-md"
      >
        <div className="mx-auto flex w-fit items-center justify-center gap-2 rounded-2xl border border-amber-300/25 bg-black/25 px-4 py-2.5">
          <AnimalAvatar animal="dog" size="md" />
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/45 bg-emerald-500/20 text-emerald-300">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <AnimalAvatar animal="cat" size="md" />
        </div>

        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-black tracking-wide text-emerald-200 uppercase">
          Chế độ hỗ trợ Mobile
        </span>

        <h1
          id="mobile-block-title"
          className="mt-3 font-display text-2xl font-black text-amber-200"
        >
          Block Blast PAWS trên Điện Thoại
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-amber-100/85">
          Bạn có thể kéo thả xếp khối 8×8 và thi đấu phòng Online ngay trên điện
          thoại!
        </p>

        {/* Primary Mobile Playable Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onPlayBlockBlast();
            }}
            className="btn-tactile-emerald inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Chơi Block Blast Solo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onPlayBlockBlastRoom();
            }}
            className="btn-tactile-wood inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald-400/45 px-4 py-2.5 text-xs font-extrabold text-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <Users className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span>Phòng Đấu Block Blast Online</span>
          </button>
        </div>

        <div className="mt-5 border-t border-amber-900/50 pt-4">
          <p className="text-xs leading-relaxed text-amber-200/75">
            Các chế độ 3D hành động &amp; phối hợp khác cần nhiều phím điều khiển
            cùng lúc nên chỉ hỗ trợ trên:
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-left">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/30 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
                <Tablet className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tablet / iPad</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-emerald-100/80">
                Hiển thị sẵn D-pad di chuyển &amp; cụm nút chiêu thức.
              </p>
            </div>

            <div className="rounded-2xl border border-sky-400/30 bg-sky-950/30 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-sky-300">
                <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>PC / Laptop</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-sky-100/80">
                Điều khiển đầy đủ bằng bàn phím &amp; chuột.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
