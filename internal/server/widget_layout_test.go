package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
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
		data, err := json.Marshal(layout)
		if err != nil {
			t.Fatal(err)
		}
		r := httptest.NewRequest(http.MethodPut, "/api/widgets/layout", bytes.NewReader(data))
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		s.Router().ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("got %d %s, want %d", w.Code, w.Body, want)
		}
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
