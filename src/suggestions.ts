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
	mode: "location" | "weather-only" | "map-only";
	format: LocationFormat;
	includeWeather: boolean;
	includeMap: boolean;
	isDefault?: boolean;
	inCompactMenu?: boolean;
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
 * command trigger (e.g., `/loc`, `/location`, `/loc gps +w`, `/loc city +m`).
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

function buildComboLabel(
	base: string,
	includeWeather: boolean,
	includeMap: boolean,
	suffix = ""
): string {
	const extras: string[] = [];
	if (includeWeather) extras.push("Weather");
	if (includeMap) extras.push("Map");
	const extraText = extras.length > 0 ? ` + ${extras.join(" & ")}` : "";
	return `${base}${extraText}${suffix}`;
}

function buildComboSubtitle(
	example: string,
	includeWeather: boolean,
	includeMap: boolean
): string {
	if (includeWeather && includeMap) {
		return `${example} — with current weather & embedded map`;
	}
	if (includeWeather) {
		return `${example} — with current weather`;
	}
	if (includeMap) {
		return `${example} — with embedded map image`;
	}
	return example;
}

/**
 * Builds the full catalog of selectable location, weather, and map insertion
 * options, ordered so the user's defaults appear first, followed by companion
 * weather/map presets, the full precision ladder, and standalone weather/map.
 */
export function buildInsertOptions(settings: LocationWeatherSettings): InsertOption[] {
	const options: InsertOption[] = [];
	const defaultMeta = getLocationFormatMeta(settings.defaultLocationFormat);
	const defW = settings.includeWeatherByDefault;
	const defM = settings.includeMapByDefault;

	const seenCombos = new Set<string>();
	const pushLocationCombo = (
		format: LocationFormat,
		includeWeather: boolean,
		includeMap: boolean,
		opts: { isDefault?: boolean; inCompactMenu?: boolean; titleOverride?: string } = {}
	) => {
		const comboKey = `${format}|${includeWeather ? 1 : 0}|${includeMap ? 1 : 0}`;
		if (seenCombos.has(comboKey)) return;
		seenCombos.add(comboKey);

		const meta = getLocationFormatMeta(format);
		const title =
			opts.titleOverride ??
			buildComboLabel(
				meta.label,
				includeWeather,
				includeMap,
				opts.isDefault ? " (Default)" : ""
			);

		options.push({
			id: `${opts.isDefault ? "default-" : ""}${format}${includeWeather ? "-w" : ""}${includeMap ? "-m" : ""}`,
			title,
			subtitle: buildComboSubtitle(meta.example, includeWeather, includeMap),
			mode: "location",
			format,
			includeWeather,
			includeMap,
			isDefault: opts.isDefault,
			inCompactMenu: opts.inCompactMenu,
			keywords: [
				...(opts.isDefault ? ["default"] : []),
				...meta.keywords,
				...(includeWeather ? ["weather", "+w", "temp", "wx"] : ["plain"]),
				...(includeMap ? ["map", "+m", "pin", "image"] : []),
			],
		});
	};

	// 1. Primary default combo
	pushLocationCombo(defaultMeta.id, defW, defM, {
		isDefault: true,
		inCompactMenu: true,
	});

	// 2. Quick companion toggles for default format (always right at the top!)
	pushLocationCombo(defaultMeta.id, !defW, defM, { inCompactMenu: true });
	pushLocationCombo(defaultMeta.id, defW, !defM, { inCompactMenu: true });
	pushLocationCombo(defaultMeta.id, true, true, { inCompactMenu: true });
	pushLocationCombo(defaultMeta.id, false, false, { inCompactMenu: false });

	// 3. Remaining location precision levels (plain, shown in default menu)
	for (const meta of LOCATION_FORMATS) {
		if (meta.id === defaultMeta.id) continue;
		pushLocationCombo(meta.id, false, false, { inCompactMenu: true });
	}

	// 4. Standalone companion weather & standalone map image
	options.push({
		id: "weather-only",
		title: "Current weather only",
		subtitle: "Insert current temperature, conditions, humidity & wind",
		mode: "weather-only",
		format: "gps-decimal",
		includeWeather: true,
		includeMap: false,
		inCompactMenu: true,
		keywords: ["weather", "temp", "temperature", "forecast", "climate", "only", "+w", "wx"],
	});

	options.push({
		id: "map-only",
		title: "Map of current location only",
		subtitle: "Save & embed a pinned map image of your current coordinates",
		mode: "map-only",
		format: "gps-decimal",
		includeWeather: false,
		includeMap: true,
		inCompactMenu: true,
		keywords: ["map", "image", "pin", "static", "only", "+m"],
	});

	// 5. Remaining precision levels with +Weather, +Map, and +Weather & Map
	for (const meta of LOCATION_FORMATS) {
		if (meta.id === defaultMeta.id) continue;
		pushLocationCombo(meta.id, true, false);
		pushLocationCombo(meta.id, false, true);
		pushLocationCombo(meta.id, true, true);
	}

	return options;
}

const WEATHER_MODIFIER_TOKENS = new Set(["+w", "w", "weather", "wx"]);
const MAP_MODIFIER_TOKENS = new Set(["+m", "m", "map"]);

/**
 * Filters `buildInsertOptions` for inline text commands.
 * Supports natural queries like:
 * - "" -> default + companion toggles + precision ladder + weather/map only
 * - "gps" -> GPS DMS & Decimal options
 * - "city +w" -> City formats with weather
 * - "city +m" or "city map" -> City formats with embedded map
 * - "gps +m +w" -> GPS formats with both weather & map
 */
export function filterInsertOptions(
	query: string,
	settings: LocationWeatherSettings
): InsertOption[] {
	const all = buildInsertOptions(settings);
	const trimmed = query.trim().toLowerCase();

	if (!trimmed) {
		return all.filter((opt) => opt.inCompactMenu);
	}

	const tokens = trimmed.split(/\s+/).filter(Boolean);
	const wantsWeather = tokens.some((t) => WEATHER_MODIFIER_TOKENS.has(t));
	const wantsMap = tokens.some((t) => MAP_MODIFIER_TOKENS.has(t));
	const otherTokens = tokens.filter(
		(t) => !WEATHER_MODIFIER_TOKENS.has(t) && !MAP_MODIFIER_TOKENS.has(t)
	);

	return all.filter((opt) => {
		if (wantsWeather && !opt.includeWeather) return false;
		if (wantsMap && !opt.includeMap) return false;

		// If the user explicitly typed ONLY +w (without +m), don't clutter with +m unless default
		if (wantsWeather && !wantsMap && otherTokens.length === 0) {
			return opt.includeWeather && (!opt.includeMap || opt.isDefault);
		}
		if (wantsMap && !wantsWeather && otherTokens.length === 0) {
			return opt.includeMap;
		}
		if (otherTokens.length === 0) {
			return true;
		}

		const haystack = `${opt.title} ${opt.subtitle} ${opt.keywords.join(" ")}`.toLowerCase();
		return otherTokens.every((tok) => haystack.includes(tok));
	});
}
