package server

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestResolveIconRefresh(t *testing.T) {
	t.Run("direct", func(t *testing.T) { testResolveIconRefresh(t, "/deep/link?q=1#client-route") })
	t.Run("landing page", func(t *testing.T) { testResolveIconRefresh(t, "/") })
}

func testResolveIconRefresh(t *testing.T, path string) {
	s := newTestServer(t)
	defer s.Close()
	var requests atomic.Int32
	var stage atomic.Value
	stage.Store("missing")
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		state := stage.Load().(string)
		if state != "missing" && state != "fallback" && r.Header.Get("Cache-Control") != "no-cache" {
			t.Errorf("expected revalidation of %s", r.URL)
		}
		switch r.URL.RequestURI() {
		case "/":
			w.Header().Set("Content-Type", "text/html")
			fmt.Fprint(w, `<meta http-equiv="refresh" content="0; URL=deep/link?q=1#client-route">`)
			return
		case "/deep/link?q=1":
			http.Redirect(w, r, "/portal/private/page", http.StatusFound)
			return
		case "/portal/private/page":
			w.Header().Set("Content-Type", "text/html")
			w.WriteHeader(http.StatusForbidden)
			fmt.Fprint(w, `<title>Fixture</title>`)
			if state != "missing" && state != "fallback" {
				fmt.Fprint(w, `<base href="../art/"><link rel="icon" sizes="any" type="image/svg+xml" href="tab.svg?v=1">
					<link rel="icon" sizes="32x32" href="fixed.ico"><link rel="manifest" href="app.json">`)
			}
			return
		case "/favicon.ico":
			if state == "fallback" {
				fmt.Fprint(w, `<svg id="fallback"/>`)
				return
			}
		case "/portal/art/tab.svg?v=1":
			w.Header().Set("Content-Type", "application/octet-stream")
			if state == "broken" {
				fmt.Fprint(w, `<html><body><svg/></body></html>`)
			} else {
				fmt.Fprintf(w, `<svg id="%s"/>`, state)
			}
			return
		case "/portal/art/fixed.ico", "/portal/art/app.json":
			if state != "broken" {
				t.Errorf("weaker candidate requested before tab icon: %s", r.URL)
			}
		}
		http.NotFound(w, r)
	}))
	defer site.Close()
	target := site.URL + path
	app, err := s.store.CreateApp(nil, "Fixture", nil, target, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	resolve := func(refresh bool, id string) resolveIconResponse {
		t.Helper()
		body, err := json.Marshal(resolveIconRequest{URL: target, Refresh: refresh, AppID: id})
		if err != nil {
			t.Fatal(err)
		}
		w := httptest.NewRecorder()
		s.handleResolveIcon(w, httptest.NewRequest(http.MethodPost, "/api/icon/resolve", bytes.NewReader(body)))
		var result resolveIconResponse
		if w.Code != http.StatusOK || json.Unmarshal(w.Body.Bytes(), &result) != nil {
			t.Fatalf("resolve failed: %d %s", w.Code, w.Body)
		}
		return result
	}
	if miss := resolve(false, app.ID); miss.IconPath != "" || miss.Title != "Fixture" {
		t.Fatalf("first miss = %+v", miss)
	}
	stage.Store("fallback")
	old := resolve(false, "")
	if old.IconSource != "fallback" || old.IconPath == "" {
		t.Fatalf("fallback = %+v", old)
	}
	stage.Store("red")
	requests.Store(0)
	if got := resolve(false, ""); got.IconPath != old.IconPath || requests.Load() != 0 {
		t.Fatalf("automatic lookup missed cache: %+v", got)
	}
	red := resolve(true, "")
	stage.Store("blue")
	blue := resolve(true, "")
	if red.IconPath == old.IconPath || blue.IconPath == red.IconPath || blue.IconSource != "site" {
		t.Fatalf("unexpected refresh results: %+v, %+v", red, blue)
	}
	for color, icon := range map[string]resolveIconResponse{"red": red, "blue": blue} {
		w := httptest.NewRecorder()
		s.Router().ServeHTTP(w, httptest.NewRequest(http.MethodGet, icon.IconURL, nil))
		if w.Code != http.StatusOK || w.Body.String() != fmt.Sprintf(`<svg id="%s"/>`, color) {
			t.Fatalf("wrong %s asset: %d %s", color, w.Code, w.Body)
		}
	}
	stage.Store("broken")
	if got := resolve(true, ""); got.IconPath != "" {
		t.Fatalf("accepted HTML as an icon: %+v", got)
	}
	current, _, err := s.store.AppByID(app.ID)
	if err != nil || current.IconPath != nil {
		t.Fatalf("preview wrote to app: %+v, %v", current, err)
	}
	requests.Store(0)
	resolve(false, app.ID)
	current, _, err = s.store.AppByID(app.ID)
	if err != nil || current.IconPath == nil || *current.IconPath != blue.IconPath || requests.Load() != 0 {
		t.Fatalf("missing icon not filled from last good cache: %+v, %v", current, err)
	}
	custom, source := "lucide:Server", "lucide"
	if err := s.store.UpdateApp(app.ID, nil, app.Name, nil, target, &custom, &source); err != nil {
		t.Fatal(err)
	}
	resolve(false, app.ID)
	current, _, err = s.store.AppByID(app.ID)
	if err != nil || current.IconPath == nil || *current.IconPath != custom {
		t.Fatalf("late background lookup overwrote custom icon: %+v, %v", current, err)
	}
}
