package widgets

import (
	"fmt"
	"net/http"
	"slices"
	"testing"
	"time"

	"github.com/morezhou/hearth/internal/cache"
)

func TestChinaBreaksAndMakeupWorkdays(t *testing.T) {
	for _, tc := range []struct{ year, rest, work int }{{2026, 33, 6}, {2027, 29, 5}} {
		body, err := bundledChinaHolidays.ReadFile(fmt.Sprintf("data/holiday-cn/%d.json", tc.year))
		if err != nil {
			t.Fatal(err)
		}
		data, err := parseChinaHolidayYear(body, tc.year)
		if err != nil {
			t.Fatal(err)
		}
		events := calendarEvents("CN", data, time.Date(tc.year, 1, 1, 0, 0, 0, 0, time.UTC))
		var daysOff, workdays int
		for _, e := range events {
			daysOff += e.DaysOff
			workdays += len(e.Workdays)
		}
		if daysOff != tc.rest || workdays != tc.work {
			t.Fatalf("%d: got %d days off, %d makeup days", tc.year, daysOff, workdays)
		}
		if tc.year != 2027 {
			continue
		}
		for _, day := range []string{"2026-12-15", "2027-02-09", "2027-02-14"} {
			now, _ := time.Parse(time.DateOnly, day)
			events = calendarEvents("CN", data, now)
			idx := slices.IndexFunc(events, func(e HolidayItem) bool { return e.LocalName == "春节" })
			if idx < 0 {
				t.Fatalf("missing Spring Festival on %s", day)
			}
			got := events[idx]
			if day == "2027-02-14" {
				if !got.IsWorkday || got.Date != day || got.DaysUntil != 0 {
					t.Fatalf("missing workday: %+v", got)
				}
				continue
			}
			if got.StartDate != "2027-02-05" || got.EndDate != "2027-02-13" || got.DaysOff != 9 || !slices.Equal(got.Workdays, []string{"2027-01-31", "2027-02-14"}) {
				t.Fatalf("break lost dates: %+v", got)
			}
			if day == "2026-12-15" && got.DaysUntil != 52 || day == "2027-02-09" && got.DaysUntil != 0 {
				t.Fatalf("incorrect countdown: %+v", got)
			}
		}
	}
}

func TestNagerV4NationalHolidaysAndObservedDates(t *testing.T) {
	body := []byte(`[
        {"date":"2027-02-12","name":"Regional","countryCode":"US","nationalHoliday":false,"holidayTypes":["Public"]},
        {"date":"2027-06-19","name":"Juneteenth","countryCode":"US","nationalHoliday":true,"holidayTypes":["Public","Bank"]},
        {"date":"2027-07-04","name":"Independence Day","countryCode":"US","nationalHoliday":true,"holidayTypes":["Public"]},
        {"date":"2027-10-11","name":"Columbus Day","countryCode":"US","nationalHoliday":true,"holidayTypes":["Bank"]},
        {"date":"2027-12-25","name":"Christmas Day","countryCode":"US","nationalHoliday":true,"holidayTypes":["Public"]},
        {"date":"2028-01-01","name":"New Year","countryCode":"US","nationalHoliday":true,"holidayTypes":["Public"]}
    ]`)
	got, err := parseNagerYear(body, "US", 2027)
	if err != nil || len(got.Items) != 5 {
		t.Fatalf("bad national calendar: %+v, %v", got, err)
	}
	for i, want := range []string{"2027-06-18", "2027-07-05", "2027-10-11", "2027-12-24", "2027-12-31"} {
		if got.Items[i].Date != want {
			t.Errorf("observed date: %+v", got.Items[i])
		}
	}
	if got.Items[4].ActualDate != "2028-01-01" {
		t.Fatal(got.Items[4])
	}
	if _, err := parseNagerYear(body, "DE", 2027); err == nil {
		t.Fatal("country mismatch accepted")
	}
	old := holidayCountriesTTLCache
	holidayCountriesTTLCache = newFeedCache[[]HolidayCountry](time.Hour, 24*time.Hour)
	t.Cleanup(func() { holidayCountriesTTLCache = old })
	useFeedFixtureTransport(t, func(r *http.Request) (*http.Response, error) {
		if r.URL.String() != "https://nagerholidays.com/api/v4/Countries/Available" {
			t.Error(r.URL)
		}
		return feedFixtureResponse(`[{"countryCode":"US","name":"United States"}]`, http.StatusOK)
	})
	list, err := ListHolidayCountries(t.Context())
	if err != nil || len(list) != 1 || list[0].Code != "US" {
		t.Fatal(list, err)
	}
}

func TestRSSReservesSlowSourceAndDeduplicatesArticles(t *testing.T) {
	sources := [][]RSSItem{
		{{Link: "https://a.example/story", PublishedAt: 9}, {Link: "https://a.example/story?page=2", PublishedAt: 8}, {Link: "https://a.example/3", PublishedAt: 7}},
		{{Link: "https://A.example/story#section", PublishedAt: 6}, {Link: "https://b.example/slow", PublishedAt: 2}},
	}
	got := mergeRSSItems(sources, 3)
	if len(got) != 3 || got[0].PublishedAt != 9 || got[1].PublishedAt != 8 || got[2].PublishedAt != 2 {
		t.Fatal(got)
	}
	if got := mergeRSSItems(sources, 8); len(got) != 4 {
		t.Fatal(got)
	}
}

func TestReferenceRatePublicationWindow(t *testing.T) {
	loc, err := time.LoadLocation("Europe/Berlin")
	if err != nil {
		t.Fatal(err)
	}
	const layout = "2006-01-02 15:04"
	for _, tc := range []struct{ fetched, date, due string }{
		{"2026-12-15 08:00", "2026-12-14", "2026-12-15 16:00"},
		{"2026-12-15 16:05", "2026-12-14", "2026-12-15 16:35"},
		{"2026-12-15 16:05", "2026-12-15", "2026-12-16 16:00"},
		{"2026-03-27 17:05", "2026-03-27", "2026-03-30 16:00"},
		{"2026-03-28 10:15", "2026-03-27", "2026-03-30 16:00"},
	} {
		fetched, _ := time.ParseInLocation(layout, tc.fetched, loc)
		expiry := currencyExpiry(cache.Entry[CurrencyPair]{Value: CurrencyPair{Date: tc.date}, FetchedAt: fetched})
		if expiry.Format(layout) != tc.due {
			t.Errorf("%+v: %s", tc, expiry)
		}
	}
}
