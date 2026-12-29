import { Editor, EditorPosition, Notice, Plugin } from "obsidian";
import { createBannerEmbed } from "./bannerImage";
import {
	getLocationFormatMeta,
	renderOutput,
	resolveWeatherIconStyle,
	templateUsesToken,
} from "./formatting";
import { LocationService } from "./location";
import { createMapEmbed, ensureWeatherIconEmbed, normalizeMapStyle } from "./mapImage";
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
	mode: "location" | "weather-only" | "map-only" | "banner-only";
	format: LocationFormat;
	includeWeather: boolean;
	includeMap?: boolean;
	includeBanner?: boolean;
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
					includeMap: this.settings.includeMapByDefault,
					includeBanner: this.settings.includeBannerByDefault,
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
					includeMap: this.settings.includeMapByDefault,
					includeBanner: this.settings.includeBannerByDefault,
				});
			},
		});

		this.addCommand({
			id: "insert-location-weather-banner",
			name: "Insert location & weather banner",
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "banner-only",
					format: this.settings.defaultLocationFormat,
					includeWeather: true,
					includeMap: false,
					includeBanner: true,
				});
			},
		});

		this.addCommand({
			id: "insert-location-weather-banner-with-map",
			name: "Insert location & weather banner with map",
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "banner-only",
					format: this.settings.defaultLocationFormat,
					includeWeather: true,
					includeMap: true,
					includeBanner: true,
				});
			},
		});

		this.addCommand({
			id: "insert-current-location-with-map",
			name: "Insert current location with map",
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "location",
					format: this.settings.defaultLocationFormat,
					includeWeather: this.settings.includeWeatherByDefault,
					includeMap: true,
					includeBanner: this.settings.includeBannerByDefault,
				});
			},
		});

		this.addCommand({
			id: "insert-current-location-with-map-and-weather",
			name: "Insert current location with map & weather",
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "location",
					format: this.settings.defaultLocationFormat,
					includeWeather: true,
					includeMap: true,
					includeBanner: this.settings.includeBannerByDefault,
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
						includeMap: option.includeMap,
						includeBanner: option.includeBanner,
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
					includeMap: false,
					includeBanner: false,
				});
			},
		});

		this.addCommand({
			id: "insert-current-location-map-only",
			name: "Insert map of current location",
			editorCallback: (editor: Editor) => {
				void this.insertIntoEditor(editor, {
					mode: "map-only",
					format: this.settings.defaultLocationFormat,
					includeWeather: false,
					includeMap: true,
					includeBanner: false,
				});
			},
		});

		// Individual commands for each location precision level
		for (const fmt of LOCATION_FORMATS) {
			this.addCommand({
				id: `insert-location-${fmt.id}`,
				name: `Insert location: ${fmt.label}`,
				editorCallback: (editor: Editor) => {
					void this.insertIntoEditor(editor, {
						mode: "location",
						format: fmt.id,
						includeWeather: this.settings.includeWeatherByDefault,
						includeMap: this.settings.includeMapByDefault,
						includeBanner: this.settings.includeBannerByDefault,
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

		// Backwards-compatible migration from boolean `showWeatherIcons`
		if (loaded && loaded.weatherIconStyle === undefined && loaded.showWeatherIcons === false) {
			this.settings.weatherIconStyle = "none";
		}

		// Migrate legacy CARTO mapStyle values (CARTO now requires an API key)
		this.settings.mapStyle = normalizeMapStyle(this.settings.mapStyle);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	private getActiveTemplate(req: InsertRequest): string {
		if (req.mode === "banner-only") {
			return this.settings.bannerOnlyTemplate || "{{banner_image}}";
		}
		if (req.mode === "map-only") {
			return this.settings.mapOnlyTemplate || "{{map_image}}";
		}
		if (req.mode === "weather-only") {
			return this.settings.weatherOnlyTemplate || "{{weather}}";
		}
		return req.includeWeather
			? this.settings.locationWithWeatherTemplate || "{{location}} — {{weather}}"
			: this.settings.locationOnlyTemplate || "{{location}}";
	}

	/**
	 * Fetches location (and optionally companion weather, SVG weather icon,
	 * graphics banner, and pinned map image) asynchronously while placing a
	 * non-destructive loading placeholder in the editor, then replaces it cleanly.
	 */
	async insertIntoEditor(editor: Editor, req: InsertRequest): Promise<void> {
		const activeTemplate = this.getActiveTemplate(req);
		const wantsBanner =
			Boolean(req.includeBanner) ||
			req.mode === "banner-only" ||
			templateUsesToken(activeTemplate, "banner_image");
		const wantsWeather =
			req.includeWeather || req.mode === "weather-only" || wantsBanner;
		const wantsMap =
			Boolean(req.includeMap) ||
			req.mode === "map-only" ||
			templateUsesToken(activeTemplate, "map_image");

		const placeholderId = ++this.pendingCounter;
		let label: string;
		if (req.mode === "banner-only") {
			label = wantsMap
				? "Generating location banner & map…"
				: "Generating location & weather banner…";
		} else if (req.mode === "map-only") {
			label = "Generating location map…";
		} else if (req.mode === "weather-only") {
			label = "Fetching weather…";
		} else if (wantsBanner) {
			label = "Fetching location, weather & banner…";
		} else if (wantsWeather && wantsMap) {
			label = "Fetching location, weather & map…";
		} else if (wantsMap) {
			label = "Fetching location & map…";
		} else if (wantsWeather) {
			label = "Fetching location & weather…";
		} else {
			label = "Fetching location…";
		}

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
			const needsAddress =
				((req.mode === "location" || req.mode === "banner-only") &&
					meta.needsReverseGeocode) ||
				(req.mode === "map-only" && templateUsesToken(activeTemplate, "location"));

			const resolvedLocation = await this.locationService.getCurrentLocation(
				this.settings,
				{
					needsAddress,
					forceRefresh: req.forceRefresh,
				}
			);

			const sourcePath = this.app.workspace.getActiveFile()?.path ?? "";

			let currentWeather = undefined;
			let weatherIconEmbed: string | undefined;
			if (wantsWeather) {
				try {
					currentWeather = await this.weatherService.getCurrentWeather(
						resolvedLocation.coordinates,
						this.settings,
						req.forceRefresh
					);
				} catch (weatherErr) {
					// For banner-only or location+banner, still render the banner gracefully if weather API fails
					if (req.mode === "weather-only" || req.includeWeather) {
						if (req.mode !== "banner-only") {
							throw weatherErr;
						}
					}
					const msg = weatherErr instanceof Error ? weatherErr.message : String(weatherErr);
					new Notice(`Weather unavailable (${msg}) — rendering banner without weather.`, 4000);
				}

				if (currentWeather && req.mode !== "banner-only") {
					const needsWeatherIconImage =
						resolveWeatherIconStyle(this.settings) === "image" ||
						templateUsesToken(activeTemplate, "weather_icon_image");

					if (needsWeatherIconImage) {
						const iconAsset = await ensureWeatherIconEmbed(
							this.app,
							currentWeather,
							sourcePath,
							this.settings
						);
						weatherIconEmbed = iconAsset.embedMarkdown;
					}
				}
			}

			let bannerEmbed: string | undefined;
			if (wantsBanner) {
				try {
					const bannerAsset = await createBannerEmbed(
						this.app,
						resolvedLocation,
						req.format,
						currentWeather,
						sourcePath,
						this.settings
					);
					bannerEmbed = bannerAsset.embedMarkdown;
				} catch (bannerErr) {
					if (req.mode === "banner-only") {
						throw bannerErr;
					}
					const msg = bannerErr instanceof Error ? bannerErr.message : String(bannerErr);
					new Notice(`Location inserted, but banner failed: ${msg}`, 5000);
				}
			}

			let mapEmbed: string | undefined;
			if (wantsMap) {
				try {
					const mapAsset = await createMapEmbed(
						this.app,
						resolvedLocation.coordinates,
						sourcePath,
						this.settings
					);
					mapEmbed = mapAsset.embedMarkdown;
				} catch (mapErr) {
					if (req.mode === "map-only") {
						throw mapErr;
					}
					const msg = mapErr instanceof Error ? mapErr.message : String(mapErr);
					new Notice(`Inserted without map image: ${msg}`, 5000);
				}
			}

			const includeLocationInOutput =
				req.mode === "location" ||
				((req.mode === "map-only" || req.mode === "banner-only") &&
					templateUsesToken(activeTemplate, "location"));
			const includeWeatherInOutput =
				(req.mode === "location" && req.includeWeather) ||
				req.mode === "weather-only" ||
				(req.mode === "banner-only" &&
					templateUsesToken(activeTemplate, "weather"));

			const output = renderOutput({
				location: includeLocationInOutput ? resolvedLocation : undefined,
				format: req.format,
				weather: includeWeatherInOutput ? currentWeather : undefined,
				mapEmbed,
				bannerEmbed,
				weatherIconEmbed,
				settings: this.settings,
			});

			this.replacePlaceholder(editor, placeholder, insertFrom, placeholderEnd, output);
		} catch (err) {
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
