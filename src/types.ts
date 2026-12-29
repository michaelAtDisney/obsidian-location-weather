/**
 * Location output granularity levels, ordered from richest resolved address
 * down to raw GPS coordinates.
 */
export type LocationFormat =
	| "full-address"
	| "street-city"
	| "neighborhood-city"
	| "city-region"
	| "city-country"
	| "region-country"
	| "gps-dms"
	| "gps-decimal";

export interface LocationFormatMeta {
	id: LocationFormat;
	label: string;
	shortLabel: string;
	description: string;
	example: string;
	needsReverseGeocode: boolean;
	keywords: string[];
}

export const LOCATION_FORMATS: readonly LocationFormatMeta[] = [
	{
		id: "full-address",
		label: "Full address",
		shortLabel: "Full address",
		description: "Complete resolved street address, city, region, postal code, and country",
		example: "1600 Amphitheatre Pkwy, Mountain View, CA 94043, United States",
		needsReverseGeocode: true,
		keywords: ["address", "full", "street", "default", "resolved"],
	},
	{
		id: "street-city",
		label: "Street & city",
		shortLabel: "Street & city",
		description: "Street address with city and state/region",
		example: "1600 Amphitheatre Pkwy, Mountain View, CA",
		needsReverseGeocode: true,
		keywords: ["street", "road", "local"],
	},
	{
		id: "neighborhood-city",
		label: "Neighborhood & city",
		shortLabel: "Neighborhood",
		description: "Neighborhood or district with city and state/region",
		example: "North Bayshore, Mountain View, CA",
		needsReverseGeocode: true,
		keywords: ["neighborhood", "neighbourhood", "district", "suburb", "area"],
	},
	{
		id: "city-region",
		label: "City & state/region",
		shortLabel: "City & state",
		description: "City and state, province, or region",
		example: "Mountain View, California",
		needsReverseGeocode: true,
		keywords: ["city", "state", "region", "town", "province"],
	},
	{
		id: "city-country",
		label: "City & country",
		shortLabel: "City & country",
		description: "City and country name",
		example: "Mountain View, United States",
		needsReverseGeocode: true,
		keywords: ["city", "country", "international"],
	},
	{
		id: "region-country",
		label: "State/region & country",
		shortLabel: "Region & country",
		description: "Broader state/region and country (privacy-friendly)",
		example: "California, United States",
		needsReverseGeocode: true,
		keywords: ["region", "state", "country", "broad", "private"],
	},
	{
		id: "gps-dms",
		label: "GPS coordinates (DMS)",
		shortLabel: "GPS (DMS)",
		description: "Degrees, minutes, and seconds latitude/longitude",
		example: "37°25'19.2\"N, 122°05'02.6\"W",
		needsReverseGeocode: false,
		keywords: ["gps", "dms", "degrees", "coordinates", "coords", "lat", "lon"],
	},
	{
		id: "gps-decimal",
		label: "GPS coordinates (Decimal)",
		shortLabel: "GPS (Decimal)",
		description: "Raw decimal degrees latitude and longitude",
		example: "37.42200, -122.08406",
		needsReverseGeocode: false,
		keywords: ["gps", "decimal", "coordinates", "coords", "raw", "lat", "lon"],
	},
] as const;

export type LocationSourceMode = "auto" | "gps-only" | "ip-only";

export type GeocodingProvider = "nominatim" | "bigdatacloud" | "google";

export type MapLinkFormat =
	| "none"
	| "google-maps"
	| "openstreetmap"
	| "apple-maps"
	| "geo-uri";

export type MapStyle =
	| "osm"
	| "esri-street"
	| "esri-light"
	| "esri-dark"
	| "esri-topo"
	| "esri-satellite"
	| "google";

export type MapImageSize = "compact" | "standard" | "large";

export type WeatherIconStyle = "emoji" | "image" | "none";

export type BannerTheme = "auto" | "dark" | "light" | "editorial";

export type BannerDateFormat =
	| "locale"
	| "iso"
	| "long-12h"
	| "short-24h"
	| "date-only";

export type TemperatureUnit = "fahrenheit" | "celsius" | "both";
export type WindSpeedUnit = "mph" | "kmh" | "ms" | "kn";
export type PrecipitationUnit = "inch" | "mm";
export type WeatherDetailLevel = "compact" | "standard" | "detailed";

export interface LocationWeatherSettings {
	// Location settings
	defaultLocationFormat: LocationFormat;
	gpsDecimalPlaces: number;
	mapLinkFormat: MapLinkFormat;
	locationSource: LocationSourceMode;
	geolocationTimeoutSeconds: number;
	geocodingProvider: GeocodingProvider;
	geocodingLanguage: string;
	googleMapsApiKey: string;

	// Map image settings
	includeMapByDefault: boolean;
	mapStyle: MapStyle;
	mapZoom: number;
	mapImageSize: MapImageSize;
	mapDisplayWidth: number;
	mapAttachmentFolder: string;

	// Graphics banner settings
	includeBannerByDefault: boolean;
	bannerTheme: BannerTheme;
	bannerDateFormat: BannerDateFormat;
	bannerDisplayWidth: number;
	bannerIncludeMiniMap: boolean;
	bannerAttachmentFolder: string;

	// Weather companion settings
	includeWeatherByDefault: boolean;
	weatherDetailLevel: WeatherDetailLevel;
	temperatureUnit: TemperatureUnit;
	windSpeedUnit: WindSpeedUnit;
	precipitationUnit: PrecipitationUnit;
	weatherIconStyle: WeatherIconStyle;
	weatherIconSize: number;
	weatherIconFolder: string;
	/** @deprecated Kept for backwards-compatible migration to `weatherIconStyle`. */
	showWeatherIcons?: boolean;

	// Inline text command & templates
	enableTextCommand: boolean;
	textCommandTrigger: string;
	locationOnlyTemplate: string;
	locationWithWeatherTemplate: string;
	weatherOnlyTemplate: string;
	mapOnlyTemplate: string;
	bannerOnlyTemplate: string;

	// Caching & notices
	cacheDurationSeconds: number;
	notifyOnIpFallback: boolean;
}

export const DEFAULT_SETTINGS: LocationWeatherSettings = {
	defaultLocationFormat: "full-address",
	gpsDecimalPlaces: 5,
	mapLinkFormat: "none",
	locationSource: "auto",
	geolocationTimeoutSeconds: 8,
	geocodingProvider: "nominatim",
	geocodingLanguage: "",
	googleMapsApiKey: "",

	includeMapByDefault: false,
	mapStyle: "osm",
	mapZoom: 15,
	mapImageSize: "standard",
	mapDisplayWidth: 480,
	mapAttachmentFolder: "",

	includeBannerByDefault: false,
	bannerTheme: "auto",
	bannerDateFormat: "locale",
	bannerDisplayWidth: 560,
	bannerIncludeMiniMap: false,
	bannerAttachmentFolder: "",

	includeWeatherByDefault: false,
	weatherDetailLevel: "standard",
	temperatureUnit: "fahrenheit",
	windSpeedUnit: "mph",
	precipitationUnit: "inch",
	weatherIconStyle: "emoji",
	weatherIconSize: 24,
	weatherIconFolder: "attachments/weather-icons",

	enableTextCommand: true,
	textCommandTrigger: "/loc",
	locationOnlyTemplate: "{{location}}",
	locationWithWeatherTemplate: "{{location}} — {{weather}}",
	weatherOnlyTemplate: "{{weather}}",
	mapOnlyTemplate: "{{map_image}}",
	bannerOnlyTemplate: "{{banner_image}}",

	cacheDurationSeconds: 60,
	notifyOnIpFallback: true,
};

export interface Coordinates {
	latitude: number;
	longitude: number;
	accuracyMeters?: number;
	source: "gps" | "ip";
}

export interface AddressComponents {
	houseNumber?: string;
	road?: string;
	placeName?: string;
	neighborhood?: string;
	city?: string;
	region?: string;
	regionCode?: string;
	postalCode?: string;
	country?: string;
	countryCode?: string;
	formattedFull?: string;
}

export interface ResolvedLocation {
	coordinates: Coordinates;
	address?: AddressComponents;
	timestamp: number;
}

export interface CurrentWeather {
	temperatureC: number;
	apparentTemperatureC: number;
	relativeHumidityPercent: number;
	weatherCode: number;
	windSpeedKmh: number;
	windDirectionDeg: number;
	precipitationMm: number;
	cloudCoverPercent: number;
	isDay: boolean;
	timestamp: number;
}

export interface HttpResponse {
	status: number;
	json: unknown;
	text: string;
}

export type HttpGetFn = (
	url: string,
	headers?: Record<string, string>
) => Promise<HttpResponse>;
