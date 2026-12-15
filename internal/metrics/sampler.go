package metrics

import (
	"context"
	"sync"
	"time"
)

type sample struct {
	ready chan struct{}
	value HostMetrics
	err   error
	until time.Time
}

type sampler struct {
	mu      sync.Mutex
	current *sample
	collect func(context.Context) (HostMetrics, error)
}

var host = sampler{collect: collectHost}

// Collect shares one in-flight sample across displays and history collection.
// A departing display can stop waiting without interrupting other readers.
func Collect(ctx context.Context) (HostMetrics, error) {
	return host.get(ctx)
}

func (s *sampler) get(ctx context.Context) (HostMetrics, error) {
	s.mu.Lock()
	entry := s.current
	if entry == nil || (!entry.until.IsZero() && time.Now().After(entry.until)) {
		entry = &sample{ready: make(chan struct{})}
		s.current = entry
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
			defer cancel()
			entry.value, entry.err = s.collect(ctx)
			s.mu.Lock()
			entry.until = time.Now().Add(750 * time.Millisecond)
			close(entry.ready)
			s.mu.Unlock()
		}()
	}
	s.mu.Unlock()
	select {
	case <-ctx.Done():
		return HostMetrics{}, ctx.Err()
	case <-entry.ready:
		return entry.value, entry.err
	}
}
