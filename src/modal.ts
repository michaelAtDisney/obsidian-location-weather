import { App, FuzzyMatch, FuzzySuggestModal } from "obsidian";
import { InsertOption, buildInsertOptions } from "./suggestions";
import { LocationWeatherSettings } from "./types";

/**
 * Interactive fuzzy picker modal allowing the user to pick any location
 * precision level (from full address down to raw GPS coordinates), with or
 * without companion weather and embedded map image.
 */
export class LocationFormatPickerModal extends FuzzySuggestModal<InsertOption> {
	private options: InsertOption[];
	private onChoose: (option: InsertOption) => void;

	constructor(
		app: App,
		settings: LocationWeatherSettings,
		onChoose: (option: InsertOption) => void
	) {
		super(app);
		this.options = buildInsertOptions(settings);
		this.onChoose = onChoose;
		this.setPlaceholder(
			"Choose format (e.g. full address, city, gps, + 'weather', 'map', or 'banner')..."
		);
	}

	getItems(): InsertOption[] {
		return this.options;
	}

	getItemText(item: InsertOption): string {
		return `${item.title} ${item.keywords.join(" ")}`;
	}

	renderSuggestion(match: FuzzyMatch<InsertOption>, el: HTMLElement): void {
		const option = match.item;
		const container = el.createDiv({ cls: "loc-weather-suggestion" });
		const header = container.createDiv({ cls: "loc-weather-suggestion-header" });
		header.createSpan({
			cls: "loc-weather-suggestion-title",
			text: option.title,
		});
		const badges = header.createDiv({ cls: "loc-weather-badges" });
		if (option.includeBanner) {
			badges.createSpan({
				cls: "loc-weather-badge loc-weather-badge-banner",
				text: "Banner",
			});
		}
		if (option.includeWeather && option.mode !== "banner-only") {
			badges.createSpan({
				cls: "loc-weather-badge loc-weather-badge-weather",
				text: option.mode === "weather-only" ? "Weather" : "+ Weather",
			});
		}
		if (option.includeMap) {
			badges.createSpan({
				cls: "loc-weather-badge loc-weather-badge-map",
				text: option.mode === "map-only" ? "Map" : "+ Map",
			});
		}
		container.createDiv({
			cls: "loc-weather-suggestion-sub",
			text: option.subtitle,
		});
	}

	onChooseItem(item: InsertOption, _evt: MouseEvent | KeyboardEvent): void {
		this.onChoose(item);
	}
}
