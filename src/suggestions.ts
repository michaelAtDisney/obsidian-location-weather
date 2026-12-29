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
	mode: "location" | "weather-only" | "map-only" | "banner-only";
	format: LocationFormat;
	includeWeather: boolean;
	includeMap: boolean;
	includeBanner: boolean;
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
 * command trigger (e.g., `/loc`, `/location`, `/loc gps +w`, `/loc city +m`, `/loc banner`).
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
 * Builds the full catalog of selectable location, weather, map, and graphics
 * banner insertion options.
 */
export function buildInsertOptions(settings: LocationWeatherSettings): InsertOption[] {
	const options: InsertOption[] = [];
	const defaultMeta = getLocationFormatMeta(settings.defaultLocationFormat);
	const defW = settings.includeWeatherByDefault;
	const defM = settings.includeMapByDefault;
	const defB = settings.includeBannerByDefault;

	const seenCombos = new Set<string>();
	const pushLocationCombo = (
		format: LocationFormat,
		includeWeather: boolean,
		includeMap: boolean,
		opts: {
			includeBanner?: boolean;
			isDefault?: boolean;
			inCompactMenu?: boolean;
			titleOverride?: string;
		} = {}
	) => {
		const includeBanner = opts.includeBanner ?? false;
		const comboKey = `loc|${format}|${includeWeather ? 1 : 0}|${includeMap ? 1 : 0}|${includeBanner ? 1 : 0}`;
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
			id: `${opts.isDefault ? "default-" : ""}${format}${includeWeather ? "-w" : ""}${includeMap ? "-m" : ""}${includeBanner ? "-b" : ""}`,
			title,
			subtitle: buildComboSubtitle(meta.example, includeWeather, includeMap),
			mode: "location",
			format,
			includeWeather,
			includeMap,
			includeBanner,
			isDefault: opts.isDefault,
			inCompactMenu: opts.inCompactMenu,
			keywords: [
				...(opts.isDefault ? ["default"] : []),
				...meta.keywords,
				...(includeWeather ? ["weather", "+w", "temp", "wx"] : ["plain"]),
				...(includeMap ? ["map", "+m", "pin", "image"] : []),
				...(includeBanner ? ["banner", "+b", "card", "graphic"] : []),
			],
		});
	};

	// 1. Primary default combo
	pushLocationCombo(defaultMeta.id, defW, defM, {
		includeBanner: defB,
		isDefault: true,
		inCompactMenu: true,
	});

	// 2. Quick companion toggles for default format
	pushLocationCombo(defaultMeta.id, !defW, defM, { inCompactMenu: true });
	pushLocationCombo(defaultMeta.id, defW, !defM, { inCompactMenu: true });
	pushLocationCombo(defaultMeta.id, true, true, { inCompactMenu: true });
	pushLocationCombo(defaultMeta.id, false, false, { inCompactMenu: false });

	// 3. Graphics banner (Weather + Location + Date/Time) right in the default menu!
	options.push({
		id: `banner-${defaultMeta.id}`,
		title: `Graphics banner (${defaultMeta.shortLabel})`,
		subtitle: "Visual weather, location & date/time banner PNG",
		mode: "banner-only",
		format: defaultMeta.id,
		includeWeather: true,
		includeMap: false,
		includeBanner: true,
		inCompactMenu: true,
		keywords: [
			"banner",
			"+b",
			"card",
			"graphic",
			"visual",
			"weather",
			"date",
			"time",
			"default",
			...defaultMeta.keywords,
		],
	});

	options.push({
		id: `banner-map-${defaultMeta.id}`,
		title: `Graphics banner + Map (${defaultMeta.shortLabel})`,
		subtitle: "Visual weather/location/date-time banner + pinned map image",
		mode: "banner-only",
		format: defaultMeta.id,
		includeWeather: true,
		includeMap: true,
		includeBanner: true,
		inCompactMenu: false,
		keywords: [
			"banner",
			"+b",
			"card",
			"graphic",
			"visual",
			"weather",
			"map",
			"+m",
			"default",
			...defaultMeta.keywords,
		],
	});

	// 4. Remaining location precision levels (plain, shown in default menu)
	for (const meta of LOCATION_FORMATS) {
		if (meta.id === defaultMeta.id) continue;
		pushLocationCombo(meta.id, false, false, { inCompactMenu: true });
	}

	// 5. Standalone companion weather & standalone map image
	options.push({
		id: "weather-only",
		title: "Current weather only",
		subtitle: "Insert current temperature, conditions, humidity & wind",
		mode: "weather-only",
		format: "gps-decimal",
		includeWeather: true,
		includeMap: false,
		includeBanner: false,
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
		includeBanner: false,
		inCompactMenu: true,
		keywords: ["map", "image", "pin", "static", "only", "+m"],
	});

	// 6. Remaining precision levels with +Weather, +Map, +Weather & Map, and Banner
	for (const meta of LOCATION_FORMATS) {
		if (meta.id === defaultMeta.id) continue;
		pushLocationCombo(meta.id, true, false);
		pushLocationCombo(meta.id, false, true);
		pushLocationCombo(meta.id, true, true);
		options.push({
			id: `banner-${meta.id}`,
			title: `Graphics banner (${meta.shortLabel})`,
			subtitle: `${meta.example} — visual weather, location & date/time banner PNG`,
			mode: "banner-only",
			format: meta.id,
			includeWeather: true,
			includeMap: false,
			includeBanner: true,
			keywords: [
				"banner",
				"+b",
				"card",
				"graphic",
				"visual",
				"weather",
				...meta.keywords,
			],
		});
		options.push({
			id: `banner-map-${meta.id}`,
			title: `Graphics banner + Map (${meta.shortLabel})`,
			subtitle: `${meta.example} — visual banner + pinned map image`,
			mode: "banner-only",
			format: meta.id,
			includeWeather: true,
			includeMap: true,
			includeBanner: true,
			keywords: [
				"banner",
				"+b",
				"card",
				"graphic",
				"visual",
				"weather",
				"map",
				"+m",
				...meta.keywords,
			],
		});
	}

	return options;
}

const WEATHER_MODIFIER_TOKENS = new Set(["+w", "w", "weather", "wx"]);
const MAP_MODIFIER_TOKENS = new Set(["+m", "m", "map"]);
const BANNER_MODIFIER_TOKENS = new Set(["+b", "b", "banner", "card"]);

/**
 * Filters `buildInsertOptions` for inline text commands.
 * Supports natural queries like:
 * - "" -> default + companion toggles + banner + precision ladder + weather/map only
 * - "banner" or "+b" -> graphics banner options
 * - "city banner" -> City & state / City & country graphics banners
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
	const wantsBanner = tokens.some((t) => BANNER_MODIFIER_TOKENS.has(t));
	const otherTokens = tokens.filter(
		(t) =>
			!WEATHER_MODIFIER_TOKENS.has(t) &&
			!MAP_MODIFIER_TOKENS.has(t) &&
			!BANNER_MODIFIER_TOKENS.has(t)
	);

	return all.filter((opt) => {
		if (wantsBanner && !opt.includeBanner) return false;
		if (wantsWeather && !opt.includeWeather) return false;
		if (wantsMap && !opt.includeMap) return false;

		// Keep single-modifier menus focused and uncluttered
		if (wantsBanner && !wantsMap && otherTokens.length === 0) {
			return opt.includeBanner && !opt.includeMap;
		}
		if (wantsWeather && !wantsMap && !wantsBanner && otherTokens.length === 0) {
			return opt.includeWeather && !opt.includeBanner && (!opt.includeMap || opt.isDefault);
		}
		if (wantsMap && !wantsWeather && !wantsBanner && otherTokens.length === 0) {
			return opt.includeMap && !opt.includeBanner;
		}
		if (otherTokens.length === 0) {
			return true;
		}

		const haystack = `${opt.title} ${opt.subtitle} ${opt.keywords.join(" ")}`.toLowerCase();
		return otherTokens.every((tok) => haystack.includes(tok));
	});
}
