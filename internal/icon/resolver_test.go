package icon

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRedirectedIconFallbacks(t *testing.T) {
	final := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/section/page":
			w.Header().Set("Content-Type", "text/html")
			fmt.Fprint(w, `<link rel="icon" href="data:image/svg+xml,%3Chtml/%3E">
				<link rel="shortcut icon" href="invalid.svg?rev=1"><link rel="manifest" href="site.json">`)
		case "/section/invalid.svg":
			fmt.Fprint(w, `<?xml version="1.0"?><error/>`)
		case "/section/site.json":
			http.Redirect(w, r, "/app/site.json", http.StatusFound)
		case "/app/site.json":
			fmt.Fprint(w, `{"icons":[{"src":"icon.svg"}]}`)
		case "/app/icon.svg":
			fmt.Fprint(w, `<svg id="manifest"/>`)
		case "/favicon.ico":
			fmt.Fprint(w, `<svg id="root"/>`)
		default:
			http.NotFound(w, r)
		}
	}))
	defer final.Close()
	start := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/favicon.ico" {
			t.Error("fallback used redirector origin")
		}
		http.Redirect(w, r, final.URL+r.URL.Path, http.StatusFound)
	}))
	defer start.Close()
	resolver := New(t.TempDir())
	for path, want := range map[string]string{"/section/page": "manifest", "/section/missing": "root"} {
		result, err := resolver.ResolveAndCache(t.Context(), start.URL+path)
		if err != nil {
			t.Fatal(err)
		}
		data, err := os.ReadFile(filepath.Join(resolver.IconsDir, result.IconPath))
		if err != nil || string(data) != fmt.Sprintf(`<svg id="%s"/>`, want) {
			t.Fatalf("%s: got %q, %v", path, data, err)
		}
	}
}

func TestTabIconOrder(t *testing.T) {
	for _, link := range []string{
		`<link rel="icon" href="../mark.svg?v=2#icon">`,
		`<link rel="shortcut ICON" href="../mark" type="image/svg+xml">`,
		`<link rel="icon" href="../mark" sizes="any">`,
	} {
		parsed := parseHTMLIcons("https://example.org/app/area/page", []byte(link+`
			<link rel="icon" href="small.png" sizes="32x32"><link rel="mask-icon" href="mask.svg">`))
		if len(parsed.favicons) != 2 || !strings.HasPrefix(parsed.favicons[0], "https://example.org/app/mark") {
			t.Errorf("%s: got %q", link, parsed.favicons)
		}
	}
}
