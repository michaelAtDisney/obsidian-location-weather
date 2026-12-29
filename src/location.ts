import { requestUrl } from "obsidian";
import {
	AddressComponents,
	Coordinates,
	HttpGetFn,
	LocationWeatherSettings,
	ResolvedLocation,
} from "./types";

export const PLUGIN_USER_AGENT = "ObsidianLocationWeather/1.0.0 (+https://obsidian.md)";

/**
 * Default HTTP adapter backed by Obsidian's `requestUrl`, which bypasses
 * browser CORS restrictions across desktop (Electron) and mobile (Capacitor).
 */
export const obsidianHttpGet: HttpGetFn = async (url, headers) => {
	const response = await requestUrl({
		url,
		method: "GET",
		headers,
		throw: false,
	});
	let json: unknown = undefined;
	try {
		json = response.json;
	} catch {
		json = undefined;
	}
	return {
		status: response.status,
		json,
		text: response.text,
	};
};

export interface GeolocationProvider {
	getCurrentPosition(timeoutMs: number): Promise<Coordinates>;
}

/**
 * Browser / OS geolocation wrapper using `navigator.geolocation`.
 */
export const browserGeolocationProvider: GeolocationProvider = {
	getCurrentPosition(timeoutMs: number): Promise<Coordinates> {
		return new Promise((resolve, reject) => {
			if (typeof navigator === "undefined" || !navigator.geolocation) {
				reject(new Error("Device geolocation API is not available in this environment."));
				return;
			}
			navigator.geolocation.getCurrentPosition(
				(pos) => {
					resolve({
						latitude: pos.coords.latitude,
						longitude: pos.coords.longitude,
						accuracyMeters: pos.coords.accuracy,
						source: "gps",
					});
				},
				(err) => {
					reject(new Error(err.message || `Geolocation error (code ${err.code})`));
				},
				{
					enableHighAccuracy: true,
					timeout: timeoutMs,
					maximumAge: 30_000,
				}
			);
		});
	},
};

interface IpLocationResult {
	coordinates: Coordinates;
	fallbackAddress: AddressComponents;
}

interface IpWhoIsResponse {
	success?: boolean;
	message?: string;
	latitude?: number;
	longitude?: number;
	city?: string;
	region?: string;
	region_code?: string;
	postal?: string;
	country?: string;
	country_code?: string;
}

interface GeoJsResponse {
	latitude?: string;
	longitude?: string;
	city?: string;
	region?: string;
	country?: string;
	country_code?: string;
}

/**
 * Fetches an approximate location from public HTTPS IP-geolocation endpoints.
 * Used either when `locationSource === "ip-only"` or as a fallback when OS/GPS
 * geolocation is unavailable (common on Electron desktop builds).
 */
export async function fetchIpLocation(httpGet: HttpGetFn): Promise<IpLocationResult> {
	const errors: string[] = [];

	// Primary: ipwho.is (HTTPS, no key, structured city/region/postal/country)
	try {
		const res = await httpGet("https://ipwho.is/", {
			Accept: "application/json",
		});
		if (res.status >= 200 && res.status < 300 && res.json && typeof res.json === "object") {
			const data = res.json as IpWhoIsResponse;
			if (
				data.success !== false &&
				typeof data.latitude === "number" &&
				typeof data.longitude === "number"
			) {
				return {
					coordinates: {
						latitude: data.latitude,
						longitude: data.longitude,
						source: "ip",
					},
					fallbackAddress: {
						city: data.city || undefined,
						region: data.region || undefined,
						regionCode: data.region_code || undefined,
						postalCode: data.postal || undefined,
						country: data.country || undefined,
						countryCode: data.country_code || undefined,
					},
				};
			}
			errors.push(`ipwho.is: ${data.message || "invalid payload"}`);
		} else {
			errors.push(`ipwho.is: HTTP ${res.status}`);
		}
	} catch (err) {
		errors.push(`ipwho.is: ${err instanceof Error ? err.message : String(err)}`);
	}

	// Secondary fallback: get.geojs.io (HTTPS, no key)
	try {
		const res = await httpGet("https://get.geojs.io/v1/ip/geo.json", {
			Accept: "application/json",
		});
		if (res.status >= 200 && res.status < 300 && res.json && typeof res.json === "object") {
			const data = res.json as GeoJsResponse;
			const lat = Number(data.latitude);
			const lon = Number(data.longitude);
			if (Number.isFinite(lat) && Number.isFinite(lon)) {
				return {
					coordinates: {
						latitude: lat,
						longitude: lon,
						source: "ip",
					},
					fallbackAddress: {
						city: data.city || undefined,
						region: data.region || undefined,
						country: data.country || undefined,
						countryCode: data.country_code || undefined,
					},
				};
			}
			errors.push("geojs.io: invalid coordinates");
		} else {
			errors.push(`geojs.io: HTTP ${res.status}`);
		}
	} catch (err) {
		errors.push(`geojs.io: ${err instanceof Error ? err.message : String(err)}`);
	}

	throw new Error(`IP geolocation failed (${errors.join("; ")})`);
}

interface NominatimResponse {
	display_name?: string;
	name?: string;
	address?: {
		house_number?: string;
		road?: string;
		pedestrian?: string;
		footway?: string;
		path?: string;
		neighbourhood?: string;
		suburb?: string;
		quarter?: string;
		city_district?: string;
		borough?: string;
		city?: string;
		town?: string;
		village?: string;
		municipality?: string;
		hamlet?: string;
		county?: string;
		state?: string;
		province?: string;
		region?: string;
		"ISO3166-2-lvl4"?: string;
		postcode?: string;
		country?: string;
		country_code?: string;
	};
}

export function parseNominatimAddress(data: NominatimResponse): AddressComponents {
	const a = data.address ?? {};
	const isoRegion = a["ISO3166-2-lvl4"];
	const regionCode =
		isoRegion && isoRegion.includes("-") ? isoRegion.split("-").slice(1).join("-") : undefined;

	return {
		houseNumber: a.house_number,
		road: a.road ?? a.pedestrian ?? a.footway ?? a.path,
		placeName: data.name || undefined,
		neighborhood:
			a.neighbourhood ?? a.suburb ?? a.quarter ?? a.city_district ?? a.borough,
		city: a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet,
		region: a.state ?? a.province ?? a.region ?? a.county,
		regionCode,
		postalCode: a.postcode,
		country: a.country,
		countryCode: a.country_code?.toUpperCase(),
		formattedFull: data.display_name,
	};
}

interface BigDataCloudResponse {
	locality?: string;
	city?: string;
	principalSubdivision?: string;
	principalSubdivisionCode?: string;
	postcode?: string;
	countryName?: string;
	countryCode?: string;
	localityInfo?: {
		administrative?: Array<{ name?: string; order?: number }>;
	};
}

export function parseBigDataCloudAddress(data: BigDataCloudResponse): AddressComponents {
	const regionCode = data.principalSubdivisionCode?.includes("-")
		? data.principalSubdivisionCode.split("-").slice(1).join("-")
		: data.principalSubdivisionCode;

	const city = data.city || data.locality || undefined;
	const neighborhood =
		data.locality && data.city && data.locality !== data.city ? data.locality : undefined;

	return {
		neighborhood,
		city,
		region: data.principalSubdivision || undefined,
		regionCode: regionCode || undefined,
		postalCode: data.postcode || undefined,
		country: data.countryName || undefined,
		countryCode: data.countryCode?.toUpperCase() || undefined,
	};
}

interface GoogleGeocodeResponse {
	status?: string;
	error_message?: string;
	results?: Array<{
		formatted_address?: string;
		address_components?: Array<{
			long_name: string;
			short_name: string;
			types: string[];
		}>;
	}>;
}

export function parseGoogleGeocodeAddress(data: GoogleGeocodeResponse): AddressComponents {
	const first = data.results?.[0];
	if (!first) {
		return {};
	}
	const comps = first.address_components ?? [];
	const find = (type: string) => comps.find((c) => c.types.includes(type));

	const houseNumber = find("street_number")?.long_name;
	const road = find("route")?.long_name;
	const neighborhood =
		find("neighborhood")?.long_name ??
		find("sublocality_level_1")?.long_name ??
		find("sublocality")?.long_name;
	const city =
		find("locality")?.long_name ??
		find("postal_town")?.long_name ??
		find("administrative_area_level_2")?.long_name;
	const regionComp = find("administrative_area_level_1");
	const postalCode = find("postal_code")?.long_name;
	const countryComp = find("country");

	return {
		houseNumber,
		road,
		neighborhood,
		city,
		region: regionComp?.long_name,
		regionCode: regionComp?.short_name,
		postalCode,
		country: countryComp?.long_name,
		countryCode: countryComp?.short_name,
		formattedFull: first.formatted_address,
	};
}

/**
 * Reverse-geocodes coordinates to structured address components using the
 * configured provider (OpenStreetMap Nominatim by default — free, no API key).
 */
export async function reverseGeocode(
	coords: Coordinates,
	settings: LocationWeatherSettings,
	httpGet: HttpGetFn
): Promise<AddressComponents> {
	const lang = settings.geocodingLanguage.trim();

	if (settings.geocodingProvider === "google") {
		const apiKey = settings.googleMapsApiKey.trim();
		if (!apiKey) {
			throw new Error(
				"Google Maps Geocoding requires an API key in Location & Weather settings (or switch provider to OpenStreetMap Nominatim)."
			);
		}
		const params = new URLSearchParams({
			latlng: `${coords.latitude},${coords.longitude}`,
			key: apiKey,
		});
		if (lang) {
			params.set("language", lang);
		}
		const res = await httpGet(
			`https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`
		);
		if (res.status < 200 || res.status >= 300 || !res.json || typeof res.json !== "object") {
			throw new Error(`Google Geocoding returned HTTP ${res.status}`);
		}
		const data = res.json as GoogleGeocodeResponse;
		if (data.status && data.status !== "OK" && data.status !== "ZERO_RESULTS") {
			throw new Error(
				`Google Geocoding error: ${data.status}${data.error_message ? ` (${data.error_message})` : ""}`
			);
		}
		return parseGoogleGeocodeAddress(data);
	}

	if (settings.geocodingProvider === "bigdatacloud") {
		const params = new URLSearchParams({
			latitude: String(coords.latitude),
			longitude: String(coords.longitude),
			localityLanguage: lang || "en",
		});
		const res = await httpGet(
			`https://api.bigdatacloud.net/data/reverse-geocode-client?${params.toString()}`,
			{ Accept: "application/json" }
		);
		if (res.status < 200 || res.status >= 300 || !res.json || typeof res.json !== "object") {
			throw new Error(`BigDataCloud reverse geocoding returned HTTP ${res.status}`);
		}
		return parseBigDataCloudAddress(res.json as BigDataCloudResponse);
	}

	// Default: OpenStreetMap Nominatim (free, no key required)
	const params = new URLSearchParams({
		format: "jsonv2",
		lat: String(coords.latitude),
		lon: String(coords.longitude),
		addressdetails: "1",
		zoom: "18",
	});
	const headers: Record<string, string> = {
		Accept: "application/json",
		"User-Agent": PLUGIN_USER_AGENT,
	};
	if (lang) {
		headers["Accept-Language"] = lang;
	}
	const res = await httpGet(
		`https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
		headers
	);
	if (res.status < 200 || res.status >= 300 || !res.json || typeof res.json !== "object") {
		throw new Error(`Nominatim reverse geocoding returned HTTP ${res.status}`);
	}
	return parseNominatimAddress(res.json as NominatimResponse);
}

export interface LocationServiceOptions {
	httpGet?: HttpGetFn;
	geolocation?: GeolocationProvider;
	now?: () => number;
	onIpFallback?: (gpsReason: string) => void;
}

export class LocationService {
	private httpGet: HttpGetFn;
	private geolocation: GeolocationProvider;
	private now: () => number;
	private onIpFallback?: (gpsReason: string) => void;
	private cache: ResolvedLocation | null = null;

	constructor(options: LocationServiceOptions = {}) {
		this.httpGet = options.httpGet ?? obsidianHttpGet;
		this.geolocation = options.geolocation ?? browserGeolocationProvider;
		this.now = options.now ?? (() => Date.now());
		this.onIpFallback = options.onIpFallback;
	}

	clearCache(): void {
		this.cache = null;
	}

	async getCurrentLocation(
		settings: LocationWeatherSettings,
		options: { needsAddress: boolean; forceRefresh?: boolean }
	): Promise<ResolvedLocation> {
		const ttlMs = Math.max(0, settings.cacheDurationSeconds) * 1000;
		const now = this.now();

		if (
			!options.forceRefresh &&
			ttlMs > 0 &&
			this.cache &&
			now - this.cache.timestamp <= ttlMs &&
			(!options.needsAddress || this.cache.address !== undefined)
		) {
			return this.cache;
		}

		// Reuse fresh cached coordinates if we only lacked reverse-geocoded address
		let coords: Coordinates | null = null;
		let ipFallbackAddress: AddressComponents | undefined;

		if (
			!options.forceRefresh &&
			ttlMs > 0 &&
			this.cache &&
			now - this.cache.timestamp <= ttlMs
		) {
			coords = this.cache.coordinates;
			ipFallbackAddress = this.cache.address;
		}

		if (!coords) {
			const timeoutMs = Math.max(2, settings.geolocationTimeoutSeconds) * 1000;

			if (settings.locationSource === "ip-only") {
				const ipRes = await fetchIpLocation(this.httpGet);
				coords = ipRes.coordinates;
				ipFallbackAddress = ipRes.fallbackAddress;
			} else if (settings.locationSource === "gps-only") {
				coords = await this.geolocation.getCurrentPosition(timeoutMs);
			} else {
				// "auto": try OS/device GPS first, gracefully fall back to IP geolocation
				try {
					coords = await this.geolocation.getCurrentPosition(timeoutMs);
				} catch (gpsErr) {
					const reason = gpsErr instanceof Error ? gpsErr.message : String(gpsErr);
					const ipRes = await fetchIpLocation(this.httpGet);
					coords = ipRes.coordinates;
					ipFallbackAddress = ipRes.fallbackAddress;
					if (settings.notifyOnIpFallback && this.onIpFallback) {
						this.onIpFallback(reason);
					}
				}
			}
		}

		let address: AddressComponents | undefined = ipFallbackAddress;
		if (options.needsAddress) {
			if (coords.source === "gps") {
				address = await reverseGeocode(coords, settings, this.httpGet);
			} else {
				// For IP-derived coordinates, still enrich via reverse geocode if possible,
				// but gracefully fall back to the IP provider's city/region/country.
				try {
					const geocoded = await reverseGeocode(coords, settings, this.httpGet);
					address = {
						...ipFallbackAddress,
						...stripUndefined(geocoded),
					};
				} catch {
					address = ipFallbackAddress;
				}
			}
		}

		const resolved: ResolvedLocation = {
			coordinates: coords,
			address,
			timestamp: this.now(),
		};
		this.cache = resolved;
		return resolved;
	}
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
	const result: Partial<T> = {};
	for (const [k, v] of Object.entries(obj)) {
		if (v !== undefined && v !== "") {
			(result as Record<string, unknown>)[k] = v;
		}
	}
	return result;
}
