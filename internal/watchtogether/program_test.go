package watchtogether

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/viewdock/viewdock/internal/auth"
	"github.com/viewdock/viewdock/internal/library"
)

// anyLoc finds every title.
type anyLoc struct{ loc }

func (anyLoc) LocateItem(_ context.Context, k, id string) (*library.LocatedFile, error) {
	return &library.LocatedFile{ID: "f", LibraryID: "lib", ItemKind: k, ItemID: id}, nil
}

// programServer serves the party routes, acting as the user named in the
// X-Test-User header.
func programServer(t *testing.T, p *party) *httptest.Server {
	t.Helper()
	p.h.Locator = anyLoc{}
	p.h.TitleOf = func(_ context.Context, kind, id string) string { return kind + " " + id }
	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			u := strings.TrimPrefix(r.Header.Get("X-Test-User"), "user:")
			pr := &auth.Principal{Kind: auth.KindUser, UserID: u, DisplayName: u}
			next.ServeHTTP(w, r.WithContext(auth.WithPrincipal(r.Context(), pr)))
		})
	})
	p.h.Routes(r)
	srv := httptest.NewServer(r)
	t.Cleanup(srv.Close)
	return srv
}

func post(t *testing.T, srv *httptest.Server, who, path string, body any) (int, map[string]any) {
	t.Helper()
	b, _ := json.Marshal(body)
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/watch-together/rooms/"+path, strings.NewReader(string(b)))
	req.Header.Set("X-Test-User", who)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out map[string]any
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func queued(p *party) string {
	var out []string
	for _, q := range p.room.Queue {
		out = append(out, q.ItemID)
	}
	return strings.Join(out, ",")
}

func TestHostQueuesAndSwitchesTitles(t *testing.T) {
	p := newParty(t, 2, time.Now())
	srv := programServer(t, p)
	id := p.room.ID
	host, guest := p.ids[0], p.ids[1]

	if code, _ := post(t, srv, guest, id+"/queue", itemRef{"movie", "B"}); code != http.StatusNotFound {
		t.Fatalf("only the host may queue, got %d", code)
	}
	for _, it := range []string{"B", "C", "D", "B"} {
		if code, _ := post(t, srv, host, id+"/queue", itemRef{"movie", it}); code != http.StatusOK {
			t.Fatalf("queue %s: %d", it, code)
		}
	}
	if got := queued(p); got != "B,C,D" {
		t.Fatalf("queue = %s, want B,C,D (no duplicates)", got)
	}
	if p.room.Queue[0].Title != "movie B" {
		t.Fatalf("queued title = %q", p.room.Queue[0].Title)
	}
	to := 0
	post(t, srv, host, id+"/queue/edit", map[string]any{"item_kind": "movie", "item_id": "D", "to": to})
	post(t, srv, host, id+"/queue/edit", map[string]any{"item_kind": "movie", "item_id": "C", "remove": true})
	if got := queued(p); got != "D,B" {
		t.Fatalf("queue after edits = %s, want D,B", got)
	}

	if code, _ := post(t, srv, guest, id+"/title", itemRef{"movie", "E"}); code != http.StatusNotFound {
		t.Fatalf("only the host may change the title, got %d", code)
	}
	code, st := post(t, srv, host, id+"/title", itemRef{"movie", "B"})
	if code != http.StatusOK || p.room.ItemID != "B" || st["title"] != "movie B" || st["reason"] != "title" {
		t.Fatalf("title change: %d %v", code, st)
	}
	if got := queued(p); got != "D" {
		t.Fatalf("a title that starts playing leaves the queue, got %s", got)
	}
	if p.room.PositionMS != 0 || p.room.Members[guest].Ready {
		t.Fatal("a new title starts from the beginning and members reload it")
	}
}

func TestNextSkipsOnceToTheQueueThenTheNextEpisode(t *testing.T) {
	p := newParty(t, 2, time.Now())
	srv := programServer(t, p)
	id := p.room.ID
	host, guest := p.ids[0], p.ids[1]
	post(t, srv, host, id+"/queue", itemRef{"movie", "B"})

	from := map[string]any{"from_item_kind": "movie", "from_item_id": "A"}
	if code, _ := post(t, srv, guest, id+"/next", from); code != http.StatusNotFound || p.room.ItemID != "A" {
		t.Fatalf("without shared control members cannot skip, got %d", code)
	}
	if code, st := post(t, srv, host, id+"/next", from); code != http.StatusOK || p.room.ItemID != "B" || st["reason"] != "next" {
		t.Fatalf("next: %d %v", code, st)
	}
	// A second player reaching the end of A must not skip B.
	if code, _ := post(t, srv, host, id+"/next", from); code != http.StatusOK || p.room.ItemID != "B" {
		t.Fatalf("stale next moved the party to %s", p.room.ItemID)
	}

	from = map[string]any{"from_item_kind": "movie", "from_item_id": "B"}
	if code, _ := post(t, srv, host, id+"/next", from); code != http.StatusConflict {
		t.Fatalf("nothing queued and no next episode should conflict, got %d", code)
	}
	p.room.SharedControl = true
	from["item_kind"], from["item_id"] = "episode", "E2"
	if code, _ := post(t, srv, guest, id+"/next", from); code != http.StatusOK || p.room.ItemKind != "episode" || p.room.ItemID != "E2" {
		t.Fatalf("shared control next episode: %d %s", code, p.room.ItemID)
	}
}
