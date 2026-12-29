# Location & Weather for Obsidian

Insert your current location (from a full resolved street address down to raw GPS coordinates), a **weather / location / date-time graphics banner**, a **pinned map image**, and **optional current weather (with emoji or crisp SVG weather icon images)** directly into any Obsidian note using **hotkeys**, an **inline text command**, or the **Command Palette**.

Works on **Desktop (macOS, Windows, Linux)** and **Mobile (iOS, Android)** with **zero API keys required** out of the box (powered by OpenStreetMap Nominatim, OpenStreetMap / Esri map tiles, and Open-Meteo, with automatic IP-geolocation fallback when desktop OS location services are unavailable).

---

## Features

### 1. Three Ways to Insert

- **Hotkeys** *(fully customizable in Settings → Hotkeys)*:
  - `Cmd/Ctrl + Alt + L` — Insert current location (uses your default format, weather, banner, and map toggles)
  - `Cmd/Ctrl + Alt + Shift + L` — Insert current location **with current weather**
  - Every individual precision level, map command, and banner command can also be bound to its own hotkey!
- **Inline Text Command** *(type directly in any note)*:
  - Type `/loc` (or `/location`) anywhere at the start of a line or after a space to open an instant inline menu.
  - Filter right as you type:
    - `/loc` + `Enter` → Default format (Full address)
    - `/loc banner` or `/loc +b` → Weather / location / date-time graphics banner
    - `/loc city banner` → Graphics banner showing City & State / City & Country
    - `/loc +w` or `/loc weather` → Location + current weather (or Weather only)
    - `/loc +m` or `/loc map` → Location + pinned map image (or Map only)
    - `/loc +m +w` → Location + current weather + pinned map image
    - `/loc gps +m +w` → GPS coordinates + current weather + pinned map image
  - Trigger prefix is customizable in Settings (e.g., `/loc`, `@loc`, `:loc`).
- **Command Palette** (`Cmd/Ctrl + P`):
  - `Location & Weather: Insert current location`
  - `Location & Weather: Insert current location with weather`
  - `Location & Weather: Insert location & weather banner`
  - `Location & Weather: Insert location & weather banner with map`
  - `Location & Weather: Insert current location with map`
  - `Location & Weather: Insert current location with map & weather`
  - `Location & Weather: Insert current location (choose format...)` *(interactive fuzzy picker)*
  - `Location & Weather: Insert current weather`
  - `Location & Weather: Insert map of current location`
  - Dedicated commands for every location granularity level (`Full address` → `GPS coordinates (Decimal)`)
  - `Location & Weather: Clear location & weather cache`

### 2. Location Precision Ladder (Resolved Address → GPS Coordinates)

| Precision Level | Example Output |
| --- | --- |
| **Full address** *(default)* | `1600 Amphitheatre Parkway, Mountain View, CA 94043, United States` |
| **Street & city** | `1600 Amphitheatre Parkway, Mountain View, CA` |
| **Neighborhood & city** | `North Bayshore, Mountain View, CA` |
| **City & state/region** | `Mountain View, California` |
| **City & country** | `Mountain View, United States` |
| **State/region & country** | `California, United States` |
| **GPS coordinates (DMS)** | `37°25'19.2"N, 122°05'02.6"W` |
| **GPS coordinates (Decimal)** | `37.42200, -122.08406` |

Optional **Map Link** wrapping in Settings: wrap any location text in a clickable Markdown link to **Google Maps**, **OpenStreetMap**, **Apple Maps**, or a **`geo:` URI**.

### 3. Graphics Banner (Weather, Location & Date/Time)

- Renders a crisp 2× Retina PNG card featuring the **date & time**, **location** (at any precision level), **vector weather icon**, **temperature & sky condition**, and **feels-like / humidity / wind pills** — saved locally in your vault and embedded into your note.
- **Four themes** with a **live visual preview** right in Settings:
  - **Auto** *(default — dynamically adapts colors to live weather conditions and day/night)*
  - **Dark Slate**
  - **Light Clean**
  - **Warm Editorial**
- **Optional mini map inside banner**: toggle **Include mini map inside banner** in Settings to embed a clipped pinned map thumbnail right on the edge of the banner card.
- Five configurable date & time formats (`Tue, Dec 29, 2026 • 1:45 PM`, ISO `2026-12-29 • 13:45`, long 12h, short 24h, or date-only).

### 4. Embedded Map Images (Saved Locally in Your Vault)

- Renders a crisp 2× Retina PNG map centered on your exact coordinates with a red location pin and saves it directly into your Obsidian vault (respecting Obsidian's default attachment folder, or a custom folder you configure), embedding it cleanly via `![[location-map-...png|480]]` (or standard Markdown image links if Wikilinks are disabled).
- Because the image is saved in your vault, your notes keep their maps **offline forever**.
- **Free zero-key map styles**:
  - **OpenStreetMap Standard** *(default — crisp street & landmark map)*
  - **Esri World Street Map** *(clean street map with highway shields)*
  - **Esri Light Gray** *(minimal light)*
  - **Esri Dark Gray** *(sleek dark theme)*
  - **Esri Topographic** *(shaded relief & contours)*
  - **Esri Satellite Imagery** *(aerial photography)*
  - **Google Static Maps** *(optional, if you supply your own Google Maps API key)*
- Configurable **zoom level** (`10`–`18`), **resolution** (`420×220`, `600×320`, `800×420`), and **display width in note**.

### 5. Companion Current Weather & SVG Weather Icon Images

Toggle weather on by default in Settings, or include it on demand via hotkey, Command Palette, or `/loc ... +w`:

- **Weather Icon Styles**:
  - **Emoji** *(default)*: `🌤️ 68°F, Mainly clear`
  - **SVG icon image**: Embeds a crisp vector SVG weather icon (`![[weather-mainly-clear-day.svg|24]] 68°F, Mainly clear`). Icons are saved **once per weather condition** into your configured folder (default `attachments/weather-icons`, at most ~14 tiny files total) and reused across all notes.
  - **None**: Text-only weather output.
- **Detail Levels**:
  - **Compact**: `68°F, Mainly clear`
  - **Standard** *(default)*: `68°F (feels like 66°F), Mainly clear, 48% humidity, wind 7 mph NW`
  - **Detailed**: `68°F (feels like 66°F), Mainly clear, 48% humidity, wind 7 mph NW, clouds 18%, precip 0.00 in`
- Configurable temperature (`°F`, `°C`, or both), wind speed (`mph`, `km/h`, `m/s`, `kn`), precipitation (`in`, `mm`), and customizable output templates with tokens:
  `{{location}}`, `{{weather}}`, `{{weather_icon_image}}`, `{{banner_image}}`, `{{map_image}}`, `{{temp}}`, `{{feels_like}}`, `{{condition}}`, `{{icon}}`, `{{humidity}}`, `{{wind}}`, `{{lat}}`, `{{lon}}`, `{{coords}}`, `{{dms}}`, plus `\n` for multi-line output.

---

## Installation (Manual)

1. Copy the built plugin files into your Obsidian vault:
   ```
   <YourVault>/.obsidian/plugins/obsidian-location-weather/
   ├── main.js
   ├── manifest.json
   └── styles.css
   ```
2. Open Obsidian → **Settings → Community plugins** → reload plugins and enable **Location & Weather**.

## Development & Building

```bash
npm install
npm test        # Run Vitest unit tests
npm run build   # Type-check and bundle main.js for production
npm run dev     # Watch mode for active development
```
