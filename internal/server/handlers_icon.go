package server

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"

	"github.com/morezhou/hearth/internal/icon"
)

type resolveIconRequest struct {
	URL     string `json:"url"`
	Refresh bool   `json:"refresh,omitempty"` // Force refresh, bypass cache
	AppID   string `json:"appId,omitempty"`   // Background fill only, never an editor preview.
}

type resolveIconResponse struct {
	Title      string `json:"title"`
	IconURL    string `json:"iconUrl"`
	IconPath   string `json:"iconPath"`
	IconSource string `json:"iconSource"`
}

func (s *Server) handleResolveIcon(w http.ResponseWriter, r *http.Request) {
	var req resolveIconRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if req.URL == "" {
		writeError(w, http.StatusBadRequest, "url required")
		return
	}

	res := s.resolveIcon(r.Context(), req.URL, req.Refresh)
	if !req.Refresh && req.AppID != "" && res.IconPath != "" {
		if err := s.store.FillMissingAppIcon(req.AppID, req.URL, res.IconPath, res.IconSource); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to save icon")
			return
		}
	}

	writeJSON(w, http.StatusOK, resolveIconResponse{
		Title:      res.Title,
		IconURL:    iconURLFromPath(res.IconPath),
		IconPath:   res.IconPath,
		IconSource: res.IconSource,
	})
}

func (s *Server) resolveIcon(ctx context.Context, pageURL string, refresh bool) icon.Result {
	cacheKey := sha256Hex(pageURL)
	if !refresh {
		if e, ok, err := s.store.GetIconCache(cacheKey); err == nil && ok {
			full := filepath.Join(s.cfg.DataDir, "icons", e.IconPath)
			if info, err := os.Stat(full); err == nil && info.Mode().IsRegular() && info.Size() > 0 {
				return icon.Result{IconPath: e.IconPath, IconSource: e.IconSource}
			}
		}
	}

	// Bypass the old entry without deleting it. A failed refresh must leave
	// the last good icon available to ordinary lookups.
	resolver := *s.iconResolver
	resolver.Refresh = refresh
	res, err := resolver.ResolveAndCache(ctx, pageURL)
	if err == nil && res.IconPath != "" {
		_ = s.store.SetIconCache(cacheKey, res.IconPath, res.IconSource)
	}
	return res
}

func iconURLFromPath(p string) string {
	if p == "" {
		return ""
	}
	return "/assets/icons/" + p
}

func sha256Hex(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}
