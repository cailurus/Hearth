package store

import "database/sql"

// The seed and cross-instance restore must agree on the exact initial values.
var DefaultWidgetDescriptions = map[string]string{
	"widget:weather":   `{"followDefault":true}`,
	"widget:timezones": `{"clocks":[{"city":"Tokyo, Tokyo, Japan","timezone":"Asia/Tokyo"},{"city":"Paris, Île-de-France, France","timezone":"Europe/Paris"},{"city":"New York, NY, United States","timezone":"America/New_York"},{"city":"London, England, United Kingdom","timezone":"Europe/London"}]}`,
	"widget:metrics":   `{"refreshSec":5,"showCpu":true,"showDisk":true,"showMem":true,"showNet":true}`,
}

// The seed was serialized by Go in sorted key order. The editor writes
// refreshSec last, so even a user who selected 1s again keeps that choice.
func migrateWidgetDefaults(tx *sql.Tx) error {
	if _, err := tx.Exec(`UPDATE apps SET description=? WHERE name='System Status' AND url='widget:metrics'
        AND description='{"refreshSec":1,"showCpu":true,"showDisk":true,"showMem":true,"showNet":true}'
        AND icon_path IS NULL AND icon_source IS NULL
        AND EXISTS (SELECT 1 FROM kv WHERE key='seed.system_widgets.v1' AND value='1')
        AND EXISTS (SELECT 1 FROM apps AS sibling WHERE sibling.group_id=apps.group_id
            AND sibling.url IN ('widget:weather','widget:timezones')
            AND sibling.created_at BETWEEN apps.created_at-1 AND apps.created_at)`, DefaultWidgetDescriptions["widget:metrics"]); err != nil {
		return err
	}
	// Edited RSS cards include a size or custom feed list. Only migrate the
	// exact add-dialog preset from older releases, including in backups.
	_, err := tx.Exec(`UPDATE apps SET description=CASE
        WHEN EXISTS (SELECT 1 FROM kv WHERE key='settings.language' AND value='en')
        THEN '{"feeds":["https://hnrss.org/frontpage"]}'
        ELSE '{"feeds":["https://sspai.com/feed","https://hnrss.org/frontpage"]}' END
        WHERE url='widget:rss' AND description='{"feeds":["https://hnrss.org/frontpage","https://github.blog/feed/"]}'`)
	return err
}
