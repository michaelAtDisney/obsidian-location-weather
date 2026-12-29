# Location & Weather for Obsidian

Insert your current location (from a full resolved street address down to raw GPS coordinates) and optional current weather directly into any Obsidian note using **hotkeys**, an **inline text command**, or the **Command Palette**.

Works on **Desktop (macOS, Windows, Linux)** and **Mobile (iOS, Android)** with **zero API keys required** out of the box (powered by OpenStreetMap Nominatim + Open-Meteo, with automatic IP-geolocation fallback when desktop OS location services are unavailable).

---

## Features

### 1. Three Ways to Insert

- **Hotkeys** *(fully customizable in Settings → Hotkeys)*:
  - `Cmd/Ctrl + Alt + L` — Insert current location (uses your default format & weather toggle)
  - `Cmd/Ctrl + Alt + Shift + L` — Insert current location **with current weather**
  - Every individual precision level can also be bound to its own hotkey!
- **Inline Text Command** *(type directly in any note)*:
  - Type `/loc` (or `/location`) anywhere at the start of a line or after a space to open an instant inline menu.
  - Filter right as you type:
    - `/loc` + `Enter` → Default format (Full address)
    - `/loc +w` or `/loc weather` → Location + current weather (or Weather only)
    - `/loc city` → City & state / City & country
    - `/loc gps` → GPS coordinates (DMS or Decimal)
    - `/loc gps +w` → GPS coordinates + current weather
  - Trigger prefix is customizable in Settings (e.g., `/loc`, `@loc`, `:loc`).
- **Command Palette** (`Cmd/Ctrl + P`):
  - `Location & Weather: Insert current location`
  - `Location & Weather: Insert current location with weather`
  - `Location & Weather: Insert current location (choose format...)` *(interactive fuzzy picker)*
  - `Location & Weather: Insert current weather`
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

Optional **Map Link** wrapping in Settings: wrap any location output in a clickable Markdown link to **Google Maps**, **OpenStreetMap**, **Apple Maps**, or a **`geo:` URI**.

### 3. Companion Current Weather

Toggle weather on by default in Settings, or include it on demand via hotkey, Command Palette, or `/loc ... +w`:

- **Compact**: `🌤️ 68°F, Mainly clear`
- **Standard** *(default)*: `🌤️ 68°F (feels like 66°F), Mainly clear, 48% humidity, wind 7 mph NW`
- **Detailed**: `🌤️ 68°F (feels like 66°F), Mainly clear, 48% humidity, wind 7 mph NW, clouds 18%, precip 0.00 in`
- Configurable temperature (`°F`, `°C`, or both), wind speed (`mph`, `km/h`, `m/s`, `kn`), precipitation (`in`, `mm`), weather emoji toggle, and customizable output templates (`{{location}}`, `{{weather}}`, `{{temp}}`, `{{feels_like}}`, `{{condition}}`, `{{icon}}`, `{{humidity}}`, `{{wind}}`, `{{lat}}`, `{{lon}}`, `{{coords}}`, `{{dms}}`, plus `\n` for multi-line output).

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
