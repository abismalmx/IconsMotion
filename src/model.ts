export const SCHEMA_VERSION = 2;
export const PLUGIN_ID = "iconsmotion";
export const LEGACY_PLUGIN_ID = "obsicons";
export const IMAGES_DIR = "images";
export const MIN_LOGO_SIZE = 12;
export const MAX_LOGO_SIZE = 24;
export const DEFAULT_LOGO_SIZE = 16;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_MB = MAX_IMAGE_BYTES / (1024 * 1024);
export const MAX_IMAGE_NAME_LENGTH = 120;
export const PLUGIN_IMAGES_DISPLAY_PATH = ".obsidian/plugins/iconsmotion/images/";

export const IMAGE_FORMATS = ["png", "jpg", "webp", "gif", "svg"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

export const IMAGE_EXTENSION_BY_FORMAT: Record<ImageFormat, string> = {
  png: "png",
  jpg: "jpg",
  webp: "webp",
  gif: "gif",
  svg: "svg",
};

export const LANGUAGE_SETTINGS = ["auto", "en", "es"] as const;
export type LanguageSetting = (typeof LANGUAGE_SETTINGS)[number];

export interface LibraryImage {
  id: string;
  name: string;
  path: string;
  format: ImageFormat;
}

export interface IconsMotionData {
  schemaVersion: number;
  /** Tamaño predeterminado de los logos en píxeles. */
  logoSize: number;
  language: LanguageSetting;
  library: LibraryImage[];
  assignments: Record<string, string>;
  /** Tamaños individuales por ruta asignada; si falta la ruta se usa logoSize. */
  itemSizes: Record<string, number>;
}

export type ImageImportFailure = "format" | "too-large" | "storage";
export type AssignError = "invalid" | "not-found" | "storage";
export type RemoveLibraryError = "not-found" | "storage";

export interface StartupCleanupPlan {
  data: IconsMotionData;
  removedAssignments: number;
  removedImages: number;
  removedItemSizes: number;
  changed: boolean;
}

export interface StartupCleanupInput {
  pathExists: (path: string) => boolean;
  imageFileExists: (image: LibraryImage) => boolean;
}

export function createDefaultData(): IconsMotionData {
  return {
    schemaVersion: SCHEMA_VERSION,
    logoSize: DEFAULT_LOGO_SIZE,
    language: "auto",
    library: [],
    assignments: {},
    itemSizes: {},
  };
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isLanguageSetting(value: unknown): value is LanguageSetting {
  return (
    typeof value === "string" && (LANGUAGE_SETTINGS as readonly string[]).includes(value)
  );
}

export function sanitizeLanguageSetting(value: unknown): LanguageSetting {
  return isLanguageSetting(value) ? value : "auto";
}

export function isImageFormat(value: unknown): value is ImageFormat {
  return typeof value === "string" && (IMAGE_FORMATS as readonly string[]).includes(value);
}

export function formatFromExtension(extension: string): ImageFormat | null {
  const ext = extension.toLowerCase().replace(/^\./, "");
  if (ext === "jpg" || ext === "jpeg") return "jpg";
  if (ext === "png" || ext === "webp" || ext === "gif" || ext === "svg") return ext;
  return null;
}

export function formatFromMime(mime: string): ImageFormat | null {
  const normalized = mime.trim().toLowerCase();
  if (normalized === "image/png") return "png";
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
  if (normalized === "image/webp") return "webp";
  if (normalized === "image/gif") return "gif";
  if (normalized === "image/svg+xml") return "svg";
  return null;
}

export function getFileExtension(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function clampLogoSize(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_LOGO_SIZE;
  const rounded = Math.round(value);
  return Math.min(MAX_LOGO_SIZE, Math.max(MIN_LOGO_SIZE, rounded));
}

export function sanitizeImageName(rawName: string, fallback = "Imagen"): string {
  const input = typeof rawName === "string" ? rawName : "";
  const base = input.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return fallback;
  return cleaned.length > MAX_IMAGE_NAME_LENGTH ? cleaned.slice(0, MAX_IMAGE_NAME_LENGTH) : cleaned;
}

export function isValidImageId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{1,79}$/.test(id);
}

export function isValidLibraryPath(path: unknown): path is string {
  if (typeof path !== "string") return false;
  if (!path.startsWith(`${IMAGES_DIR}/`)) return false;
  const file = path.slice(IMAGES_DIR.length + 1);
  if (!file || file.length > 200) return false;
  if (file.includes("/") || file.includes("\\") || file.includes("..")) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(file)) return false;
  const dot = file.lastIndexOf(".");
  if (dot <= 0) return false;
  const ext = file.slice(dot + 1);
  if (ext !== ext.toLowerCase()) return false;
  return formatFromExtension(ext) !== null;
}

export function libraryPathMatchesFormat(path: string, format: ImageFormat): boolean {
  const dot = path.lastIndexOf(".");
  if (dot === -1) return false;
  return formatFromExtension(path.slice(dot + 1)) === format;
}

export function isValidVaultPath(path: unknown): path is string {
  if (typeof path !== "string") return false;
  if (path.length === 0 || path.length > 900) return false;
  if (path === "/" || path.startsWith("/") || path.endsWith("/")) return false;
  if (path.includes("\\") || path.includes("\u0000")) return false;
  if (path === ".obsidian" || path.startsWith(".obsidian/")) return false;
  for (const segment of path.split("/")) {
    if (segment.length === 0 || segment === "." || segment === "..") return false;
  }
  return true;
}

export function sanitizeStoredData(raw: unknown): IconsMotionData {
  const data = createDefaultData();
  if (!isPlainObject(raw)) return data;

  data.logoSize = clampLogoSize(raw.logoSize);
  data.language = sanitizeLanguageSetting(raw.language);

  const ids = new Set<string>();
  const libraryEntries = Array.isArray(raw.library) ? raw.library : [];
  for (const entry of libraryEntries) {
    if (!isPlainObject(entry)) continue;
    const { id, name, path, format } = entry;
    if (!isValidImageId(id) || ids.has(id)) continue;
    if (typeof name !== "string") continue;
    if (!isImageFormat(format)) continue;
    if (!isValidLibraryPath(path)) continue;
    if (!libraryPathMatchesFormat(path, format)) continue;
    ids.add(id);
    data.library.push({ id, name: sanitizeImageName(name), path, format });
  }

  if (isPlainObject(raw.assignments)) {
    for (const [path, id] of Object.entries(raw.assignments)) {
      if (typeof id !== "string" || !ids.has(id)) continue;
      if (!isValidVaultPath(path)) continue;
      data.assignments[path] = id;
    }
  }

  if (isPlainObject(raw.itemSizes)) {
    for (const [path, value] of Object.entries(raw.itemSizes)) {
      if (!(path in data.assignments)) continue;
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      data.itemSizes[path] = clampLogoSize(value);
    }
  }

  return data;
}

export function recordsEqual<T>(a: Record<string, T>, b: Record<string, T>): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

export function assignmentsEqual(a: Record<string, string>, b: Record<string, string>): boolean {
  return recordsEqual(a, b);
}

function trimTrailingSlashes(path: string): string {
  return path.replace(/\/+$/, "");
}

function remapPathMap<T>(
  map: Record<string, T>,
  oldPath: string,
  newPath: string,
): Record<string, T> {
  const from = trimTrailingSlashes(oldPath);
  const to = trimTrailingSlashes(newPath);
  if (!from || !to || from === "/" || to === "/" || from === to) {
    return { ...map };
  }

  const result: Record<string, T> = {};
  const moved: Array<[string, T]> = [];

  for (const [path, value] of Object.entries(map)) {
    if (path === from) {
      moved.push([to, value]);
    } else if (path.startsWith(from + "/")) {
      moved.push([to + path.slice(from.length), value]);
    } else {
      result[path] = value;
    }
  }

  for (const [path, value] of moved) {
    result[path] = value;
  }

  return result;
}

export function remapAssignments(
  assignments: Record<string, string>,
  oldPath: string,
  newPath: string,
): Record<string, string> {
  return remapPathMap(assignments, oldPath, newPath);
}

export function remapItemSizes(
  itemSizes: Record<string, number>,
  oldPath: string,
  newPath: string,
): Record<string, number> {
  return remapPathMap(itemSizes, oldPath, newPath);
}

function removePathMapEntries<T>(map: Record<string, T>, path: string): Record<string, T> {
  const target = trimTrailingSlashes(path);
  if (!target || target === "/") return { ...map };

  const result: Record<string, T> = {};
  for (const [candidate, value] of Object.entries(map)) {
    if (candidate === target || candidate.startsWith(target + "/")) continue;
    result[candidate] = value;
  }
  return result;
}

export function removeAssignmentsForPath(
  assignments: Record<string, string>,
  path: string,
): Record<string, string> {
  return removePathMapEntries(assignments, path);
}

export function removeItemSizesForPath(
  itemSizes: Record<string, number>,
  path: string,
): Record<string, number> {
  return removePathMapEntries(itemSizes, path);
}

export function getAssignedPaths(assignments: Record<string, string>, imageId: string): string[] {
  const paths: string[] = [];
  for (const [path, id] of Object.entries(assignments)) {
    if (id === imageId) paths.push(path);
  }
  return paths;
}

export function countImageAssignments(assignments: Record<string, string>, imageId: string): number {
  let count = 0;
  for (const id of Object.values(assignments)) {
    if (id === imageId) count += 1;
  }
  return count;
}

export function planStartupCleanup(data: IconsMotionData, input: StartupCleanupInput): StartupCleanupPlan {
  const library = data.library.filter((image) => input.imageFileExists(image));
  const validIds = new Set(library.map((image) => image.id));
  const assignments: Record<string, string> = {};
  let removedAssignments = 0;

  for (const [path, id] of Object.entries(data.assignments)) {
    if (!validIds.has(id) || !input.pathExists(path)) {
      removedAssignments += 1;
      continue;
    }
    assignments[path] = id;
  }

  const itemSizes: Record<string, number> = {};
  let removedItemSizes = 0;
  for (const [path, size] of Object.entries(data.itemSizes)) {
    if (!(path in assignments)) {
      removedItemSizes += 1;
      continue;
    }
    if (typeof size !== "number" || !Number.isFinite(size)) {
      removedItemSizes += 1;
      continue;
    }
    itemSizes[path] = clampLogoSize(size);
  }

  const removedImages = data.library.length - library.length;
  const changed = removedImages > 0 || removedAssignments > 0 || removedItemSizes > 0;

  return {
    data: changed ? { ...data, library, assignments, itemSizes } : data,
    removedAssignments,
    removedImages,
    removedItemSizes,
    changed,
  };
}

export function makeLibraryPath(id: string, format: ImageFormat): string {
  return `${IMAGES_DIR}/${id}.${IMAGE_EXTENSION_BY_FORMAT[format]}`;
}

export function buildImageId(nowMs: number, randomPart: string): string {
  const clean = randomPart.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
  const stamp = Math.max(0, Math.trunc(nowMs)).toString(36);
  return `img-${stamp}-${clean || "000000"}`;
}
