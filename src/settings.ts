import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import { renderBannerDataUrl } from "./bannerImage";
import {
	SAMPLE_LOCATION,
	SAMPLE_WEATHER,
	getSampleMapEmbed,
	getSampleWeatherIconEmbed,
	renderOutput,
	resolveWeatherIconStyle,
} from "./formatting";
import {
	BannerDateFormat,
	BannerTheme,
	GeocodingProvider,
	LOCATION_FORMATS,
	LocationFormat,
	LocationSourceMode,
	MapImageSize,
	MapLinkFormat,
	MapStyle,
	PrecipitationUnit,
	TemperatureUnit,
	WeatherDetailLevel,
	WeatherIconStyle,
	WindSpeedUnit,
} from "./types";
import { getWeatherIconDataUri, getWeatherIconKey } from "./weatherIcons";
import type LocationWeatherPlugin from "./main";

export class LocationWeatherSettingTab extends PluginSettingTab {
	private plugin: LocationWeatherPlugin;
	private previewLocationEl: HTMLElement | null = null;
	private previewBothEl: HTMLElement | null = null;
	private previewMapEl: HTMLElement | null = null;
	private previewIconImgEl: HTMLImageElement | null = null;
	private previewIconRowEl: HTMLElement | null = null;
	private previewBannerImgEl: HTMLImageElement | null = null;
	private bannerPreviewSeq = 0;

	constructor(app: App, plugin: LocationWeatherPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	private updatePreview(): void {
		const s = this.plugin.settings;
		const sampleIconEmbed = getSampleWeatherIconEmbed(SAMPLE_WEATHER, s);
		const sampleMapEmbed = getSampleMapEmbed(s);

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
					weatherIconEmbed: sampleIconEmbed,
					settings: s,
				})
			);
		}
		if (this.previewMapEl) {
			this.previewMapEl.setText(
				renderOutput({
					location: SAMPLE_LOCATION,
					format: s.defaultLocationFormat,
					weather: SAMPLE_WEATHER,
					weatherIconEmbed: sampleIconEmbed,
					mapEmbed: sampleMapEmbed,
					settings: s,
				})
			);
		}
		if (this.previewIconRowEl && this.previewIconImgEl) {
			const iconStyle = resolveWeatherIconStyle(s);
			if (iconStyle === "image") {
				this.previewIconRowEl.style.display = "flex";
				const key = getWeatherIconKey(SAMPLE_WEATHER.weatherCode, SAMPLE_WEATHER.isDay);
				this.previewIconImgEl.src = getWeatherIconDataUri(key);
				const size = Math.max(16, Math.min(64, s.weatherIconSize || 24));
				this.previewIconImgEl.width = size;
				this.previewIconImgEl.height = size;
			} else {
				this.previewIconRowEl.style.display = "none";
			}
		}

		// Render live visual graphics banner preview directly on an offscreen canvas
		if (this.previewBannerImgEl) {
			const seq = ++this.bannerPreviewSeq;
			const targetImg = this.previewBannerImgEl;
			void renderBannerDataUrl({
				location: SAMPLE_LOCATION,
				format: s.defaultLocationFormat,
				weather: SAMPLE_WEATHER,
				settings: s,
				date: new Date(),
			})
				.then((dataUrl) => {
					if (seq === this.bannerPreviewSeq) {
						targetImg.src = dataUrl;
					}
				})
				.catch(() => {
					// Ignore preview errors in non-canvas environments
				});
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
		this.previewMapEl = addPreviewRow("Location + weather + map:");

		this.previewIconRowEl = previewCard.createDiv({ cls: "loc-weather-icon-preview-row" });
		this.previewIconRowEl.createSpan({
			cls: "loc-weather-preview-label",
			text: "Sample SVG weather icon:",
		});
		this.previewIconImgEl = this.previewIconRowEl.createEl("img", {
			cls: "loc-weather-icon-preview-img",
			attr: { alt: "Sample weather icon" },
		});

		const bannerRow = previewCard.createDiv({ cls: "loc-weather-preview-row" });
		bannerRow.createSpan({
			cls: "loc-weather-preview-label",
			text: "Graphics banner preview:",
		});
		this.previewBannerImgEl = bannerRow.createEl("img", {
			cls: "loc-weather-banner-preview-img",
			attr: { alt: "Live graphics banner preview" },
		});

		this.updatePreview();

		// Usage hint banner
		const trigger = this.plugin.settings.textCommandTrigger || "/loc";
		const hintEl = containerEl.createDiv({ cls: "loc-weather-hint" });
		hintEl.createEl("strong", { text: "Quick ways to insert: " });
		hintEl.appendText(
			`Press Cmd/Ctrl+Alt+L (location) or Cmd/Ctrl+Alt+Shift+L (location + weather), type `
		);
		hintEl.createEl("code", { text: trigger });
		hintEl.appendText(
			` in any note (e.g. "${trigger} banner", "${trigger} city +w", "${trigger} +m", or "${trigger} gps +m +w"), or open the Command Palette.`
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
			.setDesc("Optionally wrap the inserted location text in a clickable Markdown map link.")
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

		// --- Graphics Banner Section ---
		new Setting(containerEl).setName("Graphics banner (weather, location & date/time)").setHeading();

		new Setting(containerEl)
			.setName("Banner theme")
			.setDesc(
				"Visual color palette for the weather/location/date-time graphics banner. Auto adapts to live weather conditions and time of day."
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("auto", "Auto (matches weather & day/night)")
					.addOption("dark", "Dark Slate")
					.addOption("light", "Light Clean")
					.addOption("editorial", "Warm Editorial")
					.setValue(this.plugin.settings.bannerTheme)
					.onChange(async (value) => {
						this.plugin.settings.bannerTheme = value as BannerTheme;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Banner date & time format")
			.setDesc("How the date and time stamp appears at the top of the graphics banner.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("locale", "Weekday, Mon DD, YYYY • 1:45 PM")
					.addOption("iso", "YYYY-MM-DD • 13:45 (ISO)")
					.addOption("long-12h", "Month DD, YYYY • 1:45 PM")
					.addOption("short-24h", "Mon DD, YYYY • 13:45")
					.addOption("date-only", "Weekday, Mon DD, YYYY (date only)")
					.setValue(this.plugin.settings.bannerDateFormat)
					.onChange(async (value) => {
						this.plugin.settings.bannerDateFormat = value as BannerDateFormat;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Include mini map inside banner")
			.setDesc(
				"Embed a compact pinned map thumbnail on the right edge of the graphics banner."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.bannerIncludeMiniMap)
					.onChange(async (value) => {
						this.plugin.settings.bannerIncludeMiniMap = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Banner display width in note (px)")
			.setDesc("Width hint added to the embedded banner PNG (e.g. ![[location-banner-....png|560]]).")
			.addSlider((slider) =>
				slider
					.setLimits(360, 800, 20)
					.setValue(this.plugin.settings.bannerDisplayWidth)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.bannerDisplayWidth = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Include graphics banner by default")
			.setDesc(
				"When enabled, inserting your location via hotkey or default command also includes the weather/location/date-time graphics banner."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.includeBannerByDefault)
					.onChange(async (value) => {
						this.plugin.settings.includeBannerByDefault = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Banner attachment folder")
			.setDesc(
				"Optional vault folder for saved banner PNGs. Leave blank to reuse the map attachment folder or Obsidian's default attachment folder."
			)
			.addText((text) =>
				text
					.setPlaceholder("Use default attachment folder")
					.setValue(this.plugin.settings.bannerAttachmentFolder)
					.onChange(async (value) => {
						this.plugin.settings.bannerAttachmentFolder = value.trim();
						await this.plugin.saveSettings();
					})
			);

		// --- Map Image Section ---
		new Setting(containerEl).setName("Map image").setHeading();

		new Setting(containerEl)
			.setName("Include map image by default")
			.setDesc(
				"When enabled, inserting your location automatically generates a pinned PNG map, saves it to your vault, and embeds it in the note."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.includeMapByDefault)
					.onChange(async (value) => {
						this.plugin.settings.includeMapByDefault = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Map style")
			.setDesc(
				"Tile style used to render the pinned map image. OpenStreetMap and Esri styles work free with no API key."
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("osm", "OpenStreetMap Standard (Free)")
					.addOption("esri-street", "Esri World Street Map (Free)")
					.addOption("esri-light", "Esri Light Gray — Minimal light (Free)")
					.addOption("esri-dark", "Esri Dark Gray — Dark theme (Free)")
					.addOption("esri-topo", "Esri Topographic — Relief & contours (Free)")
					.addOption("esri-satellite", "Esri Satellite Imagery (Free)")
					.addOption("google", "Google Static Maps (Requires API key)")
					.setValue(this.plugin.settings.mapStyle)
					.onChange(async (value) => {
						this.plugin.settings.mapStyle = value as MapStyle;
						await this.plugin.saveSettings();
						this.display();
					})
			);

		if (
			this.plugin.settings.geocodingProvider === "google" ||
			this.plugin.settings.mapStyle === "google"
		) {
			new Setting(containerEl)
				.setName("Google Maps API key")
				.setDesc(
					"Used when Google Maps Geocoding or Google Static Maps is selected."
				)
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
			.setName("Map zoom level")
			.setDesc("Higher values zoom in closer (12 = city, 15 = neighborhood/street, 17 = building).")
			.addSlider((slider) =>
				slider
					.setLimits(10, 18, 1)
					.setValue(this.plugin.settings.mapZoom)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.mapZoom = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Map image resolution")
			.setDesc("Pixel dimensions of the saved map PNG (rendered at 2× retina quality).")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("compact", "Compact (420 × 220)")
					.addOption("standard", "Standard (600 × 320)")
					.addOption("large", "Large (800 × 420)")
					.setValue(this.plugin.settings.mapImageSize)
					.onChange(async (value) => {
						this.plugin.settings.mapImageSize = value as MapImageSize;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Map display width in note (px)")
			.setDesc("Width hint added to the Obsidian image embed (e.g. ![[map.png|480]]).")
			.addSlider((slider) =>
				slider
					.setLimits(240, 800, 20)
					.setValue(this.plugin.settings.mapDisplayWidth)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.mapDisplayWidth = value;
						await this.plugin.saveSettings();
						this.updatePreview();
					})
			);

		new Setting(containerEl)
			.setName("Map attachment folder")
			.setDesc(
				"Optional vault folder for saved map PNGs (e.g. attachments/maps). Leave blank to use Obsidian's default attachment folder."
			)
			.addText((text) =>
				text
					.setPlaceholder("Use Obsidian default attachment folder")
					.setValue(this.plugin.settings.mapAttachmentFolder)
					.onChange(async (value) => {
						this.plugin.settings.mapAttachmentFolder = value.trim();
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
			.setName("Weather icon style")
			.setDesc(
				"Choose inline emoji, crisp SVG weather icon images (saved once per condition into your vault and reused across notes), or no icon."
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("emoji", "Emoji (☀️, ⛅, 🌧️)")
					.addOption("image", "SVG icon image (saved & deduplicated in vault)")
					.addOption("none", "None")
					.setValue(resolveWeatherIconStyle(this.plugin.settings))
					.onChange(async (value) => {
						this.plugin.settings.weatherIconStyle = value as WeatherIconStyle;
						await this.plugin.saveSettings();
						this.display();
					})
			);

		if (resolveWeatherIconStyle(this.plugin.settings) === "image") {
			new Setting(containerEl)
				.setName("Weather icon image size (px)")
				.setDesc("Display width of the embedded SVG weather icon in notes.")
				.addSlider((slider) =>
					slider
						.setLimits(16, 64, 4)
						.setValue(this.plugin.settings.weatherIconSize)
						.setDynamicTooltip()
						.onChange(async (value) => {
							this.plugin.settings.weatherIconSize = value;
							await this.plugin.saveSettings();
							this.updatePreview();
						})
				);

			new Setting(containerEl)
				.setName("Weather icon folder")
				.setDesc(
					"Vault folder where reusable SVG weather icons are stored (at most ~14 tiny files total)."
				)
				.addText((text) =>
					text
						.setPlaceholder("attachments/weather-icons")
						.setValue(this.plugin.settings.weatherIconFolder)
						.onChange(async (value) => {
							this.plugin.settings.weatherIconFolder =
								value.trim() || "attachments/weather-icons";
							await this.plugin.saveSettings();
						})
				);
		}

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
				"Tokens: {{location}}, {{banner_image}}, {{map_image}}, {{lat}}, {{lon}}, {{coords}}, {{dms}}. Use \\n for a newline."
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
				"Tokens: {{location}}, {{weather}}, {{weather_icon_image}}, {{banner_image}}, {{map_image}}, {{temp}}, {{feels_like}}, {{condition}}, {{icon}}, {{humidity}}, {{wind}}, {{lat}}, {{lon}}, {{coords}}, {{dms}}."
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

		new Setting(containerEl)
			.setName("Map-only template")
			.setDesc(
				"Template used for 'Insert map of current location' (e.g. {{map_image}} or {{map_image}}\\n*{{location}}*)."
			)
			.addText((text) =>
				text
					.setPlaceholder("{{map_image}}")
					.setValue(this.plugin.settings.mapOnlyTemplate)
					.onChange(async (value) => {
						this.plugin.settings.mapOnlyTemplate = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Banner-only template")
			.setDesc(
				"Template used for 'Insert location & weather banner' (e.g. {{banner_image}})."
			)
			.addText((text) =>
				text
					.setPlaceholder("{{banner_image}}")
					.setValue(this.plugin.settings.bannerOnlyTemplate)
					.onChange(async (value) => {
						this.plugin.settings.bannerOnlyTemplate = value;
						await this.plugin.saveSettings();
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
