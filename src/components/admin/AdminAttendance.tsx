import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAllFutsalData } from "@/hooks/useFutsalData";
import { toast } from "@/hooks/use-toast";
import { localISODate } from "@/lib/utils";
import { Check, X, HelpCircle } from "lucide-react";

type AttendanceStatus = "attending" | "absent" | "undecided";

const AdminAttendance = () => {
  const { matches, players, venues } = useAllFutsalData();
  const queryClient = useQueryClient();
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [attendance, setAttendance] = useState<Map<number, AttendanceStatus>>(new Map());

  const sortedMatches = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  const activePlayers = players.filter(p => p.is_active);

  // open on the next fixture (or the latest one) instead of an empty screen
  useEffect(() => {
    if (selectedMatchId || !matches.length) return;
    const today = localISODate();
    const next = [...matches].filter(m => m.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    setSelectedMatchId(String((next ?? sortedMatches[0]).id));
  }, [matches.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedMatchId) return;
    const matchId = Number(selectedMatchId);
    supabase
      .from("match_attendance")
      .select("*")
      .eq("match_id", matchId)
      .then(({ data }) => {
        const map = new Map<number, AttendanceStatus>();
        (data ?? []).forEach((r: any) => map.set(r.player_id, r.status));
        setAttendance(map);
      });
  }, [selectedMatchId]);

  const handleStatusChange = async (playerId: number, status: AttendanceStatus) => {
    const matchId = Number(selectedMatchId);
    const prev = new Map(attendance);
    setAttendance(new Map(attendance).set(playerId, status));

    const { error } = await supabase
      .from("match_attendance")
      .upsert(
        { match_id: matchId, player_id: playerId, status, updated_at: new Date().toISOString() },
        { onConflict: "match_id,player_id" }
      );

    if (error) {
      setAttendance(prev);
      toast({ title: "오류", description: error.message, variant: "destructive" });
    }
  };

  const attendingCount = [...attendance.values()].filter(s => s === "attending").length;
  const absentCount = [...attendance.values()].filter(s => s === "absent").length;

  // Sort: attending first, then absent, then undecided, then unset
  const sortedPlayers = [...activePlayers].sort((a, b) => {
    const order: Record<string, number> = { attending: 0, absent: 1, undecided: 2 };
    const sa = attendance.get(a.id);
    const sb = attendance.get(b.id);
    const oa = sa ? order[sa] : 3;
    const ob = sb ? order[sb] : 3;
    if (oa !== ob) return oa - ob;
    return a.name.localeCompare(b.name);
  });

  const statusButton = (playerId: number, status: AttendanceStatus, icon: React.ReactNode, label: string, activeClass: string) => {
    const current = attendance.get(playerId) ?? "undecided";
    const isActive = current === status;
    return (
      <button
        onClick={() => handleStatusChange(playerId, status)}
        className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
          isActive ? activeClass : "bg-secondary text-muted-foreground hover:bg-secondary/80"
        }`}
      >
        {icon} {label}
      </button>
    );
  };

  return (
    <div className="space-y-4 mt-4">
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">경기 선택</p>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {sortedMatches.slice(0, 30).map(m => {
            const venue = venues.find(v => v.id === m.venue_id);
            const on = selectedMatchId === String(m.id);
            const d = new Date(`${m.date}T00:00:00`);
            return (
              <button
                key={m.id}
                onClick={() => setSelectedMatchId(String(m.id))}
                className={`w-[7.5rem] shrink-0 rounded-2xl p-2.5 text-left transition-all active:scale-95 ${on ? "gradient-pink text-primary-foreground shadow-lg shadow-primary/25" : "surface"}`}
              >
                <div className="font-num text-[11px] font-bold opacity-80">{m.date.slice(0, 4)}</div>
                <div className="font-num text-[17px] font-black leading-tight">
                  {d.getMonth() + 1}.{d.getDate()} <span className="text-[11px] font-bold opacity-80">{"일월화수목금토"[d.getDay()]}</span>
                </div>
                <div className="mt-0.5 truncate text-[11px] font-semibold opacity-85">{venue?.name ?? "구장 미정"}</div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedMatchId && (
        <>
          <div className="flex gap-3 text-center">
            <div className="flex-1 surface rounded-2xl p-3">
              <div className="text-lg font-bold text-primary">{attendingCount}</div>
              <div className="text-xs text-muted-foreground">참석</div>
            </div>
            <div className="flex-1 surface rounded-2xl p-3">
              <div className="text-lg font-bold text-destructive">{absentCount}</div>
              <div className="text-xs text-muted-foreground">불참</div>
            </div>
            <div className="flex-1 surface rounded-2xl p-3">
              <div className="text-lg font-bold text-muted-foreground">
                {activePlayers.length - attendingCount - absentCount}
              </div>
              <div className="text-xs text-muted-foreground">미정</div>
            </div>
          </div>

          <div className="space-y-2">
            {sortedPlayers.map(player => (
              <div
                key={player.id}
                className="flex items-center justify-between surface rounded-2xl p-3"
              >
                <span className="text-sm font-medium text-foreground">{player.name}</span>
                <div className="flex gap-1">
                  {statusButton(player.id, "attending", <Check size={12} />, "참석", "bg-primary text-primary-foreground")}
                  {statusButton(player.id, "absent", <X size={12} />, "불참", "bg-destructive text-destructive-foreground")}
                  {statusButton(player.id, "undecided", <HelpCircle size={12} />, "미정", "bg-accent text-accent-foreground")}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default AdminAttendance;
