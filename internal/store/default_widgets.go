package store

// The seed and cross-instance restore must agree on the exact initial values.
var DefaultWidgetDescriptions = map[string]string{
	"widget:weather":   `{"followDefault":true}`,
	"widget:timezones": `{"clocks":[{"city":"Tokyo, Tokyo, Japan","timezone":"Asia/Tokyo"},{"city":"Paris, Île-de-France, France","timezone":"Europe/Paris"},{"city":"New York, NY, United States","timezone":"America/New_York"},{"city":"London, England, United Kingdom","timezone":"Europe/London"}]}`,
	"widget:metrics":   `{"refreshSec":1,"showCpu":true,"showDisk":true,"showMem":true,"showNet":true}`,
}
