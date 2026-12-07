import { create } from "zustand";

/**
 * The watch party this app is in. It stays joined while the viewer leaves
 * the player to browse, and across reloads, until they press Leave party.
 */
export type PartyRef = {
  code: string;
  /** Share token for guests who joined through a share link. */
  shareToken?: string;
  guestItem?: { kind: string; id: string };
};

const KEY = "vd.party";

function load(): PartyRef | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as PartyRef) : null;
    return v?.code ? v : null;
  } catch {
    return null;
  }
}

function save(v: PartyRef | null) {
  try {
    if (v) window.localStorage.setItem(KEY, JSON.stringify(v));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* without storage the party lasts until the page reloads */
  }
}

type PartyStore = {
  party: PartyRef | null;
  join: (p: PartyRef) => void;
  leave: () => void;
};

export const usePartyStore = create<PartyStore>((set, get) => ({
  party: typeof window === "undefined" ? null : load(),
  join: (p) => {
    const cur = get().party;
    if (cur && cur.code === p.code && cur.shareToken === p.shareToken) return;
    save(p);
    set({ party: p });
  },
  leave: () => {
    save(null);
    set({ party: null });
  },
}));

/** Where the party's player lives for this viewer. */
export function partyPath(p: PartyRef): string {
  const code = encodeURIComponent(p.code);
  return p.shareToken ? `/s/${p.shareToken}/together/${code}` : `/together/${code}`;
}
