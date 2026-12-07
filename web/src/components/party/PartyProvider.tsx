import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { useWatchTogether, type LocalPlayback, type PartyTimeline } from "@/components/player/watchTogether/useWatchTogether";
import type { PartyCorrection } from "@/components/player/watchTogether/partySync";
import { isDiscordActivity, rememberLeftParty } from "@/lib/discordActivity";
import { useAuth } from "@/store/auth";
import { usePartyStore, type PartyRef } from "@/store/party";

/** What the party's player hands the connection while it is open. */
export type PartyHandlers = {
  getLocal?: () => LocalPlayback | null;
  onTimeline?: (t: PartyTimeline) => void;
  onCorrection?: (c: PartyCorrection) => void;
};

type WT = ReturnType<typeof useWatchTogether>;

export type PartyConnection = WT & {
  /** The party joined in this app, if any. */
  ref: PartyRef | null;
  /** In a party that is still running: other titles are locked. */
  active: boolean;
  bind: (h: PartyHandlers) => () => void;
  /** Leaves the party for good (the Leave party button). */
  leave: () => void;
};

const PartyContext = createContext<PartyConnection | null>(null);

/**
 * Keeps the watch party connection open for the whole app, so viewers who
 * leave the player to browse stay in the party until they press Leave party.
 */
export function PartyProvider({ children }: { children: ReactNode }) {
  const ref = usePartyStore((s) => s.party);
  const leaveStore = usePartyStore((s) => s.leave);
  const signedIn = useAuth((s) => Boolean(s.me || s.guest));
  const handlers = useRef<PartyHandlers | null>(null);
  const wt = useWatchTogether({
    code: signedIn ? ref?.code : undefined,
    shareToken: ref?.shareToken,
    guestItem: ref?.guestItem,
    getLocal: () => handlers.current?.getLocal?.() ?? null,
    onTimeline: (t) => handlers.current?.onTimeline?.(t),
    onCorrection: (c) => handlers.current?.onCorrection?.(c),
  });
  const bind = useCallback((h: PartyHandlers) => {
    handlers.current = h;
    return () => {
      if (handlers.current === h) handlers.current = null;
    };
  }, []);
  const code = ref?.code;
  const leave = useCallback(() => {
    if (code && isDiscordActivity()) rememberLeftParty(code);
    leaveStore();
  }, [code, leaveStore]);
  const value: PartyConnection = { ...wt, ref, active: Boolean(ref) && wt.status !== "ended", bind, leave };
  return <PartyContext.Provider value={value}>{children}</PartyContext.Provider>;
}

export function useParty(): PartyConnection {
  const ctx = useContext(PartyContext);
  if (!ctx) throw new Error("useParty needs a PartyProvider");
  return ctx;
}

/**
 * The connection for the party's player: joins the party named by `code`
 * (remembered until Leave party) and feeds it this player's playback while
 * it is open. Without a code it returns an idle connection.
 */
export function usePartyPlayer(
  code: string | undefined,
  opts: PartyHandlers & { shareToken?: string; guestItem?: { kind: string; id: string } },
): WT {
  const ctx = useParty();
  const join = usePartyStore((s) => s.join);
  const idle = useWatchTogether({});
  const guestKind = opts.guestItem?.kind;
  const guestId = opts.guestItem?.id;
  useEffect(() => {
    if (!code) return;
    join({
      code,
      shareToken: opts.shareToken,
      guestItem: guestKind && guestId ? { kind: guestKind, id: guestId } : undefined,
    });
  }, [code, opts.shareToken, guestKind, guestId, join]);

  const optsRef = useRef(opts);
  optsRef.current = opts;
  const mine = Boolean(code) && ctx.ref?.code === code;
  const { bind, hello } = ctx;
  useEffect(() => {
    if (!mine) return;
    const off = bind({
      getLocal: () => optsRef.current.getLocal?.() ?? null,
      onTimeline: (t) => optsRef.current.onTimeline?.(t),
      onCorrection: (c) => optsRef.current.onCorrection?.(c),
    });
    // The connection may have been open for a while: ask for the timeline.
    hello();
    return off;
  }, [mine, bind, hello]);
  return mine ? ctx : idle;
}
