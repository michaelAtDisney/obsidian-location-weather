import {
	App,
	Editor,
	EditorPosition,
	EditorSuggest,
	EditorSuggestContext,
	EditorSuggestTriggerInfo,
	TFile,
} from "obsidian";
import {
	InsertOption,
	filterInsertOptions,
	parseTextCommandTrigger,
} from "./suggestions";
import type LocationWeatherPlugin from "./main";

/**
 * Inline text command autocomplete (e.g. type `/loc`, `/location`, `/loc gps`,
 * `/loc city +w`, `/loc weather` directly in any Markdown note).
 */
export class LocationTextCommandSuggest extends EditorSuggest<InsertOption> {
	private plugin: LocationWeatherPlugin;

	constructor(app: App, plugin: LocationWeatherPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onTrigger(
		cursor: EditorPosition,
		editor: Editor,
		_file: TFile | null
	): EditorSuggestTriggerInfo | null {
		if (!this.plugin.settings.enableTextCommand) {
			return null;
		}

		const lineBeforeCursor = editor.getLine(cursor.line).slice(0, cursor.ch);
		const match = parseTextCommandTrigger(
			lineBeforeCursor,
			this.plugin.settings.textCommandTrigger
		);
		if (!match) {
			return null;
		}

		return {
			start: { line: cursor.line, ch: match.startCh },
			end: cursor,
			query: match.query,
		};
	}

	getSuggestions(context: EditorSuggestContext): InsertOption[] {
		return filterInsertOptions(context.query, this.plugin.settings);
	}

	renderSuggestion(option: InsertOption, el: HTMLElement): void {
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

	selectSuggestion(option: InsertOption, _evt: MouseEvent | KeyboardEvent): void {
		if (!this.context) {
			return;
		}
		const { editor, start, end } = this.context;
		this.close();
		void this.plugin.insertIntoEditor(editor, {
			mode: option.mode,
			format: option.format,
			includeWeather: option.includeWeather,
			replaceRange: { from: start, to: end },
		});
	}
}
