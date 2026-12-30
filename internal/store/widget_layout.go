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

// SourcePositions pins the widgets left behind, even on the first drag.
type WidgetMove struct {
	ID              string                    `json:"id"`
	FromGroupID     string                    `json:"fromGroupId"`
	SourcePositions map[string]WidgetPosition `json:"sourcePositions"`
}

type WidgetLayout struct {
	Move      *WidgetMove               `json:"move,omitempty"`
	GroupID   string                    `json:"groupId"`
	Columns   int                       `json:"columns"`
	Positions map[string]WidgetPosition `json:"positions"`
	Previous  map[string]WidgetPosition `json:"previous"`
}

var ErrInvalidLayout = errors.New("invalid widget layout")
var ErrLayoutChanged = errors.New("widget layout changed")

// Pin all auto-placed siblings on the first drag. Compare the edited width
// only, so simultaneous tablet and desktop edits can coexist.
func (s *Store) SaveWidgetLayout(layout WidgetLayout) error {
	cols := layout.Columns
	if (cols != 2 && cols != 4 && cols != 6) || len(layout.Positions) == 0 {
		return ErrInvalidLayout
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if move := layout.Move; move != nil {
		if _, ok := layout.Positions[move.ID]; !ok || move.FromGroupID == layout.GroupID {
			return ErrInvalidLayout
		}
		// Check both groups and the old owner in the same transaction as the
		// placement. A retried or stale move must never pick up a different card.
		res, err := tx.Exec(`UPDATE apps SET group_id = ?
            WHERE id = ? AND group_id = ? AND url GLOB 'widget:*'
            AND (SELECT count(*) FROM groups WHERE id IN (?, ?) AND kind IN ('app', 'system', '')) = 2`,
			layout.GroupID, move.ID, move.FromGroupID, move.FromGroupID, layout.GroupID)
		if err != nil {
			return err
		}
		if n, err := res.RowsAffected(); err != nil || n != 1 {
			return ErrLayoutChanged
		}
		if err := layout.place(tx, move.FromGroupID, move.SourcePositions); err != nil {
			return err
		}
	}
	if err := layout.place(tx, layout.GroupID, layout.Positions); err != nil {
		return err
	}
	return tx.Commit()
}

func (layout WidgetLayout) place(tx *sql.Tx, groupID string, positions map[string]WidgetPosition) error {
	cols := layout.Columns
	rows, err := tx.Query(`SELECT id, url, description, widget_positions FROM apps WHERE group_id=? AND url GLOB 'widget:*'`, groupID)
	if err != nil {
		return err
	}
	defer rows.Close()
	seen := make(map[WidgetPosition]bool)
	updates := make(map[string]WidgetPositions)
	matched := 0
	for rows.Next() {
		var id, url string
		var description *string
		var current WidgetPositions
		if err := rows.Scan(&id, &url, &description, &current); err != nil {
			return err
		}
		width, height := widgetSpan(url, description)
		if width == 0 {
			continue // Unknown legacy widget URLs render as ordinary links.
		}
		pos, included := positions[id]
		if included {
			matched++
			if current[cols] != layout.Previous[id] {
				return ErrLayoutChanged
			}
		} else {
			// Cross-group requests must account for every card in both grids.
			// Older single-grid requests may omit unchanged siblings.
			if layout.Move != nil {
				return ErrLayoutChanged
			}
			if pos, included = current[cols]; !included {
				continue
			}
		}
		if pos.Col < 1 || pos.Col > cols || pos.Row < 1 || pos.Row > 1000 {
			return ErrInvalidLayout
		}
		for row := pos.Row; row < pos.Row+height; row++ {
			for col := pos.Col; col < pos.Col+width; col++ {
				cell := WidgetPosition{Row: row, Col: col}
				if col > cols || row > 1000 || seen[cell] {
					return ErrInvalidLayout
				}
				seen[cell] = true
			}
		}
		if layout.Move != nil && id == layout.Move.ID {
			// Other breakpoints belong to the old group. Auto-place this card
			// there until the user chooses a cell in its new group.
			current = nil
		}
		if current[cols] == pos {
			continue
		}
		if current == nil {
			current = make(WidgetPositions)
		}
		current[cols] = pos
		updates[id] = current
	}
	if err := rows.Err(); err != nil {
		return err
	}
	if matched != len(positions) {
		return ErrInvalidLayout
	}
	for id, positions := range updates {
		if _, err := tx.Exec(`UPDATE apps SET widget_positions=? WHERE id=?`, positions, id); err != nil {
			return err
		}
	}
	return nil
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
