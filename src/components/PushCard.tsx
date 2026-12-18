import { useEffect, useState } from "react";
import { Bell, BellOff, CalendarCheck, Share, Trophy, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";
import { haptic } from "@/lib/haptics";

/** "Later" hides the nudges for a few days; they come back until notifications are on. */
const SNOOZE_KEY = "bfc:push-snoozed-until";
const SNOOZE_DAYS = 3;
const snoozed = () => {
  try {
    return Date.now() < Number(localStorage.getItem(SNOOZE_KEY) || 0);
  } catch {
    return false;
  }
};
/** Every nudge on screen re-reads state when notifications are switched or snoozed elsewhere. */
const CHANGED = "bfc:push-changed";
const announceChange = () => window.dispatchEvent(new Event(CHANGED));
const snooze = () => {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
  } catch {
    /* fine */
  }
  announceChange();
};

function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    let alive = true;
    const read = () => void getPushState().then(s => alive && setState(s));
    read();
    window.addEventListener(CHANGED, read);
    return () => {
      alive = false;
      window.removeEventListener(CHANGED, read);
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
        announceChange();
        if (s === "on") toast.success("알림을 켰어요. 확인용 알림을 하나 보냈어요.");
        else if (s === "denied") toast.error("알림이 차단돼 있어요. 설정에서 Bunnies FC 알림을 허용해 주세요.");
      })
      .catch(() => toast.error("알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요."))
      .finally(() => setBusy(false));
  };
  const turnOff = () => {
    setBusy(true);
    disablePush()
      .then(s => {
        setState(s);
        announceChange();
      })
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

/** Home: shown on every visit to members who haven't switched notifications on (snoozable). */
export function PushPrompt() {
  const [state, setState] = usePushState();
  const [hidden, setHidden] = useState(snoozed);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const sync = () => setHidden(snoozed());
    window.addEventListener(CHANGED, sync);
    return () => window.removeEventListener(CHANGED, sync);
  }, []);
  if (hidden || state !== "off") return null;

  const later = () => {
    snooze();
    setHidden(true);
  };
  const turnOn = () => {
    haptic();
    setBusy(true);
    enablePush()
      .then(s => {
        setState(s);
        announceChange();
        if (s === "on") toast.success("알림을 켰어요");
      })
      .catch(() => toast.error("알림을 켜지 못했어요. MY 탭에서 다시 시도해 주세요."))
      .finally(() => setBusy(false));
  };

  return (
    <div className="surface mx-4 mt-3 flex items-center gap-3 rounded-2xl py-3 pl-4 pr-2">
      <Bell size={20} className="shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-bold">경기 알림이 꺼져 있어요</div>
        <div className="text-[12px] text-muted-foreground">새 경기, 전날 안내, 결과를 놓치지 마세요</div>
      </div>
      <button onClick={turnOn} disabled={busy} className="shrink-0 rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-primary-foreground active:scale-95">
        {busy ? "…" : "켜기"}
      </button>
      <button onClick={later} aria-label="나중에" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground">
        <X size={16} />
      </button>
    </div>
  );
}

/**
 * Once per member account (on this device): right after sign-in — or the next open for members who
 * were already signed in — a sheet explains what the notifications are and switches them on in one tap.
 */
export function PushOnboardingSheet() {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || !user || snoozed()) return;
    const key = `bfc:push-asked:${user.id}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      return;
    }
    let alive = true;
    // let the home screen settle first, then ask
    const t = window.setTimeout(() => {
      void getPushState().then(s => {
        if (!alive || s !== "off") return;
        try {
          localStorage.setItem(key, "1");
        } catch {
          /* fine */
        }
        setOpen(true);
      });
    }, 1500);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [user, loading]);

  const turnOn = () => {
    haptic();
    setBusy(true);
    enablePush()
      .then(s => {
        announceChange();
        if (s === "on") toast.success("알림을 켰어요. 확인용 알림을 하나 보냈어요.");
        else if (s === "denied") toast.error("알림이 차단돼 있어요. 설정에서 Bunnies FC 알림을 허용해 주세요.");
      })
      .catch(() => toast.error("알림을 켜지 못했어요. MY 탭에서 다시 시도해 주세요."))
      .finally(() => {
        setBusy(false);
        setOpen(false);
      });
  };
  const later = () => {
    snooze();
    setOpen(false);
  };

  const rows = [
    { icon: CalendarCheck, title: "새 경기와 전날 안내", text: "경기가 잡히면 바로, 전날 저녁엔 장소까지" },
    { icon: Trophy, title: "경기 결과", text: "스코어와 평점이 올라오면 MOM 투표와 함께" },
    { icon: Bell, title: "운영진 공지", text: "장소 변경 같은 급한 소식" },
  ];

  return (
    <Sheet open={open} onOpenChange={o => (o ? setOpen(true) : later())}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl px-5 [&>button]:hidden">
        <SheetHeader className="text-left">
          <SheetTitle className="text-[22px] font-extrabold">경기 소식을 알림으로 받을까요?</SheetTitle>
          <SheetDescription>단톡방을 뒤지지 않아도 이 폰으로 바로 알려드려요.</SheetDescription>
        </SheetHeader>
        <div className="mt-4 space-y-3">
          {rows.map(r => (
            <div key={r.title} className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                <r.icon size={20} />
              </span>
              <div>
                <div className="text-[15px] font-bold">{r.title}</div>
                <div className="text-[13px] text-muted-foreground">{r.text}</div>
              </div>
            </div>
          ))}
        </div>
        {/* wrapped: the sheet hides its own direct child buttons (the corner ×) */}
        <div className="mt-6">
          <button
            onClick={turnOn}
            disabled={busy}
            className="w-full rounded-2xl bg-primary py-3.5 text-[16px] font-bold text-primary-foreground active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? "켜는 중…" : "알림 켜기"}
          </button>
          <button onClick={later} className="mt-2 w-full py-2.5 text-[14px] font-semibold text-muted-foreground">
            나중에
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
