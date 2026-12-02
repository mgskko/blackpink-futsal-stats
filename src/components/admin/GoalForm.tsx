import { useState } from "react";
import { Plus, Timer } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/admin/AdminStep";

const GOAL_TYPE_OPTIONS = ["주워먹기", "중거리골", "발리골", "헤딩골", "칩슛", "드리블골", "터닝골", "아크로바틱", "파포스트골", "엉덩이골", "가슴골", "프리킥골", "페널티킥", "코너킥직접골"];
const ASSIST_TYPE_OPTIONS = ["킬패스", "컷백패스", "크로스", "스루패스", "숏패스", "롱패스", "코너킥", "프리킥", "헤더패스", "드리블돌파", "GK어시"];
const BUILD_UP_OPTIONS = ["압박 탈취", "역습", "빌드업", "세트피스", "개인기", "키퍼 실수", "혼전", "세컨볼", "패스연계", "롱볼"];

export type GoalKind = "goal" | "oppOg" | "ourOg";

export interface GoalDraft {
  quarter: number;
  kind: GoalKind;
  scorer: string;
  assist: string;
  ts: string;
  goalType: string;
  assistType: string;
  buildUp: string;
  /** scoring team (intrasquad) */
  teamId: number | null;
}

export const emptyDraft = (quarter = 1, teamId: number | null = null): GoalDraft => ({
  quarter, kind: "goal", scorer: "", assist: "", ts: "", goalType: "", assistType: "", buildUp: "", teamId,
});

interface Props {
  draft: GoalDraft;
  onChange: (d: GoalDraft) => void;
  quarters: number[];
  /** this match's squad */
  players: { id: number; name: string }[];
  /** players on the pitch per quarter (from the lineup log) — listed first for that quarter */
  onPitchByQuarter?: Map<number, Set<number>>;
  /** players not in the squad (picking one adds them to the squad on save) */
  others?: { id: number; name: string }[];
  /** intrasquad: the two teams and each player's roster team */
  teams?: { id: number; name: string }[];
  teamOfPlayer?: (pid: number) => number | undefined;
  submitLabel: string;
  onSubmit: () => void;
  onCancel?: () => void;
  saving?: boolean;
}

/** Tap-only chip row with an optional free-text value. */
function ChipPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const [typing, setTyping] = useState(false);
  const custom = value && !options.includes(value);
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
      {custom && <Chip active onClick={() => onChange("")}>{value}</Chip>}
      {options.map(o => (
        <span key={o} className="shrink-0">
          <Chip active={value === o} onClick={() => onChange(value === o ? "" : o)}>{o}</Chip>
        </span>
      ))}
      {typing ? (
        <Input
          autoFocus
          placeholder="직접 입력"
          className="h-9 w-28 shrink-0 text-[13px]"
          onBlur={e => { if (e.target.value.trim()) onChange(e.target.value.trim()); setTyping(false); }}
          onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        />
      ) : (
        <button onClick={() => setTyping(true)} className="flex min-h-9 shrink-0 items-center gap-0.5 rounded-xl border border-dashed border-border px-3 text-[12px] font-semibold text-muted-foreground">
          <Plus size={12} /> 직접
        </button>
      )}
    </div>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">{children}</p>;

/** Quick goal entry: quarter → kind → scorer → assist, details folded away. Used for both adding and editing. */
export default function GoalForm({ draft, onChange, quarters, players, onPitchByQuarter, others = [], teams, teamOfPlayer, submitLabel, onSubmit, onCancel, saving }: Props) {
  const set = (patch: Partial<GoalDraft>) => onChange({ ...draft, ...patch });
  // quarter count is adjustable: 10-quarter sessions are normal
  const [qCount, setQCount] = useState(Math.max(quarters.length, draft.quarter));
  const qList = Array.from({ length: qCount }, (_, i) => i + 1);
  const [showOthers, setShowOthers] = useState(false);
  const pitch = onPitchByQuarter?.get(draft.quarter);
  const ordered = pitch && pitch.size ? [...players].sort((a, b) => Number(pitch.has(b.id)) - Number(pitch.has(a.id))) : players;
  const extra = others.filter(o => (showOthers || String(o.id) === draft.scorer || String(o.id) === draft.assist) && !players.some(p => p.id === o.id));
  const pool = [...ordered, ...extra];
  const PlayerChips = ({ value, onPick, exclude, tone, only }: { value: string; onPick: (id: number) => void; exclude?: string; tone?: "primary" | "danger"; only?: (id: number) => boolean }) => (
    <div className="flex flex-wrap gap-1.5">
      {pool.filter(p => String(p.id) !== exclude && (!only || only(p.id))).map((p, i, list) => (
        <span key={p.id} className="contents">
          {pitch && pitch.size > 0 && i > 0 && !pitch.has(p.id) && pitch.has(list[i - 1].id) && (
            <span className="basis-full text-[10px] font-semibold text-muted-foreground">{draft.quarter}Q 벤치 · 미기록</span>
          )}
          <Chip tone={tone} active={value === String(p.id)} onClick={() => onPick(p.id)}>
            {pitch?.has(p.id) && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 align-middle" />}
            {p.name}
            {!players.some(x => x.id === p.id) && <span className="ml-1 text-[10px] opacity-70">명단 외</span>}
          </Chip>
        </span>
      ))}
      {others.length > 0 && (
        <button onClick={() => setShowOthers(v => !v)} className="min-h-9 rounded-xl border border-dashed border-border px-3 text-[12px] font-semibold text-muted-foreground">
          {showOthers ? "명단 외 선수 숨기기" : `+ 명단 외 선수 (${others.length})`}
        </button>
      )}
    </div>
  );
  const canSubmit = draft.kind === "oppOg" ? (!teams || !!draft.teamId) : !!draft.scorer;
  const extras = [draft.ts && `⏱ ${draft.ts}`, draft.goalType, draft.assistType, draft.buildUp].filter(Boolean);

  return (
    <div className="space-y-3.5 rounded-2xl bg-primary/[0.05] p-3 ring-1 ring-primary/30">
      <div>
        <Label>쿼터</Label>
        <div className="flex flex-wrap gap-1.5">
          {qList.map(q => <Chip key={q} active={draft.quarter === q} onClick={() => set({ quarter: q })}>{q}Q</Chip>)}
          {qCount < 12 && (
            <button onClick={() => { setQCount(c => c + 1); set({ quarter: qCount + 1 }); }} className="min-h-9 rounded-xl border border-dashed border-primary/50 px-3 text-[12px] font-bold text-primary">+ 쿼터</button>
          )}
          {qCount > quarters.length && (
            <button onClick={() => { setQCount(c => c - 1); if (draft.quarter >= qCount) set({ quarter: qCount - 1 }); }} className="min-h-9 rounded-xl px-2 text-[12px] font-bold text-muted-foreground">−</button>
          )}
        </div>
        {pitch && pitch.size > 0 && <p className="mt-1 text-[10px] text-muted-foreground"><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 align-middle" />{draft.quarter}Q에 뛴 선수가 먼저 나와요</p>}
      </div>

      <div>
        <Label>골 종류</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ["goal", "⚽ 득점", "primary"],
            ["oppOg", "🎁 상대 자책골", "neutral"],
            ["ourOg", "😵 우리 자책골", "danger"],
          ] as const).map(([k, label, tone]) => (
            <button
              key={k}
              onClick={() => set({ kind: k, assist: "", ...(k === "oppOg" ? { scorer: "" } : {}) })}
              className={`min-h-10 whitespace-nowrap rounded-xl px-1 text-[12px] font-bold transition-all active:scale-95 ${
                draft.kind === k
                  ? tone === "danger" ? "bg-destructive text-destructive-foreground" : tone === "neutral" ? "bg-foreground text-background" : "gradient-pink text-primary-foreground"
                  : "bg-secondary/40 text-foreground/85 ring-1 ring-border"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {draft.kind === "oppOg" && <p className="mt-1.5 text-[11px] text-muted-foreground">팀 득점에만 들어가고 개인 득점·도움에는 집계되지 않아요.</p>}
      </div>

      {teams && (draft.kind === "oppOg" || !draft.scorer) && (
        <div>
          <Label>득점 팀</Label>
          <div className="flex gap-1.5">
            {teams.map(t => <Chip key={t.id} active={draft.teamId === t.id} onClick={() => set({ teamId: t.id })}>{t.name}</Chip>)}
          </div>
        </div>
      )}

      {draft.kind !== "oppOg" && (
        <div>
          <Label>{draft.kind === "ourOg" ? "자책골 선수" : "득점자"}</Label>
          <PlayerChips
            value={draft.scorer}
            tone={draft.kind === "ourOg" ? "danger" : "primary"}
            onPick={id => {
              const t = teamOfPlayer?.(id);
              set({ scorer: String(id), assist: draft.assist === String(id) ? "" : draft.assist, ...(teams && t ? { teamId: t } : {}) });
            }}
          />
          {players.length === 0 && <p className="mt-1 text-xs text-muted-foreground">출전 명단이 비어 있어요. 명단 외 선수를 고르면 저장할 때 명단에 추가돼요.</p>}
        </div>
      )}

      {draft.kind === "goal" && (
        <div>
          <Label>도움</Label>
          <div className="mb-1.5"><Chip tone="neutral" active={!draft.assist} onClick={() => set({ assist: "" })}>도움 없음</Chip></div>
          <PlayerChips value={draft.assist} exclude={draft.scorer} onPick={id => set({ assist: String(id) })} only={teams && draft.teamId ? id => { const t = teamOfPlayer?.(id); return t == null || t === draft.teamId; } : undefined} />
        </div>
      )}

      <details className="group rounded-xl bg-black/15 px-3 py-2.5">
        <summary className="flex cursor-pointer list-none items-center justify-between text-[12px] font-bold text-muted-foreground">
          <span>상세 (선택) · 영상 시간 · 골 유형</span>
          <span className="truncate pl-2 text-[11px] font-semibold text-primary">{extras.join(" · ")}</span>
        </summary>
        <div className="mt-3 space-y-3">
          <div>
            <Label>영상 시간</Label>
            <div className="relative">
              <Timer size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={draft.ts} onChange={e => set({ ts: e.target.value })} placeholder="예: 1:12:08" inputMode="numeric" className="h-10 bg-background/60 pl-9 font-num" />
            </div>
          </div>
          {draft.kind === "goal" && (
            <>
              <div><Label>골 유형</Label><ChipPicker value={draft.goalType} options={GOAL_TYPE_OPTIONS} onChange={v => set({ goalType: v })} /></div>
              {draft.assist && <div><Label>도움 유형</Label><ChipPicker value={draft.assistType} options={ASSIST_TYPE_OPTIONS} onChange={v => set({ assistType: v })} /></div>}
            </>
          )}
          <div><Label>득점 과정</Label><ChipPicker value={draft.buildUp} options={BUILD_UP_OPTIONS} onChange={v => set({ buildUp: v })} /></div>
        </div>
      </details>

      <div className="flex gap-2">
        {onCancel && (
          <button onClick={onCancel} className="h-11 rounded-xl bg-secondary px-4 text-[13px] font-bold">취소</button>
        )}
        <button
          onClick={onSubmit}
          disabled={saving || !canSubmit}
          className="h-11 flex-1 rounded-xl gradient-pink text-[14px] font-black text-primary-foreground shadow-lg shadow-primary/20 transition-opacity disabled:opacity-40"
        >
          {saving ? "저장 중..." : submitLabel}
        </button>
      </div>
    </div>
  );
}
