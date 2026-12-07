package watchtogether

import (
	"context"
	"net/http"
	"time"

	"github.com/viewdock/viewdock/internal/auth"
	"github.com/viewdock/viewdock/internal/httpapi"
)

// queueLimit caps how many titles a party can line up.
const queueLimit = 50

type itemRef struct {
	ItemKind string `json:"item_kind"`
	ItemID   string `json:"item_id"`
}

func (i itemRef) valid() bool {
	return (i.ItemKind == "movie" || i.ItemKind == "episode") && i.ItemID != ""
}

func (h *Hub) titleOf(ctx context.Context, kind, id string) string {
	if h.TitleOf == nil {
		return ""
	}
	return h.TitleOf(ctx, kind, id)
}

func queueIndex(q []QueueItem, kind, id string) int {
	for i, it := range q {
		if it.ItemKind == kind && it.ItemID == id {
			return i
		}
	}
	return -1
}

// switchLocked starts the room's next title from its beginning, keeping the
// room playing or paused as it was. Members load it before they are counted
// again, and a queued copy of it is removed.
func (room *Room) switchLocked(item QueueItem, now time.Time) {
	room.ItemKind, room.ItemID, room.Title = item.ItemKind, item.ItemID, item.Title
	if i := queueIndex(room.Queue, item.ItemKind, item.ItemID); i >= 0 {
		room.Queue = append(room.Queue[:i:i], room.Queue[i+1:]...)
	}
	room.PositionMS = 0
	room.Clock = now
	room.Seq++
	room.hostActionAt = now
	room.majDir = 0
	for _, m := range room.Members {
		m.Ready = false
		m.Mode = ""
		m.rep = report{}
	}
}

// changed broadcasts the room after a title or queue change and answers the
// request with the same state.
func (h *Hub) changed(w http.ResponseWriter, r *http.Request, room *Room, reason, by string) {
	h.persistRoom(r.Context(), room)
	st := h.State(room.ID)
	if st != nil && reason != "" {
		st["reason"] = reason
		st["by"] = by
	}
	h.broadcast(room.ID, st)
	httpapi.WriteJSON(w, http.StatusOK, st)
}

// handleTitle lets the host switch the whole party to another title.
func (h *Hub) handleTitle(w http.ResponseWriter, r *http.Request) {
	room, ok := h.hostRoom(r)
	p := auth.FromRequest(r)
	if !ok {
		writeDenied(w)
		return
	}
	var item itemRef
	if readJSON(r, &item) != nil || !item.valid() {
		httpapi.WriteErr(w, http.StatusBadRequest, "party_title", "item_kind (movie or episode) and item_id are required")
		return
	}
	if err := h.authorize(r.Context(), p, item.ItemKind, item.ItemID); err != nil {
		writeDenied(w)
		return
	}
	title := h.titleOf(r.Context(), item.ItemKind, item.ItemID)
	h.mu.Lock()
	room.switchLocked(QueueItem{ItemKind: item.ItemKind, ItemID: item.ItemID, Title: title}, time.Now())
	h.mu.Unlock()
	h.changed(w, r, room, "title", displayName(p))
}

// handleNext moves the party on from the title it is watching: to the first
// queued title, or, with nothing queued, to the item given (the next
// episode). Whoever may control playback may skip. A request about a title
// the party already left is answered with the current state, so several
// players reaching the end at once skip only once.
func (h *Hub) handleNext(w http.ResponseWriter, r *http.Request) {
	p := auth.FromRequest(r)
	room, ok := h.memberRoom(r, p)
	if !ok {
		writeDenied(w)
		return
	}
	var body struct {
		FromKind string `json:"from_item_kind"`
		FromID   string `json:"from_item_id"`
		itemRef
	}
	if readJSON(r, &body) != nil || body.FromKind == "" || body.FromID == "" {
		httpapi.WriteErr(w, http.StatusBadRequest, "party_next", "from_item_kind and from_item_id are required")
		return
	}
	h.mu.Lock()
	allowed := room.canControl(p.ID())
	current := room.ItemKind == body.FromKind && room.ItemID == body.FromID
	var next *QueueItem
	if len(room.Queue) > 0 {
		q := room.Queue[0]
		next = &q
	}
	h.mu.Unlock()
	if !allowed {
		writeDenied(w)
		return
	}
	if !current {
		httpapi.WriteJSON(w, http.StatusOK, h.State(room.ID))
		return
	}
	if next == nil {
		if !body.valid() {
			httpapi.WriteErr(w, http.StatusConflict, "party_queue_empty", "nothing is queued")
			return
		}
		if err := h.authorize(r.Context(), p, body.ItemKind, body.ItemID); err != nil {
			writeDenied(w)
			return
		}
		next = &QueueItem{ItemKind: body.ItemKind, ItemID: body.ItemID, Title: h.titleOf(r.Context(), body.ItemKind, body.ItemID)}
	}
	h.mu.Lock()
	if room.ItemKind != body.FromKind || room.ItemID != body.FromID {
		h.mu.Unlock()
		httpapi.WriteJSON(w, http.StatusOK, h.State(room.ID))
		return
	}
	room.switchLocked(*next, time.Now())
	h.mu.Unlock()
	h.changed(w, r, room, "next", displayName(p))
}

// handleQueue adds a title to the end of the party's queue (host only).
func (h *Hub) handleQueue(w http.ResponseWriter, r *http.Request) {
	room, ok := h.hostRoom(r)
	p := auth.FromRequest(r)
	if !ok {
		writeDenied(w)
		return
	}
	var item itemRef
	if readJSON(r, &item) != nil || !item.valid() {
		httpapi.WriteErr(w, http.StatusBadRequest, "party_queue", "item_kind (movie or episode) and item_id are required")
		return
	}
	if err := h.authorize(r.Context(), p, item.ItemKind, item.ItemID); err != nil {
		writeDenied(w)
		return
	}
	title := h.titleOf(r.Context(), item.ItemKind, item.ItemID)
	h.mu.Lock()
	switch {
	case queueIndex(room.Queue, item.ItemKind, item.ItemID) >= 0:
	case len(room.Queue) >= queueLimit:
		h.mu.Unlock()
		httpapi.WriteErr(w, http.StatusConflict, "party_queue_full", "the queue is full")
		return
	default:
		room.Queue = append(room.Queue, QueueItem{ItemKind: item.ItemKind, ItemID: item.ItemID, Title: title})
		room.Seq++
	}
	h.mu.Unlock()
	h.changed(w, r, room, "queue", displayName(p))
}

// handleQueueEdit removes a queued title or moves it to another position
// (host only): {"item_kind","item_id","remove":true} or {..., "to": 0}.
func (h *Hub) handleQueueEdit(w http.ResponseWriter, r *http.Request) {
	room, ok := h.hostRoom(r)
	p := auth.FromRequest(r)
	if !ok {
		writeDenied(w)
		return
	}
	var body struct {
		itemRef
		Remove bool `json:"remove"`
		To     *int `json:"to"`
	}
	if readJSON(r, &body) != nil || body.ItemID == "" || (!body.Remove && body.To == nil) {
		httpapi.WriteErr(w, http.StatusBadRequest, "party_queue", "item_kind, item_id and remove or to are required")
		return
	}
	h.mu.Lock()
	if i := queueIndex(room.Queue, body.ItemKind, body.ItemID); i >= 0 {
		it := room.Queue[i]
		q := append(room.Queue[:i:i], room.Queue[i+1:]...)
		if !body.Remove {
			to := max(0, min(*body.To, len(q)))
			q = append(q[:to:to], append([]QueueItem{it}, q[to:]...)...)
		}
		room.Queue = q
		room.Seq++
	}
	h.mu.Unlock()
	h.changed(w, r, room, "queue", displayName(p))
}
