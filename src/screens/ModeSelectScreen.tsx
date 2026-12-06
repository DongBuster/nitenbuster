import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Boxes,
  Cookie,
  Flame,
  Gamepad2,
  LayoutGrid,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { playSfx } from '../audio/soundEngine';
import { CookieShopModal } from '../components/Modals/RulesModal';
import {
  AccountPillButton,
  type AccountModalInitialTab,
} from '../account/AccountPillButton';
import {
  MAX_COOP_STARS,
  TOTAL_PLAYABLE_COOP_LEVELS,
  countTotalCoopLevelStars,
} from '../coop/maps/registry';
import { useProfileStore } from '../store/profileStore';

export interface ModeSelectScreenProps {
  onSelectPawsCards: () => void;
  onSelectBrawlArena: () => void;
  onSelectBrawlClassic: () => void;
  onSelectBlockBlast: () => void;
  onSelectGlassCarry: () => void;
  onSelectSurvival: () => void;
  onSelectEventCup: () => void;
  onOpenStudio3D: () => void;
  onOpenAccount: (tab?: AccountModalInitialTab) => void;
  onOpenLeaderboard: () => void;
}

interface ModeSpecItem {
  label: string;
  value: string;
}

interface GameModeEntry {
  id: 'cards' | 'brawl' | 'brawlClassic' | 'blockblast' | 'glassCarry' | 'survival';
  title: string;
  genreBadge: string;
  badgeIcon: ReactNode;
  description: string;
  bannerWebp?: string;
  bannerJpg: string;
  bannerAlt: string;
  ctaLabel: string;
  cardClass: string;
  badgeClass: string;
  specClass: string;
  ctaClass: string;
  ctaTextClass: string;
  specs: readonly ModeSpecItem[];
  onEnter: () => void;
}

/**
 * Arcade mode hub with bespoke 16:9 key-art banners and explicit genre specs
 * so players immediately distinguish turn-based card strategy, physics brawl,
 * 8x8 block puzzle, 2-player online co-op glass carry, and 2D survival modes.
 */
export function ModeSelectScreen({
  onSelectPawsCards,
  onSelectBrawlArena,
  onSelectBrawlClassic,
  onSelectBlockBlast,
  onSelectGlassCarry,
  onSelectSurvival,
  onSelectEventCup,
  onOpenStudio3D,
  onOpenAccount,
  onOpenLeaderboard,
}: ModeSelectScreenProps) {
  const {
    cookies,
    gamesWon,
    gamesPlayed,
    blockBlastBestScore,
    coopLevelRecords,
    survivalBestScore,
  } = useProfileStore();
  const [showShop, setShowShop] = useState<boolean>(false);

  const gameModes: readonly GameModeEntry[] = [
    {
      id: 'cards',
      title: 'PAWS Cards 3D',
      genreBadge: 'Thẻ Bài Chiến Thuật · Theo Lượt',
      badgeIcon: <Gamepad2 className="h-3.5 w-3.5 text-amber-300" />,
      description:
        'Đấu bài kiểu UNO quanh bàn gỗ cabin ấm áp. Tung 11 lá kỹ năng (Xẻng Tuyết, Tia Chớp, Bom Kẹo...) để về nhất trước mọi đối thủ.',
      bannerWebp: '/banners/paws-cards-banner.webp',
      bannerJpg: '/banners/paws-cards-banner.jpg',
      bannerAlt:
        'Các nhân vật thú bông ngồi quanh bàn gỗ cabin chơi bài PAWS nhiều màu dưới ánh đèn lồng ấm',
      ctaLabel: 'Vào Sảnh PAWS Cards',
      cardClass:
        'border-amber-500/35 bg-[#27150d] hover:border-amber-400 hover:shadow-[0_22px_46px_rgba(251,191,36,0.2)] has-[button:focus-visible]:outline-amber-300',
      badgeClass: 'border-amber-400/35 bg-amber-400/15 text-amber-200',
      specClass: 'border-amber-900/45 bg-black/25',
      ctaClass: 'btn-tactile-amber',
      ctaTextClass: 'text-[#26160b]',
      specs: [
        { label: 'Lối chơi', value: 'Đấu bài theo lượt' },
        { label: 'Kỹ năng', value: '11 lá bài đặc biệt' },
        { label: 'Phòng đấu', value: '3–7 Bot & Online' },
      ],
      onEnter: onSelectPawsCards,
    },
    {
      id: 'brawl',
      title: 'Brawl Arena: Weapon Royale',
      genreBadge: 'Sinh Tồn Vũ Khí 2.5D · Combo & Truy Nã',
      badgeIcon: <Swords className="h-3.5 w-3.5 text-sky-300" />,
      description:
        'Đấu trường cận chiến sinh tồn bản đồ rộng 2.5D! Chọn 1 trong 4 vũ khí cận chiến (Kiếm Băng, Đại Búa Xẻng, Song Đao Móng Vuốt, Thương Băng Dài), nhặt XP lên cấp ghép 8 Bộ Combo Hợp Kích — đúng 01:30 Top 1 Lực Chiến bị lộ diện toàn bản đồ!',
      bannerWebp: '/banners/brawl-arena-banner.webp',
      bannerJpg: '/banners/brawl-arena-banner.jpg',
      bannerAlt:
        'Các chiến binh thú bông cầm vũ khí băng giá tranh tài trong đấu trường sinh tồn 2.5D dưới bão tuyết',
      ctaLabel: 'Vào Đấu Trường Weapon Royale',
      cardClass:
        'border-sky-500/35 bg-[#102033] hover:border-sky-400 hover:shadow-[0_22px_46px_rgba(56,189,248,0.2)] has-[button:focus-visible]:outline-sky-300',
      badgeClass: 'border-sky-400/35 bg-sky-400/15 text-sky-200',
      specClass: 'border-sky-900/50 bg-black/25',
      ctaClass: 'btn-tactile-sky',
      ctaTextClass: 'text-white',
      specs: [
        { label: 'Chế độ', value: 'Cận chiến 2.5D · 4 Vũ khí · 8 Combo' },
        { label: 'Điểm nhấn', value: 'Lên cấp ghép Combo · Truy Nã 01:30' },
        { label: 'Phòng đấu', value: 'Bot 8–12 & Online 2–4 người + Bot' },
      ],
      onEnter: onSelectBrawlArena,
    },
    {
      id: 'brawlClassic',
      title: 'Brawl Arena 3D (Sàn Băng)',
      genreBadge: 'Hỗn Chiến Vật Lý 3D · Đẩy Khỏi Sàn',
      badgeIcon: <Swords className="h-3.5 w-3.5 text-indigo-300" />,
      description:
        'Bản Brawl 3D cổ điển trên sàn băng lục giác sụp dần! Đấm, húc đầu, lộn né, tóm đối thủ và nhặt vật phẩm đẩy văng tất cả khỏi sàn băng.',
      bannerWebp: '/banners/brawl-arena-banner.webp',
      bannerJpg: '/banners/brawl-arena-banner.jpg',
      bannerAlt:
        'Các thú bông 3D hỗn chiến đẩy nhau trên sàn băng lục giác sụp dần dưới ánh đèn Cabin',
      ctaLabel: 'Vào Đấu Trường Brawl 3D',
      cardClass:
        'border-indigo-500/35 bg-[#131833] hover:border-indigo-400 hover:shadow-[0_22px_46px_rgba(129,140,248,0.22)] has-[button:focus-visible]:outline-indigo-300',
      badgeClass: 'border-indigo-400/35 bg-indigo-400/15 text-indigo-200',
      specClass: 'border-indigo-900/50 bg-black/25',
      ctaClass: 'btn-tactile-sky',
      ctaTextClass: 'text-white',
      specs: [
        { label: 'Lối chơi', value: 'Vật lý 3D · Sàn băng sụp dần' },
        { label: 'Kỹ năng', value: 'Đấm · Húc · Tóm · Vật phẩm 3D' },
        { label: 'Phòng đấu', value: '3–7 Bot & Online 2–8 người' },
      ],
      onEnter: onSelectBrawlClassic,
    },
    {
      id: 'blockblast',
      title: 'Block Blast PAWS',
      genreBadge: 'Giải Đố Xếp Khối · 8×8',
      badgeIcon: <LayoutGrid className="h-3.5 w-3.5 text-emerald-300" />,
      description:
        'Kéo thả 29 hình khối kẹo gỗ lên lưới 8×8, dọn sạch bàn lên Stage mới hoặc tạo Phòng Đấu chung seed so tài với bạn bè!',
      bannerWebp: '/banners/block-blast-banner.webp',
      bannerJpg: '/banners/block-blast-banner.jpg',
      bannerAlt:
        'Các khối gạch kẹo nhiều màu rực rỡ xếp trên bàn gỗ Winter Cabin cùng thú bông cổ vũ dưới ánh đèn lồng ấm',
      ctaLabel: 'Chơi Block Blast PAWS',
      cardClass:
        'border-emerald-500/35 bg-[#0f241d] hover:border-emerald-400 hover:shadow-[0_22px_46px_rgba(52,211,153,0.2)] has-[button:focus-visible]:outline-emerald-300',
      badgeClass: 'border-emerald-400/35 bg-emerald-400/15 text-emerald-200',
      specClass: 'border-emerald-900/50 bg-black/25',
      ctaClass: 'btn-tactile-emerald',
      ctaTextClass: 'text-white',
      specs: [
        { label: 'Lối chơi', value: 'Giải đố lưới 8×8' },
        { label: 'Phòng đấu', value: 'Solo & 2–8 người Online' },
        { label: 'Kỷ lục', value: `${blockBlastBestScore.toLocaleString()} điểm` },
      ],
      onEnter: onSelectBlockBlast,
    },
    {
      id: 'glassCarry',
      title: 'PAWS Duo Co-op 3D',
      genreBadge: '4 Kiểu Hợp Tác · Nhiều Màn',
      badgeIcon: <Users className="h-3.5 w-3.5 text-cyan-300" />,
      description:
        'Phối hợp cùng đồng đội Online qua 4 kiểu chơi khác hẳn nhau: Bê Kính Pha Lê, Chèo Phao Vượt Thác, Dây Thừng Buộc Chung & Xe Goòng Đường Ray!',
      bannerWebp: '/banners/glass-carry-banner.webp',
      bannerJpg: '/banners/glass-carry-banner.jpg',
      bannerAlt:
        'Hai thú bông 3D cẩn thận khiêng tấm kính pha lê sáng lấp lánh qua cây cầu gỗ tuyết có búa lắc và đèn lồng ấm',
      ctaLabel: 'Vào Sảnh Duo Co-op',
      cardClass:
        'border-cyan-500/35 bg-[#0c212b] hover:border-cyan-400 hover:shadow-[0_22px_46px_rgba(34,211,238,0.22)] has-[button:focus-visible]:outline-cyan-300',
      badgeClass: 'border-cyan-400/35 bg-cyan-400/15 text-cyan-200',
      specClass: 'border-cyan-900/50 bg-black/25',
      ctaClass: 'btn-tactile-cyan',
      ctaTextClass: 'text-[#06222c]',
      specs: [
        { label: 'Hợp tác', value: '4 Kiểu · 2 Người Online' },
        {
          label: 'Màn chơi',
          value: `${TOTAL_PLAYABLE_COOP_LEVELS} Màn · Dễ → Siêu Khó`,
        },
        {
          label: 'Tổng sao',
          value: `${countTotalCoopLevelStars(coopLevelRecords)} / ${MAX_COOP_STARS}★`,
        },
      ],
      onEnter: onSelectGlassCarry,
    },
    {
      id: 'survival',
      title: 'PAWS Survival 2D',
      genreBadge: 'Sinh Tồn Hành Động · Solo & Team',
      badgeIcon: <Flame className="h-3.5 w-3.5 text-fuchsia-300" />,
      description:
        'Chọn vũ khí & trang bị, bắn đàn quái vật & Boss theo thời gian trên 4 bản đồ rộng (gồm Đấu Trường Vô Cực so kè điểm), nhặt XP lên cấp chọn 14 kỹ năng!',
      bannerJpg: '/banners/survival-banner.jpg',
      bannerAlt:
        'Đội thú bông PAWS cầm súng kẹo, cung băng và gậy sét chiến đấu giữa vòng hào quang trước đàn slime tuyết, dơi băng và Rồng Tuyết Boss cùng ngọc XP',
      ctaLabel: 'Vào Đấu Trường Survival',
      cardClass:
        'border-fuchsia-500/40 bg-[#1c1026] hover:border-fuchsia-400 hover:shadow-[0_22px_46px_rgba(217,70,239,0.24)] has-[button:focus-visible]:outline-fuchsia-300',
      badgeClass: 'border-fuchsia-400/35 bg-fuchsia-400/15 text-fuchsia-200',
      specClass: 'border-fuchsia-900/50 bg-black/25',
      ctaClass: 'btn-tactile-amber',
      ctaTextClass: 'text-[#26160b]',
      specs: [
        { label: 'Chế độ', value: 'Solo · Bot · 4p Online' },
        { label: 'Kho đồ', value: '6 Vũ khí · 4 Map' },
        {
          label: 'Kỷ lục',
          value:
            survivalBestScore > 0
              ? `${survivalBestScore.toLocaleString()} điểm`
              : 'Chưa có',
        },
      ],
      onEnter: onSelectSurvival,
    },
  ];

  return (
    <div className="min-h-dvh bg-[#1a100b] bg-[radial-gradient(circle_at_18%_0%,_#3a2114_0%,_transparent_44%),radial-gradient(circle_at_50%_0%,_#112840_0%,_transparent_44%),radial-gradient(circle_at_84%_0%,_#103326_0%,_transparent_44%),linear-gradient(180deg,_#1c110c_0%,_#120b08_100%)] text-[#FFF9F0] selection:bg-amber-300 selection:text-[#2C1B11]">
      <div className="mx-auto flex min-h-dvh max-w-[92rem] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        {/* Hero Showcase Header */}
        <header className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-r from-[#341c11]/95 via-[#182235]/95 to-[#0f2920]/95 px-6 py-4 shadow-[0_14px_34px_rgba(0,0,0,0.42)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-950/75 px-3 py-1 text-xs font-bold tracking-wide text-amber-200">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span>Winter Cabin Arcade</span>
              </div>
              <h1 className="mt-1.5 font-display text-3xl font-black tracking-tight text-[#FFFBF4] sm:text-4xl">
                PAWS ARCADE 3D
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-amber-100/80">
                Chọn <span className="font-bold text-amber-300">Đấu Bài</span> cân não,{' '}
                <span className="font-bold text-sky-300">Hỗn Chiến</span> vật lý,{' '}
                <span className="font-bold text-emerald-300">Xếp Khối 8×8</span>,{' '}
                <span className="font-bold text-cyan-300">Duo Co-op 4 Kiểu</span>{' '}
                hoặc{' '}
                <span className="font-bold text-fuchsia-300">Sinh Tồn 2D</span> cùng thú bông PAWS.
              </p>
            </div>

            <div className="flex flex-col gap-2 lg:shrink-0 lg:items-end">
              {/* Row 1: Account, Frames & Global Leaderboard Controls */}
              <AccountPillButton
                onOpenAccount={onOpenAccount}
                onOpenLeaderboard={onOpenLeaderboard}
              />

              {/* Row 2: Cookies, Shop, Stats & 3D Studio */}
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                {/* Cookies Stat (clicks through to Cookie Shop) */}
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    setShowShop(true);
                  }}
                  title="Mở Cửa Hàng Phụ Kiện Cookies"
                  aria-label={`Ví ${cookies.toLocaleString()} Cookies — Mở Cửa Hàng Phụ Kiện`}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-amber-400/35 bg-black/35 px-3.5 py-2 text-sm font-black text-amber-200 shadow-inner transition-colors hover:border-amber-300 hover:bg-amber-950/55 focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <Cookie className="h-4 w-4 text-amber-400" />
                  <span>{cookies.toLocaleString()} Cookies</span>
                </button>

                {/* Cookie Accessories Shop Button */}
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    setShowShop(true);
                  }}
                  className="btn-tactile-wood inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-amber-400/45 px-3.5 py-2 text-xs font-extrabold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-950/45 focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-amber-400" />
                  <span>Cửa Hàng</span>
                </button>

                {/* Win/Played Stat */}
                <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-900/50 bg-black/35 px-3.5 py-2 text-xs font-bold text-amber-100/90 shadow-inner">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    {gamesWon} thắng / {gamesPlayed} ván
                  </span>
                </div>

                {/* 3D Studio Button */}
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    onOpenStudio3D();
                  }}
                  className="btn-tactile-wood inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-sky-400/35 px-3.5 py-2 text-xs font-extrabold text-sky-100 focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <Boxes className="h-3.5 w-3.5 text-sky-300" />
                  <span>3D Studio</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Featured Tournament Event Banner */}
        <section className="relative overflow-hidden rounded-3xl border-2 border-amber-400/50 bg-gradient-to-r from-[#3e1d0f]/95 via-[#2a1929]/95 to-[#102935]/95 px-6 py-4 shadow-[0_18px_42px_rgba(251,191,36,0.16)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="inline-flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/55 bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-200">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  <span>CHẾ ĐỘ MỚI · GIẢI ĐẤU LIÊN HOÀN</span>
                </span>
                <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[11px] font-bold text-amber-100/85">
                  2–8 Người Thật · Không Bot · Tùy Chỉnh Thời Gian Từng Game
                </span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-black text-white sm:text-3xl">
                PAWS Event Cup — Phòng Thi Đấu 4 Trò Chơi
              </h2>
              <p className="mt-1 text-sm text-amber-100/85">
                Tạo 1 phòng duy nhất mời bạn bè thi đấu Grand Prix liên tiếp qua cả{' '}
                <strong className="text-amber-300">PAWS Cards</strong>,{' '}
                <strong className="text-emerald-300">Block Blast</strong>,{' '}
                <strong className="text-sky-300">Brawl Arena Online</strong> và{' '}
                <strong className="text-cyan-300">Glass Carry</strong> để tranh cúp vô địch!
              </p>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onSelectEventCup();
                }}
                className="btn-tactile-amber inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-black text-[#26160b] shadow-lg focus-visible:outline-2 focus-visible:outline-amber-300 lg:w-auto"
              >
                <Trophy className="h-4 w-4" />
                <span>Vào Phòng Event Cup</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Five Distinct Game Mode Cards */}
        <main className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {gameModes.map((mode) => (
            <article
              key={mode.id}
              className={`arcade-mode-card group relative overflow-clip rounded-3xl border-2 shadow-[0_14px_36px_rgba(0,0,0,0.45)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 motion-reduce:transition-colors motion-reduce:hover:translate-y-0 has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-2 ${mode.cardClass}`}
            >
              <picture className="block border-b border-white/10 bg-black/40">
                {mode.bannerWebp && (
                  <source srcSet={mode.bannerWebp} type="image/webp" />
                )}
                <img
                  src={mode.bannerJpg}
                  alt={mode.bannerAlt}
                  width={1376}
                  height={768}
                  fetchPriority="high"
                  decoding="async"
                  className="block aspect-[16/9] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              </picture>

              <header className="px-5 pt-4">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black ${mode.badgeClass}`}
                >
                  {mode.badgeIcon}
                  <span>{mode.genreBadge}</span>
                </span>
                <h2 className="mt-2.5 font-display text-2xl font-black text-white">
                  {mode.title}
                </h2>
              </header>

              <div className="flex flex-col justify-between gap-4 px-5 pt-2.5 pb-4">
                <p className="text-sm leading-relaxed text-amber-50/85">
                  {mode.description}
                </p>

                <dl className="grid grid-cols-1 gap-1.5 @[24rem]:grid-cols-3 @[24rem]:gap-2">
                  {mode.specs.map((spec) => (
                    <div
                      key={spec.label}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 @[24rem]:block @[24rem]:py-2 ${mode.specClass}`}
                    >
                      <dt className="text-[11px] font-bold text-white/55">
                        {spec.label}
                      </dt>
                      <dd className="text-right text-xs font-black text-white/95 @[24rem]:mt-0.5 @[24rem]:text-left">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <footer className="px-5 pb-5">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    mode.onEnter();
                  }}
                  className="block w-full cursor-pointer rounded-2xl text-left focus-visible:outline-none after:absolute after:inset-0 after:z-10 after:content-['']"
                >
                  <span
                    className={`${mode.ctaClass} ${mode.ctaTextClass} pointer-events-none flex w-full items-center justify-between rounded-2xl px-5 py-3 text-sm font-black group-active:translate-y-[3px] motion-reduce:group-active:translate-y-0`}
                  >
                    <span>{mode.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
                  </span>
                </button>
              </footer>
            </article>
          ))}
        </main>

        {/* Footer note */}
        <footer className="mt-auto pt-2 text-center text-xs text-amber-200/55">
          Dùng chung bộ 8 nhân vật, 15 phụ kiện phối đồ và ví Cookies giữa cả sáu chế độ.
        </footer>
      </div>

      <CookieShopModal isOpen={showShop} onClose={() => setShowShop(false)} />
    </div>
  );
}
