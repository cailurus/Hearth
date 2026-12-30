package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/morezhou/hearth/internal/store"
)

func TestWidgetLayout(t *testing.T) {
	s := newTestServer(t)
	admin := loginAsAdmin(t, s)
	before, err := s.store.ExportAll()
	if err != nil || len(before.Apps) < 2 {
		t.Fatalf("missing seeded widgets: %v", err)
	}
	first, second := before.Apps[0], before.Apps[1]
	desktop := store.WidgetPosition{Row: 3, Col: 5}
	phone := store.WidgetPosition{Row: 4, Col: 1}
	layout := store.WidgetLayout{
		GroupID: *first.GroupID, Columns: 6,
		Positions: map[string]store.WidgetPosition{first.ID: desktop, second.ID: {Row: 1, Col: 3}},
	}
	save := func(cookie *http.Cookie, want int) {
		t.Helper()
		putLayoutTest(t, s, cookie, "/api/widgets/layout", layout, want)
	}
	save(nil, http.StatusUnauthorized)
	layout.Positions["missing"] = phone
	save(admin, http.StatusBadRequest)
	delete(layout.Positions, "missing")
	save(admin, http.StatusOK)
	save(admin, http.StatusConflict) // stale snapshot
	layout.Columns = 2
	save(admin, http.StatusBadRequest) // desktop anchors are outside two columns
	layout.Positions = map[string]store.WidgetPosition{first.ID: phone, second.ID: {Row: 1, Col: 1}}
	save(admin, http.StatusOK)

	data, err := s.store.ExportJSON()
	if err != nil {
		t.Fatal(err)
	}
	var saved store.Export
	if err := json.Unmarshal(data, &saved); err != nil {
		t.Fatal(err)
	}
	before.Version = 1
	if _, err := s.store.Restore(before, true, false); err != nil {
		t.Fatal(err)
	}
	if a, _, err := s.store.AppByID(first.ID); err != nil || len(a.WidgetPositions) != 0 {
		t.Fatalf("legacy restore should use auto placement: %+v %v", a, err)
	}
	if err := s.store.ImportAll(saved); err != nil {
		t.Fatal(err)
	}
	a, ok, err := s.store.AppByID(first.ID)
	if err != nil || !ok || a.WidgetPositions[6] != desktop || a.WidgetPositions[2] != phone ||
		a.SortOrder != first.SortOrder || *a.Description != *first.Description {
		t.Fatalf("wrong restored widget: %+v %v", a, err)
	}
}

func putLayoutTest(t *testing.T, s *Server, cookie *http.Cookie, path string, body any, want int) {
	t.Helper()
	data, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest(http.MethodPut, path, bytes.NewReader(data))
	if cookie != nil {
		r.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	s.Router().ServeHTTP(w, r)
	if w.Code != want {
		t.Fatalf("%s got %d %s, want %d", path, w.Code, w.Body, want)
	}
}

func TestWidgetTransfer(t *testing.T) {
	s := newTestServer(t)
	admin := loginAsAdmin(t, s)
	fixture := snapshot(t, s)
	system, work, empty := "system", "work", "empty"
	fixture.Groups = []store.Group{
		{ID: system, Name: "Widgets", Kind: "system"}, {ID: work, Name: "Work", Kind: "app"},
		{ID: empty, Name: "Empty", Kind: "app"}, {ID: "marks", Name: "Links", Kind: "bookmark"},
	}
	config := `{"size":"wide","feeds":["https://example.org/feed"]}`
	phone := store.WidgetPosition{Row: 3, Col: 1}
	feed := store.AppItem{ID: "feed", Name: "Feed", URL: "widget:rss", GroupID: &system, Description: &config, WidgetPositions: store.WidgetPositions{2: phone}}
	fixture.Apps = []store.AppItem{
		feed,
		{ID: "note", Name: "Notes", URL: "widget:notes", GroupID: &system, WidgetPositions: store.WidgetPositions{2: phone}},
		{ID: "clock", Name: "Clock", URL: "widget:timezones?legacy#1", GroupID: &work},
		{ID: "app", Name: "App", URL: "https://example.org", GroupID: &work},
		{ID: "unknown", Name: "Legacy link", URL: "widget:unknown", GroupID: &work},
	}
	if _, err := s.store.Restore(fixture, true, false); err != nil {
		t.Fatal(err)
	}
	before := snapshot(t, s)
	const path = "/api/widgets/layout"
	type positions = map[string]store.WidgetPosition
	cell := store.WidgetPosition{Row: 2, Col: 5}
	clock := store.WidgetPosition{Row: 1, Col: 2}
	source := positions{"note": {Row: 1, Col: 4}}
	layout := store.WidgetLayout{Columns: 6, GroupID: work, Positions: positions{"feed": cell, "clock": clock},
		Move: &store.WidgetMove{ID: "feed", FromGroupID: system, SourcePositions: source}}
	putLayoutTest(t, s, nil, path, layout, http.StatusUnauthorized)
	for _, id := range []string{"marks", "missing"} {
		layout.GroupID = id
		putLayoutTest(t, s, admin, path, layout, http.StatusConflict)
	}
	layout.GroupID = work
	delete(layout.Positions, "clock")
	putLayoutTest(t, s, admin, path, layout, http.StatusConflict) // destination changed mid-drag
	layout.Positions["clock"] = clock
	for _, col := range []int{3, 6} { // overlap the second row of the clock, then overflow the right edge
		layout.Positions["feed"] = store.WidgetPosition{Row: 2, Col: col}
		putLayoutTest(t, s, admin, path, layout, http.StatusBadRequest)
	}
	layout.Positions["feed"] = cell
	layout.Previous = positions{"clock": cell}
	putLayoutTest(t, s, admin, path, layout, http.StatusConflict)
	if !reflect.DeepEqual(before.Apps, snapshot(t, s).Apps) {
		t.Fatal("failed transfer committed a partial move")
	}
	layout.Previous = nil
	putLayoutTest(t, s, admin, path, layout, http.StatusOK)
	putLayoutTest(t, s, admin, path, layout, http.StatusConflict)           // retry
	putLayoutTest(t, s, admin, "/api/apps/feed", feed, http.StatusConflict) // stale editor
	feed.GroupID = &work
	feed.Name = "Reading"
	putLayoutTest(t, s, admin, "/api/apps/feed", feed, http.StatusOK)
	feed.WidgetPositions = store.WidgetPositions{6: cell}
	backup := snapshot(t, s)
	if _, err := s.store.Restore(backup, true, false); err != nil {
		t.Fatal(err)
	}
	if err := s.store.Migrate(); err != nil {
		t.Fatal(err)
	}
	if got, _, err := s.store.AppByID("feed"); err != nil || !reflect.DeepEqual(got, feed) {
		t.Fatalf("restored feed: %+v %v", got, err)
	}
	if got, _, err := s.store.AppByID("note"); err != nil || got.WidgetPositions[2] != phone || got.WidgetPositions[6] != source["note"] {
		t.Fatalf("source sibling moved: %+v %v", got, err)
	}
	layout = store.WidgetLayout{Columns: 6, GroupID: empty, Positions: positions{"feed": cell}, Previous: layout.Positions,
		Move: &store.WidgetMove{ID: "feed", FromGroupID: work, SourcePositions: positions{"clock": clock}}}
	putLayoutTest(t, s, admin, path, layout, http.StatusOK)
	layout.GroupID, layout.Move.FromGroupID = work, empty
	layout.Positions["clock"] = clock
	layout.Move.SourcePositions = nil
	putLayoutTest(t, s, admin, path, layout, http.StatusOK)
	if !reflect.DeepEqual(backup.Apps, snapshot(t, s).Apps) {
		t.Fatal("round trip changed another item or duplicated a widget")
	}
}
