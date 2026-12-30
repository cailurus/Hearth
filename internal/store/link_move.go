package store

import (
	"database/sql"
	"errors"
	"slices"
	"strings"
)

// Index is the insertion slot after removing ID. The order seen at drag
// start is a precondition, never the list of rows the client may rewrite.
type LinkMove struct {
	ID     string   `json:"id"`
	From   string   `json:"from"`
	To     string   `json:"to"`
	Index  int      `json:"index"`
	Source []string `json:"source"`
	Target []string `json:"target"`
}

func linkOrder(tx *sql.Tx, group string, expected []string) ([]string, error) {
	var kind string
	err := tx.QueryRow(`SELECT kind FROM groups WHERE id=?`, group).Scan(&kind)
	if errors.Is(err, sql.ErrNoRows) || strings.HasPrefix(group, "docker:") || kind != "app" && kind != "" {
		return nil, ErrInvalidGroup
	}
	if err != nil {
		return nil, err
	}
	rows, err := tx.Query(`SELECT id,url FROM apps WHERE group_id=? ORDER BY sort_order,created_at,id`, group)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []string
	for rows.Next() {
		var id, url string
		if err := rows.Scan(&id, &url); err != nil {
			return nil, err
		}
		if isWidget(url) || strings.HasPrefix(id, "docker:") {
			return nil, ErrInvalidGroup
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if expected == nil || !slices.Equal(ids, expected) {
		return nil, ErrLayoutChanged
	}
	return ids, nil
}

func (s *Store) MoveLink(move LinkMove) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	source, err := linkOrder(tx, move.From, move.Source)
	if err != nil {
		return err
	}
	from := slices.Index(source, move.ID)
	if from < 0 {
		return ErrLayoutChanged
	}
	source = slices.Delete(source, from, from+1)
	target := source
	if move.To != move.From {
		target, err = linkOrder(tx, move.To, move.Target)
		if err != nil {
			return err
		}
	}
	if move.Index < 0 || move.Index > len(target) {
		return ErrInvalidGroup
	}
	target = slices.Insert(target, move.Index, move.ID)
	stmt, err := tx.Prepare(`UPDATE apps SET group_id=?, sort_order=? WHERE id=?`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	writeOrder := func(group string, ids []string) error {
		for i, id := range ids {
			if _, err := stmt.Exec(group, i+1, id); err != nil {
				return err
			}
		}
		return nil
	}
	if move.To != move.From {
		if err := writeOrder(move.From, source); err != nil {
			return err
		}
	}
	if err := writeOrder(move.To, target); err != nil {
		return err
	}
	return tx.Commit()
}
