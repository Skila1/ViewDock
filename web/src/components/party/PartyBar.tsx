import { useLocation, useNavigate } from "react-router";
import { LogOut, Radio } from "lucide-react";
import { partyPath } from "@/store/party";
import { useParty } from "./PartyProvider";

/** Hidden where the party's player or a title lock already says it all. */
function hiddenOn(path: string) {
  return /\/together\//.test(path) || path.startsWith("/watch/");
}

/**
 * Shown while browsing during a watch party: what the party is watching,
 * a way back to it, and the only way out of it.
 */
export function PartyBar() {
  const party = useParty();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!party.ref || hiddenOn(pathname)) return null;
  const ended = party.status === "ended";
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3"
      style={{ bottom: "max(0.75rem, calc(var(--sab) + 0.5rem))" }}
    >
      <div
        role="status"
        className="pointer-events-auto flex max-w-xl min-w-0 items-center gap-3 rounded-full border border-line bg-overlay/95 py-1.5 pr-1.5 pl-4 text-sm shadow-lg backdrop-blur"
      >
        <Radio size={15} className="shrink-0 text-accent" aria-hidden />
        <p className="min-w-0 truncate">
          {ended ? (
            <span className="text-dim">{party.error || "The watch party has ended."}</span>
          ) : (
            <>
              <span className="text-dim">In a watch party{party.isHost ? " (host)" : ""}: </span>
              <span className="font-medium">{party.item?.title || "Loading…"}</span>
            </>
          )}
        </p>
        {ended ? null : (
          <button
            type="button"
            className="btn-green shrink-0 rounded-full px-3 py-1 text-xs"
            onClick={() => party.ref && navigate(partyPath(party.ref))}
          >
            Return
          </button>
        )}
        <button
          type="button"
          className="flex shrink-0 items-center gap-1 rounded-full border border-line px-3 py-1 text-xs hover:border-danger hover:text-danger"
          onClick={party.leave}
        >
          <LogOut size={12} aria-hidden />
          {ended ? "Dismiss" : "Leave party"}
        </button>
      </div>
    </div>
  );
}
