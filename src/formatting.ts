import {
	AddressComponents,
	Coordinates,
	CurrentWeather,
	LOCATION_FORMATS,
	LocationFormat,
	LocationFormatMeta,
	LocationWeatherSettings,
	MapLinkFormat,
	PrecipitationUnit,
	ResolvedLocation,
	TemperatureUnit,
	WindSpeedUnit,
} from "./types";
import { describeWeatherCode } from "./weather";
import { getWeatherIconFilename, getWeatherIconKey } from "./weatherIcons";

export function getLocationFormatMeta(format: LocationFormat): LocationFormatMeta {
	return (
		LOCATION_FORMATS.find((f) => f.id === format) ?? LOCATION_FORMATS[0]
	);
}

export function formatCoordinatesDecimal(coords: Coordinates, decimalPlaces: number): string {
	const places = Math.min(6, Math.max(2, Math.round(decimalPlaces)));
	return `${coords.latitude.toFixed(places)}, ${coords.longitude.toFixed(places)}`;
}

function toDmsComponent(value: number, posHemisphere: string, negHemisphere: string): string {
	const hemisphere = value >= 0 ? posHemisphere : negHemisphere;
	const abs = Math.abs(value);
	let degrees = Math.floor(abs);
	const rawMinutes = (abs - degrees) * 60;
	let minutes = Math.floor(rawMinutes);
	let seconds = Number(((rawMinutes - minutes) * 60).toFixed(1));

	if (seconds >= 60) {
		seconds = 0;
		minutes += 1;
	}
	if (minutes >= 60) {
		minutes = 0;
		degrees += 1;
	}

	const minStr = String(minutes).padStart(2, "0");
	const secStr = seconds.toFixed(1).padStart(4, "0");
	return `${degrees}°${minStr}'${secStr}"${hemisphere}`;
}

export function formatCoordinatesDms(coords: Coordinates): string {
	const lat = toDmsComponent(coords.latitude, "N", "S");
	const lon = toDmsComponent(coords.longitude, "E", "W");
	return `${lat}, ${lon}`;
}

function joinUniqueParts(parts: Array<string | undefined>): string {
	const seen = new Set<string>();
	const clean: string[] = [];
	for (const part of parts) {
		const trimmed = part?.trim();
		if (!trimmed) continue;
		const key = trimmed.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		clean.push(trimmed);
	}
	return clean.join(", ");
}

function buildStreetLine(address: AddressComponents): string | undefined {
	if (address.houseNumber && address.road) {
		return `${address.houseNumber} ${address.road}`;
	}
	if (address.road) {
		return address.road;
	}
	return address.placeName;
}

function buildRegionPostal(address: AddressComponents): string | undefined {
	const regionLabel = address.regionCode || address.region;
	if (regionLabel && address.postalCode) {
		return `${regionLabel} ${address.postalCode}`;
	}
	return regionLabel || address.postalCode;
}

function buildRegionShort(address: AddressComponents): string | undefined {
	// Prefer concise region code (e.g. "CA") for US/CA/AU, otherwise full region name
	const shortCodeCountries = new Set(["US", "CA", "AU"]);
	if (
		address.regionCode &&
		address.countryCode &&
		shortCodeCountries.has(address.countryCode.toUpperCase())
	) {
		return address.regionCode;
	}
	return address.region || address.regionCode;
}

/**
 * Formats a resolved location at the requested granularity, gracefully
 * falling back to broader address parts or decimal coordinates if specific
 * fields are unavailable for the location.
 */
export function formatLocationPlain(
	location: ResolvedLocation,
	format: LocationFormat,
	gpsDecimalPlaces: number
): string {
	const { coordinates, address } = location;

	if (format === "gps-decimal") {
		return formatCoordinatesDecimal(coordinates, gpsDecimalPlaces);
	}
	if (format === "gps-dms") {
		return formatCoordinatesDms(coordinates);
	}

	const a = address ?? {};
	const street = buildStreetLine(a);
	const regionShort = buildRegionShort(a);
	let result = "";

	switch (format) {
		case "full-address": {
			const structured = joinUniqueParts([
				street,
				a.city ?? a.neighborhood,
				buildRegionPostal(a),
				a.country,
			]);
			// Use structured address when it includes street or city; otherwise prefer provider's full formatted string
			if (street || a.city) {
				result = structured;
			} else {
				result = a.formattedFull?.trim() || structured;
			}
			break;
		}
		case "street-city": {
			result = joinUniqueParts([
				street,
				a.city ?? a.neighborhood,
				regionShort ?? a.country,
			]);
			break;
		}
		case "neighborhood-city": {
			result = joinUniqueParts([
				a.neighborhood,
				a.city,
				regionShort ?? a.country,
			]);
			break;
		}
		case "city-region": {
			result = joinUniqueParts([
				a.city ?? a.neighborhood,
				a.region ?? a.regionCode ?? a.country,
			]);
			break;
		}
		case "city-country": {
			result = joinUniqueParts([
				a.city ?? a.neighborhood ?? a.region,
				a.country,
			]);
			break;
		}
		case "region-country": {
			result = joinUniqueParts([
				a.region ?? a.regionCode ?? a.city,
				a.country,
			]);
			break;
		}
	}

	if (!result) {
		result = a.formattedFull?.trim() || formatCoordinatesDecimal(coordinates, gpsDecimalPlaces);
	}
	return result;
}

export function buildMapUrl(coords: Coordinates, linkFormat: MapLinkFormat): string | null {
	const lat = coords.latitude.toFixed(6);
	const lon = coords.longitude.toFixed(6);
	switch (linkFormat) {
		case "google-maps":
			return `https://www.google.com/maps?q=${lat},${lon}`;
		case "openstreetmap":
			return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
		case "apple-maps":
			return `https://maps.apple.com/?ll=${lat},${lon}`;
		case "geo-uri":
			return `geo:${lat},${lon}`;
		case "none":
		default:
			return null;
	}
}

export function formatLocation(
	location: ResolvedLocation,
	format: LocationFormat,
	settings: LocationWeatherSettings
): string {
	const plain = formatLocationPlain(location, format, settings.gpsDecimalPlaces);
	const url = buildMapUrl(location.coordinates, settings.mapLinkFormat);
	if (!url) {
		return plain;
	}
	return `[${plain}](${url})`;
}

export function celsiusToFahrenheit(c: number): number {
	return (c * 9) / 5 + 32;
}

export function formatTemperature(tempC: number, unit: TemperatureUnit): string {
	const c = Math.round(tempC);
	const f = Math.round(celsiusToFahrenheit(tempC));
	switch (unit) {
		case "celsius":
			return `${c}°C`;
		case "both":
			return `${f}°F / ${c}°C`;
		case "fahrenheit":
		default:
			return `${f}°F`;
	}
}

export function formatWindSpeed(kmh: number, unit: WindSpeedUnit): string {
	switch (unit) {
		case "mph":
			return `${Math.round(kmh * 0.621371)} mph`;
		case "ms":
			return `${(kmh / 3.6).toFixed(1)} m/s`;
		case "kn":
			return `${Math.round(kmh * 0.539957)} kn`;
		case "kmh":
		default:
			return `${Math.round(kmh)} km/h`;
	}
}

export function degreesToCompass(deg: number): string {
	const dirs = [
		"N",
		"NNE",
		"NE",
		"ENE",
		"E",
		"ESE",
		"SE",
		"SSE",
		"S",
		"SSW",
		"SW",
		"WSW",
		"W",
		"WNW",
		"NW",
		"NNW",
	];
	const normalized = ((deg % 360) + 360) % 360;
	const index = Math.round(normalized / 22.5) % 16;
	return dirs[index];
}

export function formatPrecipitation(mm: number, unit: PrecipitationUnit): string {
	if (unit === "inch") {
		return `${(mm / 25.4).toFixed(2)} in`;
	}
	return `${mm.toFixed(1)} mm`;
}

export function resolveWeatherIconStyle(
	settings: LocationWeatherSettings
): "emoji" | "image" | "none" {
	if (settings.weatherIconStyle) {
		return settings.weatherIconStyle;
	}
	return settings.showWeatherIcons === false ? "none" : "emoji";
}

export function getSampleWeatherIconEmbed(
	weather: CurrentWeather,
	settings: LocationWeatherSettings
): string {
	const key = getWeatherIconKey(weather.weatherCode, weather.isDay);
	const filename = getWeatherIconFilename(key);
	const size = Math.max(12, Math.round(settings.weatherIconSize || 24));
	return `![[${filename}|${size}]]`;
}

export function getSampleMapEmbed(settings: LocationWeatherSettings): string {
	const width = Math.max(160, Math.round(settings.mapDisplayWidth || 480));
	return `![[location-map-20261229-132800-37.422_W122.084.png|${width}]]`;
}

export function getSampleBannerEmbed(settings: LocationWeatherSettings): string {
	const width = Math.max(240, Math.round(settings.bannerDisplayWidth || 560));
	return `![[location-banner-20261229-134500.png|${width}]]`;
}

export function formatWeather(
	weather: CurrentWeather,
	settings: LocationWeatherSettings,
	weatherIconEmbed?: string
): string {
	const { label, icon } = describeWeatherCode(weather.weatherCode, weather.isDay);
	const iconStyle = resolveWeatherIconStyle(settings);

	let prefix = "";
	if (iconStyle === "emoji") {
		prefix = `${icon} `;
	} else if (iconStyle === "image") {
		const embed = weatherIconEmbed || getSampleWeatherIconEmbed(weather, settings);
		prefix = `${embed} `;
	}

	const temp = formatTemperature(weather.temperatureC, settings.temperatureUnit);
	const feelsLike = formatTemperature(
		weather.apparentTemperatureC,
		settings.temperatureUnit
	);
	const wind = `${formatWindSpeed(weather.windSpeedKmh, settings.windSpeedUnit)} ${degreesToCompass(weather.windDirectionDeg)}`;
	const humidity = `${Math.round(weather.relativeHumidityPercent)}%`;

	if (settings.weatherDetailLevel === "compact") {
		return `${prefix}${temp}, ${label}`;
	}

	if (settings.weatherDetailLevel === "detailed") {
		const clouds = `${Math.round(weather.cloudCoverPercent)}%`;
		const precip = formatPrecipitation(
			weather.precipitationMm,
			settings.precipitationUnit
		);
		return `${prefix}${temp} (feels like ${feelsLike}), ${label}, ${humidity} humidity, wind ${wind}, clouds ${clouds}, precip ${precip}`;
	}

	// "standard"
	return `${prefix}${temp} (feels like ${feelsLike}), ${label}, ${humidity} humidity, wind ${wind}`;
}

export interface RenderOutputInput {
	location?: ResolvedLocation;
	format: LocationFormat;
	weather?: CurrentWeather;
	mapEmbed?: string;
	bannerEmbed?: string;
	weatherIconEmbed?: string;
	settings: LocationWeatherSettings;
}

export function templateUsesToken(template: string, tokenName: string): boolean {
	const regex = new RegExp(`\\{\\{\\s*${tokenName}\\s*\\}\\}`);
	return regex.test(template);
}

function applyTemplate(template: string, tokens: Record<string, string>): string {
	const expanded = template.replace(/\\n/g, "\n");
	return expanded.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
		return key in tokens ? tokens[key] : match;
	});
}

export function renderOutput(input: RenderOutputInput): string {
	const {
		location,
		format,
		weather,
		mapEmbed,
		bannerEmbed,
		weatherIconEmbed,
		settings,
	} = input;
	const tokens: Record<string, string> = {
		location: "",
		weather: "",
		weather_icon_image: "",
		map_image: mapEmbed ?? "",
		banner_image: bannerEmbed ?? "",
		temp: "",
		feels_like: "",
		condition: "",
		icon: "",
		humidity: "",
		wind: "",
		lat: "",
		lon: "",
		coords: "",
		dms: "",
	};

	if (location) {
		tokens.location = formatLocation(location, format, settings);
		const places = Math.min(6, Math.max(2, Math.round(settings.gpsDecimalPlaces)));
		tokens.lat = location.coordinates.latitude.toFixed(places);
		tokens.lon = location.coordinates.longitude.toFixed(places);
		tokens.coords = formatCoordinatesDecimal(location.coordinates, places);
		tokens.dms = formatCoordinatesDms(location.coordinates);
	}

	if (weather) {
		const { label, icon } = describeWeatherCode(weather.weatherCode, weather.isDay);
		const resolvedIconEmbed =
			weatherIconEmbed ?? getSampleWeatherIconEmbed(weather, settings);
		tokens.weather = formatWeather(weather, settings, resolvedIconEmbed);
		tokens.weather_icon_image = resolvedIconEmbed;
		tokens.temp = formatTemperature(weather.temperatureC, settings.temperatureUnit);
		tokens.feels_like = formatTemperature(
			weather.apparentTemperatureC,
			settings.temperatureUnit
		);
		tokens.condition = label;
		tokens.icon = icon;
		tokens.humidity = `${Math.round(weather.relativeHumidityPercent)}%`;
		tokens.wind = `${formatWindSpeed(weather.windSpeedKmh, settings.windSpeedUnit)} ${degreesToCompass(weather.windDirectionDeg)}`;
	}

	let template: string;
	if (!location && !weather && bannerEmbed) {
		template = settings.bannerOnlyTemplate || "{{banner_image}}";
	} else if (!location && !weather && mapEmbed) {
		template = settings.mapOnlyTemplate || "{{map_image}}";
	} else if (location && weather) {
		template = settings.locationWithWeatherTemplate || "{{location}} — {{weather}}";
	} else if (weather && !location) {
		template = settings.weatherOnlyTemplate || "{{weather}}";
	} else {
		template = settings.locationOnlyTemplate || "{{location}}";
	}

	let rendered = applyTemplate(template, tokens);
	if (bannerEmbed && !templateUsesToken(template, "banner_image")) {
		rendered = rendered ? `${bannerEmbed}\n${rendered}` : bannerEmbed;
	}
	if (mapEmbed && !templateUsesToken(template, "map_image")) {
		rendered = rendered ? `${rendered}\n${mapEmbed}` : mapEmbed;
	}
	return rendered;
}

/**
 * Sample resolved location and weather used for the live preview inside Settings.
 */
export const SAMPLE_LOCATION: ResolvedLocation = {
	coordinates: {
		latitude: 37.421998,
		longitude: -122.084058,
		accuracyMeters: 12,
		source: "gps",
	},
	address: {
		houseNumber: "1600",
		road: "Amphitheatre Parkway",
		neighborhood: "North Bayshore",
		city: "Mountain View",
		region: "California",
		regionCode: "CA",
		postalCode: "94043",
		country: "United States",
		countryCode: "US",
		formattedFull:
			"1600 Amphitheatre Parkway, Mountain View, CA 94043, United States",
	},
	timestamp: 0,
};

export const SAMPLE_WEATHER: CurrentWeather = {
	temperatureC: 20.2,
	apparentTemperatureC: 19.1,
	relativeHumidityPercent: 48,
	weatherCode: 1,
	windSpeedKmh: 11.3,
	windDirectionDeg: 315,
	precipitationMm: 0,
	cloudCoverPercent: 18,
	isDay: true,
	timestamp: 0,
};
