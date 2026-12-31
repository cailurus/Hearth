package store

import (
	"database/sql"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
)

func (s *Store) ListApps() ([]AppItem, error) {
	return listApps(s.db)
}

func listApps(db queryer) ([]AppItem, error) {
	rows, err := db.Query(`SELECT id, group_id, name, description, url, icon_path, icon_source, sort_order, created_at, widget_positions FROM apps ORDER BY group_id ASC, sort_order ASC, created_at ASC, id ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]AppItem, 0)
	for rows.Next() {
		var a AppItem
		if err := rows.Scan(&a.ID, &a.GroupID, &a.Name, &a.Description, &a.URL, &a.IconPath, &a.IconSource, &a.SortOrder, &a.CreatedAt, &a.WidgetPositions); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

var ErrInvalidGroup = errors.New("invalid group for item")
var ErrLayoutChanged = errors.New("items changed, reload and try again")

func isWidget(url string) bool {
	return strings.HasPrefix(strings.ToLower(strings.TrimSpace(url)), "widget:")
}

func (s *Store) CreateApp(groupID *string, name string, description *string, url string, iconPath, iconSource *string) (AppItem, error) {
	if isRetiredWidgetURL(url) {
		return AppItem{}, ErrRetiredWidget
	}
	now := time.Now().Unix()
	id := uuid.NewString()

	tx, err := s.db.Begin()
	if err != nil {
		return AppItem{}, err
	}
	defer tx.Rollback()
	var kind string
	if groupID != nil {
		err := tx.QueryRow(`SELECT kind FROM groups WHERE id=?`, groupID).Scan(&kind)
		if errors.Is(err, sql.ErrNoRows) || strings.HasPrefix(*groupID, "docker:") {
			return AppItem{}, ErrInvalidGroup
		}
		if err != nil {
			return AppItem{}, err
		}
	}
	if (kind == "system") != isWidget(url) {
		return AppItem{}, ErrInvalidGroup
	}
	var nextOrder int
	if err := tx.QueryRow(`SELECT COALESCE(MAX(sort_order), 0) + 1 FROM apps WHERE group_id IS ?`, groupID).Scan(&nextOrder); err != nil {
		return AppItem{}, err
	}
	_, err = tx.Exec(`INSERT INTO apps (id, group_id, name, description, url, icon_path, icon_source, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, groupID, name, description, url, iconPath, iconSource, nextOrder, now,
	)
	if err != nil {
		return AppItem{}, err
	}
	if err := tx.Commit(); err != nil {
		return AppItem{}, err
	}
	return AppItem{ID: id, GroupID: groupID, Name: name, Description: description, URL: url, IconPath: iconPath, IconSource: iconSource, SortOrder: nextOrder, CreatedAt: now}, nil
}

func (s *Store) UpdateApp(id string, groupID *string, name string, description *string, url string, iconPath, iconSource *string) error {
	if isRetiredWidgetURL(url) {
		return ErrRetiredWidget
	}
	// Editing content must never undo a concurrent move or change the item type.
	res, err := s.db.Exec(`UPDATE apps SET name=?, description=?, url=?, icon_path=?, icon_source=?
		WHERE id=? AND group_id IS ? AND EXISTS (
			SELECT 1 FROM groups WHERE id=apps.group_id AND kind='system'
		) = ?`, name, description, url, iconPath, iconSource, id, groupID, isWidget(url))
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		if _, found, err := s.AppByID(id); err != nil || !found {
			return sql.ErrNoRows
		}
		return ErrLayoutChanged
	}
	return nil
}

func (s *Store) DeleteApp(id string) error {
	_, err := s.db.Exec(`DELETE FROM apps WHERE id = ?`, id)
	return err
}

func (s *Store) ReorderApps(groupID *string, ids []string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if groupID != nil {
		var kind string
		err := tx.QueryRow(`SELECT kind FROM groups WHERE id=?`, groupID).Scan(&kind)
		if errors.Is(err, sql.ErrNoRows) || kind == "system" {
			return ErrInvalidGroup
		}
		if err != nil {
			return err
		}
	}
	stmt, err := tx.Prepare(`UPDATE apps SET sort_order = ? WHERE id = ? AND group_id IS ?`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for i, id := range ids {
		if _, err := stmt.Exec(i+1, id, groupID); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (s *Store) MoveGroupAppsToUngrouped(groupID string) error {
	_, err := s.db.Exec(`UPDATE apps SET group_id = NULL WHERE group_id = ? AND group_id IN (SELECT id FROM groups WHERE kind != 'system')`, groupID)
	return err
}

func (s *Store) DeleteAppsByGroupID(groupID string) error {
	_, err := s.db.Exec(`DELETE FROM apps WHERE group_id = ?`, groupID)
	return err
}

func (s *Store) AppByID(id string) (AppItem, bool, error) {
	var a AppItem
	err := s.db.QueryRow(`SELECT id, group_id, name, description, url, icon_path, icon_source, sort_order, created_at, widget_positions FROM apps WHERE id = ?`, id).
		Scan(&a.ID, &a.GroupID, &a.Name, &a.Description, &a.URL, &a.IconPath, &a.IconSource, &a.SortOrder, &a.CreatedAt, &a.WidgetPositions)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return AppItem{}, false, nil
		}
		return AppItem{}, false, err
	}
	return a, true, nil
}
