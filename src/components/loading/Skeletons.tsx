import type { ReactNode } from "react";
import { motion } from "framer-motion";

/** Shimmering block. */
export const Bone = ({ className = "" }: { className?: string }) => <div className={`shimmer rounded-lg ${className}`} />;

const Card = ({ children, className = "", i = 0 }: { children: ReactNode; className?: string; i?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: i * 0.05, duration: 0.3 }}
    className={`surface rounded-2xl p-4 ${className}`}
  >
    {children}
  </motion.div>
);

const TopBar = () => (
  <div className="flex h-14 items-center gap-3 px-3">
    <Bone className="h-9 w-9 rounded-full" />
    <div className="flex-1 space-y-1.5">
      <Bone className="h-4 w-32" />
      <Bone className="h-2.5 w-44" />
    </div>
  </div>
);

const Tabs = ({ n = 4 }: { n?: number }) => (
  <div className="mt-3 flex gap-2 px-4">
    {Array.from({ length: n }, (_, i) => <Bone key={i} className="h-8 flex-1 rounded-full" />)}
  </div>
);

/** Match list: hero + month header + fixture rows (SofaScore-style). */
export function MatchListSkeleton() {
  return (
    <div className="relative z-10 px-4 pt-4" aria-busy="true" aria-label="Loading">
      <div className="mb-5 flex items-center justify-between"><Bone className="h-9 w-28 rounded-full" /><Bone className="h-9 w-20 rounded-full" /></div>
      <Bone className="mb-1 h-10 w-40" />
      <Bone className="mb-4 h-3 w-20" />
      <Card className="flex items-center gap-4">
        <Bone className="h-20 w-20 rounded-full" />
        <div className="flex-1 space-y-2"><Bone className="h-3 w-16" /><Bone className="h-7 w-20" /><Bone className="h-3 w-28" /></div>
        <Bone className="h-20 w-20 rounded-full" />
      </Card>
      <Bone className="mt-4 h-11 w-full rounded-full" />
      <Bone className="mb-2 mt-5 h-3 w-24" />
      <div className="surface divide-y divide-white/[0.05] overflow-hidden rounded-2xl">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <div className="w-10 space-y-1.5"><Bone className="h-3 w-9" /><Bone className="h-2 w-6" /></div>
            <div className="flex-1 space-y-2"><Bone className="h-3.5 w-24" /><Bone className="h-3.5 w-32" /></div>
            <div className="space-y-2"><Bone className="h-4 w-4" /><Bone className="h-4 w-4" /></div>
            <Bone className="h-7 w-7 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Match detail: scoreboard + tabs + cards (FotMob-style). */
export function MatchDetailSkeleton() {
  return (
    <div className="relative z-10" aria-busy="true" aria-label="Loading">
      <TopBar />
      <div className="px-4">
        <Card className="mt-2">
          <div className="flex items-center justify-between">
            <div className="flex flex-col items-center gap-2"><Bone className="h-14 w-14 rounded-full" /><Bone className="h-3 w-14" /></div>
            <Bone className="h-14 w-28" />
            <div className="flex flex-col items-center gap-2"><Bone className="h-14 w-14 rounded-full" /><Bone className="h-3 w-14" /></div>
          </div>
          <div className="mx-auto mt-4 w-40 space-y-1.5"><Bone className="h-2.5 w-full" /><Bone className="h-2.5 w-3/4" /></div>
        </Card>
      </div>
      <Tabs />
      <div className="space-y-3 px-4 pt-4">
        <Card i={1} className="flex items-center gap-3"><Bone className="h-14 w-14 rounded-full" /><div className="flex-1 space-y-2"><Bone className="h-3 w-20" /><Bone className="h-5 w-28" /></div><Bone className="h-9 w-12 rounded-xl" /></Card>
        <Card i={2} className="space-y-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className={`flex ${i % 2 ? "justify-end" : ""}`}><Bone className="h-6 w-32" /></div>)}</Card>
      </div>
    </div>
  );
}

/** Player profile: card + stat grid + charts. */
export function PlayerSkeleton() {
  return (
    <div className="relative z-10" aria-busy="true" aria-label="Loading">
      <TopBar />
      <div className="space-y-3 px-4 pt-3">
        <Card>
          <div className="flex items-center gap-4"><Bone className="h-[84px] w-[84px] rounded-[22px]" /><div className="flex-1 space-y-2"><Bone className="h-6 w-28" /><Bone className="h-5 w-20 rounded-full" /></div></div>
          <Bone className="mt-4 h-12 w-full rounded-2xl" />
        </Card>
        <Card i={1}><div className="grid grid-cols-3 gap-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="flex flex-col items-center gap-2"><Bone className="h-8 w-12" /><Bone className="h-2.5 w-10" /></div>)}</div></Card>
        <Card i={2}><Bone className="mb-3 h-4 w-24" /><div className="flex h-28 items-end gap-2">{[60, 80, 45, 90, 70, 55, 85, 65].map((h, i) => <div key={i} className="shimmer flex-1 rounded-md" style={{ height: `${h}%` }} />)}</div></Card>
      </div>
    </div>
  );
}

/** Players list / leaderboards: rows with avatar + value. */
export function ListSkeleton({ rows = 8, tabs = true }: { rows?: number; tabs?: boolean }) {
  return (
    <div className="relative z-10 pt-4" aria-busy="true" aria-label="Loading">
      <div className="px-4"><Bone className="mb-1 h-10 w-40" /><Bone className="h-3 w-24" /></div>
      {tabs && <Tabs n={3} />}
      <div className="px-4 pt-4">
        <div className="surface divide-y divide-white/[0.05] overflow-hidden rounded-2xl">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <Bone className="h-4 w-4" />
              <Bone className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1.5"><Bone className="h-3.5 w-24" /><Bone className="h-2.5 w-16" /></div>
              <Bone className="h-6 w-10 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Stats page: KPI tiles + chart cards. */
export function StatsSkeleton() {
  return (
    <div className="relative z-10 pt-4" aria-busy="true" aria-label="Loading">
      <div className="px-4"><Bone className="mb-1 h-10 w-36" /><Bone className="h-3 w-28" /></div>
      <Tabs n={5} />
      <div className="grid grid-cols-2 gap-3 px-4 pt-4">
        {Array.from({ length: 4 }, (_, i) => <Card key={i} i={i} className="space-y-2"><Bone className="h-2.5 w-14" /><Bone className="h-7 w-16" /></Card>)}
      </div>
      <div className="px-4 pt-3">
        <Card i={4}><Bone className="mb-3 h-4 w-28" /><Bone className="h-40 w-full rounded-xl" /></Card>
      </div>
    </div>
  );
}
