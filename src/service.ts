import {
  buildImageId,
  clampLogoSize,
  getAssignedPaths,
  IMAGES_DIR,
  isLanguageSetting,
  isValidImageId,
  isValidVaultPath,
  makeLibraryPath,
  MAX_IMAGE_BYTES,
  planStartupCleanup,
  PLUGIN_ID,
  recordsEqual,
  remapAssignments,
  remapItemSizes,
  removeAssignmentsForPath,
  removeItemSizesForPath,
  sanitizeImageName,
  type AssignError,
  type ImageImportFailure,
  type LanguageSetting,
  type LibraryImage,
  type IconsMotionData,
  type RemoveLibraryError,
} from "./model.ts";
import { validateImageContent, validateImageMeta } from "./validation.ts";
import { stripImageMetadata } from "./metadata.ts";

export interface FilesystemAdapter {
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  writeBinary(path: string, data: ArrayBuffer): Promise<void>;
  remove(path: string): Promise<void>;
  getResourcePath(path: string): string;
}

export type ChangeReason =
  | "size"
  | "item-size"
  | "apply-all"
  | "language"
  | "assign"
  | "unassign"
  | "library"
  | "rename"
  | "delete"
  | "cleanup";

export type PersistenceResult = { changed: boolean; saveFailed: boolean };
export type ImportResult = { ok: true; image: LibraryImage } | { ok: false; error: ImageImportFailure };
export type AssignResult = { ok: true } | { ok: false; error: AssignError };
export type RemoveLibraryResult =
  | { ok: true; removedAssignments: number; fileDeleteFailed: boolean }
  | { ok: false; error: RemoveLibraryError };
export type LogoSizeResult = { ok: true } | { ok: false; error: "storage" };
export type ItemLogoSizeResult = { ok: true } | { ok: false; error: "invalid" | "storage" };
export type LanguageResult = { ok: true } | { ok: false; error: "invalid" | "storage" };

export interface ImportImageInput {
  name: string;
  type?: string;
  size: number;
  readBytes: () => Promise<ArrayBuffer> | ArrayBuffer;
}

export interface StartupValidationReport {
  removedAssignments: number;
  removedImages: number;
  saveFailed: boolean;
}

export interface ServiceDeps {
  adapter: FilesystemAdapter;
  configDir: string;
  fileExists: (path: string) => boolean;
  save: (data: IconsMotionData) => Promise<void>;
  onChange?: (reason: ChangeReason) => void;
  generateId?: (existingIds: Set<string>) => string;
}

function normalizeConfigDir(configDir: string): string {
  const cleaned = (configDir || "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
  const withoutLeading = cleaned.replace(/^\/+/, "");
  return withoutLeading || ".obsidian";
}

function joinPath(base: string, child: string): string {
  return base.endsWith("/") ? base + child : `${base}/${child}`;
}

function randomSegment(length: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const output: string[] = [];
  const cryptoObject =
    typeof globalThis !== "undefined" && globalThis.crypto ? globalThis.crypto : undefined;
  if (cryptoObject && typeof cryptoObject.getRandomValues === "function") {
    const values = new Uint8Array(length);
    cryptoObject.getRandomValues(values);
    for (let i = 0; i < length; i += 1) output.push(alphabet[values[i] % alphabet.length]);
  } else {
    for (let i = 0; i < length; i += 1) {
      output.push(alphabet[Math.floor(Math.random() * alphabet.length)]);
    }
  }
  return output.join("");
}

export function defaultGenerateImageId(existingIds: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = buildImageId(Date.now(), randomSegment(8));
    if (!existingIds.has(candidate)) return candidate;
  }
  return buildImageId(Date.now(), randomSegment(12));
}

export class IconsMotionService {
  private data: IconsMotionData;
  private readonly urlCache = new Map<string, string>();
  private queue: Promise<unknown> = Promise.resolve();
  private readonly deps: ServiceDeps;
  private readonly pluginDir: string;
  private readonly imagesDir: string;

  constructor(deps: ServiceDeps, initialData: IconsMotionData) {
    this.deps = deps;
    this.data = initialData;
    this.pluginDir = `${normalizeConfigDir(deps.configDir)}/plugins/${PLUGIN_ID}`;
    this.imagesDir = joinPath(this.pluginDir, IMAGES_DIR);
  }

  getData(): IconsMotionData {
    return this.data;
  }

  getLanguageSetting(): LanguageSetting {
    return this.data.language;
  }

  setLanguage(language: LanguageSetting): Promise<LanguageResult> {
    return this.enqueue(async () => {
      if (!isLanguageSetting(language)) return { ok: false, error: "invalid" };
      if (language === this.data.language) return { ok: true };
      const previous = this.data;
      const next: IconsMotionData = { ...previous, language };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }
      this.notify("language");
      return { ok: true };
    });
  }

  /** Tamaño predeterminado para iconos sin tamaño individual. */
  getLogoSize(): number {
    return this.data.logoSize;
  }

  /** Tamaño efectivo de un icono asignado (individual o predeterminado). */
  getItemLogoSize(path: string): number {
    const override = this.data.itemSizes[path];
    return typeof override === "number" ? override : this.data.logoSize;
  }

  hasCustomLogoSize(path: string): boolean {
    return path in this.data.itemSizes;
  }

  getLibrary(): LibraryImage[] {
    return this.data.library;
  }

  getAssignment(path: string): string | undefined {
    return this.data.assignments[path];
  }

  getImage(imageId: string): LibraryImage | undefined {
    return this.data.library.find((image) => image.id === imageId);
  }

  getAssignmentCount(imageId: string): number {
    return getAssignedPaths(this.data.assignments, imageId).length;
  }

  getPluginDirPath(): string {
    return this.pluginDir;
  }

  getImagesDirPath(): string {
    return this.imagesDir;
  }

  getImagesDisplayPath(): string {
    return `${this.imagesDir}/`;
  }

  getImageUrl(image: LibraryImage): string {
    const cached = this.urlCache.get(image.id);
    if (cached !== undefined) return cached;
    let url = "";
    try {
      url = this.deps.adapter.getResourcePath(this.getImageFilePath(image));
    } catch {
      url = "";
    }
    this.urlCache.set(image.id, url);
    return url;
  }

  /** Cambia solo el tamaño predeterminado; los tamaños individuales no se tocan. */
  setLogoSize(size: number): Promise<LogoSizeResult> {
    return this.enqueue(async () => {
      const nextSize = clampLogoSize(size);
      if (nextSize === this.data.logoSize) return { ok: true };
      const previous = this.data;
      const next: IconsMotionData = { ...previous, logoSize: nextSize };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }
      this.notify("size");
      return { ok: true };
    });
  }

  /** Cambia solo el tamaño individual de un icono asignado. */
  setItemLogoSize(path: string, size: number): Promise<ItemLogoSizeResult> {
    return this.enqueue(async () => {
      if (!isValidVaultPath(path) || !(path in this.data.assignments)) {
        return { ok: false, error: "invalid" };
      }
      const nextSize = clampLogoSize(size);
      const itemSizes = { ...this.data.itemSizes };
      if (nextSize === this.data.logoSize) delete itemSizes[path];
      else itemSizes[path] = nextSize;
      if (recordsEqual(itemSizes, this.data.itemSizes)) return { ok: true };

      const previous = this.data;
      const next: IconsMotionData = { ...previous, itemSizes };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }
      this.notify("item-size");
      return { ok: true };
    });
  }

  /** Pone todos los iconos bajo un mismo valor y lo guarda como predeterminado. */
  applyLogoSizeToAllIcons(size: number): Promise<LogoSizeResult> {
    return this.enqueue(async () => {
      const nextSize = clampLogoSize(size);
      const hasOverrides = Object.keys(this.data.itemSizes).length > 0;
      if (nextSize === this.data.logoSize && !hasOverrides) return { ok: true };
      const previous = this.data;
      const next: IconsMotionData = { ...previous, logoSize: nextSize, itemSizes: {} };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }
      this.notify("apply-all");
      return { ok: true };
    });
  }

  importImage(input: ImportImageInput): Promise<ImportResult> {
    return this.enqueue(async () => {
      const meta = validateImageMeta({ name: input.name, type: input.type, size: input.size });
      if (!meta.ok) {
        return { ok: false, error: meta.error === "too-large" ? "too-large" : "format" };
      }

      let rawBytes: ArrayBuffer;
      try {
        const read = await input.readBytes();
        rawBytes = read instanceof ArrayBuffer ? read : new Uint8Array(read).buffer;
      } catch {
        return { ok: false, error: "storage" };
      }

      if (rawBytes.byteLength > MAX_IMAGE_BYTES) {
        return { ok: false, error: "too-large" };
      }
      const contentError = validateImageContent(meta.format, rawBytes);
      if (contentError) {
        return { ok: false, error: contentError === "too-large" ? "too-large" : "format" };
      }
      const cleanBytes = stripImageMetadata(meta.format, rawBytes);
      if (validateImageContent(meta.format, cleanBytes)) return { ok: false, error: "format" };

      const existingIds = new Set(this.data.library.map((image) => image.id));
      let candidateImage: LibraryImage | null = null;
      let fullPath = "";

      for (let attempt = 0; attempt < 8; attempt += 1) {
        const candidateId = this.deps.generateId
          ? this.deps.generateId(existingIds)
          : defaultGenerateImageId(existingIds);
        if (!isValidImageId(candidateId) || existingIds.has(candidateId)) continue;
        existingIds.add(candidateId);
        const image: LibraryImage = {
          id: candidateId,
          name: sanitizeImageName(input.name),
          path: makeLibraryPath(candidateId, meta.format),
          format: meta.format,
        };
        const imagePath = this.getImageFilePath(image);
        let alreadyExists = false;
        try {
          alreadyExists = await this.deps.adapter.exists(imagePath);
        } catch {
          alreadyExists = false;
        }
        if (!alreadyExists) {
          candidateImage = image;
          fullPath = imagePath;
          break;
        }
      }

      if (!candidateImage || !fullPath) return { ok: false, error: "storage" };

      try {
        let dirExists = false;
        try {
          dirExists = await this.deps.adapter.exists(this.imagesDir);
        } catch {
          dirExists = false;
        }
        if (!dirExists) await this.deps.adapter.mkdir(this.imagesDir);
        const savedBytes = new Uint8Array(cleanBytes.byteLength);
        savedBytes.set(cleanBytes);
        await this.deps.adapter.writeBinary(fullPath, savedBytes.buffer);
      } catch {
        await this.tryRemove(fullPath);
        return { ok: false, error: "storage" };
      }

      const previous = this.data;
      const next: IconsMotionData = {
        ...previous,
        library: [...previous.library, candidateImage],
      };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        await this.tryRemove(fullPath);
        return { ok: false, error: "storage" };
      }

      this.notify("library");
      return { ok: true, image: candidateImage };
    });
  }

  assign(path: string, imageId: string, size?: number): Promise<AssignResult> {
    return this.enqueue(async () => {
      if (!isValidVaultPath(path)) return { ok: false, error: "invalid" };
      let targetExists = false;
      try {
        targetExists = this.deps.fileExists(path);
      } catch {
        targetExists = false;
      }
      if (!targetExists) return { ok: false, error: "invalid" };
      if (!this.data.library.some((image) => image.id === imageId)) {
        return { ok: false, error: "not-found" };
      }

      let nextItemSizes = this.data.itemSizes;
      let itemSizesChanged = false;
      if (size !== undefined) {
        nextItemSizes = { ...this.data.itemSizes };
        const nextSize = clampLogoSize(size);
        if (nextSize === this.data.logoSize) delete nextItemSizes[path];
        else nextItemSizes[path] = nextSize;
        itemSizesChanged = !recordsEqual(nextItemSizes, this.data.itemSizes);
      }

      const sameAssignment = this.data.assignments[path] === imageId;
      if (sameAssignment && !itemSizesChanged) return { ok: true };

      const previous = this.data;
      const next: IconsMotionData = sameAssignment
        ? { ...previous, itemSizes: nextItemSizes }
        : {
            ...previous,
            assignments: { ...previous.assignments, [path]: imageId },
            itemSizes: nextItemSizes,
          };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }
      this.notify("assign");
      return { ok: true };
    });
  }

  unassign(path: string): Promise<{ ok: true } | { ok: false; error: "storage" }> {
    return this.enqueue(async () => {
      if (typeof path !== "string" || !(path in this.data.assignments)) return { ok: true };
      const previous = this.data;
      const assignments = { ...previous.assignments };
      delete assignments[path];
      const itemSizes = { ...previous.itemSizes };
      delete itemSizes[path];
      const next: IconsMotionData = { ...previous, assignments, itemSizes };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }
      this.notify("unassign");
      return { ok: true };
    });
  }

  handleRename(oldPath: string, newPath: string): Promise<PersistenceResult> {
    return this.enqueue(async () => {
      if (!isValidVaultPath(oldPath) || !isValidVaultPath(newPath) || oldPath === newPath) {
        return { changed: false, saveFailed: false };
      }
      const assignments = remapAssignments(this.data.assignments, oldPath, newPath);
      const itemSizes = remapItemSizes(this.data.itemSizes, oldPath, newPath);
      if (
        recordsEqual(assignments, this.data.assignments) &&
        recordsEqual(itemSizes, this.data.itemSizes)
      ) {
        return { changed: false, saveFailed: false };
      }

      const previous = this.data;
      const next: IconsMotionData = { ...previous, assignments, itemSizes };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { changed: false, saveFailed: true };
      }
      this.notify("rename");
      return { changed: true, saveFailed: false };
    });
  }

  handleDelete(path: string): Promise<PersistenceResult> {
    return this.enqueue(async () => {
      if (typeof path !== "string" || !path || path === "/") {
        return { changed: false, saveFailed: false };
      }
      const assignments = removeAssignmentsForPath(this.data.assignments, path);
      const itemSizes = removeItemSizesForPath(this.data.itemSizes, path);
      if (
        recordsEqual(assignments, this.data.assignments) &&
        recordsEqual(itemSizes, this.data.itemSizes)
      ) {
        return { changed: false, saveFailed: false };
      }

      const previous = this.data;
      const next: IconsMotionData = { ...previous, assignments, itemSizes };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { changed: false, saveFailed: true };
      }
      this.notify("delete");
      return { changed: true, saveFailed: false };
    });
  }

  removeLibraryImage(imageId: string): Promise<RemoveLibraryResult> {
    return this.enqueue(async () => {
      const image = this.data.library.find((candidate) => candidate.id === imageId);
      if (!image) return { ok: false, error: "not-found" };

      const affectedPaths = getAssignedPaths(this.data.assignments, imageId);
      const assignments = { ...this.data.assignments };
      const itemSizes = { ...this.data.itemSizes };
      for (const path of affectedPaths) {
        delete assignments[path];
        delete itemSizes[path];
      }

      const previous = this.data;
      const next: IconsMotionData = {
        ...previous,
        library: previous.library.filter((candidate) => candidate.id !== imageId),
        assignments,
        itemSizes,
      };
      this.data = next;
      try {
        await this.deps.save(next);
      } catch {
        this.data = previous;
        return { ok: false, error: "storage" };
      }

      this.urlCache.delete(imageId);
      const fullPath = this.getImageFilePath(image);
      let fileDeleteFailed = false;
      try {
        let exists = true;
        try {
          exists = await this.deps.adapter.exists(fullPath);
        } catch {
          exists = true;
        }
        if (exists) await this.deps.adapter.remove(fullPath);
      } catch {
        try {
          fileDeleteFailed = await this.deps.adapter.exists(fullPath);
        } catch {
          fileDeleteFailed = true;
        }
      }

      this.notify("library");
      return { ok: true, removedAssignments: affectedPaths.length, fileDeleteFailed };
    });
  }

  validateOnStartup(): Promise<StartupValidationReport> {
    return this.enqueue(async () => {
      const fileExistsById = new Map<string, boolean>();
      for (const image of this.data.library) {
        let exists = false;
        try {
          exists = await this.deps.adapter.exists(this.getImageFilePath(image));
        } catch {
          exists = false;
        }
        fileExistsById.set(image.id, exists);
      }

      const plan = planStartupCleanup(this.data, {
        pathExists: (path) => {
          try {
            return this.deps.fileExists(path);
          } catch {
            return true;
          }
        },
        imageFileExists: (image) => fileExistsById.get(image.id) === true,
      });

      if (!plan.changed) return { removedAssignments: 0, removedImages: 0, saveFailed: false };

      const previous = this.data;
      this.data = plan.data;
      try {
        await this.deps.save(plan.data);
      } catch {
        this.data = previous;
        return { removedAssignments: 0, removedImages: 0, saveFailed: true };
      }

      for (const image of previous.library) {
        if (!plan.data.library.some((candidate) => candidate.id === image.id)) {
          this.urlCache.delete(image.id);
        }
      }
      this.notify("cleanup");
      return {
        removedAssignments: plan.removedAssignments,
        removedImages: plan.removedImages,
        saveFailed: false,
      };
    });
  }

  clearUrlCache(): void {
    this.urlCache.clear();
  }

  private getImageFilePath(image: LibraryImage): string {
    return joinPath(this.pluginDir, image.path);
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private notify(reason: ChangeReason): void {
    if (!this.deps.onChange) return;
    try {
      this.deps.onChange(reason);
    } catch (error) {
      console.error("IconsMotion: error al actualizar la interfaz", error);
    }
  }

  private async tryRemove(path: string): Promise<void> {
    try {
      if (await this.deps.adapter.exists(path)) await this.deps.adapter.remove(path);
    } catch {
      // La limpieza del archivo es best-effort; el error principal ya se reporta.
    }
  }
}
