import { useState } from "react";
import { useNavigate } from "react-router";
import { ListPlus, LogOut, Play, Radio } from "lucide-react";
import { partyPath } from "@/store/party";
import { useParty } from "./PartyProvider";

/**
 * Shown instead of the player for a title other than the party's while in
 * a watch party. The host can play it for everyone or queue it; anyone can
 * go back to the party or leave it to watch this on their own.
 */
export function PartyLock({ kind, id, title }: { kind: string; id: string; title: string }) {
  const party = useParty();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [queued, setQueued] = useState(false);
  const back = () => party.ref && navigate(partyPath(party.ref), { replace: true });
  const already = party.queue.some((q) => q.item_kind === kind && q.item_id === id);

  const run = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
      after?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That did not work");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg p-6 pt-[max(1.5rem,var(--sat))] pb-[max(1.5rem,var(--sab))]">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-raised p-6">
        <div className="flex items-center gap-2">
          <Radio size={18} className="text-accent" aria-hidden />
          <h1 className="text-base font-semibold">You're in a watch party</h1>
        </div>
        <p className="text-sm text-dim">
          The party is watching <span className="text-ink">{party.item?.title || "another title"}</span>.{" "}
          {party.isHost
            ? `Play ${title || "this"} for everyone now, or line it up next.`
            : `Other titles are locked while you're in it. The host picks what plays.`}
        </p>
        {party.isHost ? (
          <div className="space-y-2">
            <button
              type="button"
              disabled={busy}
              className="btn-green flex w-full items-center justify-center gap-2 rounded-full py-2 text-sm disabled:opacity-50"
              onClick={() => void run(() => party.playNow(kind, id), back)}
            >
              <Play size={15} fill="currentColor" strokeWidth={0} aria-hidden />
              Play now for everyone
            </button>
            <button
              type="button"
              disabled={busy || queued || already}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-line py-2 text-sm disabled:opacity-60"
              onClick={() => void run(() => party.addToQueue(kind, id), () => setQueued(true))}
            >
              <ListPlus size={15} aria-hidden />
              {queued || already ? `In the queue (${party.queue.length})` : "Add to the party queue"}
            </button>
          </div>
        ) : null}
        {err ? <p className="text-xs text-danger">{err}</p> : null}
        <div className="flex gap-2">
          <button type="button" className="flex-1 rounded-full border border-line py-2 text-sm" onClick={() => navigate(-1)}>
            Keep browsing
          </button>
          <button type="button" className="flex-1 rounded-full border border-line py-2 text-sm" onClick={back}>
            Back to the party
          </button>
        </div>
        <button
          type="button"
          className="flex w-full items-center justify-center gap-1.5 text-xs text-dim hover:text-danger"
          onClick={party.leave}
        >
          <LogOut size={12} aria-hidden />
          Leave the party and watch this on my own
        </button>
      </div>
    </div>
  );
}
