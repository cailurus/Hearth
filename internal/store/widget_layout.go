package store

import (
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"strings"
)

// One-based square cells, keyed by the number of columns in the container.
type WidgetPosition struct {
	Row int `json:"row"`
	Col int `json:"col"`
}

type WidgetPositions map[int]WidgetPosition

func (p *WidgetPositions) Scan(src any) error {
	if src == nil {
		*p = nil
		return nil
	}
	text, ok := src.(string)
	if !ok {
		return errors.New("invalid widget positions")
	}
	return json.Unmarshal([]byte(text), p)
}

func (p WidgetPositions) Value() (driver.Value, error) {
	if len(p) == 0 {
		return nil, nil
	}
	b, err := json.Marshal(p)
	return string(b), err
}

// v0.9.5 allowed widgets in app groups. Restore those cards after all
// residents so their previous sort orders cannot rearrange the system grid.
// The same transaction runs during startup, merge, replace and preview.
func recoverWidgets(tx *sql.Tx, systemID string) error {
	apps, err := listApps(tx)
	if err != nil {
		return err
	}
	var residents, returning []AppItem
	last := 0
	for _, a := range apps {
		home := a.GroupID != nil && *a.GroupID == systemID
		switch {
		case !isWidget(a.URL):
			if home {
				// Preserve ordinary links found in legacy mixed system groups.
				if _, err := tx.Exec(`UPDATE apps SET group_id=NULL WHERE id=?`, a.ID); err != nil {
					return err
				}
			}
		case home:
			residents = append(residents, a)
			last = max(last, a.SortOrder)
		default:
			returning = append(returning, a)
		}
	}
	if len(returning) == 0 {
		return nil
	}
	for _, cols := range []int{2, 4, 6} {
		reserveLayout(cols, residents, returning)
	}
	for i, a := range returning {
		if _, err := tx.Exec(`UPDATE apps SET group_id=?, sort_order=?, widget_positions=? WHERE id=?`, systemID, last+i+1, a.WidgetPositions, a.ID); err != nil {
			return err
		}
	}
	return nil
}

// Match CSS grid's row flow. Reserve explicit placements first, then the
// cells occupied by automatic residents. Only a returning card's conflicting
// anchor falls back to automatic placement, independently at each width.
func reserveLayout(cols int, residents, returning []AppItem) {
	occupied := make(map[WidgetPosition]bool)
	reserve := func(p WidgetPosition, width, height int) bool {
		if p.Col < 1 || p.Row < 1 || p.Col > cols-width+1 || p.Row > 1001-height {
			return false
		}
		var cells []WidgetPosition
		for row := p.Row; row < p.Row+height; row++ {
			for col := p.Col; col < p.Col+width; col++ {
				cell := WidgetPosition{Row: row, Col: col}
				if occupied[cell] {
					return false
				}
				cells = append(cells, cell)
			}
		}
		for _, cell := range cells {
			occupied[cell] = true
		}
		return true
	}
	var auto []AppItem
	for _, a := range residents {
		w, h := widgetSpan(a.URL, a.Description)
		if w > 0 && !reserve(a.WidgetPositions[cols], w, h) {
			auto = append(auto, a)
		}
	}
	cursor := 0
	for _, a := range auto {
		w, h := widgetSpan(a.URL, a.Description)
		for cursor < cols*1000 {
			cell := WidgetPosition{Row: cursor/cols + 1, Col: cursor%cols + 1}
			cursor++
			if reserve(cell, w, h) {
				break
			}
		}
	}
	for _, a := range returning {
		w, h := widgetSpan(a.URL, a.Description)
		if w > 0 && !reserve(a.WidgetPositions[cols], w, h) {
			delete(a.WidgetPositions, cols)
		}
	}
}

// Match the supported sizes and legacy fallbacks in web/src/widgets/layout.ts.
func widgetSpan(url string, description *string) (width, height int) {
	var config struct {
		Size string `json:"size"`
	}
	if description != nil {
		_ = json.Unmarshal([]byte(*description), &config)
	}
	if i := strings.IndexAny(url, "?#"); i >= 0 {
		url = url[:i]
	}
	switch url {
	case "widget:docker", "widget:notes":
		if config.Size != "wide" {
			return 1, 1
		}
	case "widget:rss":
		if config.Size == "large" || config.Size == "tall" {
			return 2, 2
		}
	case "widget:weather", "widget:timezones":
		return 2, 2
	case "widget:metrics", "widget:holidays", "widget:currency":
		if config.Size != "wide" {
			return 2, 2
		}
	default:
		return 0, 0
	}
	return 2, 1
}
