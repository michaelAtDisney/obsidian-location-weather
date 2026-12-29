import { obsidianHttpGet } from "./location";
import {
	Coordinates,
	CurrentWeather,
	HttpGetFn,
	LocationWeatherSettings,
} from "./types";

export interface WeatherCodeInfo {
	label: string;
	dayIcon: string;
	nightIcon: string;
}

/**
 * WMO Weather interpretation codes (WW) returned by Open-Meteo.
 */
const WMO_WEATHER_CODES: Record<number, WeatherCodeInfo> = {
	0: { label: "Clear sky", dayIcon: "☀️", nightIcon: "🌙" },
	1: { label: "Mainly clear", dayIcon: "🌤️", nightIcon: "🌙" },
	2: { label: "Partly cloudy", dayIcon: "⛅", nightIcon: "☁️" },
	3: { label: "Overcast", dayIcon: "☁️", nightIcon: "☁️" },
	45: { label: "Fog", dayIcon: "🌫️", nightIcon: "🌫️" },
	48: { label: "Depositing rime fog", dayIcon: "🌫️", nightIcon: "🌫️" },
	51: { label: "Light drizzle", dayIcon: "🌦️", nightIcon: "🌧️" },
	53: { label: "Moderate drizzle", dayIcon: "🌦️", nightIcon: "🌧️" },
	55: { label: "Dense drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
	56: { label: "Light freezing drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
	57: { label: "Dense freezing drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
	61: { label: "Slight rain", dayIcon: "🌦️", nightIcon: "🌧️" },
	63: { label: "Moderate rain", dayIcon: "🌧️", nightIcon: "🌧️" },
	65: { label: "Heavy rain", dayIcon: "🌧️", nightIcon: "🌧️" },
	66: { label: "Light freezing rain", dayIcon: "🌧️", nightIcon: "🌧️" },
	67: { label: "Heavy freezing rain", dayIcon: "🌧️", nightIcon: "🌧️" },
	71: { label: "Slight snow", dayIcon: "🌨️", nightIcon: "🌨️" },
	73: { label: "Moderate snow", dayIcon: "🌨️", nightIcon: "🌨️" },
	75: { label: "Heavy snow", dayIcon: "❄️", nightIcon: "❄️" },
	77: { label: "Snow grains", dayIcon: "🌨️", nightIcon: "🌨️" },
	80: { label: "Slight rain showers", dayIcon: "🌦️", nightIcon: "🌧️" },
	81: { label: "Moderate rain showers", dayIcon: "🌧️", nightIcon: "🌧️" },
	82: { label: "Violent rain showers", dayIcon: "⛈️", nightIcon: "⛈️" },
	85: { label: "Slight snow showers", dayIcon: "🌨️", nightIcon: "🌨️" },
	86: { label: "Heavy snow showers", dayIcon: "❄️", nightIcon: "❄️" },
	95: { label: "Thunderstorm", dayIcon: "⛈️", nightIcon: "⛈️" },
	96: { label: "Thunderstorm with slight hail", dayIcon: "⛈️", nightIcon: "⛈️" },
	99: { label: "Thunderstorm with heavy hail", dayIcon: "⛈️", nightIcon: "⛈️" },
};

export function describeWeatherCode(code: number, isDay = true): { label: string; icon: string } {
	const info = WMO_WEATHER_CODES[code];
	if (!info) {
		return { label: `Weather code ${code}`, icon: "🌡️" };
	}
	return {
		label: info.label,
		icon: isDay ? info.dayIcon : info.nightIcon,
	};
}

interface OpenMeteoResponse {
	current?: {
		temperature_2m?: number;
		apparent_temperature?: number;
		relative_humidity_2m?: number;
		weather_code?: number;
		wind_speed_10m?: number;
		wind_direction_10m?: number;
		precipitation?: number;
		cloud_cover?: number;
		is_day?: number;
	};
	error?: boolean;
	reason?: string;
}

export interface WeatherServiceOptions {
	httpGet?: HttpGetFn;
	now?: () => number;
}

interface CachedWeather {
	key: string;
	weather: CurrentWeather;
}

export class WeatherService {
	private httpGet: HttpGetFn;
	private now: () => number;
	private cache: CachedWeather | null = null;

	constructor(options: WeatherServiceOptions = {}) {
		this.httpGet = options.httpGet ?? obsidianHttpGet;
		this.now = options.now ?? (() => Date.now());
	}

	clearCache(): void {
		this.cache = null;
	}

	async getCurrentWeather(
		coords: Coordinates,
		settings: LocationWeatherSettings,
		forceRefresh = false
	): Promise<CurrentWeather> {
		const key = `${coords.latitude.toFixed(3)},${coords.longitude.toFixed(3)}`;
		const ttlMs = Math.max(0, settings.cacheDurationSeconds) * 1000;
		const now = this.now();

		if (
			!forceRefresh &&
			ttlMs > 0 &&
			this.cache &&
			this.cache.key === key &&
			now - this.cache.weather.timestamp <= ttlMs
		) {
			return this.cache.weather;
		}

		const params = new URLSearchParams({
			latitude: coords.latitude.toFixed(5),
			longitude: coords.longitude.toFixed(5),
			current: [
				"temperature_2m",
				"apparent_temperature",
				"relative_humidity_2m",
				"weather_code",
				"wind_speed_10m",
				"wind_direction_10m",
				"precipitation",
				"cloud_cover",
				"is_day",
			].join(","),
			temperature_unit: "celsius",
			wind_speed_unit: "kmh",
			precipitation_unit: "mm",
			timezone: "auto",
		});

		const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
		const res = await this.httpGet(url, { Accept: "application/json" });
		if (res.status < 200 || res.status >= 300 || !res.json || typeof res.json !== "object") {
			throw new Error(`Open-Meteo weather lookup failed (HTTP ${res.status})`);
		}

		const data = res.json as OpenMeteoResponse;
		if (data.error) {
			throw new Error(`Open-Meteo error: ${data.reason || "unknown error"}`);
		}
		const c = data.current;
		if (!c || typeof c.temperature_2m !== "number") {
			throw new Error("Open-Meteo returned an incomplete current weather payload.");
		}

		const weather: CurrentWeather = {
			temperatureC: c.temperature_2m,
			apparentTemperatureC:
				typeof c.apparent_temperature === "number"
					? c.apparent_temperature
					: c.temperature_2m,
			relativeHumidityPercent:
				typeof c.relative_humidity_2m === "number" ? c.relative_humidity_2m : 0,
			weatherCode: typeof c.weather_code === "number" ? c.weather_code : 0,
			windSpeedKmh: typeof c.wind_speed_10m === "number" ? c.wind_speed_10m : 0,
			windDirectionDeg:
				typeof c.wind_direction_10m === "number" ? c.wind_direction_10m : 0,
			precipitationMm: typeof c.precipitation === "number" ? c.precipitation : 0,
			cloudCoverPercent: typeof c.cloud_cover === "number" ? c.cloud_cover : 0,
			isDay: c.is_day !== 0,
			timestamp: this.now(),
		};

		this.cache = { key, weather };
		return weather;
	}
}
