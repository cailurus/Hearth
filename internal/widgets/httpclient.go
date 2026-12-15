package widgets

import (
	"net/http"
	"time"
)

// DefaultClient is a shared HTTP client for all widget data fetching.
// Reuses connections across requests instead of creating a new client per call.
var DefaultClient = &http.Client{
	Timeout: 12 * time.Second,
	Transport: &http.Transport{
		MaxIdleConns:        20,
		MaxIdleConnsPerHost: 5,
		IdleConnTimeout:     90 * time.Second,
	},
}

// A slow feed may finish after the dashboard already returned partial data.
// Reuse the transport and leave the shorter deadlines for interactive widgets.
func fetchFeed(req *http.Request) (*http.Response, error) {
	client := *DefaultClient
	client.Timeout = feedLoadTimeout
	return client.Do(req)
}
