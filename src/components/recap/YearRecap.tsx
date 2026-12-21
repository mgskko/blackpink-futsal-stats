import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Crown, Download, Share2, X } from "lucide-react";
import burneesLogo from "@/assets/burnees-logo.png";
import { haptic } from "@/lib/haptics";
import { MONTH_LABEL, recapScenes, type Recap, type SceneKind } from "@/lib/recap";

/**
 * The member's year, told like a story: one idea per screen, tap to move on.
 * Set on the club's crest ink so the numbers — in the shirt-number face — carry every scene.
 */

const SCENE_MS = 4600;

// ── scene furniture ─────────────────────────────────────────────────────────

/** The small line that introduces a scene. */
const Eyebrow = ({ children }: { children: ReactNode }) => (
  <motion.p
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    className="text-[15px] font-semibold text-white/55"
  >
    {children}
  </motion.p>
);

/** The one number a scene is about. */
function Hero({ value, suffix, delay = 0.1 }: { value: ReactNode; suffix?: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 220, damping: 22, delay }}
      className="flex items-baseline gap-2"
    >
      <span className="font-jersey text-[112px] font-black leading-[0.82] text-kit-ink">{value}</span>
      {suffix && <span className="text-[22px] font-bold text-white/80">{suffix}</span>}
    </motion.div>
  );
}

const Line = ({ children, delay = 0.25 }: { children: ReactNode; delay?: number }) => (
  <motion.p
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    className="text-[19px] font-bold leading-snug text-white"
  >
    {children}
  </motion.p>
);

const Note = ({ children, delay = 0.4 }: { children: ReactNode; delay?: number }) => (
  <motion.p
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.5, delay }}
    className="text-[14px] leading-relaxed text-white/60"
  >
    {children}
  </motion.p>
);

const Scene = ({ children }: { children: ReactNode }) => (
  <div className="flex h-full flex-col justify-center gap-3.5 px-7">{children}</div>
);

const rankLine = (r: { place: number; of: number } | null, what: string) =>
  r ? `${what} ${r.of}명 중 ${r.place}위` : null;

// ── the scenes ──────────────────────────────────────────────────────────────

function MonthBars({ byMonth, best }: { byMonth: number[]; best: number | null }) {
  const max = Math.max(1, ...byMonth);
  const first = Math.min(2, ...byMonth.map((v, i) => (v > 0 ? i : 11)));
  const lastM = Math.max(10, ...byMonth.map((v, i) => (v > 0 ? i : 0)));
  const shown = byMonth.map((v, i) => ({ v, m: i + 1 })).slice(first, lastM + 1);
  return (
    <div className="mt-2 flex h-24 items-end gap-1.5" aria-hidden>
      {shown.map(({ v, m }, i) => (
        <div key={m} className="flex flex-1 flex-col items-center gap-1.5">
          <motion.div
            className={`w-full rounded-t-[3px] ${m === best ? "bg-kit-ink" : "bg-white/20"}`}
            initial={{ height: 2 }}
            animate={{ height: `${v > 0 ? Math.max(10, (v / max) * 74) : 4}px` }}
            transition={{ type: "spring", stiffness: 180, damping: 20, delay: 0.3 + i * 0.03 }}
          />
          <span className={`text-[9px] ${m === best ? "font-bold text-kit-ink" : "text-white/40"}`}>{m}</span>
        </div>
      ))}
    </div>
  );
}

function SceneBody({ kind, r }: { kind: SceneKind; r: Recap }) {
  switch (kind) {
    case "intro":
      return (
        <Scene>
          <motion.img
            src={burneesLogo}
            alt=""
            className="mb-1 h-14 w-14 rounded-full ring-1 ring-white/20"
            initial={{ opacity: 0, scale: 0.6, rotate: -25 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 16 }}
          />
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="font-jersey text-[84px] font-black leading-[0.85] text-white">{r.year}</div>
            <div className="mt-2 text-[26px] font-extrabold text-kit-ink">{r.name}님의 한 해</div>
          </motion.div>
          <Note delay={0.5}>화면을 눌러 넘겨보세요</Note>
        </Scene>
      );

    case "apps":
      return (
        <Scene>
          <Eyebrow>올해 그라운드에</Eyebrow>
          <Hero value={r.apps} suffix="경기" />
          <Line>
            {r.clubMatches > 0
              ? `버니즈가 치른 ${r.clubMatches}경기 중 ${r.apps}경기`
              : "아직 기록된 경기가 없어요"}
          </Line>
          <Note>
            {[
              rankLine(r.attendanceRank, "출전"),
              r.attendStreak >= 3 ? `연속 ${r.attendStreak}경기 개근` : null,
              r.quarters > 0 ? `${r.quarters}쿼터 소화` : null,
            ]
              .filter(Boolean)
              .join(" · ") || "다음 시즌엔 더 자주 만나요"}
          </Note>
        </Scene>
      );

    case "attack":
      return (
        <Scene>
          <Eyebrow>남긴 공격포인트</Eyebrow>
          <Hero value={r.ap} suffix={`골 ${r.goals} · 도움 ${r.assists}`} />
          <MonthBars byMonth={r.byMonth} best={r.bestMonth} />
          <Note delay={0.5}>
            {[
              r.bestMonth ? `${MONTH_LABEL(r.bestMonth)}에 ${r.bestMonthAp}개로 가장 뜨거웠어요` : null,
              rankLine(r.apRank, "공격포인트"),
              r.apStreak >= 2 ? `연속 ${r.apStreak}경기 공격포인트` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Note>
        </Scene>
      );

    case "bestMatch": {
      const m = r.bestMatch!;
      const tone = m.outcome === "win" ? "승리" : m.outcome === "loss" ? "패배" : "무승부";
      return (
        <Scene>
          <Eyebrow>올해의 인생 경기</Eyebrow>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.1 }}
          >
            <div className="text-[15px] text-white/55">
              {m.date.slice(5).replace("-", ".")} · {m.opponent}
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="font-jersey text-[72px] font-black leading-[0.85] text-white">
                {m.scoreFor ?? "-"}:{m.scoreAgainst ?? "-"}
              </span>
              {m.outcome && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[13px] font-bold text-white/80">{tone}</span>
              )}
            </div>
          </motion.div>
          <Line delay={0.3}>
            평점 <span className="font-jersey text-[30px] text-kit-ink">{m.rating.toFixed(1)}</span>{" "}
            {m.goals + m.assists > 0 && (
              <span className="ml-1 text-white/70">
                ⚽ {m.goals} 🅰 {m.assists}
              </span>
            )}
          </Line>
          <Note>그날의 당신이 올해 가장 좋았어요</Note>
        </Scene>
      );
    }

    case "rating":
      return (
        <Scene>
          <Eyebrow>시즌 평점</Eyebrow>
          <Hero value={r.rating.toFixed(2)} />
          <Line>{rankLine(r.ratingRank, "정회원") ?? "꾸준히 뛴 한 해"}</Line>
          <Note>{r.cleanSheetQuarters > 0 ? `무실점 ${r.cleanSheetQuarters}쿼터를 지켰어요` : "골, 도움, 실점, 출전 시간이 모두 반영된 점수예요"}</Note>
        </Scene>
      );

    case "mom":
      return (
        <Scene>
          <motion.div
            initial={{ opacity: 0, scale: 0.5, rotate: -20 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 14 }}
          >
            <Crown size={44} className="text-kit-ink" />
          </motion.div>
          <Eyebrow>오늘의 선수</Eyebrow>
          <Hero value={r.mom} suffix="회" delay={0.15} />
          <Line delay={0.35}>{r.mom >= 3 ? "올해의 해결사였어요" : "경기를 바꾼 날이 있었어요"}</Line>
        </Scene>
      );

    case "partner": {
      const p = r.partner!;
      return (
        <Scene>
          <Eyebrow>올해의 파트너</Eyebrow>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.1 }}
            className="text-[46px] font-black leading-tight text-kit-ink"
          >
            {p.name}
          </motion.div>
          <Line delay={0.3}>
            둘이 합작한 골 <span className="font-jersey text-[34px] text-white">{p.goals}</span>골
          </Line>
          <Note>어시스트를 주고받은 횟수가 가장 많았어요</Note>
        </Scene>
      );
    }

    case "position": {
      const pos = r.position!;
      return (
        <Scene>
          <Eyebrow>가장 많이 선 자리</Eyebrow>
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 20, delay: 0.1 }}
            className="font-jersey text-[88px] font-black leading-[0.85] text-kit-ink"
          >
            {pos.code}
          </motion.div>
          <Line delay={0.3}>{pos.label}</Line>
          <Note>그 자리에서 {pos.quarters}쿼터를 뛰었어요</Note>
        </Scene>
      );
    }

    case "record": {
      const cells: [number, string][] = [
        [r.wins, "승"],
        [r.draws, "무"],
        [r.losses, "패"],
      ];
      return (
        <Scene>
          <Eyebrow>함께한 경기의 결과</Eyebrow>
          <div className="flex items-end gap-5">
            {cells.map(([n, l], i) => (
              <motion.div
                key={l}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.1 + i * 0.09 }}
              >
                <div className={`font-jersey text-[68px] font-black leading-[0.85] ${i === 0 ? "text-kit-ink" : "text-white"}`}>{n}</div>
                <div className="mt-1 text-[14px] text-white/55">{l}</div>
              </motion.div>
            ))}
          </div>
          <Line delay={0.45}>
            승률 <span className="font-jersey text-[30px] text-kit-ink">{r.winRate}%</span>{" "}
            <span className="ml-2 text-white/70">
              득실 {r.margin > 0 ? `+${r.margin}` : r.margin}
            </span>
          </Line>
        </Scene>
      );
    }

    case "card":
      return <SummaryCard r={r} />;
  }
}

/** The last scene: a card made to be saved and shared. */
function SummaryCard({ r }: { r: Recap }) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const render = async () => {
    const { default: html2canvas } = await import("html2canvas");
    return html2canvas(ref.current!, { backgroundColor: "#1C191F", scale: 3, useCORS: true });
  };
  const save = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const canvas = await render();
      const link = document.createElement("a");
      link.download = `${r.name}_${r.year}_recap.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      /* the card is still on screen */
    }
    setBusy(false);
  };
  const share = async () => {
    if (!ref.current || !navigator.share) return save();
    setBusy(true);
    try {
      const canvas = await render();
      const blob = await new Promise<Blob | null>(res => canvas.toBlob(b => res(b), "image/png"));
      if (blob) {
        const file = new File([blob], `${r.name}_${r.year}.png`, { type: "image/png" });
        await navigator.share({ files: [file], title: `${r.name} ${r.year}` });
      }
    } catch {
      /* cancelled */
    }
    setBusy(false);
  };

  const stats: [string, string][] = [
    ["출전", `${r.apps}경기`],
    ["골", `${r.goals}`],
    ["도움", `${r.assists}`],
    ["평점", r.rating ? r.rating.toFixed(2) : "-"],
    ["MOM", `${r.mom}`],
    ["승률", `${r.winRate}%`],
  ];

  return (
    <div className="flex h-full flex-col justify-center gap-4 px-6">
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        className="rounded-[26px] bg-[#1C191F] p-6 ring-1 ring-white/20"
      >
        <div className="flex items-center gap-2">
          <img src={burneesLogo} alt="" className="h-7 w-7 rounded-full" />
          <span className="text-[13px] font-bold text-white/70">Bunnies FC</span>
          <span className="ml-auto font-jersey text-[22px] font-black text-white/70">{r.year}</span>
        </div>
        <div className="mt-4 text-[27px] font-black leading-tight text-white">{r.name}</div>
        <div className="text-[15px] font-bold text-kit-ink">{r.headline}</div>
        <div className="mt-5 grid grid-cols-3 gap-y-4">
          {stats.map(([k, v]) => (
            <div key={k}>
              <div className="font-jersey text-[30px] font-black leading-none text-white">{v}</div>
              <div className="mt-1 text-[11px] text-white/50">{k}</div>
            </div>
          ))}
        </div>
        {(r.position || r.partner) && (
          <div className="mt-5 flex flex-wrap gap-1.5 border-t border-white/10 pt-4">
            {r.position && (
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold text-white/80">{r.position.code}</span>
            )}
            {r.partner && (
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold text-white/80">
                파트너 {r.partner.name}
              </span>
            )}
            {r.bestMonth && (
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold text-white/80">
                {MONTH_LABEL(r.bestMonth)} 최고
              </span>
            )}
          </div>
        )}
      </motion.div>

      <div className="flex gap-2">
        <button
          onClick={share}
          disabled={busy}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-kit-ink py-3 text-[15px] font-bold text-kit disabled:opacity-60"
        >
          <Share2 size={16} /> {busy ? "만드는 중…" : "공유하기"}
        </button>
        <button
          onClick={save}
          disabled={busy}
          className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-[15px] font-bold text-white disabled:opacity-60"
          aria-label="이미지로 저장"
        >
          <Download size={16} />
        </button>
      </div>
    </div>
  );
}

// ── the player ──────────────────────────────────────────────────────────────

export default function YearRecap({ recap, onClose }: { recap: Recap; onClose: () => void }) {
  const scenes = recapScenes(recap);
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [drag, setDrag] = useState(0);
  const holdTimer = useRef<number | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const last = i >= scenes.length - 1;

  const go = useCallback(
    (step: number) => {
      setI(prev => {
        const next = prev + step;
        if (next < 0) return 0;
        if (next >= scenes.length) {
          onClose();
          return prev;
        }
        haptic();
        return next;
      });
    },
    [scenes.length, onClose],
  );

  // auto-advance, except on the closing card (it has buttons to use)
  useEffect(() => {
    if (paused || last) return;
    const t = window.setTimeout(() => go(1), SCENE_MS);
    return () => window.clearTimeout(t);
  }, [i, paused, last, go]);

  // keyboard + no background scrolling while the story is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    holdTimer.current = window.setTimeout(() => setPaused(true), 260);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dy = e.touches[0].clientY - touchStart.current.y;
    const dx = e.touches[0].clientX - touchStart.current.x;
    if (dy > 8 && Math.abs(dy) > Math.abs(dx)) setDrag(Math.min(240, dy));
  };
  const endTouch = (e: React.TouchEvent) => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    const start = touchStart.current;
    touchStart.current = null;
    setPaused(false);
    if (drag > 90) {
      onClose();
      return;
    }
    setDrag(0);
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // a tap: left third goes back, the rest moves on
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) go(t.clientX < window.innerWidth * 0.32 ? -1 : 1);
  };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[90] select-none bg-kit text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ y: drag, borderRadius: drag > 0 ? 22 : 0, scale: drag > 0 ? 1 - drag / 1600 : 1 }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={endTouch}
      onTouchCancel={endTouch}
      role="dialog"
      aria-modal="true"
      aria-label={`${recap.year} 리캡`}
    >
      {/* progress: one segment per scene */}
      <div
        className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}
      >
        {scenes.map((s, idx) => (
          <div key={s} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
            {/* key restarts the fill with each scene; holding a finger down pauses it */}
            <div
              key={`${s}-${i}`}
              className="h-full bg-white"
              style={
                idx < i || (idx === i && (last || reduce))
                  ? { width: "100%" }
                  : idx === i
                    ? { width: 0, animation: `recap-bar ${SCENE_MS}ms linear forwards`, animationPlayState: paused ? "paused" : "running" }
                    : { width: 0 }
              }
            />
          </div>
        ))}
      </div>

      <button
        onClick={onClose}
        aria-label="닫기"
        className="absolute right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full text-white/80"
        style={{ top: "calc(env(safe-area-inset-top) + 18px)" }}
      >
        <X size={22} />
      </button>

      {/* click targets for mouse users; touch is handled on the whole surface */}
      <button aria-label="이전" onClick={() => go(-1)} className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-default" />
      <button aria-label="다음" onClick={() => go(1)} className="absolute inset-y-0 right-0 z-10 w-2/3 cursor-default" />

      <div
        className="relative h-full"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 28px)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={scenes[i]}
            className="h-full"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <SceneBody kind={scenes[i]} r={recap} />
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>,
    document.body,
  );
}
