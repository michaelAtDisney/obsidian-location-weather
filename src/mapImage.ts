import { App, TFile, normalizePath, requestUrl } from "obsidian";
import { PLUGIN_USER_AGENT } from "./location";
import {
	Coordinates,
	CurrentWeather,
	LocationWeatherSettings,
	MapImageSize,
	MapStyle,
} from "./types";
import {
	getWeatherIconFilename,
	getWeatherIconKey,
	getWeatherIconSvg,
} from "./weatherIcons";

const TILE_SIZE = 256;
const MAX_MERCATOR_LAT = 85.05112878;

export interface MapDimensions {
	width: number;
	height: number;
}

export function getMapDimensions(size: MapImageSize): MapDimensions {
	switch (size) {
		case "compact":
			return { width: 420, height: 220 };
		case "large":
			return { width: 800, height: 420 };
		case "standard":
		default:
			return { width: 600, height: 320 };
	}
}

export interface TileSpec {
	z: number;
	x: number;
	y: number;
	drawX: number;
	drawY: number;
}

export interface TileLayout {
	zoom: number;
	width: number;
	height: number;
	tiles: TileSpec[];
}

/**
 * Computes the Web Mercator slippy-map tiles and exact canvas draw offsets
 * needed to render a `width x height` map centered precisely on `coords`.
 */
export function computeTileLayout(
	coords: Coordinates,
	rawZoom: number,
	width: number,
	height: number
): TileLayout {
	const zoom = Math.min(18, Math.max(1, Math.round(rawZoom)));
	const n = Math.pow(2, zoom);

	const clampedLat = Math.max(
		-MAX_MERCATOR_LAT,
		Math.min(MAX_MERCATOR_LAT, coords.latitude)
	);
	const latRad = (clampedLat * Math.PI) / 180;

	const tileXFloat = ((coords.longitude + 180) / 360) * n;
	const tileYFloat =
		((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

	const centerPxX = tileXFloat * TILE_SIZE;
	const centerPxY = tileYFloat * TILE_SIZE;

	const originX = centerPxX - width / 2;
	const originY = centerPxY - height / 2;
	const endX = centerPxX + width / 2;
	const endY = centerPxY + height / 2;

	const minTileX = Math.floor(originX / TILE_SIZE);
	const maxTileX = Math.floor((endX - 1) / TILE_SIZE);
	const minTileY = Math.floor(originY / TILE_SIZE);
	const maxTileY = Math.floor((endY - 1) / TILE_SIZE);

	const tiles: TileSpec[] = [];
	for (let ty = minTileY; ty <= maxTileY; ty++) {
		if (ty < 0 || ty >= n) continue;
		for (let tx = minTileX; tx <= maxTileX; tx++) {
			const wrappedX = ((tx % n) + n) % n;
			tiles.push({
				z: zoom,
				x: wrappedX,
				y: ty,
				drawX: Math.round(tx * TILE_SIZE - originX),
				drawY: Math.round(ty * TILE_SIZE - originY),
			});
		}
	}

	return { zoom, width, height, tiles };
}

export function normalizeMapStyle(style: string | undefined): MapStyle {
	switch (style) {
		case "voyager":
			return "osm";
		case "positron":
			return "esri-light";
		case "dark-matter":
			return "esri-dark";
		case "osm":
		case "esri-street":
		case "esri-light":
		case "esri-dark":
		case "esri-topo":
		case "esri-satellite":
		case "google":
			return style;
		default:
			return "osm";
	}
}

export function buildTileUrl(
	style: Exclude<MapStyle, "google">,
	z: number,
	x: number,
	y: number
): string {
	switch (style) {
		case "esri-street":
			return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
		case "esri-light":
			return `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${z}/${y}/${x}`;
		case "esri-dark":
			return `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${z}/${y}/${x}`;
		case "esri-topo":
			return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`;
		case "esri-satellite":
			return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
		case "osm":
		default:
			return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
	}
}

export function getMapAttributionText(style: MapStyle): string {
	switch (style) {
		case "osm":
			return "© OpenStreetMap contributors";
		case "google":
			return "";
		default:
			return "© Esri";
	}
}

export type BinaryFetchFn = (
	url: string,
	headers?: Record<string, string>
) => Promise<{ status: number; arrayBuffer: ArrayBuffer; contentType?: string }>;

export const obsidianBinaryFetch: BinaryFetchFn = async (url, headers) => {
	const res = await requestUrl({
		url,
		method: "GET",
		headers,
		throw: false,
	});
	const contentType =
		res.headers?.["content-type"] ?? res.headers?.["Content-Type"];
	return {
		status: res.status,
		arrayBuffer: res.arrayBuffer,
		contentType,
	};
};

function detectImageMimeType(buffer: ArrayBuffer, headerType?: string): string {
	if (headerType && headerType.startsWith("image/")) {
		return headerType.split(";")[0].trim();
	}
	const bytes = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
	if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
		return "image/jpeg";
	}
	return "image/png";
}

async function decodeTileImage(
	buffer: ArrayBuffer,
	contentType?: string
): Promise<CanvasImageSource> {
	const mime = detectImageMimeType(buffer, contentType);
	const blob = new Blob([buffer], { type: mime });
	if (typeof createImageBitmap === "function") {
		return await createImageBitmap(blob);
	}
	return await new Promise<HTMLImageElement>((resolve, reject) => {
		const url = URL.createObjectURL(blob);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(url);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error("Failed to decode map tile image."));
		};
		img.src = url;
	});
}

function drawLocationPin(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
	// Ground shadow
	ctx.save();
	ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
	ctx.beginPath();
	ctx.ellipse(cx, cy + 1, 9, 4, 0, 0, Math.PI * 2);
	ctx.fill();

	// Teardrop pin anchored with its tip right at (cx, cy)
	const pinRadius = 11;
	const headY = cy - 22;

	ctx.beginPath();
	ctx.moveTo(cx, cy);
	ctx.bezierCurveTo(
		cx - pinRadius * 0.65,
		cy - 8,
		cx - pinRadius,
		headY + 5,
		cx - pinRadius,
		headY
	);
	ctx.arc(cx, headY, pinRadius, Math.PI, 0, false);
	ctx.bezierCurveTo(
		cx + pinRadius,
		headY + 5,
		cx + pinRadius * 0.65,
		cy - 8,
		cx,
		cy
	);
	ctx.closePath();

	ctx.fillStyle = "#E53935";
	ctx.fill();
	ctx.lineWidth = 2.2;
	ctx.strokeStyle = "#FFFFFF";
	ctx.stroke();

	// Inner white dot
	ctx.beginPath();
	ctx.arc(cx, headY, 4.2, 0, Math.PI * 2);
	ctx.fillStyle = "#FFFFFF";
	ctx.fill();
	ctx.restore();
}

function drawAttributionBadge(
	ctx: CanvasRenderingContext2D,
	text: string,
	width: number,
	height: number,
	isDark: boolean
): void {
	if (!text) return;
	ctx.save();
	ctx.font = "10px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
	const metrics = ctx.measureText(text);
	const padX = 6;
	const boxW = Math.ceil(metrics.width) + padX * 2;
	const boxH = 17;
	const x = width - boxW - 6;
	const y = height - boxH - 6;

	ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.78)" : "rgba(255, 255, 255, 0.84)";
	ctx.beginPath();
	if (typeof ctx.roundRect === "function") {
		ctx.roundRect(x, y, boxW, boxH, 4);
	} else {
		ctx.rect(x, y, boxW, boxH);
	}
	ctx.fill();

	ctx.fillStyle = isDark ? "#CBD5E1" : "#334155";
	ctx.textBaseline = "middle";
	ctx.fillText(text, x + padX, y + boxH / 2 + 0.5);
	ctx.restore();
}

export async function canvasToPngArrayBuffer(canvas: HTMLCanvasElement): Promise<ArrayBuffer> {
	if (typeof canvas.toBlob === "function") {
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob((b) => resolve(b), "image/png")
		);
		if (blob) {
			return await blob.arrayBuffer();
		}
	}
	const dataUrl = canvas.toDataURL("image/png");
	const base64 = dataUrl.split(",")[1] ?? "";
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes.buffer;
}

/**
 * Generates a PNG map image centered on `coords` with a location pin.
 * Uses zero-key OpenStreetMap / Esri tiles stitched via an offscreen canvas,
 * or Google Static Maps when configured with an API key.
 */
export async function generateMapPng(
	coords: Coordinates,
	settings: LocationWeatherSettings,
	binaryFetch: BinaryFetchFn = obsidianBinaryFetch
): Promise<ArrayBuffer> {
	const { width, height } = getMapDimensions(settings.mapImageSize);
	const zoom = Math.min(18, Math.max(10, Math.round(settings.mapZoom)));
	const effectiveStyle = normalizeMapStyle(settings.mapStyle);

	if (effectiveStyle === "google") {
		const apiKey = settings.googleMapsApiKey.trim();
		if (!apiKey) {
			throw new Error(
				"Google Static Maps requires a Google Maps API key in Location & Weather settings (or choose OpenStreetMap / Esri)."
			);
		}
		const params = new URLSearchParams({
			center: `${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`,
			zoom: String(zoom),
			size: `${width}x${height}`,
			scale: "2",
			markers: `color:red|${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`,
			key: apiKey,
		});
		const url = `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
		const res = await binaryFetch(url);
		if (res.status < 200 || res.status >= 300 || res.arrayBuffer.byteLength === 0) {
			throw new Error(`Google Static Maps returned HTTP ${res.status}`);
		}
		return res.arrayBuffer;
	}

	if (typeof document === "undefined") {
		throw new Error("Canvas rendering is unavailable outside the browser/Obsidian environment.");
	}

	const layout = computeTileLayout(coords, zoom, width, height);
	const scale = 2; // HiDPI 2x canvas for crisp pin & attribution rendering
	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;

	const ctx = canvas.getContext("2d");
	if (!ctx) {
		throw new Error("Could not initialize 2D canvas context for map rendering.");
	}

	const isDark = effectiveStyle === "esri-dark" || effectiveStyle === "esri-satellite";
	ctx.scale(scale, scale);
	ctx.fillStyle = isDark ? "#1E293B" : "#E2E8F0";
	ctx.fillRect(0, 0, width, height);

	const tileHeaders: Record<string, string> = {
		"User-Agent": PLUGIN_USER_AGENT,
		Accept: "image/png,image/jpeg,image/*;q=0.8",
	};

	let loadedCount = 0;
	const tilePromises = layout.tiles.map(async (tile) => {
		const url = buildTileUrl(effectiveStyle, tile.z, tile.x, tile.y);
		try {
			const res = await binaryFetch(url, tileHeaders);
			if (res.status >= 200 && res.status < 300 && res.arrayBuffer.byteLength > 0) {
				const img = await decodeTileImage(res.arrayBuffer, res.contentType);
				return { tile, img };
			}
		} catch {
			// Skip individual failed tile; check loadedCount below
		}
		return null;
	});

	const results = await Promise.all(tilePromises);
	for (const item of results) {
		if (!item) continue;
		ctx.drawImage(item.img, item.tile.drawX, item.tile.drawY, TILE_SIZE, TILE_SIZE);
		if ("close" in item.img && typeof item.img.close === "function") {
			item.img.close();
		}
		loadedCount += 1;
	}

	if (loadedCount === 0) {
		throw new Error("Failed to download map tiles. Check your internet connection or try a different map style.");
	}

	drawLocationPin(ctx, width / 2, height / 2);
	drawAttributionBadge(
		ctx,
		getMapAttributionText(effectiveStyle),
		width,
		height,
		isDark
	);

	return await canvasToPngArrayBuffer(canvas);
}

export async function ensureFolderExists(app: App, folderPath: string): Promise<void> {
	const normalized = normalizePath(folderPath).replace(/^\/+|\/+$/g, "");
	if (!normalized) return;

	const segments = normalized.split("/");
	let current = "";
	for (const segment of segments) {
		current = current ? `${current}/${segment}` : segment;
		const existing = app.vault.getAbstractFileByPath(current);
		if (!existing) {
			try {
				await app.vault.createFolder(current);
			} catch {
				// Ignore race if folder was just created
			}
		}
	}
}

export function formatEmbedMarkdown(
	app: App,
	file: TFile,
	sourcePath: string,
	widthPx?: number
): string {
	const alias = widthPx && widthPx > 0 ? String(Math.round(widthPx)) : undefined;
	const link = app.fileManager.generateMarkdownLink(file, sourcePath, "", alias);
	return link.startsWith("!") ? link : `!${link}`;
}

export function buildMapFilename(coords: Coordinates, date: Date = new Date()): string {
	const pad = (n: number) => String(n).padStart(2, "0");
	const stamp = [
		date.getFullYear(),
		pad(date.getMonth() + 1),
		pad(date.getDate()),
		"-",
		pad(date.getHours()),
		pad(date.getMinutes()),
		pad(date.getSeconds()),
	].join("");
	const latTag = coords.latitude.toFixed(3).replace("-", "S");
	const lonTag = coords.longitude.toFixed(3).replace("-", "W");
	return `location-map-${stamp}-${latTag}_${lonTag}.png`;
}

export async function findAvailableFilePath(
	app: App,
	folder: string,
	filename: string
): Promise<string> {
	const cleanFolder = normalizePath(folder).replace(/^\/+|\/+$/g, "");
	const dotIdx = filename.lastIndexOf(".");
	const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
	const ext = dotIdx > 0 ? filename.slice(dotIdx) : "";

	let candidate = cleanFolder ? normalizePath(`${cleanFolder}/${filename}`) : normalizePath(filename);
	let counter = 2;
	while (app.vault.getAbstractFileByPath(candidate)) {
		const nextName = `${base}-${counter}${ext}`;
		candidate = cleanFolder ? normalizePath(`${cleanFolder}/${nextName}`) : normalizePath(nextName);
		counter += 1;
	}
	return candidate;
}

export interface SavedAsset {
	file: TFile;
	embedMarkdown: string;
}

/**
 * Generates and saves a PNG map of `coords` into the Obsidian vault, respecting
 * either the custom `mapAttachmentFolder` setting or Obsidian's native attachment path.
 */
export async function createMapEmbed(
	app: App,
	coords: Coordinates,
	sourcePath: string,
	settings: LocationWeatherSettings
): Promise<SavedAsset> {
	const pngBuffer = await generateMapPng(coords, settings);
	const filename = buildMapFilename(coords);

	let targetPath: string;
	const customFolder = settings.mapAttachmentFolder.trim();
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
		settings.mapDisplayWidth
	);
	return { file, embedMarkdown };
}

/**
 * Ensures the SVG weather icon for `weather` exists in the vault (deduplicated
 * by weather condition so each icon is written at most once) and returns its
 * Obsidian Markdown image embed.
 */
export async function ensureWeatherIconEmbed(
	app: App,
	weather: CurrentWeather,
	sourcePath: string,
	settings: LocationWeatherSettings
): Promise<SavedAsset> {
	const iconKey = getWeatherIconKey(weather.weatherCode, weather.isDay);
	const filename = getWeatherIconFilename(iconKey);
	const folder = settings.weatherIconFolder.trim() || "attachments/weather-icons";
	await ensureFolderExists(app, folder);

	const targetPath = normalizePath(`${folder}/${filename}`);
	const existing = app.vault.getAbstractFileByPath(targetPath);

	let file: TFile;
	if (existing instanceof TFile) {
		file = existing;
	} else {
		const svgContent = getWeatherIconSvg(iconKey);
		file = await app.vault.create(targetPath, svgContent);
	}

	const embedMarkdown = formatEmbedMarkdown(
		app,
		file,
		sourcePath,
		settings.weatherIconSize
	);
	return { file, embedMarkdown };
}
