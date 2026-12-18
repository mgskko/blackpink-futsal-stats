import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { agoKo, summarizeActivity, type MemberActivity, type PlayerRow, type ProfileRow, type VisitRow } from "@/lib/activity";
import { localISODate } from "@/lib/utils";

const db = supabase as unknown as { from: (t: string) => any };

function useActivity() {
  return useQuery({
    queryKey: ["admin-activity"],
    queryFn: async () => {
      const since = localISODate(new Date(Date.now() - 30 * 86_400_000));
      const [visits, profiles, players] = await Promise.all([
        db.from("member_visits").select("user_id, day, opens, last_seen_at").gte("day", since),
        db.from("profiles").select("id, player_id, nickname, display_name"),
        db.from("players").select("id, name, is_active, is_member, is_guest"),
      ]);
      if (visits.error) throw visits.error;
      return summarizeActivity(
        (visits.data ?? []) as VisitRow[],
        (profiles.data ?? []) as ProfileRow[],
        (players.data ?? []) as PlayerRow[],
      );
    },
    staleTime: 60_000,
  });
}

function Row({ m }: { m: MemberActivity }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{m.name}</span>
      <span className="w-20 text-right text-[13px] text-muted-foreground">
        {m.lastSeen ? agoKo(m.lastSeen) : m.joined ? "기록 없음" : "미가입"}
      </span>
      <span className="w-16 text-right">
        <span className="font-jersey text-[18px] font-extrabold">{m.days7}</span>
        <span className="text-[11px] text-muted-foreground">/7일</span>
      </span>
    </div>
  );
}

function Section({ title, rows, note }: { title: string; rows: MemberActivity[]; note?: string }) {
  if (!rows.length) return null;
  return (
    <section>
      <h3 className="mb-1.5 flex items-baseline justify-between px-1 text-[13px] font-bold text-muted-foreground">
        <span>
          {title} <span className="font-jersey text-[16px] text-foreground">{rows.length}</span>
        </span>
        {note && <span className="text-[11px] font-medium">{note}</span>}
      </h3>
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-card">
        {rows.map(m => (
          <Row key={m.name} m={m} />
        ))}
      </div>
    </section>
  );
}

/** Admin › 최근 접속: when each member last opened the app, and on how many of the last 7 days. */
export default function AdminActivity() {
  const { data, isLoading, error } = useActivity();
  if (isLoading) return <p className="py-10 text-center text-[13px] text-muted-foreground">불러오는 중…</p>;
  if (error || !data)
    return (
      <p className="rounded-xl bg-secondary px-3.5 py-3 text-[13px] text-muted-foreground">
        접속 기록을 불러오지 못했어요. 기능이 아직 배포 중일 수 있어요.
      </p>
    );

  const now = Date.now();
  const age = (m: MemberActivity) => (m.lastSeen ? now - Date.parse(m.lastSeen) : Infinity);
  const week = data.filter(m => age(m) < 7 * 86_400_000);
  const quiet = data.filter(m => m.joined && age(m) >= 7 * 86_400_000);
  const notJoined = data.filter(m => !m.joined);
  const today = week.filter(m => m.lastSeen && agoKo(m.lastSeen, now).match(/방금|분 전|시간 전/));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { n: today.length, l: "오늘 들어옴" },
          { n: week.length, l: "최근 7일" },
          { n: quiet.length + notJoined.length, l: "7일 넘게 없음" },
        ].map(s => (
          <div key={s.l} className="rounded-2xl bg-secondary py-3">
            <div className="font-jersey text-[30px] font-black leading-none">{s.n}</div>
            <div className="mt-1 text-[12px] text-muted-foreground">{s.l}</div>
          </div>
        ))}
      </div>
      <Section title="최근 7일 안에 들어옴" rows={week} note="마지막 접속 · 7일 중 접속한 날" />
      <Section title="7일 넘게 안 들어옴" rows={quiet} />
      <Section title="앱 가입 안 함" rows={notJoined} />
      <p className="px-1 text-[12px] leading-relaxed text-muted-foreground">
        로그인한 회원이 앱을 연 날짜와 시각만 기록해요(어떤 화면을 봤는지는 남기지 않아요). 기록은 이 기능을 켠
        날부터 쌓여요. 운영진만 볼 수 있어요.
      </p>
    </div>
  );
}
