export type WeatherIconKey =
	| "clear-day"
	| "clear-night"
	| "mainly-clear-day"
	| "partly-cloudy-day"
	| "partly-cloudy-night"
	| "cloudy"
	| "fog"
	| "drizzle"
	| "rain"
	| "heavy-rain"
	| "freezing-rain"
	| "snow"
	| "heavy-snow"
	| "thunderstorm"
	| "unknown";

/**
 * Self-contained 64x64 vector SVG weather icons designed for readability in both
 * light and dark Obsidian themes. Saved once per condition into the vault and
 * reused across notes via standard Obsidian image embeds.
 */
const WEATHER_ICON_SVGS: Record<WeatherIconKey, string> = {
	"clear-day": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Clear sky">
  <defs>
    <radialGradient id="sunG" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#FFE066"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </radialGradient>
  </defs>
  <g stroke="#F59E0B" stroke-width="3.6" stroke-linecap="round">
    <line x1="32" y1="6" x2="32" y2="13"/>
    <line x1="32" y1="51" x2="32" y2="58"/>
    <line x1="6" y1="32" x2="13" y2="32"/>
    <line x1="51" y1="32" x2="58" y2="32"/>
    <line x1="13.6" y1="13.6" x2="18.6" y2="18.6"/>
    <line x1="45.4" y1="45.4" x2="50.4" y2="50.4"/>
    <line x1="50.4" y1="13.6" x2="45.4" y2="18.6"/>
    <line x1="18.6" y1="45.4" x2="13.6" y2="50.4"/>
  </g>
  <circle cx="32" cy="32" r="14" fill="url(#sunG)" stroke="#D97706" stroke-width="1.5"/>
</svg>`,

	"clear-night": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Clear night">
  <defs>
    <linearGradient id="moonG" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="100%" stop-color="#EAB308"/>
    </linearGradient>
  </defs>
  <path d="M42.5 39.5A16 16 0 0 1 24.5 16a16 16 0 1 0 23.5 21.5 16.4 16.4 0 0 1-5.5 2Z" fill="url(#moonG)" stroke="#CA8A04" stroke-width="1.6" stroke-linejoin="round"/>
  <circle cx="46" cy="17" r="2.2" fill="#FDE047"/>
  <circle cx="52" cy="25" r="1.5" fill="#FEF08A"/>
  <circle cx="41" cy="11" r="1.4" fill="#FEF08A"/>
</svg>`,

	"mainly-clear-day": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Mainly clear">
  <defs>
    <radialGradient id="mcSun" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#FFE066"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </radialGradient>
    <linearGradient id="mcCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <g stroke="#F59E0B" stroke-width="3" stroke-linecap="round">
    <line x1="25" y1="8" x2="25" y2="13"/>
    <line x1="8" y1="25" x2="13" y2="25"/>
    <line x1="13" y1="13" x2="16.5" y2="16.5"/>
    <line x1="37" y1="13" x2="33.5" y2="16.5"/>
    <line x1="13" y1="37" x2="16.5" y2="33.5"/>
  </g>
  <circle cx="25" cy="25" r="10.5" fill="url(#mcSun)" stroke="#D97706" stroke-width="1.4"/>
  <path d="M26 48h23a9 9 0 0 0 1.2-17.9A11.5 11.5 0 0 0 28 29a9.5 9.5 0 0 0-2 19Z" fill="url(#mcCloud)" stroke="#94A3B8" stroke-width="1.6" stroke-linejoin="round"/>
</svg>`,

	"partly-cloudy-day": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Partly cloudy">
  <defs>
    <radialGradient id="pcSun" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#FFE066"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </radialGradient>
    <linearGradient id="pcCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <g stroke="#F59E0B" stroke-width="2.8" stroke-linecap="round">
    <line x1="22" y1="9" x2="22" y2="14"/>
    <line x1="9" y1="22" x2="14" y2="22"/>
    <line x1="12.8" y1="12.8" x2="16.2" y2="16.2"/>
    <line x1="31.2" y1="12.8" x2="27.8" y2="16.2"/>
  </g>
  <circle cx="22" cy="24" r="9.5" fill="url(#pcSun)" stroke="#D97706" stroke-width="1.4"/>
  <path d="M19 49h28a10 10 0 0 0 1.4-19.9A13.5 13.5 0 0 0 22.5 27a11 11 0 0 0-3.5 22Z" fill="url(#pcCloud)" stroke="#94A3B8" stroke-width="1.7" stroke-linejoin="round"/>
</svg>`,

	"partly-cloudy-night": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Partly cloudy night">
  <defs>
    <linearGradient id="pcnMoon" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="100%" stop-color="#EAB308"/>
    </linearGradient>
    <linearGradient id="pcnCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <path d="M27 29a11 11 0 0 1-11-16 11 11 0 1 0 16 14.5 10.6 10.6 0 0 1-5 1.5Z" fill="url(#pcnMoon)" stroke="#CA8A04" stroke-width="1.4"/>
  <path d="M20 49h27a10 10 0 0 0 1.4-19.9A13.5 13.5 0 0 0 23 27a11 11 0 0 0-3 22Z" fill="url(#pcnCloud)" stroke="#64748B" stroke-width="1.7" stroke-linejoin="round"/>
</svg>`,

	cloudy: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Overcast">
  <defs>
    <linearGradient id="clBack" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#CBD5E1"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
    <linearGradient id="clFront" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <path d="M24 38h25a8 8 0 0 0 1.2-15.9A11 11 0 0 0 29 19a9 9 0 0 0-5 19Z" fill="url(#clBack)" stroke="#64748B" stroke-width="1.5"/>
  <path d="M16 49h30a10 10 0 0 0 1.5-19.9A13.5 13.5 0 0 0 21.5 27a11 11 0 0 0-5.5 22Z" fill="url(#clFront)" stroke="#64748B" stroke-width="1.7" stroke-linejoin="round"/>
</svg>`,

	fog: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Fog">
  <defs>
    <linearGradient id="fogCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <path d="M17 37h29a9 9 0 0 0 1.3-17.9A12 12 0 0 0 23.5 17a10 10 0 0 0-6.5 20Z" fill="url(#fogCloud)" stroke="#94A3B8" stroke-width="1.6"/>
  <g stroke="#94A3B8" stroke-width="3.2" stroke-linecap="round">
    <line x1="12" y1="43" x2="52" y2="43"/>
    <line x1="16" y1="50" x2="48" y2="50"/>
    <line x1="21" y1="57" x2="43" y2="57"/>
  </g>
</svg>`,

	drizzle: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Drizzle">
  <defs>
    <linearGradient id="drCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <path d="M17 39h29a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23 18a10.5 10.5 0 0 0-6 21Z" fill="url(#drCloud)" stroke="#64748B" stroke-width="1.6"/>
  <g stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round">
    <line x1="22" y1="45" x2="20" y2="51"/>
    <line x1="33" y1="45" x2="31" y2="51"/>
    <line x1="44" y1="45" x2="42" y2="51"/>
  </g>
</svg>`,

	rain: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Rain">
  <defs>
    <linearGradient id="rnCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <path d="M16 38h31a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 17a10.5 10.5 0 0 0-7.5 21Z" fill="url(#rnCloud)" stroke="#475569" stroke-width="1.6"/>
  <g stroke="#0EA5E9" stroke-width="3.2" stroke-linecap="round">
    <line x1="21" y1="44" x2="17" y2="55"/>
    <line x1="32" y1="44" x2="28" y2="55"/>
    <line x1="43" y1="44" x2="39" y2="55"/>
  </g>
</svg>`,

	"heavy-rain": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Heavy rain">
  <defs>
    <linearGradient id="hrCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
  </defs>
  <path d="M16 37h31a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 16a10.5 10.5 0 0 0-7.5 21Z" fill="url(#hrCloud)" stroke="#334155" stroke-width="1.6"/>
  <g stroke="#0284C7" stroke-width="3.2" stroke-linecap="round">
    <line x1="18" y1="43" x2="13" y2="56"/>
    <line x1="28" y1="43" x2="23" y2="56"/>
    <line x1="38" y1="43" x2="33" y2="56"/>
    <line x1="48" y1="43" x2="43" y2="56"/>
  </g>
</svg>`,

	"freezing-rain": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Freezing rain">
  <defs>
    <linearGradient id="frCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <path d="M16 37h31a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 16a10.5 10.5 0 0 0-7.5 21Z" fill="url(#frCloud)" stroke="#475569" stroke-width="1.6"/>
  <line x1="21" y1="43" x2="18" y2="53" stroke="#0EA5E9" stroke-width="3" stroke-linecap="round"/>
  <line x1="43" y1="43" x2="40" y2="53" stroke="#0EA5E9" stroke-width="3" stroke-linecap="round"/>
  <g stroke="#7DD3FC" stroke-width="2.2" stroke-linecap="round">
    <line x1="31" y1="43" x2="31" y2="55"/>
    <line x1="25.8" y1="46" x2="36.2" y2="52"/>
    <line x1="36.2" y1="46" x2="25.8" y2="52"/>
  </g>
</svg>`,

	snow: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Snow">
  <defs>
    <linearGradient id="snCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <path d="M16 38h31a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 17a10.5 10.5 0 0 0-7.5 21Z" fill="url(#snCloud)" stroke="#64748B" stroke-width="1.6"/>
  <g fill="#7DD3FC" stroke="#38BDF8" stroke-width="1">
    <circle cx="21" cy="48" r="3"/>
    <circle cx="32" cy="52" r="3"/>
    <circle cx="43" cy="48" r="3"/>
  </g>
</svg>`,

	"heavy-snow": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Heavy snow">
  <defs>
    <linearGradient id="hsnCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#CBD5E1"/>
      <stop offset="100%" stop-color="#64748B"/>
    </linearGradient>
  </defs>
  <path d="M16 36h31a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 15a10.5 10.5 0 0 0-7.5 21Z" fill="url(#hsnCloud)" stroke="#475569" stroke-width="1.6"/>
  <g stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round">
    <line x1="21" y1="42" x2="21" y2="54"/>
    <line x1="15.8" y1="45" x2="26.2" y2="51"/>
    <line x1="26.2" y1="45" x2="15.8" y2="51"/>
    <line x1="43" y1="42" x2="43" y2="54"/>
    <line x1="37.8" y1="45" x2="48.2" y2="51"/>
    <line x1="48.2" y1="45" x2="37.8" y2="51"/>
  </g>
  <circle cx="32" cy="54" r="3" fill="#7DD3FC" stroke="#0284C7" stroke-width="1"/>
</svg>`,

	thunderstorm: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Thunderstorm">
  <defs>
    <linearGradient id="tsCloud" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
  </defs>
  <path d="M16 37h31a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 16a10.5 10.5 0 0 0-7.5 21Z" fill="url(#tsCloud)" stroke="#334155" stroke-width="1.6"/>
  <polygon points="34,37 25,49 32,49 29,60 41,45 34,45" fill="#FACC15" stroke="#CA8A04" stroke-width="1.4" stroke-linejoin="round"/>
  <line x1="19" y1="43" x2="16" y2="52" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round"/>
  <line x1="46" y1="43" x2="43" y2="52" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round"/>
</svg>`,

	unknown: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Weather">
  <rect x="27" y="10" width="10" height="30" rx="5" fill="#E2E8F0" stroke="#64748B" stroke-width="2"/>
  <circle cx="32" cy="45" r="9" fill="#EF4444" stroke="#B91C1C" stroke-width="2"/>
  <rect x="30" y="24" width="4" height="19" rx="2" fill="#EF4444"/>
</svg>`,
};

export function getWeatherIconKey(code: number, isDay = true): WeatherIconKey {
	switch (code) {
		case 0:
			return isDay ? "clear-day" : "clear-night";
		case 1:
			return isDay ? "mainly-clear-day" : "clear-night";
		case 2:
			return isDay ? "partly-cloudy-day" : "partly-cloudy-night";
		case 3:
			return "cloudy";
		case 45:
		case 48:
			return "fog";
		case 51:
		case 53:
		case 55:
			return "drizzle";
		case 56:
		case 57:
		case 66:
		case 67:
			return "freezing-rain";
		case 61:
		case 63:
		case 80:
		case 81:
			return "rain";
		case 65:
		case 82:
			return "heavy-rain";
		case 71:
		case 73:
		case 77:
		case 85:
			return "snow";
		case 75:
		case 86:
			return "heavy-snow";
		case 95:
		case 96:
		case 99:
			return "thunderstorm";
		default:
			return "unknown";
	}
}

export function getWeatherIconSvg(key: WeatherIconKey): string {
	return WEATHER_ICON_SVGS[key] ?? WEATHER_ICON_SVGS.unknown;
}

export function getWeatherIconFilename(key: WeatherIconKey): string {
	return `weather-${key}.svg`;
}

export function getWeatherIconDataUri(key: WeatherIconKey): string {
	const svg = getWeatherIconSvg(key);
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
