package server

import (
	"github.com/morezhou/hearth/internal/store"
)

func (s *Server) ensureDefaultSystemTools() error {
	// Seed default system widgets on a fresh install.
	// Note: migrations may create the system group even when there are no apps,
	// so we key off "no apps" rather than "no groups".
	if v, ok, err := s.store.GetKV("seed.system_widgets.v1"); err != nil {
		return err
	} else if ok && v == "1" {
		return nil
	}

	as, err := s.store.ListApps()
	if err != nil {
		return err
	}
	if len(as) != 0 {
		return nil
	}

	gs, err := s.store.ListGroups()
	if err != nil {
		return err
	}
	var gid string
	for _, g := range gs {
		if g.Kind == "system" || g.Name == "系统组件" || g.Name == "System Tools" || g.Name == "System Widgets" {
			gid = g.ID
			break
		}
	}
	if gid == "" {
		g, err := s.store.CreateGroup("系统组件", "system")
		if err != nil {
			return err
		}
		gid = g.ID
	}

	for _, widget := range []struct{ url, name string }{
		{"widget:weather", "Weather"},
		{"widget:timezones", "World Clock"},
		{"widget:metrics", "System Status"},
	} {
		desc := store.DefaultWidgetDescriptions[widget.url]
		if _, err := s.store.CreateApp(&gid, widget.name, &desc, widget.url, nil, nil); err != nil {
			return err
		}
	}

	// Mark seeded so we don't recreate widgets if a user later deletes them.
	return s.store.SetKV("seed.system_widgets.v1", "1")
}
