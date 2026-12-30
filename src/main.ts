import { getLanguage, Menu, moment, Notice, Plugin, TAbstractFile, TFile } from "obsidian";
import { IMAGES_DIR, LEGACY_PLUGIN_ID, PLUGIN_ID, sanitizeStoredData } from "./model.ts";
import { IconsMotionService, type ChangeReason, type PersistenceResult } from "./service.ts";
import {
  getCleanedReferencesText,
  getImportErrorText,
  getTexts as getTextsForLanguage,
  resolveUiLanguage,
  type Texts,
  type UiLanguage,
} from "./texts.ts";
import { ExplorerIntegration } from "./explorer.ts";
import { IconsMotionSettingTab } from "./settings.ts";
import { ImagePickerModal } from "./modals.ts";
import { isAssignableTarget } from "./targets.ts";

function detectObsidianLocale(): string {
  try {
    if (typeof getLanguage === "function") {
      const language = getLanguage();
      if (typeof language === "string" && language.trim()) return language;
    }
  } catch {
    // API no disponible en versiones antiguas de Obsidian.
  }
  try {
    if (moment && typeof moment.locale === "function") {
      const language = moment.locale();
      if (typeof language === "string" && language.trim()) return language;
    }
  } catch {
    // Sin moment disponible; se intenta con localStorage.
  }
  try {
    const stored = window.localStorage.getItem("language");
    if (stored) return stored;
  } catch {
    // Sin acceso a localStorage.
  }
  return "en";
}

export default class IconsMotionPlugin extends Plugin {
  service!: IconsMotionService;
  private explorer: ExplorerIntegration | null = null;
  private settingsTab: IconsMotionSettingTab | null = null;
  private selectedPath: string | null = null;
  private legacyMigrationFailed = false;

  async onload(): Promise<void> {
    let stored = await this.loadData();
    let migrated = false;
    if (stored === null || stored === undefined) {
      const legacyData = await this.migrateLegacyData();
      if (legacyData) {
        stored = legacyData;
        migrated = true;
      }
    }
    const initialData = sanitizeStoredData(stored);

    this.service = new IconsMotionService(
      {
        adapter: this.app.vault.adapter,
        configDir: this.app.vault.configDir || ".obsidian",
        fileExists: (path) => this.app.vault.getAbstractFileByPath(path) !== null,
        save: (data) => this.saveData(data),
        onChange: (reason) => this.handleServiceChange(reason),
      },
      initialData,
    );

    if (migrated) {
      const message = this.getUiLanguage() === "es"
        ? "IconsMotion: se migraron tus ajustes e imágenes anteriores. La carpeta anterior se conservó como respaldo."
        : "IconsMotion: your previous settings and images were migrated. The previous folder was kept as a backup.";
      new Notice(message);
    } else if (this.legacyMigrationFailed) {
      const message = this.getUiLanguage() === "es"
        ? "IconsMotion: no se pudieron migrar los datos anteriores; los archivos originales se conservaron."
        : "IconsMotion: previous data could not be migrated; the original files were kept.";
      new Notice(message);
    }

    this.applyLogoSize(this.service.getLogoSize());

    this.settingsTab = new IconsMotionSettingTab(this.app, this);
    this.addSettingTab(this.settingsTab);

    this.explorer = new ExplorerIntegration(this);
    this.explorer.start();

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        this.addFileMenu(menu, file);
      }),
    );

    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.updateSelectionAfterRename(oldPath, file.path);
        void this.service
          .handleRename(oldPath, file.path)
          .then((result) => this.reportPersistence(result))
          .catch(() => new Notice(this.getTexts().saveError));
      }),
    );

    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        this.clearSelectionIfDeleted(file.path);
        void this.service
          .handleDelete(file.path)
          .then((result) => this.reportPersistence(result))
          .catch(() => new Notice(this.getTexts().saveError));
      }),
    );

    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        if (file instanceof TFile) this.setSelectedPath(file.path);
      }),
    );

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.explorer?.syncAndRefresh();
      }),
    );

    this.app.workspace.onLayoutReady(() => {
      this.explorer?.syncAndRefresh();
      const activeFile = this.app.workspace.getActiveFile();
      if (activeFile) this.setSelectedPath(activeFile.path);
      void this.runStartupValidation();
    });
  }

  private async migrateLegacyData(): Promise<ReturnType<typeof sanitizeStoredData> | null> {
    const adapter = this.app.vault.adapter;
    const configDir = (this.app.vault.configDir || ".obsidian").replace(/\\/g, "/").replace(/\/+$/, "");
    const newPluginDir = `${configDir}/plugins/${PLUGIN_ID}`;
    const oldPluginDir = `${configDir}/plugins/${LEGACY_PLUGIN_ID}`;
    const newDataPath = `${newPluginDir}/data.json`;
    const oldDataPath = `${oldPluginDir}/data.json`;

    try {
      if ((await adapter.exists(newDataPath)) || !(await adapter.exists(oldDataPath))) return null;
      const data = sanitizeStoredData(JSON.parse(await adapter.read(oldDataPath)) as unknown);
      const oldImagesDir = `${oldPluginDir}/${IMAGES_DIR}`;
      const newImagesDir = `${newPluginDir}/${IMAGES_DIR}`;
      if (await adapter.exists(oldImagesDir)) {
        if (!(await adapter.exists(newImagesDir))) await adapter.mkdir(newImagesDir);
        const { files } = await adapter.list(oldImagesDir);
        for (const oldFilePath of files) {
          const originalName = oldFilePath.slice(oldFilePath.lastIndexOf("/") + 1);
          const originalRelativePath = `${IMAGES_DIR}/${originalName}`;
          const image = data.library.find((entry) => entry.path === originalRelativePath);
          const bytes = await adapter.readBinary(oldFilePath);
          let targetName = originalName;
          let targetPath = `${newImagesDir}/${targetName}`;
          let suffix = 1;
          while (await adapter.exists(targetPath)) {
            const existing = new Uint8Array(await adapter.readBinary(targetPath));
            const previous = new Uint8Array(bytes);
            const same = existing.length === previous.length && existing.every((byte, index) => byte === previous[index]);
            if (same) break;
            const dot = originalName.lastIndexOf(".");
            const stem = dot > 0 ? originalName.slice(0, dot) : originalName;
            const ext = dot > 0 ? originalName.slice(dot) : "";
            targetName = `legacy-${stem}-${suffix}${ext}`;
            targetPath = `${newImagesDir}/${targetName}`;
            suffix += 1;
          }
          if (image) image.path = `${IMAGES_DIR}/${targetName}`;
          if (!(await adapter.exists(targetPath))) await adapter.writeBinary(targetPath, bytes);
        }
      }
      await this.saveData(data);
      return data;
    } catch {
      this.legacyMigrationFailed = true;
      return null;
    }
  }

  onunload(): void {
    this.explorer?.destroy();
    this.explorer = null;
    this.settingsTab = null;
    document.documentElement.style.removeProperty("--iconsmotion-size");
  }

  getUiLanguage(): UiLanguage {
    return resolveUiLanguage(this.service.getLanguageSetting(), detectObsidianLocale());
  }

  getTexts(): Texts {
    return getTextsForLanguage(this.getUiLanguage());
  }

  getSelectedPath(): string | null {
    return this.selectedPath;
  }

  setSelectedPath(path: string | null): void {
    let next = path;
    if (next === "/" || next === "") next = null;
    if (next) {
      const file = this.app.vault.getAbstractFileByPath(next);
      if (!isAssignableTarget(file)) return;
    }
    if (this.selectedPath === next) return;
    this.selectedPath = next;
    this.settingsTab?.refreshSelection();
  }

  getSelectedTargetPath(): string | null {
    const path = this.selectedPath;
    if (!path) return null;
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!isAssignableTarget(file)) {
      this.selectedPath = null;
      this.settingsTab?.refreshSelection();
      return null;
    }
    return path;
  }

  async importAndAssign(
    targetPath: string,
    file: File,
    size?: number,
  ): Promise<{ ok: true } | { ok: false; closeModal: boolean }> {
    const texts = this.getTexts();
    let importResult;
    try {
      importResult = await this.service.importImage({
        name: file.name,
        type: file.type,
        size: file.size,
        readBytes: () => file.arrayBuffer(),
      });
    } catch {
      new Notice(texts.storageError);
      return { ok: false, closeModal: false };
    }

    if (!importResult.ok) {
      new Notice(getImportErrorText(importResult.error, texts));
      return { ok: false, closeModal: false };
    }

    try {
      const result = await this.service.assign(targetPath, importResult.image.id, size);
      if (!result.ok) {
        if (result.error === "storage") {
          new Notice(texts.storageError);
          return { ok: false, closeModal: false };
        }
        new Notice(
          result.error === "invalid" ? texts.targetUnavailable : texts.imageNotFound,
        );
        return { ok: false, closeModal: true };
      }
    } catch {
      new Notice(texts.storageError);
      return { ok: false, closeModal: false };
    }

    new Notice(texts.imageAssigned);
    return { ok: true };
  }

  async assignFromLibrary(targetPath: string, imageId: string, size?: number): Promise<boolean> {
    const texts = this.getTexts();
    try {
      const result = await this.service.assign(targetPath, imageId, size);
      if (!result.ok) {
        if (result.error === "storage") new Notice(texts.storageError);
        else if (result.error === "invalid") new Notice(texts.targetUnavailable);
        else new Notice(texts.imageNotFound);
        return false;
      }
      new Notice(texts.imageAssigned);
      return true;
    } catch {
      new Notice(texts.storageError);
      return false;
    }
  }

  private addFileMenu(menu: Menu, file: TAbstractFile): void {
    if (!isAssignableTarget(file)) return;
    const texts = this.getTexts();
    const path = file.path;
    const imageId = this.service.getAssignment(path);
    const image = imageId ? this.service.getImage(imageId) : undefined;

    if (!image) {
      menu.addItem((item) => {
        item
          .setTitle(texts.assignImage)
          .setIcon("image")
          .onClick(() => {
            this.openImagePicker(path, texts.assignImage);
          });
      });
      return;
    }

    menu.addItem((item) => {
      item
        .setTitle(texts.changeImage)
        .setIcon("image")
        .onClick(() => {
          this.openImagePicker(path, texts.changeImage);
        });
    });

    menu.addItem((item) => {
      item
        .setTitle(texts.removeImage)
        .setIcon("trash-2")
        .onClick(() => {
          void this.removeImageFromTarget(path);
        });
    });
  }

  private openImagePicker(targetPath: string, heading: string): void {
    new ImagePickerModal(this, targetPath, heading).open();
  }

  private async removeImageFromTarget(path: string): Promise<void> {
    const texts = this.getTexts();
    try {
      const result = await this.service.unassign(path);
      if (!result.ok) {
        new Notice(texts.storageError);
        return;
      }
      new Notice(texts.imageRemoved);
    } catch {
      new Notice(texts.storageError);
    }
  }

  private handleServiceChange(reason: ChangeReason): void {
    this.applyLogoSize(this.service.getLogoSize());
    this.explorer?.refreshAll();
    if (reason !== "size" && reason !== "item-size") {
      this.settingsTab?.refreshIfVisible();
    }
  }

  private applyLogoSize(size: number): void {
    document.documentElement.style.setProperty("--iconsmotion-size", `${size}px`);
  }

  private async runStartupValidation(): Promise<void> {
    const texts = this.getTexts();
    try {
      const report = await this.service.validateOnStartup();
      if (report.saveFailed) {
        new Notice(texts.saveError);
        return;
      }
      if (report.removedAssignments > 0 || report.removedImages > 0) {
        new Notice(getCleanedReferencesText(report.removedAssignments, report.removedImages, texts));
      }
    } catch {
      new Notice(texts.saveError);
    }
  }

  private reportPersistence(result: PersistenceResult): void {
    if (result.saveFailed) new Notice(this.getTexts().saveError);
  }

  private updateSelectionAfterRename(oldPath: string, newPath: string): void {
    const current = this.selectedPath;
    if (!current) return;
    let next: string | null = null;
    if (current === oldPath) next = newPath;
    else if (current.startsWith(oldPath + "/")) next = newPath + current.slice(oldPath.length);
    if (next === null) return;
    this.selectedPath = next;
    this.settingsTab?.refreshSelection();
  }

  private clearSelectionIfDeleted(path: string): void {
    const current = this.selectedPath;
    if (!current) return;
    if (current === path || current.startsWith(path + "/")) {
      this.selectedPath = null;
      this.settingsTab?.refreshSelection();
    }
  }
}
