import { describe, expect, it, vi } from "vitest";
import {
	LocationService,
	parseBigDataCloudAddress,
	parseGoogleGeocodeAddress,
	parseNominatimAddress,
} from "../src/location";
import { DEFAULT_SETTINGS, HttpGetFn } from "../src/types";
import { WeatherService } from "../src/weather";

describe("LocationService", () => {
	it("skips reverse geocoding for pure GPS requests and caches results", async () => {
		const httpGet = vi.fn<HttpGetFn>();
		const getCurrentPosition = vi.fn(async () => ({
			latitude: 37.422,
			longitude: -122.084,
			source: "gps" as const,
		}));

		let now = 1_000_000;
		const service = new LocationService({
			httpGet,
			geolocation: { getCurrentPosition },
			now: () => now,
		});

		const loc1 = await service.getCurrentLocation(DEFAULT_SETTINGS, {
			needsAddress: false,
		});
		expect(loc1.coordinates.latitude).toBe(37.422);
		expect(httpGet).not.toHaveBeenCalled();

		// Second call within TTL hits cache
		now += 10_000;
		const loc2 = await service.getCurrentLocation(DEFAULT_SETTINGS, {
			needsAddress: false,
		});
		expect(loc2).toBe(loc1);
		expect(getCurrentPosition).toHaveBeenCalledTimes(1);
	});

	it("falls back to IP geolocation in auto mode when device GPS fails", async () => {
		const onIpFallback = vi.fn();
		const httpGet = vi.fn<HttpGetFn>(async (url) => {
			if (url.includes("ipwho.is")) {
				return {
					status: 200,
					text: "",
					json: {
						success: true,
						latitude: 47.6062,
						longitude: -122.3321,
						city: "Seattle",
						region: "Washington",
						region_code: "WA",
						country: "United States",
						country_code: "US",
					},
				};
			}
			// Nominatim enrichment
			return {
				status: 200,
				text: "",
				json: {
					display_name: "Seattle, King County, Washington, United States",
					address: {
						city: "Seattle",
						state: "Washington",
						"ISO3166-2-lvl4": "US-WA",
						country: "United States",
						country_code: "us",
					},
				},
			};
		});

		const service = new LocationService({
			httpGet,
			geolocation: {
				getCurrentPosition: async () => {
					throw new Error("kCLErrorLocationUnknown");
				},
			},
			onIpFallback,
		});

		const res = await service.getCurrentLocation(DEFAULT_SETTINGS, {
			needsAddress: true,
		});
		expect(res.coordinates.source).toBe("ip");
		expect(res.address?.city).toBe("Seattle");
		expect(res.address?.regionCode).toBe("WA");
		expect(onIpFallback).toHaveBeenCalledWith("kCLErrorLocationUnknown");
	});

	it("never calls IP geolocation when locationSource is gps-only", async () => {
		const httpGet = vi.fn<HttpGetFn>();
		const service = new LocationService({
			httpGet,
			geolocation: {
				getCurrentPosition: async () => {
					throw new Error("User denied Geolocation");
				},
			},
		});

		await expect(
			service.getCurrentLocation(
				{ ...DEFAULT_SETTINGS, locationSource: "gps-only" },
				{ needsAddress: true }
			)
		).rejects.toThrow("User denied Geolocation");
		expect(httpGet).not.toHaveBeenCalled();
	});

	it("parses Nominatim, BigDataCloud, and Google Geocoding responses", () => {
		const nom = parseNominatimAddress({
			display_name: "1600 Amphitheatre Pkwy, Mountain View, CA, USA",
			address: {
				house_number: "1600",
				road: "Amphitheatre Pkwy",
				suburb: "North Bayshore",
				city: "Mountain View",
				state: "California",
				"ISO3166-2-lvl4": "US-CA",
				postcode: "94043",
				country: "United States",
				country_code: "us",
			},
		});
		expect(nom.road).toBe("Amphitheatre Pkwy");
		expect(nom.regionCode).toBe("CA");
		expect(nom.neighborhood).toBe("North Bayshore");

		const bdc = parseBigDataCloudAddress({
			locality: "SoHo",
			city: "New York",
			principalSubdivision: "New York",
			principalSubdivisionCode: "US-NY",
			countryName: "United States",
			countryCode: "US",
		});
		expect(bdc.neighborhood).toBe("SoHo");
		expect(bdc.city).toBe("New York");
		expect(bdc.regionCode).toBe("NY");

		const goog = parseGoogleGeocodeAddress({
			status: "OK",
			results: [
				{
					formatted_address: "1600 Amphitheatre Pkwy, Mountain View, CA 94043, USA",
					address_components: [
						{ long_name: "1600", short_name: "1600", types: ["street_number"] },
						{ long_name: "Amphitheatre Pkwy", short_name: "Amphitheatre Pkwy", types: ["route"] },
						{ long_name: "Mountain View", short_name: "Mountain View", types: ["locality"] },
						{ long_name: "California", short_name: "CA", types: ["administrative_area_level_1"] },
						{ long_name: "94043", short_name: "94043", types: ["postal_code"] },
						{ long_name: "United States", short_name: "US", types: ["country"] },
					],
				},
			],
		});
		expect(goog.houseNumber).toBe("1600");
		expect(goog.city).toBe("Mountain View");
		expect(goog.regionCode).toBe("CA");
	});
});

describe("WeatherService", () => {
	it("fetches and caches current weather from Open-Meteo", async () => {
		const httpGet = vi.fn<HttpGetFn>(async () => ({
			status: 200,
			text: "",
			json: {
				current: {
					temperature_2m: 18.5,
					apparent_temperature: 17.8,
					relative_humidity_2m: 62,
					weather_code: 2,
					wind_speed_10m: 14.2,
					wind_direction_10m: 225,
					precipitation: 0,
					cloud_cover: 40,
					is_day: 1,
				},
			},
		}));

		let now = 5_000_000;
		const weatherService = new WeatherService({ httpGet, now: () => now });
		const coords = { latitude: 37.422, longitude: -122.084, source: "gps" as const };

		const w1 = await weatherService.getCurrentWeather(coords, DEFAULT_SETTINGS);
		expect(w1.temperatureC).toBe(18.5);
		expect(w1.weatherCode).toBe(2);
		expect(w1.windDirectionDeg).toBe(225);

		// Cache hit
		now += 15_000;
		const w2 = await weatherService.getCurrentWeather(coords, DEFAULT_SETTINGS);
		expect(w2).toBe(w1);
		expect(httpGet).toHaveBeenCalledTimes(1);

		// Cache expired
		now += 120_000;
		await weatherService.getCurrentWeather(coords, DEFAULT_SETTINGS);
		expect(httpGet).toHaveBeenCalledTimes(2);
	});
});
