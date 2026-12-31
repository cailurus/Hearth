package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"github.com/morezhou/hearth/internal/store"
)

func snapshot(t *testing.T, s *Server) store.Export {
	t.Helper()
	p, err := s.store.ExportAll()
	if err != nil {
		t.Fatal(err)
	}
	p.Exported = 0
	return p
}

func TestRestoreAcrossInstances(t *testing.T) {
	src, dst := newWeatherHandlerServer(t), newWeatherHandlerServer(t)
	for _, s := range []*Server{src, dst} {
		if err := s.ensureDefaultSystemTools(); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := dst.store.CreateNote("local", "keep on merge"); err != nil {
		t.Fatal(err)
	}
	if err := dst.saveWeatherSettings(WeatherSettings{City: "London", Lat: new(float64), Lon: new(float64)}); err != nil {
		t.Fatal(err)
	}
	backup := snapshot(t, src)
	backup.Version = 1
	backup.Settings[kvWeatherCity] = "Beijing"
	before := snapshot(t, dst)
	counts, err := dst.store.Restore(backup, true, true)
	if err != nil || counts.Notes != 0 || counts.Apps != 3 || !reflect.DeepEqual(before, snapshot(t, dst)) {
		t.Fatalf("preview changed data or returned wrong counts: %v %v", counts, err)
	}
	for _, replace := range []bool{false, false, true, true} {
		counts, err = dst.store.Restore(backup, replace, false)
		if err != nil || counts.Groups != 1 || counts.Apps != 3 || (counts.Notes == 0) != replace {
			t.Fatalf("restore replace=%v: %+v %v", replace, counts, err)
		}
		if w := dst.weatherSettings(); w.City != "Beijing" || w.Lat != nil || w.Lon != nil {
			t.Fatal(w)
		}
		if err := dst.store.Migrate(); err != nil {
			t.Fatal(err)
		}
		if err := dst.ensureDefaultSystemTools(); err != nil {
			t.Fatal(err)
		}
		got := snapshot(t, dst)
		if len(got.Groups) != 1 || len(got.Apps) != 3 || got.Groups[0].Kind != "system" {
			t.Fatal("unstable restore")
		}
	}
}

func TestImportValidationAndLargeRoundTrip(t *testing.T) {
	s := newWeatherHandlerServer(t)
	for _, body := range []string{"", `{}`, `null`, `{"version":2}`, `{"version":3,"groups":[],"apps":[],"settings":{}}`, `{"version":1,"groups":[],"apps":[{}],"settings":{}}`} {
		w := httptest.NewRecorder()
		s.handleImport(w, httptest.NewRequest(http.MethodPost, "/api/import?mode=replace", strings.NewReader(body)))
		if w.Code != 400 {
			t.Fatalf("accepted %q", body)
		}
	}
	for range 6 {
		if _, err := s.store.CreateNote("note", strings.Repeat("x", 900000)); err != nil {
			t.Fatal(err)
		}
	}
	export := httptest.NewRecorder()
	s.handleExport(export, httptest.NewRequest(http.MethodGet, "/api/export", nil))
	if export.Code != 200 || export.Body.Len() < 5<<20 {
		t.Fatalf("bad fixture: %d", export.Body.Len())
	}
	w := httptest.NewRecorder()
	s.handleImport(w, httptest.NewRequest(http.MethodPost, "/api/import?mode=replace", bytes.NewReader(export.Body.Bytes())))
	if w.Code != 200 || len(snapshot(t, s).Notes) != 6 {
		t.Fatal(w.Body.String())
	}
}

func TestMergeKeepsAdditionalCardsAndExplicitCity(t *testing.T) {
	src, dst := newWeatherHandlerServer(t), newWeatherHandlerServer(t)
	for _, s := range []*Server{src, dst} {
		if err := s.ensureDefaultSystemTools(); err != nil {
			t.Fatal(err)
		}
		gid := snapshot(t, s).Groups[0].ID
		desc := store.DefaultWidgetDescriptions["widget:metrics"]
		if _, err := s.store.CreateApp(&gid, "System Status", &desc, "widget:metrics", nil, nil); err != nil {
			t.Fatal(err)
		}
	}
	backup := snapshot(t, src)
	manual := `{"city":"Shanghai, Shanghai, China","followDefault":false}`
	for i, app := range backup.Apps {
		if app.URL == "widget:weather" {
			backup.Apps[i].Description = &manual
		}
	}
	for range 2 {
		counts, err := dst.store.Restore(backup, false, false)
		if err != nil || counts.Apps != 5 {
			t.Fatalf("lost an additional card: %+v %v", counts, err)
		}
		if err := dst.store.Migrate(); err != nil {
			t.Fatal(err)
		}
		for _, app := range snapshot(t, dst).Apps {
			if app.URL == "widget:weather" && (app.Description == nil || *app.Description != manual) {
				t.Fatal("overrode a manual city")
			}
		}
	}
}

func TestAtomicDashboardWrites(t *testing.T) {
	for _, event := range []string{"DELETE ON apps", "DELETE ON groups", "INSERT ON kv WHEN NEW.key='settings.language'", "INSERT ON notes"} {
		t.Run(event, func(t *testing.T) {
			s := newWeatherHandlerServer(t)
			if err := s.ensureDefaultSystemTools(); err != nil {
				t.Fatal(err)
			}
			if _, err := s.store.CreateNote("fixture", "value"); err != nil {
				t.Fatal(err)
			}
			// Exercise rollback on a deletable group. The system group is protected.
			group, err := s.store.CreateGroup("Links", "app")
			if err != nil {
				t.Fatal(err)
			}
			if _, err := s.store.CreateApp(&group.ID, "Example", nil, "https://example.org", nil, nil); err != nil {
				t.Fatal(err)
			}
			before := snapshot(t, s)
			if _, err := s.db.Exec(`CREATE TRIGGER fault BEFORE ` + event + ` BEGIN SELECT RAISE(ABORT, 'injected'); END`); err != nil {
				t.Fatal(err)
			}
			switch {
			case strings.HasPrefix(event, "DELETE"):
				err = s.store.DeleteGroup(group.ID)
			case strings.Contains(event, "kv"):
				err = s.saveSettings(Settings{SiteTitle: "new", Weather: WeatherSettings{City: "new"}})
			default:
				_, err = s.store.Restore(before, true, false)
			}
			if err == nil || !reflect.DeepEqual(before, snapshot(t, s)) {
				t.Fatalf("partial write or hidden failure: %v", err)
			}
		})
	}
}

func TestSettingsZeroAndFalse(t *testing.T) {
	s := newWeatherHandlerServer(t)
	for _, body := range []string{`{"background":{"blur":25},"time":{"showSolarTerm":true}}`, `{"background":{"blur":0},"time":{"showSolarTerm":false}}`, `{"time":{"enabled":true}}`} {
		w := httptest.NewRecorder()
		s.handlePutSettings(w, httptest.NewRequest(http.MethodPut, "/api/settings", strings.NewReader(body)))
		if w.Code != 200 {
			t.Fatal(w.Body.String())
		}
	}
	w := httptest.NewRecorder()
	s.handleGetSettings(w, httptest.NewRequest(http.MethodGet, "/api/settings", nil))
	var st Settings
	if json.Unmarshal(w.Body.Bytes(), &st) != nil || st.Background.Blur == nil || *st.Background.Blur != 0 || st.Time.ShowSolarTerm == nil || *st.Time.ShowSolarTerm {
		t.Fatal(w.Body.String())
	}
}
