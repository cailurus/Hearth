package server

import (
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"syscall"
	"testing"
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
	s := newWeatherHandlerServer(t)
	if _, err := s.store.CreateApp(nil, "test", nil, target.URL, nil, nil); err != nil {
		t.Fatal(err)
	}
	for range 300 {
		w := httptest.NewRecorder()
		s.handleGetAppsStatus(w, httptest.NewRequest(http.MethodGet, "/api/apps/status", nil))
		if w.Code != 200 {
			t.Fatal(w.Code)
		}
	}
	t.Logf("300 sequential probes opened %d TCP connections", opened.Load())
	if opened.Load() != 1 {
		t.Fatal("probe transport did not reuse its connection")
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
