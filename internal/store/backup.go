package store

import (
	"database/sql"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"
)

type Export struct {
	Version  int               `json:"version"`
	Exported int64             `json:"exportedAt"`
	Settings map[string]string `json:"settings"`
	Groups   []Group           `json:"groups"`
	Apps     []AppItem         `json:"apps"`
	Notes    []Note            `json:"notes"`
}

type queryer interface {
	Query(string, ...any) (*sql.Rows, error)
}

func (s *Store) ExportAll() (Export, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return Export{}, err
	}
	defer tx.Rollback()

	settings := map[string]string{}
	rows, err := tx.Query(`SELECT key, value FROM kv`)
	if err != nil {
		return Export{}, err
	}
	defer rows.Close()
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			return Export{}, err
		}
		settings[k] = v
	}
	if err := rows.Err(); err != nil {
		return Export{}, err
	}

	groups, err := listGroups(tx)
	if err != nil {
		return Export{}, err
	}
	apps, err := listApps(tx)
	if err != nil {
		return Export{}, err
	}

	notes, err := listNotes(tx)
	if err != nil {
		return Export{}, err
	}

	return Export{
		Version:  2,
		Exported: time.Now().Unix(),
		Settings: settings,
		Groups:   groups,
		Apps:     apps,
		Notes:    notes,
	}, nil
}

func (s *Store) ImportAll(payload Export) error {
	_, err := s.Restore(payload, false, false)
	return err
}

var ErrInvalidBackup = errors.New("invalid backup: expected a v1 or v2 export with settings, groups and apps")

type RestoreCounts struct {
	Groups int `json:"groups"`
	Apps   int `json:"apps"`
	Notes  int `json:"notes"`
}

func validateBackup(p Export) error {
	if (p.Version != 1 && p.Version != 2) || p.Settings == nil || p.Groups == nil || p.Apps == nil {
		return ErrInvalidBackup
	}
	groups := map[string]bool{}
	for _, g := range p.Groups {
		if strings.TrimSpace(g.ID) == "" || groups[g.ID] || strings.TrimSpace(g.Name) == "" ||
			!slices.Contains([]string{"", "app", "bookmark", "system"}, g.Kind) {
			return ErrInvalidBackup
		}
		groups[g.ID] = true
	}
	apps := map[string]bool{}
	for _, a := range p.Apps {
		if isRetiredWidgetURL(a.URL) {
			continue
		}
		if strings.TrimSpace(a.ID) == "" || apps[a.ID] || strings.TrimSpace(a.URL) == "" ||
			strings.TrimSpace(a.Name) == "" || (a.GroupID != nil && !groups[*a.GroupID]) {
			return ErrInvalidBackup
		}
		apps[a.ID] = true
	}
	notes := map[string]bool{}
	for _, n := range p.Notes {
		if strings.TrimSpace(n.ID) == "" || notes[n.ID] || n.Title == "" {
			return ErrInvalidBackup
		}
		notes[n.ID] = true
	}
	return nil
}

// Resolve foreign system IDs before upserting. Only coalesce untouched seed
// cards, since two independently configured cards of the same kind are valid.
func normalizeBackup(tx *sql.Tx, p *Export) error {
	if _, ok := p.Settings["settings.weather.city"]; ok {
		if p.Settings["settings.weather.lat"] == "" || p.Settings["settings.weather.lon"] == "" {
			if _, err := tx.Exec(`DELETE FROM kv WHERE key IN ('settings.weather.lat', 'settings.weather.lon')`); err != nil {
				return err
			}
		}
	}
	var systemID string
	err := tx.QueryRow(`SELECT id FROM groups WHERE kind='system' ORDER BY sort_order, created_at LIMIT 1`).Scan(&systemID)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	foreign := map[string]bool{}
	groups := make([]Group, 0, len(p.Groups))
	for _, g := range p.Groups {
		if g.Kind == "system" || (g.Kind == "" && (g.Name == "系统组件" || g.Name == "System Tools" || g.Name == "System Widgets")) {
			if systemID == "" {
				systemID = g.ID
			}
			if g.ID != systemID {
				foreign[g.ID] = true
				continue
			}
			g.Kind = "system"
		}
		if g.ID == systemID && g.Kind != "system" {
			return ErrInvalidBackup
		}
		groups = append(groups, g)
	}
	p.Groups = groups
	p.Apps = slices.Clone(p.Apps)
	matched := map[string]bool{}
	for i, a := range p.Apps {
		if a.GroupID == nil || !foreign[*a.GroupID] {
			continue
		}
		// Let recovery place foreign cards after existing residents and
		// check each saved breakpoint against the local layout.
		p.Apps[i].GroupID = nil
		if _, ok := DefaultWidgetDescriptions[a.URL]; !ok || matched[a.URL] {
			continue
		}
		// Only the first card of each kind can be a local seed. A user can
		// deliberately add another card with the exact same name and config.
		matched[a.URL] = true
		_, err := tx.Exec(`DELETE FROM apps WHERE id = (
			SELECT id FROM apps WHERE group_id=? AND url=? ORDER BY created_at, rowid LIMIT 1
		) AND name=? AND description=? AND icon_path IS NULL AND icon_source IS NULL AND widget_positions IS NULL
		AND NOT EXISTS (SELECT 1 FROM apps WHERE id=?) AND EXISTS (
			SELECT 1 FROM kv WHERE key='seed.system_widgets.v1' AND value='1'
		)`, systemID, a.URL, a.Name, DefaultWidgetDescriptions[a.URL], a.ID)
		if err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) Restore(payload Export, replace, preview bool) (RestoreCounts, error) {
	var counts RestoreCounts
	if err := validateBackup(payload); err != nil {
		return counts, err
	}
	tx, err := s.db.Begin()
	if err != nil {
		return counts, err
	}
	defer tx.Rollback()
	if replace {
		for _, stmt := range []string{`DELETE FROM apps`, `DELETE FROM groups`, `DELETE FROM notes`, `DELETE FROM kv`} {
			if _, err := tx.Exec(stmt); err != nil {
				return counts, err
			}
		}
	}
	if err := restoreRows(tx, payload); err != nil {
		return counts, err
	}
	if replace {
		// An intentionally empty dashboard must stay empty on restart.
		if _, err := tx.Exec(`INSERT OR REPLACE INTO kv (key,value) VALUES ('seed.system_widgets.v1','1')`); err != nil {
			return counts, err
		}
	}
	err = tx.QueryRow(`SELECT (SELECT count(*) FROM groups), (SELECT count(*) FROM apps), (SELECT count(*) FROM notes)`).Scan(&counts.Groups, &counts.Apps, &counts.Notes)
	if err != nil || preview {
		return counts, err
	}
	return counts, tx.Commit()
}

func restoreRows(tx *sql.Tx, payload Export) error {
	if err := removeRetiredWidgetApps(tx); err != nil {
		return err
	}
	if err := normalizeBackup(tx, &payload); err != nil {
		return err
	}
	// Settings
	for k, v := range payload.Settings {
		if _, err := tx.Exec(`INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, k, v); err != nil {
			return err
		}
	}

	// Groups
	for _, g := range payload.Groups {
		kind := g.Kind
		if kind == "" {
			kind = "app"
		}
		_, err := tx.Exec(`INSERT INTO groups (id, name, kind, sort_order, created_at) VALUES (?, ?, ?, ?, ?)
			ON CONFLICT(id) DO UPDATE SET name=excluded.name, kind=excluded.kind, sort_order=excluded.sort_order`, g.ID, g.Name, kind, g.SortOrder, g.CreatedAt)
		if err != nil {
			return err
		}
	}

	// Apps
	for _, a := range payload.Apps {
		if isRetiredWidgetURL(a.URL) {
			continue
		}
		_, err := tx.Exec(`INSERT INTO apps (id, group_id, name, description, url, icon_path, icon_source, sort_order, created_at, widget_positions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(id) DO UPDATE SET group_id=excluded.group_id, name=excluded.name, description=excluded.description, url=excluded.url, icon_path=excluded.icon_path, icon_source=excluded.icon_source, sort_order=excluded.sort_order, widget_positions=excluded.widget_positions`,
			a.ID, a.GroupID, a.Name, a.Description, a.URL, a.IconPath, a.IconSource, a.SortOrder, a.CreatedAt, a.WidgetPositions)
		if err != nil {
			return err
		}
	}

	// Notes
	for _, n := range payload.Notes {
		_, err := tx.Exec(`INSERT INTO notes (id, title, content, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
			ON CONFLICT(id) DO UPDATE SET title=excluded.title, content=excluded.content, sort_order=excluded.sort_order, updated_at=excluded.updated_at`,
			n.ID, n.Title, n.Content, n.SortOrder, n.CreatedAt, n.UpdatedAt)
		if err != nil {
			return err
		}
	}

	return ensureSystemGroup(tx)
}

func (s *Store) ExportJSON() ([]byte, error) {
	p, err := s.ExportAll()
	if err != nil {
		return nil, err
	}
	return json.MarshalIndent(p, "", "  ")
}

func (s *Store) ImportJSON(b []byte) error {
	var p Export
	if err := json.Unmarshal(b, &p); err != nil {
		return err
	}
	return s.ImportAll(p)
}
