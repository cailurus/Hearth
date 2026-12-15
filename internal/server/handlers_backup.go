package server

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/morezhou/hearth/internal/store"
)

const maxBackupBytes = 64 << 20

func (s *Server) handleExport(w http.ResponseWriter, r *http.Request) {
	b, err := s.store.ExportJSON()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed")
		return
	}
	if len(b) > maxBackupBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "backup exceeds 64 MiB")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(b)
}

func (s *Server) handleImport(w http.ResponseWriter, r *http.Request) {
	mode := r.URL.Query().Get("mode")
	preview := r.URL.Query().Get("preview")
	if (mode != "" && mode != "merge" && mode != "replace") || (preview != "" && preview != "1") {
		writeError(w, http.StatusBadRequest, "invalid import mode or preview")
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBackupBytes))
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		writeError(w, http.StatusRequestEntityTooLarge, "backup exceeds 64 MiB")
		return
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid")
		return
	}
	var payload store.Export
	if json.Unmarshal(b, &payload) != nil {
		writeError(w, http.StatusBadRequest, "invalid backup JSON")
		return
	}
	counts, err := s.store.Restore(payload, mode == "replace", preview == "1")
	if errors.Is(err, store.ErrInvalidBackup) {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "restore failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "result": counts})
}
