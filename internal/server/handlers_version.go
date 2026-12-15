package server

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"github.com/morezhou/hearth/internal/cache"
	"github.com/morezhou/hearth/internal/widgets"
)

// Screens share one in-flight request. Expired snapshots must wait for a fresh result.
func newSnapshotCache[T any](ttl time.Duration) *cache.Cache[T] {
	c := cache.New[T](ttl)
	c.SetMaxStale(ttl)
	return c
}

func (s *Server) handleLatestVersion(w http.ResponseWriter, r *http.Request) {
	tag, _, err := s.latestRelease.Load(r.Context(), "latest", func(ctx context.Context) (string, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.github.com/repos/cailurus/Hearth/releases/latest", nil)
		if err != nil {
			return "", err
		}
		req.Header.Set("Accept", "application/vnd.github+json")
		resp, err := widgets.DefaultClient.Do(req)
		if err != nil {
			return "", err
		}
		defer resp.Body.Close()
		var release struct {
			Tag string `json:"tag_name"`
		}
		if resp.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&release) != nil || release.Tag == "" {
			return "", errors.New("release information unavailable")
		}
		return release.Tag, nil
	})
	if err != nil {
		writeError(w, http.StatusBadGateway, "release information unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"tag_name": tag})
}
