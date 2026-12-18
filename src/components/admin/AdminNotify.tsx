import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { notifyAnnouncement, pushStats } from "@/lib/push";

/** Admin › 알림 보내기: a notice to every member who switched notifications on. */
export default function AdminNotify() {
  const [stats, setStats] = useState<{ devices: number; members: number } | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    pushStats().then(setStats).catch(() => setStats(null));
  }, []);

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
    <div className="space-y-4">
      <p className="rounded-xl bg-secondary px-3.5 py-3 text-[13px] leading-relaxed text-muted-foreground">
        {stats
          ? `알림을 켠 회원 ${stats.members}명 (기기 ${stats.devices}대)이 받아요.`
          : "알림 서버에 연결하지 못했어요. 알림 기능이 아직 배포되지 않았을 수 있어요."}
        <br />
        새 경기 등록, 경기 전날 저녁, 경기 결과 알림은 자동으로 나가요.
      </p>
      <div className="space-y-2">
        <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="제목 (예: 이번 주 경기 장소 변경)" maxLength={60} />
        <Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="내용" rows={4} maxLength={240} />
        <div className="text-right text-[11px] text-muted-foreground">{body.length}/240</div>
      </div>
      <button
        onClick={send}
        disabled={sending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-[15px] font-bold text-primary-foreground disabled:opacity-60"
      >
        <Send size={16} /> {sending ? "보내는 중…" : "알림 보내기"}
      </button>
    </div>
  );
}
