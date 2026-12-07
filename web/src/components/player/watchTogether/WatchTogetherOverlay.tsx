import { ArrowUp, Copy, ListVideo, LogOut, Minus, Play, Plus, Radio, Users, Volume2, X } from "lucide-react";
import { clampPartyVolume, PARTY_VOLUME_MAX, PARTY_VOLUME_STEP } from "../volumeBoost";
import { cn } from "@/lib/cn";
import type { PartyMember, PartyPanel, PartyQueueItem, PartySyncInfo } from "./partySync";
import type { PartyStatus, WTSync } from "./useWatchTogether";

type Props = {
  code?: string;
  title?: string;
  members: PartyMember[];
  memberId?: string;
  sync: WTSync;
  status: PartyStatus;
  syncInfo?: PartySyncInfo | null;
  isHost?: boolean;
  sharedControl?: boolean;
  onSharedControl?: (on: boolean) => void;
  /** Party volume change in percent. */
  volumePct?: number;
  /** Changes the party volume; absent for members who cannot control playback. */
  onVolume?: (pct: number) => void;
  /** Titles lined up after this one. */
  queue?: PartyQueueItem[];
  /** Queue editing, for the host. */
  onQueuePlay?: (q: PartyQueueItem) => void;
  onQueueUp?: (q: PartyQueueItem, to: number) => void;
  onQueueRemove?: (q: PartyQueueItem) => void;
  panel?: PartyPanel;
  onPanel?: (panel: PartyPanel) => void;
  onClose?: () => void;
  /** Leaves the party (the player closes); shown as a "Leave party" button. */
  onLeave?: () => void;
  error?: string | null;
  guest?: boolean;
  invitePath?: string;
};

const STATUS_LABEL: Record<PartyStatus, string> = {
  idle: "Not connected",
  connecting: "Connecting",
  synced: "In sync",
  reconnecting: "Not synchronized, reconnecting",
  ended: "Disconnected",
};

function memberState(m: PartyMember, target: number): { label: string; tone: string } {
  if (!m.connected) return { label: "offline", tone: "text-dim" };
  if (m.buffering) return { label: "buffering", tone: "text-warn" };
  if (!m.ready) return { label: "loading", tone: "text-dim" };
  const d = Math.round(m.drift_ms);
  if (Math.abs(d) <= target) return { label: "in sync", tone: "text-ok" };
  return { label: `${d > 0 ? "+" : ""}${(d / 1000).toFixed(1)} s`, tone: Math.abs(d) > 1000 ? "text-danger" : "text-warn" };
}

export function WatchTogetherOverlay({
  code,
  title,
  members,
  memberId,
  sync,
  status,
  syncInfo,
  isHost,
  sharedControl,
  onSharedControl,
  volumePct = 0,
  onVolume,
  queue = [],
  onQueuePlay,
  onQueueUp,
  onQueueRemove,
  panel = "everyone",
  onPanel,
  onClose,
  onLeave,
  error,
  guest,
  invitePath,
}: Props) {
  const copy = () => {
    const url = invitePath ? `${window.location.origin}${invitePath}` : code ?? "";
    void navigator.clipboard.writeText(url);
  };
  const target = syncInfo?.target_ms ?? 250;
  const synced = status === "synced";

  return (
    <aside className="pointer-events-auto absolute top-16 right-3 z-20 max-w-[calc(100vw-1.5rem)] w-64 rounded-lg border border-line bg-overlay/95 p-3 text-sm shadow-lg backdrop-blur">
      <div className="mb-2 flex items-center gap-2 text-ink">
        <Radio size={14} className="text-accent" />
        <span className="flex-1 font-medium">Watch Together</span>
        {onClose ? (
          <button type="button" className="rounded p-0.5 text-dim hover:text-ink" onClick={onClose} aria-label="Hide Watch Together panel">
            <X size={14} />
          </button>
        ) : null}
      </div>
      {title ? <p className="mb-2 truncate text-dim">{title}</p> : null}
      {code ? (
        <div className="mb-2 flex items-center gap-2">
          <code className="flex-1 truncate rounded bg-bg px-2 py-1 text-xs">{code}</code>
          <button type="button" className="rounded border border-line p-1" onClick={copy} aria-label="Copy invite">
            <Copy size={14} />
          </button>
        </div>
      ) : null}
      <div className="mb-1 flex items-center gap-2 text-xs" role="status">
        <span className={cn("h-1.5 w-1.5 rounded-full", synced ? "bg-ok" : "bg-warn")} />
        <span className={synced ? "text-dim" : "text-warn"}>{STATUS_LABEL[status]}</span>
        {synced ? <span className="text-dim">· {sync.playing ? "Playing" : "Paused"}</span> : null}
      </div>
      {synced && syncInfo ? (
        <p className="mb-2 text-[11px] text-dim">
          Worst drift {(syncInfo.max_drift_ms / 1000).toFixed(2)} s across {syncInfo.eligible} active
          {syncInfo.stats.rate_corrections || syncInfo.stats.seeks
            ? ` · ${syncInfo.stats.rate_corrections} gentle, ${syncInfo.stats.seeks} jump corrections`
            : ""}
        </p>
      ) : null}
      <div className="flex items-center gap-1 text-xs text-dim">
        <Users size={12} />
        {members.length ? `${members.length} in party` : "Waiting for others"}
      </div>
      {members.length > 0 ? (
        <ul className="mt-2 space-y-1 text-xs">
          {members.map((m) => {
            const st = memberState(m, target);
            return (
              <li key={m.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-ink">
                  {m.display_name}
                  {m.id === memberId ? <span className="ml-1 text-dim">(you)</span> : null}
                  {m.host ? <span className="ml-1 text-dim">host</span> : null}
                </span>
                <span className={cn("shrink-0", st.tone)}>{st.label}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {isHost && onSharedControl ? (
        <label className="mt-2 flex items-center gap-2 text-xs text-dim">
          <input type="checkbox" checked={Boolean(sharedControl)} onChange={(e) => onSharedControl(e.target.checked)} />
          Everyone can pause and seek
        </label>
      ) : null}
      <PartyQueue queue={queue} isHost={Boolean(isHost)} onPlay={onQueuePlay} onUp={onQueueUp} onRemove={onQueueRemove} />
      <PartyVolume pct={volumePct} onChange={onVolume} />
      {isHost && onPanel ? (
        <label className="mt-2 flex items-center justify-between gap-2 text-xs text-dim">
          Show this panel to
          <select
            className="rounded border border-line bg-bg px-1 py-0.5 text-xs text-ink"
            value={panel}
            onChange={(e) => onPanel(e.target.value as PartyPanel)}
          >
            <option value="everyone">Everyone</option>
            <option value="host">Only me</option>
            <option value="hidden">Nobody</option>
          </select>
        </label>
      ) : null}
      {isHost && panel === "hidden" ? (
        <p className="mt-1 text-[11px] text-dim">Hidden for everyone. Reopen it from the party button in the player controls.</p>
      ) : null}
      {!isHost && !sharedControl && synced ? (
        <p className="mt-2 text-[11px] text-dim">The host controls playback.</p>
      ) : null}
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
      {guest ? <p className="mt-2 text-[11px] text-dim">Guest session: no library access.</p> : null}
      {onLeave ? (
        <button
          type="button"
          onClick={onLeave}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-line py-1.5 text-xs text-ink hover:border-danger hover:text-danger"
        >
          <LogOut size={13} aria-hidden />
          Leave party
        </button>
      ) : null}
    </aside>
  );
}

function volumeLabel(pct: number) {
  return pct === 0 ? "Normal" : `${pct > 0 ? "+" : ""}${pct}%`;
}

/** Party-wide volume, -500% to +500% in steps of 50%. Read-only without control. */
function PartyVolume({ pct, onChange }: { pct: number; onChange?: (pct: number) => void }) {
  const step = (dir: 1 | -1) => onChange?.(clampPartyVolume(pct + dir * PARTY_VOLUME_STEP));
  return (
    <div className="mt-2 text-xs text-dim">
      <div className="flex items-center gap-2">
        <Volume2 size={12} aria-hidden />
        <span className="flex-1">Party volume</span>
        <span className="tabular-nums text-ink">{volumeLabel(pct)}</span>
      </div>
      {onChange ? (
        <div className="mt-1 flex items-center gap-1.5">
          <button
            type="button"
            className="rounded border border-line p-0.5 text-ink disabled:opacity-40"
            onClick={() => step(-1)}
            disabled={pct <= -PARTY_VOLUME_MAX}
            aria-label="Lower party volume"
          >
            <Minus size={12} />
          </button>
          <input
            type="range"
            className="min-w-0 flex-1 accent-accent"
            min={-PARTY_VOLUME_MAX}
            max={PARTY_VOLUME_MAX}
            step={PARTY_VOLUME_STEP}
            value={pct}
            onChange={(e) => onChange(clampPartyVolume(Number(e.target.value)))}
            aria-label="Party volume"
            aria-valuetext={volumeLabel(pct)}
          />
          <button
            type="button"
            className="rounded border border-line p-0.5 text-ink disabled:opacity-40"
            onClick={() => step(1)}
            disabled={pct >= PARTY_VOLUME_MAX}
            aria-label="Raise party volume"
          >
            <Plus size={12} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The party's queue. The host adds titles by browsing and pressing Play. */
function PartyQueue({
  queue,
  isHost,
  onPlay,
  onUp,
  onRemove,
}: {
  queue: PartyQueueItem[];
  isHost: boolean;
  onPlay?: (q: PartyQueueItem) => void;
  onUp?: (q: PartyQueueItem, to: number) => void;
  onRemove?: (q: PartyQueueItem) => void;
}) {
  return (
    <div className="mt-2 text-xs text-dim">
      <div className="flex items-center gap-2">
        <ListVideo size={12} aria-hidden />
        <span className="flex-1">Up next</span>
        {queue.length ? <span className="text-ink">{queue.length}</span> : null}
      </div>
      {queue.length === 0 ? (
        <p className="mt-1 text-[11px]">
          {isHost ? "Nothing queued. Close the player to browse, then press Play on a title to queue it." : "Nothing queued."}
        </p>
      ) : (
        <ol className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
          {queue.map((q, i) => (
            <li key={`${q.item_kind}:${q.item_id}`} className="group flex items-center gap-1.5">
              <span className="w-4 shrink-0 text-right tabular-nums">{i + 1}.</span>
              <span className="min-w-0 flex-1 truncate text-ink">{q.title || (q.item_kind === "episode" ? "Episode" : "Movie")}</span>
              {isHost && onPlay ? (
                <button type="button" className="rounded p-0.5 hover:text-ink" onClick={() => onPlay(q)} aria-label={`Play ${q.title ?? "this"} now`} title="Play now">
                  <Play size={11} />
                </button>
              ) : null}
              {isHost && onUp && i > 0 ? (
                <button type="button" className="rounded p-0.5 hover:text-ink" onClick={() => onUp(q, i - 1)} aria-label={`Move ${q.title ?? "this"} up`} title="Move up">
                  <ArrowUp size={11} />
                </button>
              ) : null}
              {isHost && onRemove ? (
                <button type="button" className="rounded p-0.5 hover:text-danger" onClick={() => onRemove(q)} aria-label={`Remove ${q.title ?? "this"} from the queue`} title="Remove">
                  <X size={11} />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
