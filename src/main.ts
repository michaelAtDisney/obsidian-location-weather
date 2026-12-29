import { Editor, EditorPosition, Notice, Plugin } from "obsidian";
import { getLocationFormatMeta, renderOutput } from "./formatting";
import { LocationService } from "./location";
import { LocationFormatPickerModal } from "./modal";
import { LocationWeatherSettingTab } from "./settings";
import { LocationTextCommandSuggest } from "./suggest";
import {
	DEFAULT_SETTINGS,
	LOCATION_FORMATS,
	LocationFormat,
	LocationWeatherSettings,
} from "./types";
import { WeatherService } from "./weather";

export interface InsertRequest {
	mode: "location" | "weather-only";
	format: LocationFormat;
	includeWeather: boolean;
	replaceRange?: { from: EditorPosition; to: EditorPosition };
	forceRefresh?: boolean;
}

export default class LocationWeatherPlugin extends Plugin {
	settings: LocationWeatherSettings = { ...DEFAULT_SETTINGS };
	private locationService!: LocationService;
	private weatherService!: WeatherService;
	private pendingCounter = 0;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.locationService = new LocationService({
			onIpFallback: () => {
				new Notice(
					"Device GPS unavailable — using approximate IP location instead.",
					4000
				);
			},
		});
		this.weatherService = new WeatherService();

		// 1. Register inline text command (EditorSuggest: /loc, /location, etc.)
		this.registerEditorSuggest(new LocationTextCommandSuggest(this.app, this));

		// 2. Register Command Palette commands + default Hotkeys
		this.addCommand({
			id: "insert-current-location",
			name: "Insert current location",
			hotkeys: [{ modifiers: ["Mod", "Alt"], key: "l" }],
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "location",
					format: this.settings.defaultLocationFormat,
					includeWeather: this.settings.includeWeatherByDefault,
				});
			},
		});

		this.addCommand({
			id: "insert-current-location-with-weather",
			name: "Insert current location with weather",
			hotkeys: [{ modifiers: ["Mod", "Alt", "Shift"], key: "l" }],
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "location",
					format: this.settings.defaultLocationFormat,
					includeWeather: true,
				});
			},
		});

		this.addCommand({
			id: "insert-current-location-choose-format",
			name: "Insert current location (choose format...)",
			editorCallback: (editor: Editor) => {
				new LocationFormatPickerModal(this.app, this.settings, (option) => {
					void this.insertIntoEditor(editor, {
						mode: option.mode,
						format: option.format,
						includeWeather: option.includeWeather,
					});
				}).open();
			},
		});

		this.addCommand({
			id: "insert-current-weather",
			name: "Insert current weather",
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "weather-only",
					format: "gps-decimal",
					includeWeather: true,
				});
			},
		});

		// Individual commands for each location precision level (so any level can be invoked
		// directly from the Command Palette or bound to its own hotkey in Obsidian settings)
		for (const fmt of LOCATION_FORMATS) {
			this.addCommand({
				id: `insert-location-${fmt.id}`,
				name: `Insert location: ${fmt.label}`,
				editorCallback: (editor: Editor) => {
					void this.insertIntoEditor(editor, {
						mode: "location",
						format: fmt.id,
						includeWeather: this.settings.includeWeatherByDefault,
					});
				},
			});
		}

		this.addCommand({
			id: "clear-location-weather-cache",
			name: "Clear location & weather cache",
			callback: () => {
				this.clearCaches();
				new Notice("Location & weather cache cleared.");
			},
		});

		// 3. Register Settings tab
		this.addSettingTab(new LocationWeatherSettingTab(this.app, this));
	}

	onunload(): void {
		this.clearCaches();
	}

	clearCaches(): void {
		this.locationService?.clearCache();
		this.weatherService?.clearCache();
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<LocationWeatherSettings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded ?? {});
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	/**
	 * Fetches location (and optionally companion weather) asynchronously while
	 * placing a non-destructive loading placeholder in the editor, then replaces
	 * it cleanly with the formatted result.
	 */
	async insertIntoEditor(editor: Editor, req: InsertRequest): Promise<void> {
		const placeholderId = ++this.pendingCounter;
		const label =
			req.mode === "weather-only"
				? "Fetching weather…"
				: req.includeWeather
					? "Fetching location & weather…"
					: "Fetching location…";
		// Subtle zero-width marker lets us relocate the exact placeholder safely if the user edits above it.
		const placeholder = `⏳ ${label}${"\u200B".repeat((placeholderId % 5) + 1)}`;

		const insertFrom: EditorPosition = req.replaceRange
			? req.replaceRange.from
			: editor.getCursor("from");
		const insertTo: EditorPosition = req.replaceRange
			? req.replaceRange.to
			: editor.getCursor("to");

		editor.replaceRange(placeholder, insertFrom, insertTo);
		const placeholderEnd: EditorPosition = {
			line: insertFrom.line,
			ch: insertFrom.ch + placeholder.length,
		};
		editor.setCursor(placeholderEnd);

		try {
			const meta = getLocationFormatMeta(req.format);
			const needsAddress = req.mode === "location" && meta.needsReverseGeocode;

			const resolvedLocation = await this.locationService.getCurrentLocation(
				this.settings,
				{
					needsAddress,
					forceRefresh: req.forceRefresh,
				}
			);

			let currentWeather = undefined;
			if (req.includeWeather || req.mode === "weather-only") {
				currentWeather = await this.weatherService.getCurrentWeather(
					resolvedLocation.coordinates,
					this.settings,
					req.forceRefresh
				);
			}

			const output = renderOutput({
				location: req.mode === "location" ? resolvedLocation : undefined,
				format: req.format,
				weather: currentWeather,
				settings: this.settings,
			});

			this.replacePlaceholder(editor, placeholder, insertFrom, placeholderEnd, output);
		} catch (err) {
			// Remove placeholder cleanly so failed lookups never leave artifacts in the note
			this.replacePlaceholder(editor, placeholder, insertFrom, placeholderEnd, "");
			const message = err instanceof Error ? err.message : String(err);
			new Notice(`Location & Weather error: ${message}`, 6000);
		}
	}

	private replacePlaceholder(
		editor: Editor,
		placeholder: string,
		expectedFrom: EditorPosition,
		expectedTo: EditorPosition,
		replacement: string
	): void {
		// Fast path: placeholder is still right where we inserted it
		try {
			const currentText = editor.getRange(expectedFrom, expectedTo);
			if (currentText === placeholder) {
				editor.replaceRange(replacement, expectedFrom, expectedTo);
				const lines = replacement.split("\n");
				const endLine = expectedFrom.line + lines.length - 1;
				const endCh =
					lines.length === 1
						? expectedFrom.ch + lines[0].length
						: lines[lines.length - 1].length;
				editor.setCursor({ line: endLine, ch: endCh });
				return;
			}
		} catch {
			// Fall through to full-document search if lines shifted
		}

		// Fallback: locate the placeholder anywhere in the editor if the user edited above it
		const lineCount = editor.lineCount();
		for (let line = 0; line < lineCount; line++) {
			const text = editor.getLine(line);
			const ch = text.indexOf(placeholder);
			if (ch !== -1) {
				editor.replaceRange(
					replacement,
					{ line, ch },
					{ line, ch: ch + placeholder.length }
				);
				return;
			}
		}
	}
}
