import {
	LOCATION_FORMATS,
	LocationFormat,
	LocationWeatherSettings,
} from "./types";
import { getLocationFormatMeta } from "./formatting";

export interface InsertOption {
	id: string;
	title: string;
	subtitle: string;
	mode: "location" | "weather-only";
	format: LocationFormat;
	includeWeather: boolean;
	isDefault?: boolean;
	keywords: string[];
}

export interface TriggerMatch {
	startCh: number;
	query: string;
}

function escapeRegExp(str: string): string {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks whether the text before the cursor ends with a valid inline text
 * command trigger (e.g., `/loc`, `/location`, `/loc gps +w`).
 * Requires start-of-line or whitespace immediately before the trigger so URLs
 * and file paths do not falsely trigger suggestions.
 */
export function parseTextCommandTrigger(
	lineBeforeCursor: string,
	rawTrigger: string
): TriggerMatch | null {
	const trigger = rawTrigger.trim();
	if (!trigger) {
		return null;
	}

	// If default `/loc` is configured, also accept `/location` seamlessly.
	const altTrigger =
		trigger.toLowerCase() === "/loc" ? "/location" : null;
	const triggerPattern = altTrigger
		? `(?:${escapeRegExp(altTrigger)}|${escapeRegExp(trigger)})`
		: escapeRegExp(trigger);

	// Match trigger at start of line or after whitespace, followed by optional space + query
	const regex = new RegExp(`(?:^|\\s)(${triggerPattern})(?:\\s+(.*))?$`, "i");
	const match = regex.exec(lineBeforeCursor);
	if (!match) {
		return null;
	}

	const matchedTrigger = match[1];
	const fullMatchStart = match.index;
	const leadingSpaceOffset = match[0].startsWith(matchedTrigger) ? 0 : 1;
	const startCh = fullMatchStart + leadingSpaceOffset;
	const query = (match[2] ?? "").trim();

	return { startCh, query };
}

/**
 * Builds the full catalog of selectable location & weather insertion options,
 * ordered so the user's defaults appear first, followed by the full precision
 * ladder (resolved address -> GPS coordinates) and companion weather variants.
 */
export function buildInsertOptions(settings: LocationWeatherSettings): InsertOption[] {
	const options: InsertOption[] = [];
	const defaultMeta = getLocationFormatMeta(settings.defaultLocationFormat);

	// 1. Default format (with user's default weather preference)
	options.push({
		id: `default-${defaultMeta.id}-${settings.includeWeatherByDefault ? "w" : "plain"}`,
		title: settings.includeWeatherByDefault
			? `${defaultMeta.label} + Weather (Default)`
			: `${defaultMeta.label} (Default)`,
		subtitle: defaultMeta.example,
		mode: "location",
		format: defaultMeta.id,
		includeWeather: settings.includeWeatherByDefault,
		isDefault: true,
		keywords: [
			"default",
			...defaultMeta.keywords,
			...(settings.includeWeatherByDefault ? ["weather", "+w", "temp"] : []),
		],
	});

	// 2. Companion toggle of the default format (always 1 arrow-key away!)
	options.push({
		id: `default-${defaultMeta.id}-${settings.includeWeatherByDefault ? "plain" : "w"}`,
		title: settings.includeWeatherByDefault
			? `${defaultMeta.label} (Location only)`
			: `${defaultMeta.label} + Weather`,
		subtitle: settings.includeWeatherByDefault
			? `${defaultMeta.example} (without weather)`
			: `${defaultMeta.example} — with current weather`,
		mode: "location",
		format: defaultMeta.id,
		includeWeather: !settings.includeWeatherByDefault,
		keywords: [
			"default",
			...defaultMeta.keywords,
			...(settings.includeWeatherByDefault ? ["plain", "only", "no-weather"] : ["weather", "+w", "temp"]),
		],
	});

	// 3. All remaining location precision levels (without weather)
	for (const meta of LOCATION_FORMATS) {
		if (meta.id === defaultMeta.id) continue;
		options.push({
			id: `${meta.id}-plain`,
			title: meta.label,
			subtitle: meta.example,
			mode: "location",
			format: meta.id,
			includeWeather: false,
			keywords: [...meta.keywords, "plain"],
		});
	}

	// 4. All remaining location precision levels (+ Weather companion)
	for (const meta of LOCATION_FORMATS) {
		if (meta.id === defaultMeta.id) continue;
		options.push({
			id: `${meta.id}-w`,
			title: `${meta.label} + Weather`,
			subtitle: `${meta.example} — with current weather`,
			mode: "location",
			format: meta.id,
			includeWeather: true,
			keywords: [...meta.keywords, "weather", "+w", "temp"],
		});
	}

	// 5. Standalone current weather option
	options.push({
		id: "weather-only",
		title: "Current weather only",
		subtitle: "Insert current temperature, conditions, humidity & wind",
		mode: "weather-only",
		format: "gps-decimal",
		includeWeather: true,
		keywords: ["weather", "temp", "temperature", "forecast", "climate", "only", "+w"],
	});

	return options;
}

/**
 * Filters `buildInsertOptions` for inline text commands.
 * Supports natural queries like:
 * - "" -> default options + full precision ladder + weather
 * - "gps" -> GPS DMS & Decimal options
 * - "city +w" or "city weather" -> City formats with weather
 * - "+w" or "weather" -> Location + Weather options & Weather only
 */
export function filterInsertOptions(
	query: string,
	settings: LocationWeatherSettings
): InsertOption[] {
	const all = buildInsertOptions(settings);
	const trimmed = query.trim().toLowerCase();

	if (!trimmed) {
		// Show a clean, scannable default menu:
		// Default, Companion Default, the other 7 precision levels (plain), and Weather only.
		// (Users can type `+w` or `weather` to filter all +Weather variants.)
		const compact: InsertOption[] = [];
		for (const opt of all) {
			if (
				opt.isDefault ||
				opt.id.startsWith("default-") ||
				opt.mode === "weather-only" ||
				!opt.includeWeather
			) {
				compact.push(opt);
			}
		}
		return compact;
	}

	const tokens = trimmed.split(/\s+/).filter(Boolean);
	const wantsWeather = tokens.some(
		(t) => t === "+w" || t === "w" || t === "weather" || t === "wx"
	);
	const nonWeatherTokens = tokens.filter(
		(t) => t !== "+w" && t !== "w" && t !== "weather" && t !== "wx"
	);

	return all.filter((opt) => {
		if (wantsWeather && !opt.includeWeather) {
			return false;
		}
		if (nonWeatherTokens.length === 0) {
			// Pure weather query: prioritize default+weather, weather-only, and +weather options
			return opt.includeWeather;
		}
		const haystack = `${opt.title} ${opt.subtitle} ${opt.keywords.join(" ")}`.toLowerCase();
		return nonWeatherTokens.every((tok) => haystack.includes(tok));
	});
}
