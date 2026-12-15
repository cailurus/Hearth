package metrics

import (
	"context"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestSharedSamples(t *testing.T) {
	for _, screens := range []int{1, 8} {
		var calls atomic.Int32
		collect := func(context.Context) (HostMetrics, error) {
			calls.Add(1)
			time.Sleep(200 * time.Millisecond)
			return HostMetrics{CollectedAt: time.Now().UnixMilli()}, nil
		}
		s := sampler{collect: collect}
		for _, read := range []func(context.Context) (HostMetrics, error){collect, s.get} {
			calls.Store(0)
			var wg sync.WaitGroup
			for range screens {
				wg.Go(func() {
					if m, err := read(t.Context()); err != nil || m.CollectedAt == 0 {
						t.Errorf("missing sample: %+v %v", m, err)
					}
				})
			}
			wg.Wait()
			t.Logf("%d screens: %d synthetic 200ms samples", screens, calls.Load())
		}
		if calls.Load() != 1 {
			t.Fatal("duplicate concurrent sampling")
		}
		time.Sleep(800 * time.Millisecond)
		if _, err := s.get(t.Context()); err != nil || calls.Load() != 2 {
			t.Fatal("sample never expired")
		}
	}
}
