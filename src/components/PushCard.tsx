import { useEffect, useState } from "react";
import { Bell, BellOff, Share, X } from "lucide-react";
import { toast } from "sonner";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";
import { haptic } from "@/lib/haptics";

const DISMISS_KEY = "bfc:push-prompt-dismissed";

function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    let alive = true;
    void getPushState().then(s => alive && setState(s));
    return () => {
      alive = false;
    };
  }, []);
  return [state, setState] as const;
}

/** MY tab: notification switch for this device, with what to do when it can't be switched on. */
export function PushCard() {
  const [state, setState] = usePushState();
  const [busy, setBusy] = useState(false);

  const turnOn = () => {
    haptic();
    setBusy(true);
    // no await before enablePush: iOS only asks for permission straight from a tap
    enablePush()
      .then(s => {
        setState(s);
        if (s === "on") toast.success("알림을 켰어요. 확인용 알림을 하나 보냈어요.");
        else if (s === "denied") toast.error("알림이 차단돼 있어요. 설정에서 Bunnies FC 알림을 허용해 주세요.");
      })
      .catch(() => toast.error("알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요."))
      .finally(() => setBusy(false));
  };
  const turnOff = () => {
    setBusy(true);
    disablePush()
      .then(setState)
      .finally(() => setBusy(false));
  };

  if (!state) return null;
  return (
    <section className="surface rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
          {state === "on" ? <Bell size={20} /> : <BellOff size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold">경기 알림</h3>
          <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
            {state === "on" && "이 기기로 새 경기, 경기 전날 안내, 경기 결과를 알려드려요."}
            {state === "off" && "새 경기가 잡히거나 결과가 올라오면 바로 알려드려요."}
            {state === "denied" && "알림이 차단돼 있어요. 설정 > 알림 > Bunnies FC에서 허용해 주세요."}
            {state === "unsupported" && "이 브라우저는 알림을 받을 수 없어요. 사파리나 크롬 최신 버전에서 열어주세요."}
            {state === "needs-install" && "아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요."}
          </p>
          {state === "needs-install" && (
            <p className="mt-2 flex flex-wrap items-center gap-1 text-[13px] font-semibold">
              하단 <Share size={14} className="text-primary" /> 공유 버튼 → 홈 화면에 추가 → 추가한 앱에서 다시 열기
            </p>
          )}
        </div>
      </div>
      {state === "off" && (
        <button
          onClick={turnOn}
          disabled={busy}
          className="mt-3 w-full rounded-xl bg-primary py-3 text-[15px] font-bold text-primary-foreground active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? "켜는 중…" : "알림 켜기"}
        </button>
      )}
      {state === "on" && (
        <button onClick={turnOff} disabled={busy} className="mt-3 w-full rounded-xl bg-secondary py-2.5 text-[14px] font-semibold text-muted-foreground">
          이 기기 알림 끄기
        </button>
      )}
    </section>
  );
}

/** Home: one-time nudge for signed-in members who haven't switched notifications on. */
export function PushPrompt() {
  const [state, setState] = usePushState();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);
  if (hidden || state !== "off") return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* fine */
    }
    setHidden(true);
  };
  const turnOn = () => {
    haptic();
    setBusy(true);
    enablePush()
      .then(s => {
        setState(s);
        if (s === "on") toast.success("알림을 켰어요");
      })
      .catch(() => toast.error("알림을 켜지 못했어요. MY 탭에서 다시 시도해 주세요."))
      .finally(() => setBusy(false));
  };

  return (
    <div className="surface mx-4 mt-3 flex items-center gap-3 rounded-2xl py-3 pl-4 pr-2">
      <Bell size={20} className="shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-bold">경기 알림 받기</div>
        <div className="text-[12px] text-muted-foreground">새 경기, 전날 안내, 결과를 알려드려요</div>
      </div>
      <button onClick={turnOn} disabled={busy} className="shrink-0 rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-primary-foreground active:scale-95">
        {busy ? "…" : "켜기"}
      </button>
      <button onClick={dismiss} aria-label="닫기" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground">
        <X size={16} />
      </button>
    </div>
  );
}
