package icon

import (
	"errors"
	"net/http"
	"net/url"
	"strings"
)

const (
	maxMetaRefreshes         = 2
	maxRedirectsAfterRefresh = 2
)

// Only follow an explicit, immediate URL. Timed reloads and script navigation
// are outside the resolver's job.
func immediateRefreshURL(base, content string) string {
	delay, directive, ok := strings.Cut(content, ";")
	if !ok || strings.TrimSpace(delay) != "0" {
		return ""
	}
	key, target, ok := strings.Cut(directive, "=")
	if !ok || !strings.EqualFold(strings.TrimSpace(key), "url") {
		return ""
	}
	target = strings.TrimSpace(target)
	if len(target) >= 2 && (target[0] == '\'' || target[0] == '"') && target[len(target)-1] == target[0] {
		target = strings.TrimSpace(target[1 : len(target)-1])
	}
	if target == "" || strings.ContainsAny(target, `\"'`) {
		return ""
	}
	u, err := url.Parse(resolveURL(base, target))
	if err != nil || u.Host == "" || u.User != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return ""
	}
	u.Fragment, u.RawFragment = "", ""
	return u.String()
}

func sameOrigin(origin, target *url.URL) bool {
	return target.User == nil && target.Scheme == origin.Scheme && strings.EqualFold(target.Host, origin.Host)
}

// Restrict the extra page, its assets and their HTTP redirects. Clone clients
// per resolution so concurrent lookups retain their own redirect policy.
func (r Resolver) restrictToOrigin(origin *url.URL) *Resolver {
	r.refreshOrigin = origin
	restrict := func(client *http.Client) *http.Client {
		if client == nil {
			return nil
		}
		c := *client
		c.CheckRedirect = func(req *http.Request, via []*http.Request) error {
			if len(via) > maxRedirectsAfterRefresh || !sameOrigin(origin, req.URL) {
				return errors.New("disallowed redirect after meta refresh")
			}
			if client.CheckRedirect != nil {
				return client.CheckRedirect(req, via)
			}
			return nil
		}
		return &c
	}
	r.Client = restrict(r.Client)
	r.InsecureClient = restrict(r.InsecureClient)
	return &r
}
