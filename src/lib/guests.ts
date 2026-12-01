import type { Player } from "@/hooks/useFutsalData";

/**
 * Guest (용병) accounts — "용병1", "용병 2", "용병3" … or flagged `is_guest`.
 * They play, but never get ratings, records, MOM, awards or partner stats.
 */
export const GUEST_NAME = /^\s*용병\s*\d*\s*$/;

export function isGuestPlayer(p: Pick<Player, "name"> & { is_guest?: boolean | null } | null | undefined): boolean {
  if (!p) return false;
  return !!p.is_guest || GUEST_NAME.test(p.name ?? "");
}

export function guestIdSet(players: Player[] = []): Set<number> {
  return new Set((players ?? []).filter(isGuestPlayer).map(p => p.id));
}

export const withoutGuests = <T extends Pick<Player, "name"> & { is_guest?: boolean | null }>(players: T[] = []): T[] =>
  (players ?? []).filter(p => !isGuestPlayer(p));
