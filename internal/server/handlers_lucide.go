package server

import (
	"encoding/json"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
)

// The production bundle and the Vite development server use the same lockfile.
var fetchLucideTags = sync.OnceValues(func() (map[string][]string, error) {
	body, err := os.ReadFile("web/dist/lucide/tags.json")
	if os.IsNotExist(err) {
		body, err = os.ReadFile("web/node_modules/lucide-static/tags.json")
	}
	if err != nil {
		return nil, err
	}
	var tags map[string][]string
	err = json.Unmarshal(body, &tags)
	return tags, err
})

type lucideSearchResult struct {
	Name string   `json:"name"`
	Tags []string `json:"tags"`
}

// handleSearchLucideIcons handles GET /api/icons/lucide/search?q=xxx
func (s *Server) handleSearchLucideIcons(w http.ResponseWriter, r *http.Request) {
	query := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	limitStr := r.URL.Query().Get("limit")
	limit := 100
	if limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 500 {
			limit = l
		}
	}

	tags, err := fetchLucideTags()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to fetch icon data")
		return
	}

	results := make([]lucideSearchResult, 0)

	// If no query, return popular icons
	if query == "" {
		popularIcons := []string{
			"house", "settings", "user", "mail", "calendar", "clock", "search", "bell",
			"heart", "star", "bookmark", "folder", "file", "image", "camera", "video",
			"music", "play", "globe", "map", "map-pin", "phone", "monitor", "laptop",
			"shopping-cart", "credit-card", "dollar-sign", "trending-up", "chart-no-axes-column",
			"code", "terminal", "database", "server", "hard-drive", "cpu", "layers",
			"link", "external-link", "download", "upload", "share", "send", "inbox",
			"trash", "square-pen", "copy", "check", "x", "plus", "minus", "lock", "key",
		}
		for _, name := range popularIcons {
			if iconTags, ok := tags[name]; ok {
				results = append(results, lucideSearchResult{Name: name, Tags: iconTags})
			}
			if len(results) >= limit {
				break
			}
		}
		writeJSON(w, http.StatusOK, results)
		return
	}

	// Search by icon name and tags
	for name, iconTags := range tags {
		// Check if name contains query
		if strings.Contains(name, query) {
			results = append(results, lucideSearchResult{Name: name, Tags: iconTags})
			continue
		}

		// Check if any tag contains query
		for _, tag := range iconTags {
			if strings.Contains(strings.ToLower(tag), query) {
				results = append(results, lucideSearchResult{Name: name, Tags: iconTags})
				break
			}
		}

	}

	// Prefer exact names, then name matches, then tag-only matches.
	rank := func(name string) int {
		if name == query {
			return 0
		}
		if strings.Contains(name, query) {
			return 1
		}
		return 2
	}
	sort.Slice(results, func(i, j int) bool {
		a, b := results[i].Name, results[j].Name
		if rank(a) != rank(b) {
			return rank(a) < rank(b)
		}
		return a < b
	})
	writeJSON(w, http.StatusOK, results[:min(len(results), limit)])
}

// handleListAllLucideIcons handles GET /api/icons/lucide/all - returns all icon names
func (s *Server) handleListAllLucideIcons(w http.ResponseWriter, r *http.Request) {
	tags, err := fetchLucideTags()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to fetch icon data")
		return
	}

	names := make([]string, 0, len(tags))
	for name := range tags {
		names = append(names, name)
	}
	sort.Strings(names)

	writeJSON(w, http.StatusOK, map[string]any{
		"icons": names,
		"count": len(names),
	})
}
