package docker

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
)

func TestConcurrentAvailabilityAndStatsRecovery(t *testing.T) {
	dir, err := os.MkdirTemp("/tmp", "hearth-sock-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	path := filepath.Join(dir, "test.sock")
	listener, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	var healthy atomic.Bool
	server := http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/json") {
			fmt.Fprint(w, `[{"Id":"abc123456789","State":"running"}]`)
		} else if !healthy.Load() {
			w.WriteHeader(http.StatusServiceUnavailable)
		} else {
			fmt.Fprint(w, `{"memory_stats":{"usage":1024,"limit":4096},"cpu_stats":{"system_cpu_usage":100}}`)
		}
	})}
	go server.Serve(listener)
	defer server.Close()
	client := New(path)
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			result := client.Collect(context.Background())
			if len(result.Containers) != 1 || result.Containers[0].StatsAvailable || !result.StatsIncomplete {
				t.Errorf("failed stats presented as valid: %+v", result)
			}
		})
	}
	wg.Wait()
	healthy.Store(true)
	if got := client.Collect(context.Background()); got.StatsIncomplete || got.TotalMemUsed != 1024 {
		t.Fatalf("stats did not recover: %+v", got)
	}
}
