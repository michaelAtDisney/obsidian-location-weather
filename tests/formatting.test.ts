import { describe, expect, it } from "vitest";
import {
	SAMPLE_LOCATION,
	SAMPLE_WEATHER,
	degreesToCompass,
	formatCoordinatesDecimal,
	formatCoordinatesDms,
	formatLocation,
	formatLocationPlain,
	formatWeather,
	renderOutput,
} from "../src/formatting";
import { DEFAULT_SETTINGS, ResolvedLocation } from "../src/types";

describe("location formatting ladder", () => {
	it("formats all 8 granularity levels from full address down to decimal GPS", () => {
		expect(formatLocationPlain(SAMPLE_LOCATION, "full-address", 5)).toBe(
			"1600 Amphitheatre Parkway, Mountain View, CA 94043, United States"
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "street-city", 5)).toBe(
			"1600 Amphitheatre Parkway, Mountain View, CA"
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "neighborhood-city", 5)).toBe(
			"North Bayshore, Mountain View, CA"
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "city-region", 5)).toBe(
			"Mountain View, California"
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "city-country", 5)).toBe(
			"Mountain View, United States"
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "region-country", 5)).toBe(
			"California, United States"
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "gps-dms", 5)).toBe(
			`37°25'19.2"N, 122°05'02.6"W`
		);
		expect(formatLocationPlain(SAMPLE_LOCATION, "gps-decimal", 5)).toBe(
			"37.42200, -122.08406"
		);
	});

	it("handles DMS edge cases including southern/eastern hemispheres and 60-second rollover", () => {
		expect(
			formatCoordinatesDms({ latitude: -33.86882, longitude: 151.209295, source: "gps" })
		).toBe(`33°52'07.8"S, 151°12'33.5"E`);

		// 37.999999 deg -> 37°59'60.0" should carry cleanly into 38°00'00.0"
		expect(
			formatCoordinatesDms({ latitude: 37.999999, longitude: -0.000001, source: "gps" })
		).toBe(`38°00'00.0"N, 0°00'00.0"W`);
	});

	it("clamps decimal GPS precision between 2 and 6 places", () => {
		expect(formatCoordinatesDecimal(SAMPLE_LOCATION.coordinates, 1)).toBe(
			"37.42, -122.08"
		);
		expect(formatCoordinatesDecimal(SAMPLE_LOCATION.coordinates, 6)).toBe(
			"37.421998, -122.084058"
		);
		expect(formatCoordinatesDecimal(SAMPLE_LOCATION.coordinates, 9)).toBe(
			"37.421998, -122.084058"
		);
	});

	it("falls back gracefully when address fields are missing", () => {
		const sparse: ResolvedLocation = {
			coordinates: { latitude: 10.12345, longitude: 20.54321, source: "gps" },
			address: {},
			timestamp: 0,
		};
		expect(formatLocationPlain(sparse, "full-address", 4)).toBe("10.1235, 20.5432");
		expect(formatLocationPlain(sparse, "neighborhood-city", 4)).toBe("10.1235, 20.5432");
	});

	it("wraps location in optional map links", () => {
		const googleSettings = { ...DEFAULT_SETTINGS, mapLinkFormat: "google-maps" as const };
		expect(formatLocation(SAMPLE_LOCATION, "city-region", googleSettings)).toBe(
			"[Mountain View, California](https://www.google.com/maps?q=37.421998,-122.084058)"
		);

		const geoSettings = { ...DEFAULT_SETTINGS, mapLinkFormat: "geo-uri" as const };
		expect(formatLocation(SAMPLE_LOCATION, "gps-decimal", geoSettings)).toBe(
			"[37.42200, -122.08406](geo:37.421998,-122.084058)"
		);
	});
});

describe("weather & template formatting", () => {
	it("formats compact, standard, and detailed weather with unit options", () => {
		const compact = formatWeather(SAMPLE_WEATHER, {
			...DEFAULT_SETTINGS,
			weatherDetailLevel: "compact",
			temperatureUnit: "fahrenheit",
			weatherIconStyle: "emoji",
		});
		expect(compact).toBe("🌤️ 68°F, Mainly clear");

		const standardC = formatWeather(SAMPLE_WEATHER, {
			...DEFAULT_SETTINGS,
			weatherDetailLevel: "standard",
			temperatureUnit: "celsius",
			windSpeedUnit: "kmh",
			weatherIconStyle: "none",
		});
		expect(standardC).toBe("20°C (feels like 19°C), Mainly clear, 48% humidity, wind 11 km/h NW");

		const detailedBoth = formatWeather(SAMPLE_WEATHER, {
			...DEFAULT_SETTINGS,
			weatherDetailLevel: "detailed",
			temperatureUnit: "both",
			windSpeedUnit: "mph",
			precipitationUnit: "mm",
			weatherIconStyle: "emoji",
		});
		expect(detailedBoth).toBe(
			"🌤️ 68°F / 20°C (feels like 66°F / 19°C), Mainly clear, 48% humidity, wind 7 mph NW, clouds 18%, precip 0.0 mm"
		);
	});

	it("maps compass bearings accurately", () => {
		expect(degreesToCompass(0)).toBe("N");
		expect(degreesToCompass(90)).toBe("E");
		expect(degreesToCompass(180)).toBe("S");
		expect(degreesToCompass(270)).toBe("W");
		expect(degreesToCompass(359)).toBe("N");
		expect(degreesToCompass(-45)).toBe("NW");
	});

	it("renders custom templates including newline escapes and rich tokens", () => {
		const settings = {
			...DEFAULT_SETTINGS,
			locationWithWeatherTemplate: "📍 {{location}}\\n{{icon}} {{temp}} ({{condition}}) [{{lat}}, {{lon}}]",
		};
		const rendered = renderOutput({
			location: SAMPLE_LOCATION,
			format: "city-region",
			weather: SAMPLE_WEATHER,
			settings,
		});
		expect(rendered).toBe(
			"📍 Mountain View, California\n🌤️ 68°F (Mainly clear) [37.42200, -122.08406]"
		);
	});
});
