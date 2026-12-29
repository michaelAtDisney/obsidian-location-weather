import { describe, expect, it } from "vitest";
import { filterInsertOptions, parseTextCommandTrigger } from "../src/suggestions";
import { DEFAULT_SETTINGS } from "../src/types";

describe("inline text command trigger parsing", () => {
	it("triggers at start of line or after whitespace for /loc and /location", () => {
		expect(parseTextCommandTrigger("/loc", "/loc")).toEqual({
			startCh: 0,
			query: "",
		});
		expect(parseTextCommandTrigger("Meeting at /location gps +w", "/loc")).toEqual({
			startCh: 11,
			query: "gps +w",
		});
		expect(parseTextCommandTrigger("Note: /loc city weather", "/loc")).toEqual({
			startCh: 6,
			query: "city weather",
		});
	});

	it("does not falsely trigger inside URLs or paths", () => {
		expect(parseTextCommandTrigger("https://example.com/loc", "/loc")).toBeNull();
		expect(parseTextCommandTrigger("folder/location", "/loc")).toBeNull();
		expect(parseTextCommandTrigger("/local", "/loc")).toBeNull();
	});

	it("supports custom user-configured triggers", () => {
		expect(parseTextCommandTrigger("Check-in @here dms", "@here")).toEqual({
			startCh: 9,
			query: "dms",
		});
	});
});

describe("inline text command filtering", () => {
	it("shows default full address first and includes full precision ladder, weather, and map", () => {
		const options = filterInsertOptions("", DEFAULT_SETTINGS);
		expect(options[0].format).toBe("full-address");
		expect(options[0].includeWeather).toBe(false);
		expect(options[0].includeMap).toBe(false);
		expect(options.some((o) => o.format === "full-address" && o.includeWeather)).toBe(true);
		expect(options.some((o) => o.format === "full-address" && o.includeMap)).toBe(true);
		expect(options.some((o) => o.format === "gps-decimal")).toBe(true);
		expect(options.some((o) => o.mode === "weather-only")).toBe(true);
		expect(options.some((o) => o.mode === "map-only")).toBe(true);
	});

	it("filters by precision keyword with +w (weather) and +m (map) modifiers", () => {
		const gpsWeather = filterInsertOptions("gps +w", DEFAULT_SETTINGS);
		expect(gpsWeather.length).toBeGreaterThanOrEqual(2);
		expect(gpsWeather.every((o) => o.includeWeather)).toBe(true);
		expect(gpsWeather.some((o) => o.format === "gps-dms")).toBe(true);
		expect(gpsWeather.some((o) => o.format === "gps-decimal")).toBe(true);

		const cityWeather = filterInsertOptions("city weather", DEFAULT_SETTINGS);
		expect(cityWeather.every((o) => o.includeWeather)).toBe(true);
		expect(cityWeather.some((o) => o.format === "city-region")).toBe(true);
		expect(cityWeather.some((o) => o.format === "city-country")).toBe(true);

		const gpsMapWeather = filterInsertOptions("gps +m +w", DEFAULT_SETTINGS);
		expect(gpsMapWeather.length).toBeGreaterThanOrEqual(2);
		expect(gpsMapWeather.every((o) => o.includeMap && o.includeWeather)).toBe(true);
		expect(gpsMapWeather.some((o) => o.format === "gps-decimal")).toBe(true);

		const mapOnly = filterInsertOptions("map", DEFAULT_SETTINGS);
		expect(mapOnly.every((o) => o.includeMap)).toBe(true);
		expect(mapOnly.some((o) => o.mode === "map-only")).toBe(true);

		const banners = filterInsertOptions("banner", DEFAULT_SETTINGS);
		expect(banners.length).toBeGreaterThanOrEqual(1);
		expect(banners.every((o) => o.includeBanner)).toBe(true);

		const cityBanner = filterInsertOptions("city +b", DEFAULT_SETTINGS);
		expect(cityBanner.length).toBeGreaterThanOrEqual(2);
		expect(cityBanner.every((o) => o.includeBanner)).toBe(true);
		expect(cityBanner.some((o) => o.format === "city-region")).toBe(true);
	});
});
