package server

import (
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"syscall"
	"testing"
	"time"
)

func TestProbeConnections(t *testing.T) {
	var opened atomic.Int32
	target := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}))
	target.Config.ConnState = func(_ net.Conn, state http.ConnState) {
		if state == http.StateNew {
			opened.Add(1)
		}
	}
	target.Start()
	defer target.Close()
	for range 300 {
		if got := probeApp(t.Context(), target.URL); got.StatusCode != 204 || got.Status != "up" {
			t.Fatal(got)
		}
	}
	t.Logf("300 sequential probes opened %d TCP connections", opened.Load())
	if opened.Load() != 1 {
		t.Fatal("probe transport did not reuse its connection")
	}
}

func TestAppStatusSharesSamplesAndDistinguishesServerErrors(t *testing.T) {
	var calls atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if r.URL.Path == "/private" {
			w.WriteHeader(401)
			return
		}
		w.WriteHeader(500)
	}))
	defer target.Close()
	s := newWeatherHandlerServer(t)
	s.appProbes = newSnapshotCache[appStatus](5 * time.Second)
	ids := map[string]string{}
	for _, path := range []string{"/", "/", "/private"} {
		app, err := s.store.CreateApp(nil, "test", nil, target.URL+path, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		ids[app.ID] = path
	}
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			w := httptest.NewRecorder()
			s.handleGetAppsStatus(w, httptest.NewRequest(http.MethodGet, "/api/apps/status", nil))
			var got statusResponse
			if json.Unmarshal(w.Body.Bytes(), &got) != nil || len(got.Items) != 3 {
				t.Error(w.Body.String())
				return
			}
			seen := map[string]bool{}
			for _, item := range got.Items {
				seen[item.ID] = true
				if ids[item.ID] == "/private" {
					if item.Status != "up" || item.StatusCode != 401 {
						t.Error(item)
					}
				} else if item.Status != "error" || item.StatusCode != 500 {
					t.Error(item)
				}
			}
			if len(seen) != 3 {
				t.Errorf("lost app identities: %v", got)
			}
		})
	}
	wg.Wait()
	if calls.Load() != 2 {
		t.Fatalf("8 screens generated %d requests for 2 URLs", calls.Load())
	}
}

func TestLatestReleaseSharedAcrossScreens(t *testing.T) {
	var calls atomic.Int32
	mockHandlerWeatherHTTP(t, func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		if r.URL.Path != "/repos/cailurus/Hearth/releases/latest" {
			t.Error(r.URL)
		}
		return handlerWeatherResponse(`{"tag_name":"v1.2.3"}`)
	})
	s := &Server{latestRelease: newSnapshotCache[string](24 * time.Hour)}
	for range 8 {
		w := httptest.NewRecorder()
		s.handleLatestVersion(w, httptest.NewRequest(http.MethodGet, "/api/version/latest", nil))
		var got map[string]string
		if json.Unmarshal(w.Body.Bytes(), &got) != nil || got["tag_name"] != "v1.2.3" {
			t.Fatal(w.Body.String())
		}
	}
	if calls.Load() != 1 {
		t.Fatal(calls.Load())
	}
}

// TestClassifyProbeError covers the rule-of-thumb mapping from probe failure
// to status: server-side "I can't see it" → unknown (gray), upstream
// "rejected my request" → down (red).
func TestClassifyProbeError(t *testing.T) {
	cases := []struct {
		name string
		err  error
		want string
	}{
		{"nil → up", nil, "up"},
		{"host unreachable → unknown", syscall.EHOSTUNREACH, "unknown"},
		{"network unreachable → unknown", syscall.ENETUNREACH, "unknown"},
		{"wrapped EHOSTUNREACH → unknown",
			&net.OpError{Op: "dial", Err: syscall.EHOSTUNREACH}, "unknown"},
		{"DNS error → unknown", &net.DNSError{Err: "no such host"}, "unknown"},
		{"connection refused → down", syscall.ECONNREFUSED, "down"},
		{"generic error → down", errors.New("boom"), "down"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := classifyProbeError(c.err)
			if got != c.want {
				t.Errorf("classifyProbeError(%v): want %q, got %q", c.err, c.want, got)
			}
		})
	}
}
