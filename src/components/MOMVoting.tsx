import { isGuestPlayer } from "@/lib/guests";
import Burst from "@/components/fx/Burst";
import { haptic } from "@/lib/haptics";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAllFutsalData, getPlayerName } from "@/hooks/useFutsalData";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Star, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";

interface MOMVotingProps {
  matchId: number;
}

const MOMVoting = ({ matchId }: MOMVotingProps) => {
  const { user } = useAuth();
  const { players, rosters } = useAllFutsalData();
  const queryClient = useQueryClient();
  const [selectedPlayer, setSelectedPlayer] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const { i18n } = useTranslation();
  const lang = i18n.language ?? "ko";
  const isEn = lang.startsWith("en");
  const L = (ko: string, en: string) => (isEn ? en : ko);

  const rosterPlayerIds = [...new Set(rosters.filter(r => r.match_id === matchId).map(r => r.player_id))];
  const rosterPlayers = players.filter(p => rosterPlayerIds.includes(p.id) && !isGuestPlayer(p));

  const { data: votes } = useQuery({
    queryKey: ["mom_votes", matchId],
    queryFn: async () => {
      const { data } = await supabase.from("mom_votes").select("*").eq("match_id", matchId);
      return (data ?? []) as { id: string; match_id: number; voted_player_id: number; voter_id: string }[];
    },
  });

  const myVote = votes?.find(v => v.voter_id === user?.id);
  const voteCounts = new Map<number, number>();
  votes?.forEach(v => voteCounts.set(v.voted_player_id, (voteCounts.get(v.voted_player_id) || 0) + 1));
  const topVoted = [...voteCounts.entries()].sort((a, b) => b[1] - a[1]);
  const totalVotes = votes?.length || 0;

  useEffect(() => {
    if (myVote) setSelectedPlayer(myVote.voted_player_id);
  }, [myVote]);

  const handleVote = async () => {
    if (!selectedPlayer || !user) return;
    haptic("success");
    setSaving(true);
    try {
      if (myVote) {
        await supabase.from("mom_votes").update({ voted_player_id: selectedPlayer }).eq("id", myVote.id);
      } else {
        await supabase.from("mom_votes").insert({ match_id: matchId, voted_player_id: selectedPlayer, voter_id: user.id });
      }
      queryClient.invalidateQueries({ queryKey: ["mom_votes", matchId] });
      queryClient.invalidateQueries({ queryKey: ["mom_votes_all"] });
      toast({ title: L("MOM 투표 완료! ⭐", "MOM vote submitted! ⭐") });
      setCelebrate(c => c + 1);
    } catch (err: any) {
      toast({ title: L("오류", "Error"), description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative rounded-xl border border-primary/30 bg-card p-4">
      {celebrate > 0 && <Burst fire={celebrate} count={26} spread={150} />}
      <h3 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-foreground">
        <Star size={18} /> {L("MOM 투표", "MOM Vote")} <span className="text-xs text-muted-foreground font-normal ml-auto">{totalVotes}{L("표", " votes")}</span>
      </h3>

      {/* Current results */}
      {topVoted.length > 0 && (
        <div className="mb-3 space-y-1">
          {topVoted.slice(0, 3).map(([pid, count], i) => (
            <div key={pid} className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-1.5">
              <div className="flex items-center gap-2">
                <span className={`text-sm ${i === 0 ? "text-primary" : "text-muted-foreground"}`}>{i === 0 ? "👑" : `${i + 1}`}</span>
                <span className="text-xs font-medium text-foreground">{getPlayerName(players, pid, lang)}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-16 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full gradient-pink rounded-full" style={{ width: `${totalVotes > 0 ? (count / totalVotes) * 100 : 0}%` }} />
                </div>
                <span className="text-[10px] text-muted-foreground">{count}{L("표", "")}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Vote */}
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        {rosterPlayers.map(p => (
          <button
            key={p.id}
            onClick={() => setSelectedPlayer(p.id)}
            className={`rounded-md border p-2 text-xs font-medium transition-all ${
              selectedPlayer === p.id
                ? "border-primary bg-primary/20 text-primary"
                : "border-border bg-secondary text-muted-foreground hover:border-primary/40"
            }`}
          >
            {getPlayerName(players, p.id, lang)}
          </button>
        ))}
      </div>

      <Button
        onClick={handleVote}
        disabled={!selectedPlayer || saving}
        className="w-full gradient-pink text-primary-foreground font-bold text-xs"
        size="sm"
      >
        <Trophy size={14} /> {myVote ? L("투표 변경", "Change Vote") : L("MOM 투표하기", "Cast MOM Vote")}
      </Button>
    </motion.div>
  );
};

export default MOMVoting;
