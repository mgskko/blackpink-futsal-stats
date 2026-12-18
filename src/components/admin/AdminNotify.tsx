import { useEffect, useState } from "react";
import { Copy, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { notifyAnnouncement, pushStats, type PushStats } from "@/lib/push";

function Group({ title, names, tone }: { title: string; names: string[]; tone: "on" | "off" | "none" }) {
  const chip =
    tone === "on" ? "bg-win/12 text-win" : tone === "off" ? "bg-accent text-primary" : "bg-secondary text-muted-foreground";
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-bold">
        {title} <span className="font-jersey text-[16px] text-muted-foreground">{names.length}</span>
      </div>
      {names.length ? (
        <div className="flex flex-wrap gap-1.5">
          {names.map(n => (
            <span key={n} className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${chip}`}>
              {n}
            </span>
          ))}
        </div>
      ) : (
        <div className="text-[12px] text-muted-foreground">없음</div>
      )}
    </div>
  );
}

/** Admin › 알림 보내기: who gets notifications, a ready-made nudge for the rest, and a notice to everyone. */
export default function AdminNotify() {
  const [stats, setStats] = useState<PushStats | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    pushStats().then(setStats).catch(() => setStats(null));
  }, []);

  const off = stats?.off ?? [];
  const notJoined = stats?.notJoined ?? [];

  const copyNudge = async () => {
    const lines = [
      "📣 버니즈 앱 경기 알림 켜주세요!",
      "새 경기, 전날 장소 안내, 경기 결과를 폰으로 바로 받아요.",
      "",
      off.length ? `알림 아직 안 켠 분: ${off.join(", ")}` : "",
      off.length ? "→ 앱 MY 탭 › 경기 알림 › 알림 켜기" : "",
      notJoined.length ? `앱 가입 안 한 분: ${notJoined.join(", ")}` : "",
      notJoined.length ? "→ bunnies.lovable.app 접속 › 로그인 › 내 선수 연결 › 알림 켜기" : "",
      "",
      "아이폰은 사파리에서 공유 버튼 › 홈 화면에 추가한 앱으로 열어야 알림이 와요.",
    ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== ""));
    try {
      await navigator.clipboard.writeText(lines.join("\n").trim());
      toast({ title: "단톡방에 붙여넣을 안내문을 복사했어요" });
    } catch {
      toast({ title: "복사하지 못했어요", variant: "destructive" });
    }
  };

  const send = async () => {
    if (!title.trim() || !body.trim()) {
      toast({ title: "제목과 내용을 입력하세요", variant: "destructive" });
      return;
    }
    if (!window.confirm(`알림을 켠 회원 ${stats?.members ?? "모두"}명에게 보낼까요?`)) return;
    setSending(true);
    try {
      const r = await notifyAnnouncement(title, body);
      toast({ title: `알림을 보냈어요 (${r.sent ?? 0}대 기기)` });
      setTitle("");
      setBody("");
    } catch (e) {
      toast({ title: "보내지 못했어요", description: String((e as Error)?.message ?? e), variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {stats ? (
        <section className="space-y-3.5 rounded-2xl bg-secondary p-4">
          {stats.on ? (
            <>
              <Group title="알림 켬" names={stats.on} tone="on" />
              <Group title="가입했지만 알림 안 켬" names={off} tone="off" />
              <Group title="앱 가입 안 함" names={notJoined} tone="none" />
              {(off.length > 0 || notJoined.length > 0) && (
                <button
                  onClick={copyNudge}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-card py-2.5 text-[14px] font-bold text-primary"
                >
                  <Copy size={15} /> 단톡방 안내문 복사
                </button>
              )}
            </>
          ) : (
            <p className="text-[13px] text-muted-foreground">알림을 켠 회원 {stats.members}명 (기기 {stats.devices}대)</p>
          )}
          <p className="text-[12px] text-muted-foreground">새 경기 등록, 경기 전날 저녁, 경기 결과 알림은 자동으로 나가요.</p>
        </section>
      ) : (
        <p className="rounded-xl bg-secondary px-3.5 py-3 text-[13px] text-muted-foreground">
          알림 서버에 연결하지 못했어요. 잠시 후 다시 열어주세요.
        </p>
      )}

      <section className="space-y-2">
        <h3 className="text-[15px] font-bold">공지 보내기</h3>
        <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="제목 (예: 이번 주 경기 장소 변경)" maxLength={60} />
        <Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="내용" rows={4} maxLength={240} />
        <div className="text-right text-[11px] text-muted-foreground">{body.length}/240</div>
        <button
          onClick={send}
          disabled={sending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-[15px] font-bold text-primary-foreground disabled:opacity-60"
        >
          <Send size={16} /> {sending ? "보내는 중…" : "알림 보내기"}
        </button>
      </section>
    </div>
  );
}
