package store

import (
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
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

type WidgetLayout struct {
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
	seen := make(map[WidgetPosition]bool)
	for id, pos := range layout.Positions {
		if pos.Col < 1 || pos.Col > cols || pos.Row < 1 || pos.Row > 1000 || seen[pos] {
			return ErrInvalidLayout
		}
		seen[pos] = true
		var current WidgetPositions
		err := tx.QueryRow(`SELECT widget_positions FROM apps WHERE id=? AND group_id=? AND url GLOB 'widget:*'`, id, layout.GroupID).Scan(&current)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrInvalidLayout
		}
		if err != nil {
			return err
		}
		if current[cols] != layout.Previous[id] {
			return ErrLayoutChanged
		}
		if current[cols] == pos {
			continue
		}
		if current == nil {
			current = make(WidgetPositions)
		}
		current[cols] = pos
		if _, err := tx.Exec(`UPDATE apps SET widget_positions=? WHERE id=?`, current, id); err != nil {
			return err
		}
	}
	return tx.Commit()
}
