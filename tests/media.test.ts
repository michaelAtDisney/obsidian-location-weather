import { describe, expect, it } from "vitest";
import {
	buildMapFilename,
	buildTileUrl,
	computeTileLayout,
	getMapAttributionText,
	getMapDimensions,
	normalizeMapStyle,
} from "../src/mapImage";
import {
	getWeatherIconDataUri,
	getWeatherIconFilename,
	getWeatherIconKey,
	getWeatherIconSvg,
} from "../src/weatherIcons";
import { SAMPLE_LOCATION, SAMPLE_WEATHER, formatWeather, renderOutput } from "../src/formatting";
import { DEFAULT_SETTINGS } from "../src/types";

describe("map tile layout & URLs", () => {
	it("computes Web Mercator tile grid covering the requested viewport", () => {
		const coords = { latitude: 37.421998, longitude: -122.084058, source: "gps" as const };
		const layout = computeTileLayout(coords, 15, 600, 320);

		expect(layout.zoom).toBe(15);
		expect(layout.width).toBe(600);
		expect(layout.height).toBe(320);
		expect(layout.tiles.length).toBeGreaterThanOrEqual(6);
		expect(layout.tiles.length).toBeLessThanOrEqual(12);

		// Bounding box of drawn tiles must fully cover [0..width] x [0..height]
		const minX = Math.min(...layout.tiles.map((t) => t.drawX));
		const maxX = Math.max(...layout.tiles.map((t) => t.drawX + 256));
		const minY = Math.min(...layout.tiles.map((t) => t.drawY));
		const maxY = Math.max(...layout.tiles.map((t) => t.drawY + 256));
		expect(minX).toBeLessThanOrEqual(0);
		expect(maxX).toBeGreaterThanOrEqual(600);
		expect(minY).toBeLessThanOrEqual(0);
		expect(maxY).toBeGreaterThanOrEqual(320);
	});

	it("wraps tile X coordinates across the antimeridian without invalid indices", () => {
		const coords = { latitude: 0, longitude: 179.99, source: "gps" as const };
		const layout = computeTileLayout(coords, 4, 600, 320);
		const maxIndex = Math.pow(2, 4);
		for (const tile of layout.tiles) {
			expect(tile.x).toBeGreaterThanOrEqual(0);
			expect(tile.x).toBeLessThan(maxIndex);
			expect(tile.y).toBeGreaterThanOrEqual(0);
			expect(tile.y).toBeLessThan(maxIndex);
		}
	});

	it("builds valid tile URLs and attributions for each free map style and migrates legacy CARTO styles", () => {
		expect(buildTileUrl("osm", 15, 5240, 12663)).toBe(
			"https://tile.openstreetmap.org/15/5240/12663.png"
		);
		expect(buildTileUrl("esri-street", 15, 5240, 12663)).toBe(
			"https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/15/12663/5240"
		);
		expect(buildTileUrl("esri-light", 15, 5240, 12663)).toContain("World_Light_Gray_Base/MapServer/tile/15/12663/5240");
		expect(buildTileUrl("esri-dark", 15, 5240, 12663)).toContain("World_Dark_Gray_Base/MapServer/tile/15/12663/5240");
		expect(buildTileUrl("esri-topo", 15, 5240, 12663)).toContain("World_Topo_Map/MapServer/tile/15/12663/5240");
		expect(buildTileUrl("esri-satellite", 15, 5240, 12663)).toContain("World_Imagery/MapServer/tile/15/12663/5240");

		expect(normalizeMapStyle("voyager")).toBe("osm");
		expect(normalizeMapStyle("positron")).toBe("esri-light");
		expect(normalizeMapStyle("dark-matter")).toBe("esri-dark");
		expect(normalizeMapStyle("esri-satellite")).toBe("esri-satellite");

		expect(getMapAttributionText("osm")).toContain("OpenStreetMap");
		expect(getMapAttributionText("esri-street")).toContain("Esri");
		expect(getMapDimensions("compact")).toEqual({ width: 420, height: 220 });
		expect(getMapDimensions("large")).toEqual({ width: 800, height: 420 });
	});

	it("formats clean deterministic map filenames", () => {
		const date = new Date(2026, 11, 29, 13, 28, 5);
		const name = buildMapFilename(
			{ latitude: 37.421998, longitude: -122.084058, source: "gps" },
			date
		);
		expect(name).toBe("location-map-20261229-132805-37.422_W122.084.png");
	});
});

describe("SVG weather icons & image embeds", () => {
	it("maps WMO codes and day/night state to valid SVG icons", () => {
		expect(getWeatherIconKey(0, true)).toBe("clear-day");
		expect(getWeatherIconKey(0, false)).toBe("clear-night");
		expect(getWeatherIconKey(2, false)).toBe("partly-cloudy-night");
		expect(getWeatherIconKey(63, true)).toBe("rain");
		expect(getWeatherIconKey(95, true)).toBe("thunderstorm");
		expect(getWeatherIconKey(999, true)).toBe("unknown");

		for (const key of ["clear-day", "clear-night", "rain", "snow", "thunderstorm"] as const) {
			const svg = getWeatherIconSvg(key);
			expect(svg).toContain("<svg");
			expect(svg).toContain("</svg>");
			expect(getWeatherIconFilename(key)).toBe(`weather-${key}.svg`);
			expect(getWeatherIconDataUri(key)).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
		}
	});

	it("formats weather with SVG icon image embeds when weatherIconStyle is image", () => {
		const settings = {
			...DEFAULT_SETTINGS,
			weatherIconStyle: "image" as const,
			weatherIconSize: 28,
			weatherDetailLevel: "compact" as const,
		};
		const formatted = formatWeather(
			SAMPLE_WEATHER,
			settings,
			"![[attachments/weather-icons/weather-mainly-clear-day.svg|28]]"
		);
		expect(formatted).toBe(
			"![[attachments/weather-icons/weather-mainly-clear-day.svg|28]] 68°F, Mainly clear"
		);
	});

	it("automatically appends map embed when not explicitly in template, or places it at {{map_image}}", () => {
		const mapEmbed = "![[location-map-test.png|480]]";

		const appended = renderOutput({
			location: SAMPLE_LOCATION,
			format: "city-region",
			weather: SAMPLE_WEATHER,
			mapEmbed,
			settings: DEFAULT_SETTINGS,
		});
		expect(appended).toContain("Mountain View, California — ");
		expect(appended.endsWith(`\n${mapEmbed}`)).toBe(true);

		const templated = renderOutput({
			location: SAMPLE_LOCATION,
			format: "city-region",
			weather: SAMPLE_WEATHER,
			mapEmbed,
			weatherIconEmbed: "![[weather-mainly-clear-day.svg|24]]",
			settings: {
				...DEFAULT_SETTINGS,
				locationWithWeatherTemplate: "> [!info] {{location}}\\n> {{weather_icon_image}} {{temp}} {{condition}}\\n> {{map_image}}",
			},
		});
		expect(templated).toBe(
			"> [!info] Mountain View, California\n> ![[weather-mainly-clear-day.svg|24]] 68°F Mainly clear\n> ![[location-map-test.png|480]]"
		);

		const mapOnly = renderOutput({
			format: "full-address",
			mapEmbed,
			settings: DEFAULT_SETTINGS,
		});
		expect(mapOnly).toBe(mapEmbed);

		const bannerEmbed = "![[location-banner-20261229-134500.png|560]]";
		const bannerOnly = renderOutput({
			format: "full-address",
			bannerEmbed,
			settings: DEFAULT_SETTINGS,
		});
		expect(bannerOnly).toBe(bannerEmbed);

		const bannerPlusMap = renderOutput({
			format: "full-address",
			bannerEmbed,
			mapEmbed,
			settings: DEFAULT_SETTINGS,
		});
		expect(bannerPlusMap).toBe(`${bannerEmbed}\n${mapEmbed}`);
	});
});

describe("graphics banner helpers", () => {
	it("formats all 5 banner date/time styles cleanly", async () => {
		const { formatBannerDateTime, buildBannerFilename, resolveBannerPalette } = await import(
			"../src/bannerImage"
		);
		const d = new Date(2026, 11, 29, 13, 45, 9);

		expect(formatBannerDateTime(d, "locale")).toBe("Tue, Dec 29, 2026  •  1:45 PM");
		expect(formatBannerDateTime(d, "iso")).toBe("2026-12-29  •  13:45");
		expect(formatBannerDateTime(d, "long-12h")).toBe("December 29, 2026  •  1:45 PM");
		expect(formatBannerDateTime(d, "short-24h")).toBe("Dec 29, 2026  •  13:45");
		expect(formatBannerDateTime(d, "date-only")).toBe("Tue, Dec 29, 2026");

		expect(buildBannerFilename(d)).toBe("location-banner-20261229-134509.png");

		const light = resolveBannerPalette("light", SAMPLE_WEATHER);
		expect(light.isLight).toBe(true);
		const editorial = resolveBannerPalette("editorial", SAMPLE_WEATHER);
		expect(editorial.isLight).toBe(true);
		const autoNight = resolveBannerPalette("auto", { ...SAMPLE_WEATHER, weatherCode: 0, isDay: false });
		expect(autoNight.isLight).toBe(false);
		expect(autoNight.bgStops[0]).toBe("#090D1F");
	});
});
