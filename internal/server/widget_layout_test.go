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

func checkDashboardWrite(t *testing.T, s *Server, cookie *http.Cookie, method, path string, body any, want int) {
	t.Helper()
	data, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest(method, path, bytes.NewReader(data))
	if cookie != nil {
		r.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	s.Router().ServeHTTP(w, r)
	if w.Code != want {
		t.Fatalf("%s %s got %d %s, want %d", method, path, w.Code, w.Body, want)
	}
}

func TestMoveLink(t *testing.T) {
	s := newTestServer(t)
	admin := loginAsAdmin(t, s)
	fixture := snapshot(t, s)
	system, work, empty := "sys", "work", "empty"
	fixture.Groups = []store.Group{
		{ID: system, Name: "Widgets", Kind: "system"}, {ID: work, Name: "Work", Kind: "app"},
		{ID: empty, Name: "Empty", Kind: "app"}, {ID: "marks", Name: "Links", Kind: "bookmark"},
	}
	icon, description, source := "lucide:Folder", "details", "custom"
	fixture.Apps = []store.AppItem{
		{ID: "notes", Name: "Notes", URL: "widget:notes", GroupID: &system},
		{ID: "a", GroupID: &work, Name: "A", URL: "https://example.org/a", SortOrder: 1},
		{ID: "b", GroupID: &work, Name: "B", URL: "https://example.org/b", Description: &description, IconPath: &icon, IconSource: &source, SortOrder: 2, CreatedAt: 100},
		{ID: "c", GroupID: &work, Name: "C", URL: "https://example.org/c", SortOrder: 3},
	}
	if _, err := s.store.Restore(fixture, true, false); err != nil {
		t.Fatal(err)
	}
	before := snapshot(t, s)
	const path = "/api/apps/move"
	move := store.LinkMove{ID: "b", From: work, To: empty, Source: []string{"a", "b", "c"}, Target: []string{}}
	write := func(method, path string, body any, status int) {
		t.Helper()
		checkDashboardWrite(t, s, admin, method, path, body, status)
	}
	checkDashboardWrite(t, s, nil, "POST", path, move, 401)
	for _, target := range []string{system, "marks", "missing", "docker:"} {
		bad := move
		bad.To = target
		write("POST", path, bad, 400)
	}
	bad := move
	bad.Source = []string{"b", "a", "c"}
	write("POST", path, bad, 409)
	bad = move
	bad.Target = []string{"stale"}
	write("POST", path, bad, 409)
	bad = move
	bad.Index = 1
	write("POST", path, bad, 400)
	write("POST", path, store.LinkMove{ID: "notes", From: system, To: empty, Source: []string{"notes"}, Target: []string{}}, 400)
	write("POST", "/api/apps/reorder", map[string]any{"groupId": system, "ids": []string{"notes"}}, 400)
	write("PUT", "/api/widgets/layout", map[string]any{"groupId": work, "move": map[string]string{"fromGroupId": system, "id": "notes"}}, 410)
	write("DELETE", "/api/groups/"+system, nil, 400)
	write("POST", "/api/groups", store.Group{Name: "Second", Kind: "system"}, 400)
	for _, item := range []store.AppItem{
		{Name: "Cross", URL: "widget:notes", GroupID: &work},
		{Name: "Cross", URL: "https://example.org", GroupID: &system},
	} {
		write("POST", "/api/apps", item, 400)
		write("PUT", "/api/apps/notes", item, 409)
		write("PUT", "/api/apps/b", item, 409)
	}
	if _, err := s.db.Exec(`CREATE TRIGGER fail_move BEFORE UPDATE ON apps WHEN NEW.id='b' BEGIN SELECT RAISE(ABORT,'injected'); END`); err != nil {
		t.Fatal(err)
	}
	write("POST", path, move, 500)
	if _, err := s.db.Exec(`DROP TRIGGER fail_move`); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(snapshot(t, s), before) {
		t.Fatal("rejected write changed the dashboard")
	}
	write("POST", path, move, 200)
	write("POST", path, move, 409)
	write("PUT", "/api/apps/b", fixture.Apps[2], 409) // stale editor
	want := fixture.Apps[2]
	want.GroupID = &empty
	want.SortOrder = 1
	if got, ok, err := s.store.AppByID("b"); err != nil || !ok || !reflect.DeepEqual(got, want) {
		t.Fatalf("moved link: %+v %v", got, err)
	}
	write("POST", path, store.LinkMove{ID: "b", From: empty, To: work, Source: []string{"b"}, Target: []string{"a", "c"}, Index: 2}, 200)
	write("POST", path, store.LinkMove{ID: "b", From: work, To: work, Source: []string{"a", "c", "b"}, Index: 1}, 200)
	if !reflect.DeepEqual(snapshot(t, s), before) {
		t.Fatal("link round trip changed data")
	}
}

func TestRecoverWidgetLayout(t *testing.T) {
	s := newTestServer(t)
	before := snapshot(t, s)
	sys, work := "sys", "work"
	data := before
	data.Groups = []store.Group{{ID: sys, Name: "Dashboard", Kind: "system"}, {ID: work, Name: "System Widgets", Kind: "app"}}
	p := store.WidgetPosition{Row: 2, Col: 2}
	q := store.WidgetPosition{Row: 3, Col: 3}
	phone := store.WidgetPosition{Row: 4, Col: 1}
	cfg := `{"size":"small","custom":"keep"}`
	data.Apps = []store.AppItem{
		{ID: "resident", Name: "Weather", URL: "widget:weather?old#x", GroupID: &sys, SortOrder: 3, WidgetPositions: store.WidgetPositions{6: p}},
		{ID: "auto", Name: "Notes", URL: "widget:notes", GroupID: &sys, SortOrder: 4},
		{ID: "back", Name: "Docker", URL: "widget:docker", GroupID: &work, Description: &cfg, WidgetPositions: store.WidgetPositions{6: q, 4: {Row: 1, Col: 1}, 2: phone}},
		{ID: "link", Name: "Link", URL: "https://example.org", GroupID: &sys},
	}
	if _, err := s.store.Restore(data, true, true); err != nil || !reflect.DeepEqual(snapshot(t, s), before) {
		t.Fatalf("preview: %v", err)
	}
	if _, err := s.store.Restore(data, true, false); err != nil {
		t.Fatal(err)
	}
	check := func() {
		t.Helper()
		for i, expected := range data.Apps {
			switch i {
			case 2:
				expected.GroupID = &sys
				expected.SortOrder = 5
				expected.WidgetPositions = store.WidgetPositions{2: phone}
			case 3:
				expected.GroupID = nil
			}
			if got, ok, err := s.store.AppByID(expected.ID); err != nil || !ok || !reflect.DeepEqual(got, expected) {
				t.Fatalf("got %+v, want %+v: %v", got, expected, err)
			}
		}
	}
	check()
	fixed := snapshot(t, s)
	if _, err := s.store.CreateGroup("Extra", "system"); err == nil {
		t.Fatal("created another system group")
	}
	if _, err := s.db.Exec(`UPDATE apps SET group_id='work',sort_order=0,widget_positions='{"2":{"row":4,"col":1},"6":{"row":3,"col":3}}' WHERE id='back'`); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := s.store.Migrate(); err != nil {
			t.Fatal(err)
		}
		check()
		if !reflect.DeepEqual(snapshot(t, s), fixed) {
			t.Fatal("migration did not converge")
		}
	}
	if err := s.store.ImportAll(data); err != nil {
		t.Fatal(err)
	}
	check()
	if _, err := s.store.Restore(fixed, true, false); err != nil {
		t.Fatal(err)
	}
	check()
}

func TestRestoreDuplicateAndMissingSystemGroup(t *testing.T) {
	s := newTestServer(t)
	fixture := snapshot(t, s)
	named := "app"
	fixture.Groups = []store.Group{{ID: named, Name: "System Widgets", Kind: "app"}}
	fixture.Apps = []store.AppItem{{ID: "link", Name: "Example", URL: "https://example.org", GroupID: &named}}
	if _, err := s.store.Restore(fixture, true, false); err != nil {
		t.Fatal(err)
	}
	before := snapshot(t, s)
	if len(before.Groups) != 2 || before.Groups[0].Kind != "app" || before.Groups[1].Kind != "system" || !reflect.DeepEqual(before.Apps, fixture.Apps) {
		t.Fatal("mistook an explicitly typed app group for the missing system group")
	}
	local := before.Groups[1].ID
	foreign := "foreign"
	fixture.Groups = append(before.Groups, store.Group{ID: foreign, Name: "Other system", Kind: "system"})
	anchor := store.WidgetPositions{6: {Row: 2, Col: 3}}
	fixture.Apps = append(fixture.Apps,
		store.AppItem{ID: "clock", Name: "Clock", URL: "widget:timezones", GroupID: &local, WidgetPositions: anchor},
		store.AppItem{ID: "notes", Name: "Notes", URL: "widget:notes", GroupID: &foreign, WidgetPositions: anchor})
	for _, replace := range []bool{true, false, false} {
		if _, err := s.store.Restore(fixture, replace, false); err != nil {
			t.Fatal(err)
		}
		got := snapshot(t, s)
		if len(got.Groups) != 2 || len(got.Apps) != 3 {
			t.Fatalf("restore duplicated groups or lost items: %+v", got)
		}
		for _, item := range got.Apps {
			if item.ID == "link" {
				continue
			}
			if item.GroupID == nil || *item.GroupID != local || (item.ID == "clock") != (len(item.WidgetPositions) > 0) {
				t.Fatalf("bad merged layout: %+v", item)
			}
		}
	}
}
