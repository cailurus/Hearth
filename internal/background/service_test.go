package background

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func TestCacheIsolationAndConcurrentRefresh(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "image/jpeg")
		_, _ = w.Write(bytes.Repeat([]byte(r.URL.Path), 2048))
	}))
	defer server.Close()
	dir := t.TempDir()
	svc, err := New(Config{CacheDir: dir})
	if err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	for _, key := range []string{"picsum", "bing_daily", "unsplash:sea", "unsplash:sky"} {
		for range 8 {
			wg.Go(func() {
				res, err := svc.FetchToFile(t.Context(), key, server.URL+"/"+key)
				if err != nil {
					t.Error(err)
					return
				}
				data, err := os.ReadFile(filepath.Join(dir, res.FileName))
				if err != nil || string(data) != strings.Repeat("/"+key, 2048) {
					t.Errorf("crossed or incomplete background for %s", key)
				}
			})
		}
	}
	wg.Wait()
	if files, err := os.ReadDir(dir); err != nil || len(files) != 4 {
		t.Fatalf("unexpected cache files: %v %v", files, err)
	}
}
