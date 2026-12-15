package widgets

import (
	"context"
	"errors"
	"net/http"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func financialWithin200ms[T any](t *testing.T, fetch func() (T, error)) (T, error) {
	t.Helper()
	type result struct {
		value T
		err   error
	}
	done := make(chan result, 1)
	start := time.Now()
	go func() {
		value, err := fetch()
		done <- result{value, err}
	}()
	select {
	case result := <-done:
		if elapsed := time.Since(start); elapsed >= 200*time.Millisecond {
			t.Fatalf("financial response took %s", elapsed)
		}
		return result.value, result.err
	case <-time.After(200 * time.Millisecond):
		t.Fatal("useful financial data waited for a slow sibling")
		var zero T
		return zero, context.DeadlineExceeded
	}
}

func TestCurrencyCachedPairDoesNotWaitForColdSibling(t *testing.T) {
	release := make(chan struct{})
	var once sync.Once
	var calls atomic.Int32
	resetFinancialTestState(t, func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		if deadline, ok := r.Context().Deadline(); !ok || time.Until(deadline) > 12*time.Second {
			t.Error("financial provider load is not bounded to 12 seconds")
		}
		if r.URL.Path == "/v1/latest" {
			<-release
		}
		if err := r.Context().Err(); err != nil {
			t.Errorf("partial response canceled its shared provider load: %v", err)
			return nil, err
		}
		return financialResponse(200, frankfurterFixture(r)), nil
	})
	t.Cleanup(func() {
		once.Do(func() { close(release) })
		finishFinancialTestLoads(currencyTTLCache, "USD-CNY", "EUR-CNY")
	})
	currencyTTLCache.Set("USD-CNY", CurrencyPair{
		From: "USD", To: "CNY", Rate: 7, Series: []float64{6.9, 7}, Date: "2026-09-07", FetchedAt: 123,
	})
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	first, err := financialWithin200ms(t, func() (CurrencyResponse, error) {
		return FetchCurrencyRates(ctx, []string{"USD-CNY", "EUR-CNY"})
	})
	if err != nil || !first.Refreshing || first.Warning != "" || first.FetchedAt != 123 ||
		first.Items[0].Rate != 7 || first.Items[0].Pending || !first.Items[1].Pending || first.Items[1].Error != "" {
		t.Fatalf("incorrect warm/pending response: %#v, %v", first, err)
	}
	cancel()
	for range 2 {
		res, err := financialWithin200ms(t, func() (CurrencyResponse, error) {
			return FetchCurrencyRates(context.Background(), []string{"USD-CNY", "EUR-CNY"})
		})
		if err != nil || !res.Items[1].Pending {
			t.Fatalf("pending poll failed: %#v, %v", res, err)
		}
	}
	if calls.Load() != 1 {
		t.Fatalf("pending polls did not coalesce: calls=%d", calls.Load())
	}
	once.Do(func() { close(release) })
	_, _, err = currencyTTLCache.Load(context.Background(), "EUR-CNY", func(ctx context.Context) (CurrencyPair, error) {
		return fetchFrankfurterPair(ctx, "EUR", "CNY")
	})
	if err != nil {
		t.Fatal(err)
	}
	res, err := FetchCurrencyRates(context.Background(), []string{"USD-CNY", "EUR-CNY"})
	if err != nil || res.Refreshing || res.Items[1].Pending || res.Items[1].Rate != 7.1 || calls.Load() != 2 {
		t.Fatalf("background pair did not become available: %#v calls=%d, %v", res, calls.Load(), err)
	}
	if !first.Items[1].Pending || first.Items[1].Rate != 0 {
		t.Fatal("background completion mutated an already returned response")
	}
}

func TestCurrencyFastColdPairDoesNotWaitForSlowColdPair(t *testing.T) {
	release := make(chan struct{})
	var once sync.Once
	resetFinancialTestState(t, func(r *http.Request) (*http.Response, error) {
		if r.URL.Query().Get("from") == "EUR" {
			<-release
		}
		return financialResponse(200, frankfurterFixture(r)), nil
	})
	t.Cleanup(func() {
		once.Do(func() { close(release) })
		finishFinancialTestLoads(currencyTTLCache, "USD-CNY", "EUR-CNY")
	})
	res, err := financialWithin200ms(t, func() (CurrencyResponse, error) {
		return FetchCurrencyRates(context.Background(), []string{"USD-CNY", "EUR-CNY"})
	})
	if err != nil || !res.Refreshing || res.Items[0].Rate != 7.1 || !res.Items[1].Pending || res.Items[1].Error != "" {
		t.Fatalf("fast cold row was hidden: %#v, %v", res, err)
	}
}

func TestCurrencyForcedWarmDataRemainsPrompt(t *testing.T) {
	release := make(chan struct{})
	var once sync.Once
	var calls atomic.Int32
	resetFinancialTestState(t, func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		<-release
		return financialResponse(200, frankfurterFixture(r)), nil
	})
	t.Cleanup(func() {
		once.Do(func() { close(release) })
		finishFinancialTestLoads(currencyTTLCache, "USD-CNY")
	})
	currencyTTLCache.Set("USD-CNY", CurrencyPair{
		From: "USD", To: "CNY", Rate: 7, Series: []float64{6.9, 7}, Date: "2026-09-07", FetchedAt: 123,
	})
	res, err := financialWithin200ms(t, func() (CurrencyResponse, error) {
		return FetchCurrencyRates(context.Background(), []string{"USD-CNY"}, true)
	})
	if err != nil || res.Items[0].Rate != 7 || res.Items[0].Pending || !res.Refreshing || calls.Load() != 1 {
		t.Fatalf("force blocked or bypassed useful cached data: %#v, calls=%d, %v", res, calls.Load(), err)
	}
}

func TestCurrencyForceBypassesCacheFailureBackoff(t *testing.T) {
	var online atomic.Bool
	var calls atomic.Int32
	resetFinancialTestState(t, func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		if !online.Load() {
			return financialResponse(503, ""), nil
		}
		return financialResponse(200, frankfurterFixture(r)), nil
	})
	if _, err := FetchCurrencyRates(context.Background(), []string{"USD-CNY"}); err == nil {
		t.Fatal("cold failure became success")
	}
	online.Store(true)
	if _, err := FetchCurrencyRates(context.Background(), []string{"USD-CNY"}); err == nil || calls.Load() != 1 {
		t.Fatal("ordinary retry ignored cache backoff")
	}
	res, err := FetchCurrencyRates(context.Background(), []string{"USD-CNY"}, true)
	if err != nil || res.Items[0].Rate != 7.1 || res.Items[0].Pending || calls.Load() != 3 {
		t.Fatalf("forced refresh did not bypass failure backoff: %#v, calls=%d, %v", res, calls.Load(), err)
	}
}

func TestFinancialAllColdTimeoutsAreErrors(t *testing.T) {
	resetFinancialTestState(t, func(r *http.Request) (*http.Response, error) {
		<-r.Context().Done()
		return nil, r.Context().Err()
	})
	currencyTTLCache.SetLoadTimeout(30 * time.Millisecond)
	res, err := FetchCurrencyRates(context.Background(), []string{"USD-CNY", "EUR-CNY"})
	if err == nil || res.FetchedAt != 0 || res.Refreshing {
		t.Fatalf("all timed-out rows became pending success: %#v, %v", res, err)
	}
	for _, row := range res.Items {
		if row.Pending || row.Error == "" {
			t.Fatalf("completed failure mislabeled pending: %#v", row)
		}
	}
}

func TestFinancialPersistenceRejectsEmptyRoot(t *testing.T) {
	for _, root := range []string{"", " \t\n "} {
		if err := ConfigureFinancialPersistence(root); err == nil {
			t.Fatal("empty financial persistence directory was accepted")
		}
	}
}

func TestFinancialCanceledColdRequestDoesNotStartLoads(t *testing.T) {
	resetFinancialTestState(t, func(*http.Request) (*http.Response, error) {
		t.Error("already-canceled request started a new provider load")
		return nil, errors.New("unexpected provider request")
	})
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := FetchCurrencyRates(ctx, []string{"USD-CNY"}); err == nil {
		t.Fatal("canceled cold request became success")
	}
}
