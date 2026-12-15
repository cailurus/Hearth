package widgets

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/morezhou/hearth/internal/cache"
)

var ErrCityNotFound = errors.New("city not found")

var (
	weatherLocationCache = newWeatherLocationCache()
	citySearchCache      = newCitySearchCache()
)

func newWeatherLocationCache() *cache.Cache[GeoPoint] {
	c := cache.New[GeoPoint](30 * 24 * time.Hour)
	c.SetMaxStale(365 * 24 * time.Hour)
	c.SetLoadTimeout(10 * time.Second)
	return c
}

func newCitySearchCache() *cache.Cache[[]GeoPoint] {
	c := cache.New[[]GeoPoint](24 * time.Hour)
	c.SetMaxStale(30 * 24 * time.Hour)
	c.SetLoadTimeout(10 * time.Second)
	return c
}

func weatherLocationKey(city, language string) string {
	city = strings.ReplaceAll(city, "，", ",")
	parts := strings.Split(city, ",")
	for i := range parts {
		parts[i] = strings.ToLower(strings.Join(strings.Fields(parts[i]), " "))
	}
	return normalizeGeoLanguage(language) + ":" + strings.Join(parts, ",")
}

// ResolveWeatherLocation never enriches a location with a separate timezone request.
// A retained location can serve weather while its own refresh runs independently.
func ResolveWeatherLocation(ctx context.Context, city, language string, force ...bool) (GeoPoint, DataStatus, error) {
	if strings.TrimSpace(city) == "" {
		return GeoPoint{}, DataStatus{}, errors.New("city required")
	}
	key := weatherLocationKey(city, language)
	forceLookup := len(force) > 0 && force[0]
	if forceLookup {
		// Retry a failed cold lookup on demand, but never make a weather refresh
		// wait for geocoding when a usable location already exists.
		_, usable := weatherLocationCache.GetStale(key)
		forceLookup = !usable
	}
	point, state, err := weatherLocationCache.Load(ctx, key, func(ctx context.Context) (GeoPoint, error) {
		return lookupWeatherOpenMeteo(ctx, city, language)
	}, forceLookup)
	return point, statusFromCache(state), err
}

func matchesCityQualifier(city string, result geoResult) bool {
	parts := strings.Split(strings.ReplaceAll(city, "，", ","), ",")
	for _, part := range parts[1:] {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		matched := false
		for _, value := range []string{result.Name, result.Admin1, result.Country, result.CountryCode} {
			if strings.EqualFold(part, strings.TrimSpace(value)) {
				matched = true
				break
			}
		}
		if !matched {
			return false
		}
	}
	return true
}

func lookupWeatherOpenMeteo(ctx context.Context, city, language string) (GeoPoint, error) {
	parts := strings.Split(strings.ReplaceAll(city, "，", ","), ",")
	query := strings.TrimSpace(parts[0])
	if query == "" {
		return GeoPoint{}, errors.New("city required")
	}
	query = cityQuery(query)
	lang := normalizeGeoLanguage(language)
	if len(parts) > 1 {
		// Match disambiguating region/country names in the stored label's language.
		lang = "en"
		if containsCJK(city) {
			lang = "zh"
		}
	}
	payload, err := fetchGeo(ctx, query, 20, lang)
	if err != nil {
		return GeoPoint{}, err
	}
	sort.SliceStable(payload.Results, func(i, j int) bool {
		return payload.Results[i].Population > payload.Results[j].Population
	})
	for _, result := range payload.Results {
		if !matchesCityQualifier(city, result) {
			continue
		}
		return result.point(), nil
	}
	return GeoPoint{}, ErrCityNotFound
}

func SearchCitiesCached(ctx context.Context, query string, count int, language string) ([]GeoPoint, DataStatus, error) {
	if strings.TrimSpace(query) == "" {
		return nil, DataStatus{}, errors.New("city required")
	}
	if count <= 0 {
		count = 8
	}
	if count > 20 {
		count = 20
	}
	key := fmt.Sprintf("open-meteo:%s:%d", weatherLocationKey(query, language), count)
	results, state, err := citySearchCache.Load(ctx, key, func(ctx context.Context) ([]GeoPoint, error) {
		results, err := SearchCitiesOpenMeteo(ctx, query, count, language)
		if err != nil {
			return nil, err
		}
		for _, result := range results {
			// Cache complete display labels, not ambiguous bare names.
			weatherLocationCache.Set(weatherLocationKey(result.DisplayName, language), result)
		}
		return results, nil
	})
	return results, statusFromCache(state), err
}
