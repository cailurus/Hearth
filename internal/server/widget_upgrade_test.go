package server

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/morezhou/hearth/internal/docker"
	"github.com/morezhou/hearth/internal/store"
)

func TestWidgetPresetsOnUpgradeAndImport(t *testing.T) {
	for _, language := range []string{"zh", "en"} {
		s := newWeatherHandlerServer(t)
		if err := s.ensureDefaultSystemTools(); err != nil {
			t.Fatal(err)
		}
		if err := s.store.SetKV(kvLanguage, language); err != nil {
			t.Fatal(err)
		}
		if _, err := s.db.Exec(`UPDATE apps SET description=replace(description,'"refreshSec":5','"refreshSec":1') WHERE url='widget:metrics'`); err != nil {
			t.Fatal(err)
		}
		rss := `{"feeds":["https://hnrss.org/frontpage","https://github.blog/feed/"]}`
		custom := `{"feeds":["https://github.blog/feed/"],"size":"tall"}`
		explicit := `{"showCpu":true,"showMem":true,"showDisk":true,"showNet":true,"refreshSec":1}`
		for _, row := range []struct{ name, url, desc string }{{"RSS", "widget:rss", rss}, {"Custom", "widget:rss", custom}, {"Manual", "widget:metrics", explicit}} {
			// Simulate ungrouped widgets written by a legacy version.
			if _, err := s.db.Exec(`INSERT INTO apps (id,name,description,url,created_at) VALUES (?,?,?,?,0)`, row.name, row.name, row.desc, row.url); err != nil {
				t.Fatal(err)
			}
		}
		backup := snapshot(t, s)
		for _, restore := range []bool{false, true, false} {
			if restore {
				if err := s.store.ImportAll(backup); err != nil {
					t.Fatal(err)
				}
			} else if err := s.store.Migrate(); err != nil {
				t.Fatal(err)
			}
			got := map[string]string{}
			for _, app := range snapshot(t, s).Apps {
				got[app.Name] = *app.Description
			}
			if len(got) != 6 || got["System Status"] != store.DefaultWidgetDescriptions["widget:metrics"] || got["Manual"] != explicit || got["Custom"] != custom || strings.Contains(got["RSS"], "github.blog") || strings.Contains(got["RSS"], "sspai.com") != (language == "zh") {
				t.Fatalf("%s: %+v", language, got)
			}
		}
	}
}

func TestLegacyUnsplashFallsBackToBundledImage(t *testing.T) {
	s := newWeatherHandlerServer(t)
	if err := s.store.SetKV(kvBackgroundProvider, "unsplash"); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	s.handleGetBackgroundImage(w, httptest.NewRequest(http.MethodGet, "/api/background/image", nil))
	if w.Code != 200 || w.Header().Get("Content-Type") != "image/jpeg" || !bytes.HasPrefix(w.Body.Bytes(), []byte{0xff, 0xd8}) {
		t.Fatal(w.Code, w.Header())
	}
	s.cfg.DataDir = t.TempDir()
	dir := filepath.Join(s.cfg.DataDir, "cache")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "background.jpg"), []byte("last image"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := s.store.SetBackgroundCache("bg:unsplash:", "background.jpg"); err != nil {
		t.Fatal(err)
	}
	w = httptest.NewRecorder()
	s.handleGetBackgroundImage(w, httptest.NewRequest(http.MethodGet, "/api/background/image", nil))
	if w.Body.String() != "last image" {
		t.Fatal("legacy image was ignored")
	}
}

func TestDockerSnapshotsAcrossDisplays(t *testing.T) {
	dir, err := os.MkdirTemp("/tmp", "hearth-display-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	path := filepath.Join(dir, "docker.sock")
	listener, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	var calls atomic.Int32
	daemon := http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if strings.HasSuffix(r.URL.Path, "/json") {
			fmt.Fprint(w, `[{"Id":"abc123456789","State":"running"},{"Id":"def123456789","State":"running"}]`)
			return
		}
		fmt.Fprint(w, `{"memory_stats":{"usage":1024,"limit":4096},"cpu_stats":{"system_cpu_usage":100}}`)
	})}
	go daemon.Serve(listener)
	defer daemon.Close()
	s := &Server{dockerClient: docker.New(path), dockerSnapshots: newSnapshotCache[docker.Response](2 * time.Second)}
	read := func() {
		w := httptest.NewRecorder()
		s.handleGetDocker(w, httptest.NewRequest(http.MethodGet, "/api/widgets/docker", nil))
		var got docker.Response
		if json.Unmarshal(w.Body.Bytes(), &got) != nil || got.TotalMemUsed != 2048 {
			t.Error(w.Body.String())
		}
	}
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(read)
	}
	wg.Wait()
	if calls.Load() != 3 {
		t.Fatalf("8 screens, 2 containers: %d daemon requests", calls.Load())
	}
	s.dockerGeneration.Add(1)
	read()
	if calls.Load() != 6 {
		t.Fatal("container action did not invalidate the snapshot")
	}
}
