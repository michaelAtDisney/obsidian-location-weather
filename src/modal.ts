import { App, FuzzyMatch, FuzzySuggestModal } from "obsidian";
import { InsertOption, buildInsertOptions } from "./suggestions";
import { LocationWeatherSettings } from "./types";

/**
 * Interactive fuzzy picker modal allowing the user to pick any location
 * precision level (from full address down to raw GPS coordinates), with or
 * without companion weather, or standalone weather.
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
			"Choose location precision (e.g. full address, city, gps, or add 'weather')..."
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
		if (option.includeWeather) {
			header.createSpan({
				cls: "loc-weather-badge loc-weather-badge-weather",
				text: option.mode === "weather-only" ? "Weather" : "+ Weather",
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
