package server

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/morezhou/hearth/internal/widgets"
)

func splitCSVish(s string) []string {
	parts := strings.FieldsFunc(s, func(r rune) bool {
		switch r {
		case ',', ';', ' ', '\n', '\t':
			return true
		default:
			return false
		}
	})
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		out = append(out, p)
	}
	return out
}

func (s *Server) handleGetHolidays(w http.ResponseWriter, r *http.Request) {
	raw := strings.TrimSpace(r.URL.Query().Get("countries"))
	if raw == "" {
		raw = strings.TrimSpace(r.URL.Query().Get("c"))
	}
	if raw == "" {
		writeError(w, http.StatusBadRequest, "countries required")
		return
	}

	countries := splitCSVish(raw)
	zone := r.URL.Query().Get("timezone")
	if zone == "" {
		zone = s.getStringSetting(kvTimeTimezone, "Asia/Shanghai")
	}
	loc, err := time.LoadLocation(normalizeIanaTimezone(zone))
	if err != nil {
		loc = time.UTC
	}
	res, err := widgets.UpcomingPublicHolidays(r.Context(), countries, time.Now().In(loc), 5)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleListHolidayCountries(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("query"))
	if q == "" {
		q = strings.TrimSpace(r.URL.Query().Get("q"))
	}
	limit := 30
	if raw := strings.TrimSpace(r.URL.Query().Get("limit")); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil {
			if n > 0 && n <= 200 {
				limit = n
			}
		}
	}

	list, err := widgets.ListHolidayCountries(r.Context())
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"results": []any{}})
		return
	}

	qUp := strings.ToUpper(strings.TrimSpace(q))
	results := make([]widgets.HolidayCountry, 0, limit)
	for _, c := range list {
		if qUp != "" {
			if !strings.Contains(strings.ToUpper(c.Code), qUp) && !strings.Contains(strings.ToUpper(c.Name), qUp) {
				continue
			}
		}
		results = append(results, c)
		if len(results) >= limit {
			break
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"results": results})
}
