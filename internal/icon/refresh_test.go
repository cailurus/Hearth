package icon

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestImmediateRefreshURL(t *testing.T) {
	const page = "https://example.org/app/start"
	doc := `<head><base href="../assets/"><meta content=" 0 ; Url = 'view?x=1&amp;y=2#top' " HTTP-EQUIV="Refresh"></head>`
	if got := parseHTMLIcons(page, []byte(doc)).refreshURL; got != "https://example.org/assets/view?x=1&y=2" {
		t.Fatalf("refresh URL = %q", got)
	}
	for _, content := range []string{
		"0", "0;url=", "1;url=next", "0;url='unterminated", "0;url=bad%escape",
		"0;url=javascript:void(0)", "0;url=data:text/html,hello", "0;url=https://user@example.org/",
	} {
		if got := immediateRefreshURL(page, content); got != "" {
			t.Errorf("accepted %q as %q", content, got)
		}
	}
}

func TestMetaRefreshBoundaries(t *testing.T) {
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Error("unexpected cross-origin request")
		http.NotFound(w, r)
	}))
	defer other.Close()

	for _, tc := range []struct {
		name  string
		next  string
		pages int32
	}{
		{"fragment loop", "#again", 1},
		{"two-page loop", "/loop", 2},
		{"hop limit", "/chain/one", 3},
		{"off origin", other.URL, 1},
		{"off-origin redirect", "/redirect", 2},
		{"HTTP redirect loop", "/bounce", 4},
		{"off-origin image and manifest", "/assets", 2},
		{"invalid image", "/invalid", 2},
		{"no icon", "/empty", 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var pages atomic.Int32
			site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Content-Type", "text/html")
				switch r.URL.Path {
				case "/":
					fmt.Fprintf(w, `<meta http-equiv="refresh" content="0;url=%s">`, tc.next)
				case "/loop":
					fmt.Fprint(w, `<meta http-equiv="refresh" content="0;url=/#top">`)
				case "/chain/one":
					fmt.Fprint(w, `<meta http-equiv="refresh" content="0;url=/chain/one/more">`)
				case "/chain/one/more":
					fmt.Fprint(w, `<meta http-equiv="refresh" content="0;url=/redirect">`)
				case "/redirect":
					http.Redirect(w, r, other.URL, http.StatusFound)
				case "/bounce":
					http.Redirect(w, r, "/bounce", http.StatusFound)
				case "/assets":
					fmt.Fprintf(w, `<link rel="icon" href="%s"><link rel="icon" href="/image-redirect"><link rel="manifest" href="%s">`, other.URL, other.URL)
				case "/image-redirect":
					http.Redirect(w, r, other.URL, http.StatusFound)
					return
				case "/invalid":
					fmt.Fprint(w, `<link rel="icon" href="bad.svg">`)
				case "/bad.svg":
					fmt.Fprint(w, `<html><svg/></html>`)
					return
				case "/empty":
					fmt.Fprint(w, `<title>No icon</title>`)
				default:
					http.NotFound(w, r)
					return
				}
				pages.Add(1)
			}))
			defer site.Close()
			res, err := New(t.TempDir()).ResolveAndCache(t.Context(), site.URL+"/")
			if err != nil || res.IconPath != "" || pages.Load() != tc.pages {
				t.Fatalf("got %+v, %v, fetched %d pages, want %d", res, err, pages.Load(), tc.pages)
			}
		})
	}
}
