//go:build darwin && cgo

package metrics

import (
	"strings"
	"testing"
)

func TestMacCPUCollection(t *testing.T) {
	// Exercise the platform collector itself, including lazy CPU initialization.
	m, err := collectHost(t.Context())
	if err != nil && strings.Contains(err.Error(), "cpu.") {
		t.Fatal(err)
	}
	if m.CPUCores < 1 || m.CPUPercent < 0 || m.CPUPercent > 100 {
		t.Fatalf("unexpected CPU sample: %d cores at %.1f%%", m.CPUCores, m.CPUPercent)
	}
}
