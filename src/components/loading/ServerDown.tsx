import { useEffect, useState } from "react";
import { RefreshCw, ServerCrash } from "lucide-react";
import { haptic } from "@/lib/haptics";

/**
 * True once `ms` has passed while the records still have not arrived — so a database that answers
 * slowly, or not at all, gets a plain message instead of a skeleton that spins for ever.
 */
export function useWaitedTooLong(waiting: boolean, ms = 9000) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) {
      setLate(false);
      return;
    }
    const t = window.setTimeout(() => setLate(true), ms);
    return () => window.clearTimeout(t);
  }, [waiting, ms]);
  return late;
}

/**
 * The club's records could not be fetched. Shown instead of a skeleton that would otherwise
 * spin for ever: the member learns it is the server, not their phone, and can try again.
 */
export default function ServerDown({ onRetry, isEn = false }: { onRetry: () => void; isEn?: boolean }) {
  const [busy, setBusy] = useState(false);
  const L = (ko: string, en: string) => (isEn ? en : ko);

  const retry = () => {
    haptic();
    setBusy(true);
    onRetry();
    window.setTimeout(() => setBusy(false), 2500);
  };

  return (
    <div className="relative z-10 flex min-h-[70vh] flex-col items-center justify-center gap-3 px-8 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <ServerCrash size={26} />
      </span>
      <h2 className="text-[19px] font-extrabold">{L("기록을 불러오지 못했어요", "Couldn't load the records")}</h2>
      <p className="max-w-[18rem] text-[14px] leading-relaxed text-muted-foreground">
        {L(
          "앱이 아니라 기록 서버가 응답하지 않고 있어요. 잠시 뒤 다시 시도해 주세요.",
          "The records server isn't answering. Please try again in a moment.",
        )}
      </p>
      <button
        onClick={retry}
        disabled={busy}
        className="mt-2 flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-[15px] font-bold text-primary-foreground active:scale-95 disabled:opacity-60"
      >
        <RefreshCw size={15} className={busy ? "animate-spin" : ""} />
        {busy ? L("불러오는 중…", "Loading…") : L("다시 시도", "Try again")}
      </button>
    </div>
  );
}
