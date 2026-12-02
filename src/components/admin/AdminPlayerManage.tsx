import { Bone } from "@/components/loading/Skeletons";
import { localISODate } from "@/lib/utils";
import { useState } from "react";
import { usePlayers } from "@/hooks/useFutsalData";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Camera, Save, User, Plus, Trash2, X } from "lucide-react";
import { PREF_POSITION_OPTIONS, UTIL_CODE, ageFromBirthYear, prefLabel } from "@/lib/positions";

const AdminPlayerManage = () => {
  const { data: players = [], isLoading } = usePlayers();
  const queryClient = useQueryClient();
  const [editingNumbers, setEditingNumbers] = useState<Record<number, string>>({});
  const [editingNamesEn, setEditingNamesEn] = useState<Record<number, string>>({});
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savingNameEnId, setSavingNameEnId] = useState<number | null>(null);
  const [editingAges, setEditingAges] = useState<Record<number, string>>({});
  const [savingAgeId, setSavingAgeId] = useState<number | null>(null);
  const [editingProfile, setEditingProfile] = useState<Record<number, { pref: string; sub: string; note: string }>>({});
  const [savingProfileId, setSavingProfileId] = useState<number | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newIsMember, setNewIsMember] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [savingMemberId, setSavingMemberId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<typeof players[0] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeletePlayer = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const pid = deleteTarget.id;
    // Clean related rows first (no FK cascade in DB)
    await Promise.all([
      supabase.from("rosters").delete().eq("player_id", pid),
      supabase.from("match_attendance").delete().eq("player_id", pid),
      supabase.from("goal_events").delete().eq("goal_player_id", pid),
      supabase.from("goal_events").delete().eq("assist_player_id", pid),
      supabase.from("mom_votes").delete().eq("voted_player_id", pid),
      supabase.from("worst_votes").delete().eq("voted_player_id", pid),
      supabase.from("monthly_dues").delete().eq("player_id", pid),
      supabase.from("player_comments").delete().eq("player_id", pid),
    ]);
    const { error, count } = await supabase
      .from("players")
      .delete({ count: "exact" })
      .eq("id", pid);
    setIsDeleting(false);
    if (error) {
      toast.error("삭제 실패: " + error.message);
      return;
    }
    if (!count || count === 0) {
      toast.error("삭제 권한이 없거나 이미 삭제된 선수입니다");
      return;
    }
    toast.success(`${deleteTarget.name} 선수가 삭제되었습니다`);
    setDeleteTarget(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["players"] }),
      queryClient.invalidateQueries({ queryKey: ["rosters"] }),
      queryClient.invalidateQueries({ queryKey: ["goal_events"] }),
    ]);
    queryClient.refetchQueries({ queryKey: ["players"] });
  };

  const handleAddPlayer = async () => {
    const name = newPlayerName.trim();
    if (!name) { toast.error("선수 이름을 입력해 주세요"); return; }
    setIsAdding(true);
    // Get next available ID
    const maxId = players.length > 0 ? Math.max(...players.map(p => p.id)) : 0;
    const newId = maxId + 1;
    const today = localISODate();
    const { error } = await supabase.from("players").insert({
      id: newId,
      name,
      is_active: true,
      is_guest: false,
      is_member: newIsMember,
      join_date: today,
    } as any);
    setIsAdding(false);
    if (error) { toast.error("선수 등록 실패: " + error.message); return; }
    toast.success(`${name} 선수가 등록되었습니다`);
    setNewPlayerName("");
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  const activePlayers = [...players].filter(p => p.is_active).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const inactivePlayers = [...players].filter(p => !p.is_active).sort((a, b) => a.name.localeCompare(b.name, "ko"));

  const handleBackNumberChange = (playerId: number, value: string) => {
    setEditingNumbers(prev => ({ ...prev, [playerId]: value }));
  };

  const saveBackNumber = async (playerId: number) => {
    const val = editingNumbers[playerId];
    if (val === undefined) return;
    setSavingId(playerId);
    const num = val === "" ? null : parseInt(val);
    const { error } = await supabase.from("players").update({ back_number: num } as any).eq("id", playerId);
    setSavingId(null);
    if (error) { toast.error("저장 실패"); return; }
    toast.success("등번호 저장 완료");
    setEditingNumbers(prev => { const n = { ...prev }; delete n[playerId]; return n; });
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  const saveNameEn = async (playerId: number) => {
    const val = editingNamesEn[playerId];
    if (val === undefined) return;
    setSavingNameEnId(playerId);
    const next = val.trim() === "" ? null : val.trim();
    const { error } = await supabase.from("players").update({ name_en: next } as any).eq("id", playerId);
    setSavingNameEnId(null);
    if (error) { toast.error("EN 이름 저장 실패"); return; }
    toast.success("영문 이름 저장 완료");
    setEditingNamesEn(prev => { const n = { ...prev }; delete n[playerId]; return n; });
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  // Toggles "current dues-paying member" status (drives Treasury lists).
  const toggleMember = async (playerId: number, next: boolean) => {
    setSavingMemberId(playerId);
    const { error } = await supabase.from("players").update({ is_member: next } as any).eq("id", playerId);
    setSavingMemberId(null);
    if (error) { toast.error("회원 상태 저장 실패: " + error.message); return; }
    toast.success(next ? "정회원으로 지정했습니다" : "비회원으로 변경했습니다");
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  // Stores the birth year; the displayed age is derived automatically.
  const saveAge = async (playerId: number) => {
    const val = editingAges[playerId];
    if (val === undefined) return;
    setSavingAgeId(playerId);
    const parsed = val.trim() === "" ? null : parseInt(val, 10);
    const thisYear = new Date().getFullYear();
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 1930 || parsed > thisYear)) {
      setSavingAgeId(null);
      toast.error(`출생년도는 1930~${thisYear} 사이여야 합니다`);
      return;
    }
    const { error } = await supabase
      .from("players")
      .update({ birth_year: parsed, age: ageFromBirthYear(parsed) } as any)
      .eq("id", playerId);
    setSavingAgeId(null);
    if (error) { toast.error("출생년도 저장 실패: " + error.message); return; }
    toast.success("출생년도 저장 완료");
    setEditingAges(prev => { const n = { ...prev }; delete n[playerId]; return n; });
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  const saveProfileInfo = async (playerId: number) => {
    const val = editingProfile[playerId];
    if (!val) return;
    setSavingProfileId(playerId);
    const clean = (s: string) => (s.trim() === "" ? null : s.trim());
    const { error } = await supabase
      .from("players")
      .update({
        pref_positions: clean(val.pref),
        sub_positions: clean(val.sub),
        note: clean(val.note),
      } as any)
      .eq("id", playerId);
    setSavingProfileId(null);
    if (error) { toast.error("저장 실패: " + error.message); return; }
    toast.success("선호 포지션/특이사항 저장 완료");
    setEditingProfile(prev => { const n = { ...prev }; delete n[playerId]; return n; });
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };


  const handleImageUpload = async (playerId: number, file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("이미지 파일만 업로드 가능합니다"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("5MB 이하 파일만 가능합니다"); return; }

    setUploadingId(playerId);
    const extRaw = (file.name.split(".").pop() || "jpg").toLowerCase();
    const ext = extRaw === "jpeg" ? "jpg" : extRaw;
    const path = `${playerId}.${ext}`;

    // Remove any previous file with common extensions (different ext could be stale)
    const candidates = ["jpg", "jpeg", "png", "webp", "gif"].map(e => `${playerId}.${e}`);
    const { error: removeErr } = await supabase.storage.from("player-images").remove(candidates);
    if (removeErr) console.warn("[player-image] remove warn:", removeErr);

    const { error: uploadError } = await supabase.storage
      .from("player-images")
      .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "0" });
    if (uploadError) {
      console.error("[player-image] upload error:", uploadError);
      toast.error("업로드 실패: " + (uploadError.message || "권한 없음"));
      setUploadingId(null);
      return;
    }

    const { data: urlData } = supabase.storage.from("player-images").getPublicUrl(path);
    const url = urlData.publicUrl + "?t=" + Date.now();

    const { error: updateError } = await supabase.from("players").update({ profile_image_url: url } as any).eq("id", playerId);
    setUploadingId(null);
    if (updateError) {
      console.error("[player-image] db update error:", updateError);
      toast.error("URL 저장 실패: " + updateError.message);
      return;
    }

    toast.success("프로필 사진 업로드 완료");
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  const handleRemoveImage = async (playerId: number) => {
    setUploadingId(playerId);
    const candidates = ["jpg", "jpeg", "png", "webp", "gif"].map(e => `${playerId}.${e}`);
    await supabase.storage.from("player-images").remove(candidates);
    const { error } = await supabase.from("players").update({ profile_image_url: null } as any).eq("id", playerId);
    setUploadingId(null);
    if (error) { toast.error("삭제 실패: " + error.message); return; }
    toast.success("프로필 사진 삭제 완료");
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  const PlayerRow = ({ player }: { player: typeof players[0] }) => {
    const currentVal = editingNumbers[player.id] ?? (player.back_number?.toString() ?? "");
    const hasChanged = editingNumbers[player.id] !== undefined;
    const currentNameEn = editingNamesEn[player.id] ?? ((player as any).name_en ?? "");
    const hasNameEnChanged = editingNamesEn[player.id] !== undefined;
    const currentAge = editingAges[player.id] ?? ((player as any).birth_year?.toString() ?? "");
    const hasAgeChanged = editingAges[player.id] !== undefined;
    const derivedAge = ageFromBirthYear(parseInt(currentAge, 10));
    const prof = editingProfile[player.id] ?? {
      pref: (player as any).pref_positions ?? "",
      sub: (player as any).sub_positions ?? "",
      note: (player as any).note ?? "",
    };
    const hasProfChanged = editingProfile[player.id] !== undefined;
    const setProf = (pid: number, patch: Partial<{ pref: string; sub: string; note: string }>) =>
      setEditingProfile(prev => ({ ...prev, [pid]: { ...prof, ...(prev[pid] ?? {}), ...patch } }));

    return (
      <div className="flex flex-col gap-2 surface rounded-2xl p-3">
        <div className="flex items-center gap-3">
        {/* Profile Image */}
        <div className="relative flex-shrink-0">
          <div className="h-12 w-12 overflow-hidden rounded-full border-2 border-border bg-secondary flex items-center justify-center">
            {player.profile_image_url ? (
              <img src={player.profile_image_url} alt={player.name} className="h-full w-full object-cover" />
            ) : (
              <User size={20} className="text-muted-foreground" />
            )}
          </div>
          <label className="absolute -bottom-1 -right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-110">
            <Camera size={12} />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImageUpload(player.id, f);
                if (e.target) e.target.value = "";
              }}
              disabled={uploadingId === player.id}
            />
          </label>
          {player.profile_image_url && (
            <button
              type="button"
              onClick={() => handleRemoveImage(player.id)}
              disabled={uploadingId === player.id}
              className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground hover:scale-110 transition-transform"
              title="프로필 사진 삭제"
            >
              <X size={10} />
            </button>
          )}
        </div>

        {/* Name */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-foreground text-sm truncate">{player.name}</span>
            <span
              className={`shrink-0 rounded-full border px-1.5 py-px text-[10px] font-bold ${
                (player as any).is_member !== false
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
              }`}
            >
              {(player as any).is_member !== false ? "정회원" : "비회원"}
            </span>
          </div>
          {uploadingId === player.id && <div className="text-[10px] text-primary animate-pulse">업로드 중...</div>}
        </div>

        {/* Back Number */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">#</span>
          <Input
            type="number"
            value={currentVal}
            onChange={(e) => handleBackNumberChange(player.id, e.target.value)}
            className="h-8 w-16 text-center text-sm bg-secondary border-border"
            placeholder="-"
          />
          {hasChanged && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 p-0 text-primary hover:text-primary"
              onClick={() => saveBackNumber(player.id)}
              disabled={savingId === player.id}
            >
              <Save size={14} />
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => setDeleteTarget(player)}
            title="선수 삭제"
          >
            <Trash2 size={14} />
          </Button>
        </div>
        </div>
        {/* EN Name editor */}
        <div className="flex items-center gap-2 pl-15">
          <span className="text-[10px] font-bold text-muted-foreground w-10">EN</span>
          <Input
            value={currentNameEn}
            onChange={(e) => setEditingNamesEn(prev => ({ ...prev, [player.id]: e.target.value }))}
            placeholder="English name (e.g. Myungseok Kim)"
            className="h-8 flex-1 text-sm bg-secondary border-border"
          />
          {hasNameEnChanged && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 p-0 text-primary hover:text-primary"
              onClick={() => saveNameEn(player.id)}
              disabled={savingNameEnId === player.id}
            >
              <Save size={14} />
            </Button>
          )}
        </div>
        {/* Member status toggle */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-secondary/30 px-2 py-1.5">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-foreground">현재 정회원 (Active Member)</div>
            <div className="text-[10px] text-muted-foreground">OFF = 비회원/탈퇴/용병 (회비 명단 제외)</div>
          </div>
          <Switch
            checked={(player as any).is_member !== false}
            disabled={savingMemberId === player.id}
            onCheckedChange={(c) => toggleMember(player.id, c)}
          />
        </div>
        {/* Birth year editor (age auto-calculated) */}
        <div className="flex items-center gap-2 pl-15">
          <span className="text-[10px] font-bold text-muted-foreground w-10">생년</span>
          <Input
            type="number"
            value={currentAge}
            onChange={(e) => setEditingAges(prev => ({ ...prev, [player.id]: e.target.value }))}
            placeholder="출생년도 (예: 1999)"
            className="h-8 flex-1 text-sm bg-secondary border-border"
          />
          <span className="w-14 shrink-0 text-[11px] font-bold text-primary">
            {derivedAge ? `${derivedAge}살` : "-"}
          </span>
          {hasAgeChanged && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 p-0 text-primary hover:text-primary"
              onClick={() => saveAge(player.id)}
              disabled={savingAgeId === player.id}
            >
              <Save size={14} />
            </Button>
          )}
        </div>

        {/* Preferred positions & note */}
        <div className="space-y-1.5 rounded-lg border border-border/60 bg-secondary/30 p-2">
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[10px] font-bold text-muted-foreground">주 포지션</span>
            <Input
              value={prof.pref}
              onChange={(e) => setProf(player.id, { pref: e.target.value })}
              placeholder="예: LW, ST 또는 땜빵"
              className="h-8 flex-1 text-sm bg-card border-border"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[10px] font-bold text-muted-foreground">서브</span>
            <Input
              value={prof.sub}
              onChange={(e) => setProf(player.id, { sub: e.target.value })}
              placeholder="예: CM, DM"
              className="h-8 flex-1 text-sm bg-card border-border"
            />
          </div>
          <div className="flex items-start gap-2">
            <span className="w-14 shrink-0 pt-2 text-[10px] font-bold text-muted-foreground">특이사항</span>
            <textarea
              value={prof.note}
              onChange={(e) => setProf(player.id, { note: e.target.value })}
              placeholder="예: 체력 이슈로 ST로만 2회 출전 가능 (연속 쿼터 X)"
              rows={2}
              className="flex-1 rounded-md border border-border bg-card px-2 py-1.5 text-sm text-foreground"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {[UTIL_CODE, "GK", "FIXO", "PIVO", "L-ALA", "R-ALA", "ST", "LW", "RW", "CM", "DM", "CB"].map(code => (
              <button
                key={code}
                type="button"
                onClick={() => setProf(player.id, {
                  pref: prof.pref.trim() === "" ? code : `${prof.pref}, ${code}`,
                })}
                className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:border-primary hover:text-primary"
                title={prefLabel(code, false)}
              >
                {code === UTIL_CODE ? "땜빵" : code}
              </button>
            ))}
          </div>
          {hasProfChanged && (
            <Button
              size="sm"
              className="h-7 w-full gap-1 text-[11px]"
              onClick={() => saveProfileInfo(player.id)}
              disabled={savingProfileId === player.id}
            >
              <Save size={12} /> 선호 포지션/특이사항 저장
            </Button>
          )}
        </div>

      </div>
    );
  };

  if (isLoading) return <div className="space-y-2 py-4">{Array.from({ length: 6 }, (_, i) => <Bone key={i} className="h-14 w-full rounded-2xl" />)}</div>;

  return (
    <div className="mt-4 space-y-6">
      {/* 신규 선수 등록 */}
      <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-foreground">현재 정회원 (Active Member)으로 등록</span>
          <Switch checked={newIsMember} onCheckedChange={setNewIsMember} />
        </div>
        <div className="flex items-center gap-2">
        <Input
          value={newPlayerName}
          onChange={(e) => setNewPlayerName(e.target.value)}
          placeholder="새 선수 이름 입력"
          className="h-9 flex-1 bg-card border-border text-sm"
          onKeyDown={(e) => e.key === "Enter" && handleAddPlayer()}
          disabled={isAdding}
        />
        <Button
          size="sm"
          onClick={handleAddPlayer}
          disabled={isAdding || !newPlayerName.trim()}
          className="h-9 gap-1.5"
        >
          <Plus size={14} />
          등록
        </Button>
        </div>
      </div>
      <div>
        <h3 className="mb-3 text-sm font-bold text-foreground">활동 선수 ({activePlayers.length}명)</h3>
        <div className="space-y-2">
          {activePlayers.map(p => <div key={p.id}>{PlayerRow({ player: p })}</div>)}
        </div>
      </div>
      {inactivePlayers.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-bold text-muted-foreground">비활동 선수 ({inactivePlayers.length}명)</h3>
          <div className="space-y-2">
            {inactivePlayers.map(p => <div key={p.id}>{PlayerRow({ player: p })}</div>)}
          </div>
        </div>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>선수 삭제 확인</AlertDialogTitle>
            <AlertDialogDescription>
              정말로 <span className="font-bold text-foreground">{deleteTarget?.name}</span> 선수를 삭제하시겠습니까?
              <br />
              (관련 출전 기록에 영향이 있을 수 있습니다.)
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDeletePlayer(); }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "삭제 중..." : "삭제"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminPlayerManage;
