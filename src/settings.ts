import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import {
	SAMPLE_LOCATION,
	SAMPLE_WEATHER,
	renderOutput,
} from "./formatting";
import {
	GeocodingProvider,
	LOCATION_FORMATS,
	LocationFormat,
	LocationSourceMode,
	MapLinkFormat,
	PrecipitationUnit,
	TemperatureUnit,
	WeatherDetailLevel,
	WindSpeedUnit,
} from "./types";
import type LocationWeatherPlugin from "./main";

export class LocationWeatherSettingTab extends PluginSettingTab {
	private plugin: LocationWeatherPlugin;
	private previewLocationEl: HTMLElement | null = null;
	private previewBothEl: HTMLElement | null = null;
	private previewWeatherEl: HTMLElement | null = null;

	constructor(app: App, plugin: LocationWeatherPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	private updatePreview(): void {
		const s = this.plugin.settings;
		if (this.previewLocationEl) {
			this.previewLocationEl.setText(
				renderOutput({
					location: SAMPLE_LOCATION,
					format: s.defaultLocationFormat,
					settings: s,
				})
			);
		}
		if (this.previewBothEl) {
			this.previewBothEl.setText(
				renderOutput({
					location: SAMPLE_LOCATION,
					format: s.defaultLocationFormat,
					weather: SAMPLE_WEATHER,
					settings: s,
				})
			);
		}
		if (this.previewWeatherEl) {
			this.previewWeatherEl.setText(
				renderOutput({
					format: s.defaultLocationFormat,
					weather: SAMPLE_WEATHER,
					settings: s,
				})
			);
		}
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.addClass("loc-weather-settings");

		// Live Preview Card
		const previewCard = containerEl.createDiv({ cls: "loc-weather-preview-card" });
		previewCard.createEl("div", {
			cls: "loc-weather-preview-heading",
			text: "Live output preview",
		});

		const addPreviewRow = (label: string): HTMLElement => {
			const row = previewCard.createDiv({ cls: "loc-weather-preview-row" });
			row.createSpan({ cls: "loc-weather-preview-label", text: label });
			return row.createEl("code", { cls: "loc-weather-preview-value" });
		};

		this.previewLocationEl = addPreviewRow("Location:");
		this.previewBothEl = addPreviewRow("Location + weather:");
		this.previewWeatherEl = addPreviewRow("Weather only:");
		this.updatePreview();

		// Usage hint banner
		const hintEl = containerEl.createDiv({ cls: "loc-weather-hint" });
		hintEl.createEl("strong", { text: "Quick ways to insert: " });
		hintEl.appendText(
			`Press Cmd/Ctrl+Alt+L (location) or Cmd/Ctrl+Alt+Shift+L (location + weather), type `
		);
		hintEl.createEl("code", {
			text: this.plugin.settings.textCommandTrigger || "/loc",
		});
		hintEl.appendText(
			` in any note (e.g. "${this.plugin.settings.textCommandTrigger || "/loc"} gps" or "${this.plugin.settings.textCommandTrigger || "/loc"} city +w"), or open the Command Palette. Hotkeys can be customized in Settings → Hotkeys.`
		);

		// --- Location Section ---
		new Setting(containerEl).setName("Location").setHeading();

		new Setting(containerEl)
			.setName("Default location format")
			.setDesc(
				"Choose how detailed the inserted location should be by default, from a full resolved address down to raw GPS coordinates."
			)
			.addDropdown((dropdown) => {
				for (const fmt of LOCATION_FORMATS) {
					dropdown.addOption(fmt.id, `${fmt.label} — e.g. ${fmt.example}`);
				}
				dropdown
					.setValue(this.plugin.settings.defaultLocationFormat)
					.onChange(async (value) => {
						this.plugin.settings.defaultLocationFormat = value as LocationFormat;
						await this.plugin.saveSettings();
						this.updatePreview();
					});
			});

		new Setting(containerEl)
			.setName("GPS decimal precision")
			.setDesc("Number of decimal places for decimal GPS coordinates (5 ≈ 1.1 m accuracy).")
			.addSlider((slider) =>
				slider
					.setLimits(2, 6, 1)
					.setValue(this.plugin.settings.gpsDecimalPlaces)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.gpsDecimalPlaces = value;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Map link format")
			.setDesc("Optionally wrap the inserted location in a clickable Markdown map link.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("none", "Plain text (no link)")
					.addOption("google-maps", "Google Maps link")
					.addOption("openstreetmap", "OpenStreetMap link")
					.addOption("apple-maps", "Apple Maps link")
					.addOption("geo-uri", "Geo URI (geo:lat,lon)")
					.setValue(this.plugin.settings.mapLinkFormat)
					.onChange(async (value) => {
						this.plugin.settings.mapLinkFormat = value as MapLinkFormat;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Location source")
			.setDesc(
				"Auto uses your device/OS GPS first and falls back to IP geolocation if unavailable (helpful on desktop Electron)."
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("auto", "Auto (Device GPS with IP fallback)")
					.addOption("gps-only", "Device GPS / OS location only")
					.addOption("ip-only", "IP geolocation only (city-level)")
					.setValue(this.plugin.settings.locationSource)
					.onChange(async (value) => {
						this.plugin.settings.locationSource = value as LocationSourceMode;
						this.plugin.clearCaches();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("GPS timeout (seconds)")
			.setDesc("How long to wait for device GPS before timing out or falling back to IP.")
			.addSlider((slider) =>
				slider
					.setLimits(2, 30, 1)
					.setValue(this.plugin.settings.geolocationTimeoutSeconds)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.geolocationTimeoutSeconds = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Reverse geocoding provider")
			.setDesc(
				"Service used to turn GPS coordinates into a street address. Nominatim and BigDataCloud require no API key."
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("nominatim", "OpenStreetMap Nominatim (Free, no key)")
					.addOption("bigdatacloud", "BigDataCloud (Free, no key)")
					.addOption("google", "Google Maps Geocoding (Requires API key)")
					.setValue(this.plugin.settings.geocodingProvider)
					.onChange(async (value) => {
						this.plugin.settings.geocodingProvider = value as GeocodingProvider;
						this.plugin.clearCaches();
						await this.plugin.saveSettings();
						this.display();
					})
			);

		if (this.plugin.settings.geocodingProvider === "google") {
			new Setting(containerEl)
				.setName("Google Maps Geocoding API key")
				.setDesc("Only needed when using the Google Maps Geocoding provider.")
				.addText((text) => {
					text.inputEl.type = "password";
					text
						.setPlaceholder("AIza...")
						.setValue(this.plugin.settings.googleMapsApiKey)
						.onChange(async (value) => {
							this.plugin.settings.googleMapsApiKey = value.trim();
							this.plugin.clearCaches();
							await this.plugin.saveSettings();
						});
				});
		}

		new Setting(containerEl)
			.setName("Address language")
			.setDesc(
				"Optional BCP-47 language code for resolved addresses (e.g. en, es, fr, ja). Leave blank for provider default."
			)
			.addText((text) =>
				text
					.setPlaceholder("en")
					.setValue(this.plugin.settings.geocodingLanguage)
					.onChange(async (value) => {
						this.plugin.settings.geocodingLanguage = value.trim();
						this.plugin.clearCaches();
						await this.plugin.saveSettings();
					})
			);

		// --- Weather Companion Section ---
		new Setting(containerEl).setName("Weather companion").setHeading();

		new Setting(containerEl)
			.setName("Include current weather by default")
			.setDesc(
				"When enabled, the primary 'Insert current location' command and hotkey automatically append current weather from Open-Meteo (free, no API key)."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.includeWeatherByDefault)
					.onChange(async (value) => {
						this.plugin.settings.includeWeatherByDefault = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Weather detail level")
			.setDesc("Control how much weather data is included.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("compact", "Compact (temperature & sky condition)")
					.addOption("standard", "Standard (+ feels like, humidity, wind)")
					.addOption("detailed", "Detailed (+ cloud cover & precipitation)")
					.setValue(this.plugin.settings.weatherDetailLevel)
					.onChange(async (value) => {
						this.plugin.settings.weatherDetailLevel = value as WeatherDetailLevel;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Temperature unit")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("fahrenheit", "Fahrenheit (°F)")
					.addOption("celsius", "Celsius (°C)")
					.addOption("both", "Both (°F / °C)")
					.setValue(this.plugin.settings.temperatureUnit)
					.onChange(async (value) => {
						this.plugin.settings.temperatureUnit = value as TemperatureUnit;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Wind speed unit")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("mph", "Miles per hour (mph)")
					.addOption("kmh", "Kilometers per hour (km/h)")
					.addOption("ms", "Meters per second (m/s)")
					.addOption("kn", "Knots (kn)")
					.setValue(this.plugin.settings.windSpeedUnit)
					.onChange(async (value) => {
						this.plugin.settings.windSpeedUnit = value as WindSpeedUnit;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Precipitation unit")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("inch", "Inches (in)")
					.addOption("mm", "Millimeters (mm)")
					.setValue(this.plugin.settings.precipitationUnit)
					.onChange(async (value) => {
						this.plugin.settings.precipitationUnit = value as PrecipitationUnit;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Show weather icons")
			.setDesc("Include a weather emoji (e.g. ☀️, ⛅, 🌧️) before the weather summary.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.showWeatherIcons)
					.onChange(async (value) => {
						this.plugin.settings.showWeatherIcons = value;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		// --- Text Command & Templates Section ---
		new Setting(containerEl).setName("Text command & templates").setHeading();

		new Setting(containerEl)
			.setName("Enable inline text command")
			.setDesc(
				"Show an inline suggestion menu when typing the trigger text inside a note."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableTextCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableTextCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Text command trigger")
			.setDesc(
				"Trigger text typed in a note to invoke the location picker (default: /loc, which also accepts /location)."
			)
			.addText((text) =>
				text
					.setPlaceholder("/loc")
					.setValue(this.plugin.settings.textCommandTrigger)
					.onChange(async (value) => {
						this.plugin.settings.textCommandTrigger = value.trim() || "/loc";
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Location-only template")
			.setDesc(
				"Tokens: {{location}}, {{lat}}, {{lon}}, {{coords}}, {{dms}}. Use \\n for a newline."
			)
			.addText((text) =>
				text
					.setPlaceholder("{{location}}")
					.setValue(this.plugin.settings.locationOnlyTemplate)
					.onChange(async (value) => {
						this.plugin.settings.locationOnlyTemplate = value;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Location + weather template")
			.setDesc(
				"Tokens: {{location}}, {{weather}}, {{temp}}, {{feels_like}}, {{condition}}, {{icon}}, {{humidity}}, {{wind}}, {{lat}}, {{lon}}, {{coords}}, {{dms}}."
			)
			.addText((text) =>
				text
					.setPlaceholder("{{location}} — {{weather}}")
					.setValue(this.plugin.settings.locationWithWeatherTemplate)
					.onChange(async (value) => {
						this.plugin.settings.locationWithWeatherTemplate = value;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Weather-only template")
			.setDesc("Template used when inserting current weather without a location.")
			.addText((text) =>
				text
					.setPlaceholder("{{weather}}")
					.setValue(this.plugin.settings.weatherOnlyTemplate)
					.onChange(async (value) => {
						this.plugin.settings.weatherOnlyTemplate = value;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		// --- Caching & Behavior ---
		new Setting(containerEl).setName("Caching & notifications").setHeading();

		new Setting(containerEl)
			.setName("Cache duration (seconds)")
			.setDesc(
				"Reuse recent location & weather lookups for this many seconds (0 disables caching)."
			)
			.addSlider((slider) =>
				slider
					.setLimits(0, 600, 15)
					.setValue(this.plugin.settings.cacheDurationSeconds)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.cacheDurationSeconds = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Notify on IP fallback")
			.setDesc(
				"Show a brief notice when device GPS is unavailable and IP geolocation is used instead."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.notifyOnIpFallback)
					.onChange(async (value) => {
						this.plugin.settings.notifyOnIpFallback = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Clear cached location & weather")
			.setDesc("Force the next insertion to fetch fresh coordinates, address, and weather.")
			.addButton((btn) =>
				btn.setButtonText("Clear cache").onClick(() => {
					this.plugin.clearCaches();
					new Notice("Location & weather cache cleared.");
				})
			);
	}
}
