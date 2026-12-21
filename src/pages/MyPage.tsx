import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Link as LinkIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useAllFutsalData, getPlayerStats, getPlayerBestAPMatch, getPlayerName } from "@/hooks/useFutsalData";
import { getPlayerTraits } from "@/lib/traits";
import { useAllQuarters } from "@/hooks/useSquadTable";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import SignInHero from "@/components/SignInHero";
import PageHeader from "@/components/PageHeader";
import { PushCard } from "@/components/PushCard";
import { RecapCard } from "@/components/recap/RecapGate";
import NicknameEditor from "@/components/my/NicknameEditor";
import Tilt3D from "@/components/fx/Tilt3D";
import PlayerAvatar from "@/components/player/PlayerAvatar";
import PlayerHeroStats from "@/components/player/PlayerHeroStats";
import TraitChips from "@/components/player/TraitChips";
import { computeSeasonRatings } from "@/hooks/useSeasonRating";
import burneesLogo from "@/assets/burnees-logo.png";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useDisplayName } from "@/lib/displayName";

const MyPage = () => {
  const { user, profile, loading, signOut, refreshProfile } = useAuth();
  const { players, matches, teams, results, rosters, goalEvents, isLoading } = useAllFutsalData();
  const { data: allQuarters = [] } = useAllQuarters();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);
  const { i18n } = useTranslation();
  const isEn = (i18n.language ?? i18n.resolvedLanguage ?? "ko").startsWith("en");
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const displayName = useDisplayName();

  const { data: momVotes } = useQuery({
    queryKey: ["mom_votes_all"],
    queryFn: async () => {
      const { data } = await supabase.from("mom_votes").select("match_id, voted_player_id");
      return (data ?? []) as { match_id: number; voted_player_id: number }[];
    },
  });

  const { data: linkablePlayers = [] } = useQuery({
    queryKey: ["linkable_players", user?.id],
    enabled: !!user && !profile?.player_id,
    queryFn: async () => {
      const { data } = await supabase.rpc("list_linkable_players");
      return (data ?? []) as { id: number; name: string; name_en: string | null; back_number: number | null; is_active: boolean }[];
    },
  });

  if (loading || isLoading) {
    return (
      <div className="relative z-10 flex min-h-[80vh] items-center justify-center">
        <motion.img
          src={burneesLogo}
          alt="Loading"
          className="h-16 w-16 rounded-full"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      </div>
    );
  }

  if (!user) return <SignInHero />;

  // Linked player
  const linkedPlayer = profile?.player_id ? players.find(p => p.id === profile.player_id) : null;

  if (!linkedPlayer) {
    // Player linking screen
    const linkSource = (players.length ? players : linkablePlayers) as typeof players;
    const activePlayers = linkSource.filter(p => p.is_active);
    const inactivePlayers = linkSource.filter(p => !p.is_active);

    const handleLink = async (playerId: number) => {
      setLinking(true);
      await supabase.from("profiles").update({ player_id: playerId }).eq("id", user.id);
      await refreshProfile();
      await queryClient.invalidateQueries();
      setLinking(false);
    };

    return (
      <div className="relative z-10">
        <PageHeader title={L("선수 연동", "Link Player")} subtitle={L("본인의 프로필을 선택해주세요", "Select your player profile")} />
        <div className="stagger px-4 space-y-2">
          <p className="text-xs text-muted-foreground mb-3">{L("현재 활동 선수", "Active players")}</p>
          {activePlayers.map(p => (
            <button
              key={p.id}
              onClick={() => handleLink(p.id)}
              disabled={linking}
              className="w-full surface rounded-2xl p-3 text-left hover:border-primary transition-colors"
            >
              <span className="font-medium text-foreground">{displayName(p)}</span>
              <span className="ml-2 text-xs text-primary">ACTIVE</span>
            </button>
          ))}
          <p className="text-xs text-muted-foreground mt-4 mb-3">{L("비활동 선수", "Inactive players")}</p>
          {inactivePlayers.map(p => (
            <button
              key={p.id}
              onClick={() => handleLink(p.id)}
              disabled={linking}
              className="w-full surface rounded-2xl p-3 text-left hover:border-primary transition-colors"
            >
              <span className="text-muted-foreground">{displayName(p)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Dashboard
  const stats = getPlayerStats(players, matches, teams, results, rosters, goalEvents, linkedPlayer.id);
  // titles + traits (same rules as the player page) — also the list of equippable titles
  const traits = getPlayerTraits(linkedPlayer.id, { players, matches, teams, results, rosters, goalEvents, quarters: allQuarters, momVotes: momVotes ?? [] });
  const allBadges = traits.map(t => ({ label: t.label, emoji: t.emoji }));
  const seasonRating = computeSeasonRatings(players, matches, rosters, goalEvents, allQuarters).find(r => r.playerId === linkedPlayer.id)?.rating ?? 0;
  const bestMatch = getPlayerBestAPMatch(matches, rosters, goalEvents, linkedPlayer.id);
  const bestMatchResult = bestMatch ? (() => {
    const mt = teams.filter(t => t.match_id === bestMatch.matchId);
    const ourTeam = mt.find(t => t.is_ours && t.name === "버니즈") || mt.find(t => t.is_ours);
    const r = ourTeam ? results.find(r => r.team_id === ourTeam.id && r.match_id === bestMatch.matchId) : null;
    return r;
  })() : null;

  return (
    <div className="relative z-10">
      <PageHeader title="MY PAGE" subtitle={isEn ? `Welcome, ${displayName(linkedPlayer)}` : `${linkedPlayer.name}님, 환영합니다`} />

      <div className="px-4 space-y-4">
        <RecapCard />
        <PushCard />
        {/* Profile card (3D tilt) */}
        <Tilt3D max={8} className="rounded-3xl">
          <div className="surface relative overflow-hidden rounded-3xl p-5">
            <div className="flex items-center gap-4">
              <PlayerAvatar player={linkedPlayer} size={68} ring />
              <div className="min-w-0 flex-1">
                <div className="eyebrow">{linkedPlayer.back_number != null ? `#${linkedPlayer.back_number} · ` : ""}{linkedPlayer.is_active ? "ACTIVE" : "INACTIVE"}</div>
                <h2 className="truncate text-2xl font-extrabold" style={{ fontFamily: "inherit" }}>{displayName(linkedPlayer)}</h2>
                <p className="text-[11px] text-muted-foreground">{L("가입일", "Joined")} {linkedPlayer.join_date}</p>
              </div>
            </div>
            <TraitChips traits={traits} isEn={isEn} className="mt-4" />
          </div>
        </Tilt3D>

        <div className="-mx-4">
          <PlayerHeroStats
            isEn={isEn}
            rating={seasonRating}
            appearances={stats.appearances}
            goals={stats.goals}
            assists={stats.assists}
            winRate={stats.winRate}
            margin={null}
            ppq={null}
            goalsPerGame={stats.appearances ? (stats.goals / stats.appearances).toFixed(2) : "0"}
          />
        </div>

        {/* W/D/L bar */}
        {stats.wins + stats.draws + stats.losses > 0 && (
          <div className="surface rounded-2xl p-4">
            <div className="mb-2 flex items-center justify-between text-[12px] font-bold">
              <span>{L("내 출전 경기 전적", "Record when I play")}</span>
              <span className="font-num">
                <span className="text-win">{stats.wins}{L("승", "W")}</span> · <span className="text-draw">{stats.draws}{L("무", "D")}</span> · <span className="text-loss">{stats.losses}{L("패", "L")}</span>
              </span>
            </div>
            <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full">
              {[[stats.wins, "bg-win"], [stats.draws, "bg-draw"], [stats.losses, "bg-loss"]].map(([n, c]) =>
                (n as number) > 0 ? <div key={c as string} className={c as string} style={{ flex: n as number }} /> : null
              )}
            </div>
          </div>
        )}

        {/* Best Match */}
        {bestMatch && bestMatch.ap > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => navigate(`/match/${bestMatch.matchId}`)}
            className="surface cursor-pointer rounded-2xl p-4 transition-transform active:scale-[0.98]"
          >
            <p className="mb-2 text-[15px] font-bold">베스트 매치</p>
            <p className="text-sm text-foreground">{bestMatch.date} {bestMatchResult ? `(${isEn ? (bestMatchResult.result === "승" ? "W" : bestMatchResult.result === "패" ? "L" : bestMatchResult.result === "무" ? "D" : bestMatchResult.result) : bestMatchResult.result})` : ""}</p>
            <p className="text-lg font-bold text-primary">{isEn ? `${bestMatch.goals}G ${bestMatch.assists}A (${bestMatch.ap} AP)` : `${bestMatch.goals}골 ${bestMatch.assists}어시 (${bestMatch.ap} AP)`}</p>
          </motion.div>
        )}

        {/* Nickname & Title Editor */}
        <NicknameEditor
          currentNickname={profile?.nickname}
          currentTitle={profile?.equipped_title}
          badges={allBadges}
          onUpdate={() => {
            refreshProfile();
            queryClient.invalidateQueries({ queryKey: ["all_profiles"] });
          }}
        />

        {/* View Full Profile */}
        <Button
          onClick={() => navigate(`/player/${linkedPlayer.id}`)}
          variant="outline"
          className="w-full border-primary/30 text-primary"
        >
          <LinkIcon size={16} /> {L("전체 프로필 보기", "View Full Profile")}
        </Button>

        {/* Sign Out */}
        <Button
          onClick={signOut}
          variant="ghost"
          className="w-full text-muted-foreground"
        >
          <LogOut size={16} /> {L("로그아웃", "Sign Out")}
        </Button>
      </div>
    </div>
  );
};

export default MyPage;
