package widgets

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/morezhou/hearth/internal/cache"
)

type financialRoundTripper func(*http.Request) (*http.Response, error)

func (f financialRoundTripper) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func financialResponse(status int, body string) *http.Response {
	return &http.Response{
		StatusCode: status,
		Header:     make(http.Header),
		Body:       io.NopCloser(strings.NewReader(body)),
	}
}

// Financial tests never run in parallel: the production client/cache handles
// are shared globals, while requests within each test intentionally overlap.
func resetFinancialTestState(t *testing.T, transport financialRoundTripper) {
	t.Helper()
	oldClient := DefaultClient
	oldCurrency := currencyTTLCache
	DefaultClient = &http.Client{Transport: transport}
	currencyTTLCache = newCurrencyCache()
	t.Cleanup(func() {
		DefaultClient = oldClient
		currencyTTLCache = oldCurrency
	})
}

func finishFinancialTestLoads[T any](c *cache.Cache[T], keys ...string) {
	for _, key := range keys {
		_, _, _ = c.Load(context.Background(), key, func(context.Context) (T, error) {
			var zero T
			return zero, errors.New("test load finished")
		}, true)
	}
}
