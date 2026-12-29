import { App } from "obsidian";
import {
	degreesToCompass,
	formatCoordinatesDecimal,
	formatLocationPlain,
	formatPrecipitation,
	formatTemperature,
	formatWindSpeed,
} from "./formatting";
import {
	SavedAsset,
	canvasToPngArrayBuffer,
	ensureFolderExists,
	findAvailableFilePath,
	formatEmbedMarkdown,
	generateMapPng,
} from "./mapImage";
import {
	BannerDateFormat,
	BannerTheme,
	CurrentWeather,
	LocationFormat,
	LocationWeatherSettings,
	ResolvedLocation,
} from "./types";
import { describeWeatherCode } from "./weather";
import { getWeatherIconDataUri, getWeatherIconKey } from "./weatherIcons";

export interface BannerPalette {
	bgStops: [string, string, string];
	glowColor: string;
	borderColor: string;
	dividerColor: string;
	titleColor: string;
	mutedColor: string;
	accentColor: string;
	pillBg: string;
	pillBorder: string;
	pillText: string;
	pinFill: string;
	isLight: boolean;
}

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_SHORT = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];
const MONTHS_LONG = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

function pad2(n: number): string {
	return String(n).padStart(2, "0");
}

function formatTime12h(date: Date): string {
	const rawH = date.getHours();
	const period = rawH >= 12 ? "PM" : "AM";
	const h = rawH % 12 || 12;
	return `${h}:${pad2(date.getMinutes())} ${period}`;
}

function formatTime24h(date: Date): string {
	return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatBannerDateTime(date: Date, format: BannerDateFormat): string {
	const wk = WEEKDAYS_SHORT[date.getDay()];
	const monShort = MONTHS_SHORT[date.getMonth()];
	const monLong = MONTHS_LONG[date.getMonth()];
	const day = date.getDate();
	const year = date.getFullYear();

	switch (format) {
		case "iso":
			return `${year}-${pad2(date.getMonth() + 1)}-${pad2(day)}  •  ${formatTime24h(date)}`;
		case "long-12h":
			return `${monLong} ${day}, ${year}  •  ${formatTime12h(date)}`;
		case "short-24h":
			return `${monShort} ${day}, ${year}  •  ${formatTime24h(date)}`;
		case "date-only":
			return `${wk}, ${monShort} ${day}, ${year}`;
		case "locale":
		default:
			return `${wk}, ${monShort} ${day}, ${year}  •  ${formatTime12h(date)}`;
	}
}

export function resolveBannerPalette(
	theme: BannerTheme,
	weather?: CurrentWeather
): BannerPalette {
	if (theme === "light") {
		return {
			bgStops: ["#FFFFFF", "#F8FAFC", "#EFF6FF"],
			glowColor: "rgba(56, 189, 248, 0.18)",
			borderColor: "rgba(148, 163, 184, 0.45)",
			dividerColor: "rgba(148, 163, 184, 0.35)",
			titleColor: "#0F172A",
			mutedColor: "#475569",
			accentColor: "#0284C7",
			pillBg: "rgba(15, 23, 42, 0.05)",
			pillBorder: "rgba(148, 163, 184, 0.35)",
			pillText: "#334155",
			pinFill: "#E53935",
			isLight: true,
		};
	}

	if (theme === "editorial") {
		return {
			bgStops: ["#FFFDF7", "#FEF3C7", "#FDE68A"],
			glowColor: "rgba(245, 158, 11, 0.16)",
			borderColor: "rgba(180, 83, 9, 0.25)",
			dividerColor: "rgba(146, 64, 14, 0.22)",
			titleColor: "#292524",
			mutedColor: "#78716C",
			accentColor: "#B45309",
			pillBg: "rgba(120, 53, 15, 0.07)",
			pillBorder: "rgba(180, 83, 9, 0.22)",
			pillText: "#44403C",
			pinFill: "#C2410C",
			isLight: true,
		};
	}

	if (theme === "dark") {
		return {
			bgStops: ["#0F172A", "#1E293B", "#263449"],
			glowColor: "rgba(56, 189, 248, 0.16)",
			borderColor: "rgba(148, 163, 184, 0.22)",
			dividerColor: "rgba(148, 163, 184, 0.2)",
			titleColor: "#F8FAFC",
			mutedColor: "#CBD5E1",
			accentColor: "#38BDF8",
			pillBg: "rgba(255, 255, 255, 0.08)",
			pillBorder: "rgba(255, 255, 255, 0.14)",
			pillText: "#E2E8F0",
			pinFill: "#F87171",
			isLight: false,
		};
	}

	// "auto": dynamic atmospheric palette matched to current weather & day/night
	const iconKey = weather
		? getWeatherIconKey(weather.weatherCode, weather.isDay)
		: "clear-day";

	const darkBase = (
		bgStops: [string, string, string],
		glowColor: string,
		accentColor = "#FDE047"
	): BannerPalette => ({
		bgStops,
		glowColor,
		borderColor: "rgba(255, 255, 255, 0.2)",
		dividerColor: "rgba(255, 255, 255, 0.22)",
		titleColor: "#FFFFFF",
		mutedColor: "rgba(241, 245, 249, 0.86)",
		accentColor,
		pillBg: "rgba(255, 255, 255, 0.14)",
		pillBorder: "rgba(255, 255, 255, 0.2)",
		pillText: "#F8FAFC",
		pinFill: "#FB7185",
		isLight: false,
	});

	switch (iconKey) {
		case "clear-day":
			return darkBase(["#1D4ED8", "#0284C7", "#38BDF8"], "rgba(254, 240, 138, 0.32)");
		case "mainly-clear-day":
		case "partly-cloudy-day":
			return darkBase(["#1E3A8A", "#2563EB", "#60A5FA"], "rgba(254, 240, 138, 0.24)");
		case "clear-night":
		case "partly-cloudy-night":
			return darkBase(["#090D1F", "#1E1B4B", "#312E81"], "rgba(199, 210, 254, 0.2)", "#C7D2FE");
		case "cloudy":
		case "fog":
			return darkBase(["#334155", "#475569", "#64748B"], "rgba(226, 232, 240, 0.18)", "#E2E8F0");
		case "drizzle":
		case "rain":
		case "heavy-rain":
		case "freezing-rain":
			return darkBase(["#0F172A", "#1E3A5F", "#0F766E"], "rgba(56, 189, 248, 0.2)", "#7DD3FC");
		case "snow":
		case "heavy-snow":
			return darkBase(["#1E3A8A", "#2563EB", "#7DD3FC"], "rgba(255, 255, 255, 0.28)", "#E0F2FE");
		case "thunderstorm":
			return darkBase(["#0F172A", "#2E1065", "#4C1D95"], "rgba(250, 204, 21, 0.22)", "#FACC15");
		default:
			return darkBase(["#0F172A", "#1E293B", "#334155"], "rgba(56, 189, 248, 0.18)", "#38BDF8");
	}
}

export function buildBannerFilename(date: Date = new Date()): string {
	const stamp = [
		date.getFullYear(),
		pad2(date.getMonth() + 1),
		pad2(date.getDate()),
		"-",
		pad2(date.getHours()),
		pad2(date.getMinutes()),
		pad2(date.getSeconds()),
	].join("");
	return `location-banner-${stamp}.png`;
}

function drawRoundedRect(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number
): void {
	ctx.beginPath();
	if (typeof ctx.roundRect === "function") {
		ctx.roundRect(x, y, w, h, r);
	} else {
		const radius = Math.min(r, w / 2, h / 2);
		ctx.moveTo(x + radius, y);
		ctx.arcTo(x + w, y, x + w, y + h, radius);
		ctx.arcTo(x + w, y + h, x, y + h, radius);
		ctx.arcTo(x, y + h, x, y, radius);
		ctx.arcTo(x, y, x + w, y, radius);
		ctx.closePath();
	}
}

function wrapTextLines(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number,
	maxLines: number
): string[] {
	const words = text.trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];

	const lines: string[] = [];
	let current = words[0];

	for (let i = 1; i < words.length; i++) {
		const candidate = `${current} ${words[i]}`;
		if (ctx.measureText(candidate).width <= maxWidth) {
			current = candidate;
		} else {
			lines.push(current);
			current = words[i];
			if (lines.length === maxLines - 1) {
				// Pack the rest on the last line and truncate with ellipsis if needed
				const rest = words.slice(i).join(" ");
				lines.push(truncateWithEllipsis(ctx, rest, maxWidth));
				return lines;
			}
		}
	}
	lines.push(truncateWithEllipsis(ctx, current, maxWidth));
	return lines.slice(0, maxLines);
}

function truncateWithEllipsis(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number
): string {
	if (ctx.measureText(text).width <= maxWidth) return text;
	let end = text.length;
	while (end > 1 && ctx.measureText(`${text.slice(0, end).trimEnd()}…`).width > maxWidth) {
		end -= 1;
	}
	return `${text.slice(0, end).trimEnd()}…`;
}

function drawMiniPinIcon(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	color: string
): void {
	ctx.save();
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(cx, cy + 7);
	ctx.bezierCurveTo(cx - 5, cy + 2, cx - 6, cy - 2, cx - 6, cy - 4);
	ctx.arc(cx, cy - 4, 6, Math.PI, 0, false);
	ctx.bezierCurveTo(cx + 6, cy - 2, cx + 5, cy + 2, cx, cy + 7);
	ctx.closePath();
	ctx.fill();

	ctx.fillStyle = "#FFFFFF";
	ctx.beginPath();
	ctx.arc(cx, cy - 4, 2.2, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
}

function drawMiniClockIcon(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	color: string
): void {
	ctx.save();
	ctx.strokeStyle = color;
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
	ctx.stroke();

	ctx.beginPath();
	ctx.moveTo(cx, cy - 3.2);
	ctx.lineTo(cx, cy);
	ctx.lineTo(cx + 2.6, cy + 1.4);
	ctx.stroke();
	ctx.restore();
}

async function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
	return await new Promise<HTMLImageElement>((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error("Failed to load banner graphic image."));
		img.src = src;
	});
}

async function decodePngToImage(buffer: ArrayBuffer): Promise<CanvasImageSource> {
	const blob = new Blob([buffer], { type: "image/png" });
	if (typeof createImageBitmap === "function") {
		return await createImageBitmap(blob);
	}
	const url = URL.createObjectURL(blob);
	try {
		return await loadImageFromSrc(url);
	} finally {
		URL.revokeObjectURL(url);
	}
}

export interface RenderBannerInput {
	location: ResolvedLocation;
	format: LocationFormat;
	weather?: CurrentWeather;
	settings: LocationWeatherSettings;
	date?: Date;
	miniMapBuffer?: ArrayBuffer | null;
}

/**
 * Renders the weather / location / date-time graphics banner onto a 2x HiDPI
 * offscreen HTML5 canvas.
 */
export async function renderBannerCanvas(
	input: RenderBannerInput
): Promise<HTMLCanvasElement> {
	if (typeof document === "undefined") {
		throw new Error("Canvas rendering is unavailable outside the browser/Obsidian environment.");
	}

	const { location, format, weather, settings, miniMapBuffer } = input;
	const date = input.date ?? new Date();
	const hasMiniMap = Boolean(miniMapBuffer && miniMapBuffer.byteLength > 0);
	const width = hasMiniMap ? 840 : 680;
	const height = 176;
	const scale = 2;

	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;

	const ctx = canvas.getContext("2d");
	if (!ctx) {
		throw new Error("Could not initialize 2D canvas context for banner rendering.");
	}

	const palette = resolveBannerPalette(settings.bannerTheme, weather);
	ctx.scale(scale, scale);

	// 1. Clipped rounded card background with atmospheric gradient
	ctx.save();
	drawRoundedRect(ctx, 1, 1, width - 2, height - 2, 16);
	ctx.clip();

	const grad = ctx.createLinearGradient(0, 0, width, height);
	grad.addColorStop(0, palette.bgStops[0]);
	grad.addColorStop(0.55, palette.bgStops[1]);
	grad.addColorStop(1, palette.bgStops[2]);
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, width, height);

	// Soft decorative radial glow behind weather panel
	const glowCenterX = hasMiniMap ? 560 : 570;
	const glow = ctx.createRadialGradient(glowCenterX, 42, 10, glowCenterX, 42, 175);
	glow.addColorStop(0, palette.glowColor);
	glow.addColorStop(1, "rgba(0, 0, 0, 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, width, height);

	// Subtle secondary glow on bottom-left
	const leftGlow = ctx.createRadialGradient(80, height, 10, 80, height, 150);
	leftGlow.addColorStop(0, palette.glowColor);
	leftGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
	ctx.fillStyle = leftGlow;
	ctx.fillRect(0, 0, width, height);

	// 2. Layout zones
	const padX = 24;
	const miniMapW = hasMiniMap ? 156 : 0;
	const contentRight = width - (hasMiniMap ? miniMapW + 22 : padX);
	const weatherBlockW = weather ? 220 : 0;
	const dividerX = weather ? contentRight - weatherBlockW - 14 : contentRight;
	const leftMaxW = dividerX - padX - 18;

	// 3. Date & Time row (top-left)
	const dateText = formatBannerDateTime(date, settings.bannerDateFormat);
	drawMiniClockIcon(ctx, padX + 6, 30, palette.mutedColor);
	ctx.fillStyle = palette.mutedColor;
	ctx.font = "600 12.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
	ctx.textBaseline = "middle";
	ctx.fillText(dateText, padX + 19, 30.5);

	// 4. Location headline (middle-left)
	const locationText = formatLocationPlain(
		location,
		format,
		settings.gpsDecimalPlaces
	);
	ctx.font = "700 19.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
	const locLines = wrapTextLines(ctx, locationText, leftMaxW - 20, 2);

	const locStartY = locLines.length === 1 ? 74 : 64;
	drawMiniPinIcon(ctx, padX + 6, locStartY + 1, palette.pinFill);
	ctx.fillStyle = palette.titleColor;
	locLines.forEach((line, idx) => {
		ctx.fillText(line, padX + 20, locStartY + idx * 25);
	});

	// 5. Stat pills row (bottom-left)
	const pills: string[] = [];
	if (weather) {
		pills.push(
			`Feels ${formatTemperature(weather.apparentTemperatureC, settings.temperatureUnit)}`
		);
		pills.push(`Humidity ${Math.round(weather.relativeHumidityPercent)}%`);
		pills.push(
			`Wind ${formatWindSpeed(weather.windSpeedKmh, settings.windSpeedUnit)} ${degreesToCompass(weather.windDirectionDeg)}`
		);
		if (settings.weatherDetailLevel === "detailed" && weather.precipitationMm > 0) {
			pills.push(
				`Precip ${formatPrecipitation(weather.precipitationMm, settings.precipitationUnit)}`
			);
		}
	} else {
		pills.push(
			formatCoordinatesDecimal(location.coordinates, settings.gpsDecimalPlaces)
		);
	}

	ctx.font = "500 11.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
	let pillX = padX;
	const pillY = 128;
	const pillH = 26;
	for (const text of pills) {
		const textW = ctx.measureText(text).width;
		const pillW = Math.ceil(textW) + 20;
		if (pillX + pillW > dividerX - 10) {
			break;
		}
		drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 13);
		ctx.fillStyle = palette.pillBg;
		ctx.fill();
		ctx.strokeStyle = palette.pillBorder;
		ctx.lineWidth = 1;
		ctx.stroke();

		ctx.fillStyle = palette.pillText;
		ctx.textBaseline = "middle";
		ctx.fillText(text, pillX + 10, pillY + pillH / 2 + 0.5);
		pillX += pillW + 8;
	}

	// 6. Right-side Weather Hero Block
	if (weather) {
		// Vertical divider
		ctx.strokeStyle = palette.dividerColor;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(dividerX, 24);
		ctx.lineTo(dividerX, height - 24);
		ctx.stroke();

		const weatherCenterX = dividerX + (contentRight - dividerX) / 2;
		const { label } = describeWeatherCode(weather.weatherCode, weather.isDay);
		const iconKey = getWeatherIconKey(weather.weatherCode, weather.isDay);

		// Draw crisp SVG weather icon
		try {
			const iconImg = await loadImageFromSrc(getWeatherIconDataUri(iconKey));
			const iconSize = 62;
			ctx.save();
			ctx.shadowColor = "rgba(0, 0, 0, 0.2)";
			ctx.shadowBlur = 10;
			ctx.shadowOffsetY = 3;
			ctx.drawImage(iconImg, dividerX + 14, 34, iconSize, iconSize);
			ctx.restore();
		} catch {
			// Skip icon silently if SVG decode unavailable
		}

		// Temperature readout
		const tempText = formatTemperature(weather.temperatureC, settings.temperatureUnit);
		const isBoth = settings.temperatureUnit === "both";
		ctx.fillStyle = palette.titleColor;
		ctx.font = isBoth
			? "700 21px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
			: "700 34px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
		ctx.textBaseline = "middle";
		ctx.fillText(tempText, dividerX + 84, 64);

		// Weather condition label
		ctx.fillStyle = palette.mutedColor;
		ctx.font = "600 13.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
		const condText = truncateWithEllipsis(ctx, label, contentRight - dividerX - 24);
		const condWidth = ctx.measureText(condText).width;
		const condX = Math.max(dividerX + 16, weatherCenterX - condWidth / 2);
		ctx.fillText(condText, condX, 128);
	}

	// 7. Optional Mini Map Thumbnail on the far right
	if (hasMiniMap && miniMapBuffer) {
		try {
			const mapImg = await decodePngToImage(miniMapBuffer);
			const mx = width - miniMapW - 14;
			const my = 14;
			const mh = height - 28;
			ctx.save();
			drawRoundedRect(ctx, mx, my, miniMapW, mh, 10);
			ctx.clip();
			// Center-crop the map PNG to preserve aspect ratio
			const srcW = "width" in mapImg ? Number(mapImg.width) : 420;
			const srcH = "height" in mapImg ? Number(mapImg.height) : 220;
			const targetRatio = miniMapW / mh;
			const srcRatio = srcW / srcH;
			let sx = 0;
			let sy = 0;
			let sw = srcW;
			let sh = srcH;
			if (srcRatio > targetRatio) {
				sw = srcH * targetRatio;
				sx = (srcW - sw) / 2;
			} else {
				sh = srcW / targetRatio;
				sy = (srcH - sh) / 2;
			}
			ctx.drawImage(mapImg, sx, sy, sw, sh, mx, my, miniMapW, mh);
			if ("close" in mapImg && typeof mapImg.close === "function") {
				mapImg.close();
			}
			ctx.restore();

			// Clean border around mini-map
			drawRoundedRect(ctx, mx, my, miniMapW, mh, 10);
			ctx.strokeStyle = palette.borderColor;
			ctx.lineWidth = 1.2;
			ctx.stroke();
		} catch {
			// Skip mini-map if decoding fails
		}
	}

	ctx.restore();

	// Outer subtle card border
	drawRoundedRect(ctx, 1, 1, width - 2, height - 2, 16);
	ctx.strokeStyle = palette.borderColor;
	ctx.lineWidth = 1.5;
	ctx.stroke();

	return canvas;
}

export async function renderBannerDataUrl(input: RenderBannerInput): Promise<string> {
	const canvas = await renderBannerCanvas(input);
	return canvas.toDataURL("image/png");
}

/**
 * Generates and saves a weather / location / date-time graphics banner PNG into
 * the Obsidian vault and returns its Markdown image embed.
 */
export async function createBannerEmbed(
	app: App,
	location: ResolvedLocation,
	format: LocationFormat,
	weather: CurrentWeather | undefined,
	sourcePath: string,
	settings: LocationWeatherSettings
): Promise<SavedAsset> {
	let miniMapBuffer: ArrayBuffer | null = null;
	if (settings.bannerIncludeMiniMap) {
		try {
			miniMapBuffer = await generateMapPng(location.coordinates, {
				...settings,
				mapImageSize: "compact",
			});
		} catch {
			// Fall back cleanly to 2-column banner if offline or tiles fail
			miniMapBuffer = null;
		}
	}

	const canvas = await renderBannerCanvas({
		location,
		format,
		weather,
		settings,
		miniMapBuffer,
	});
	const pngBuffer = await canvasToPngArrayBuffer(canvas);
	const filename = buildBannerFilename();

	let targetPath: string;
	const customFolder =
		settings.bannerAttachmentFolder.trim() || settings.mapAttachmentFolder.trim();
	if (customFolder) {
		await ensureFolderExists(app, customFolder);
		targetPath = await findAvailableFilePath(app, customFolder, filename);
	} else if (typeof app.fileManager.getAvailablePathForAttachment === "function") {
		targetPath = await app.fileManager.getAvailablePathForAttachment(filename, sourcePath);
		const slashIdx = targetPath.lastIndexOf("/");
		if (slashIdx > 0) {
			await ensureFolderExists(app, targetPath.slice(0, slashIdx));
		}
	} else {
		targetPath = await findAvailableFilePath(app, "", filename);
	}

	const file = await app.vault.createBinary(targetPath, pngBuffer);
	const embedMarkdown = formatEmbedMarkdown(
		app,
		file,
		sourcePath,
		settings.bannerDisplayWidth
	);
	return { file, embedMarkdown };
}
