import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import {
  MAX_LOGO_SIZE,
  MIN_LOGO_SIZE,
  type LanguageSetting,
  type LibraryImage,
} from "./model.ts";
import type { Texts } from "./texts.ts";
import { ConfirmModal } from "./modals.ts";
import obsiconsLogo from "../assets/obsicons-logo.webp";
import type ObsiconsPlugin from "./main.ts";

export class ObsiconsSettingTab extends PluginSettingTab {
  private selectedInfoEl: HTMLElement | null = null;

  constructor(
    app: App,
    private readonly plugin: ObsiconsPlugin,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const texts = this.plugin.getTexts();
    containerEl.empty();
    containerEl.addClass("obsicons-settings");

    this.renderBrandHeader(containerEl, texts);
    this.renderSizeSetting(containerEl, texts);
    this.renderApplyAllSetting(containerEl, texts);

    containerEl.createEl("h3", { text: texts.imageLibrary, cls: "obsicons-settings-heading" });
    containerEl.createEl("p", {
      cls: "obsicons-settings-description",
      text: texts.libraryDescription,
    });
    containerEl.createEl("p", {
      cls: "obsicons-settings-description",
      text: texts.formatsHint,
    });

    this.selectedInfoEl = containerEl.createEl("p", { cls: "obsicons-selected-info" });
    this.updateSelectionInfo();

    const library = this.plugin.service.getLibrary();
    if (library.length === 0) {
      containerEl.createEl("p", { cls: "obsicons-library-empty", text: texts.libraryEmpty });
    } else {
      const grid = containerEl.createDiv({ cls: "obsicons-library-grid" });
      for (const image of library) this.renderLibraryItem(grid, image, texts);
    }

    containerEl.createEl("p", {
      cls: "obsicons-settings-description obsicons-storage-info",
      text: texts.storageInfo(this.plugin.service.getImagesDisplayPath()),
    });

    this.renderLanguageSetting(containerEl, texts);
  }

  refreshSelection(): void {
    if (!this.selectedInfoEl || !this.selectedInfoEl.isConnected) return;
    this.updateSelectionInfo();
  }

  refreshIfVisible(): void {
    if (this.containerEl && this.containerEl.isConnected) this.display();
  }

  private renderBrandHeader(containerEl: HTMLElement, texts: Texts): void {
    const card = containerEl.createDiv({ cls: "obsicons-brand-card" });
    const art = card.createDiv({ cls: "obsicons-brand-art", attr: { "aria-hidden": "true" } });
    const logo = art.createEl("img", {
      cls: "obsicons-brand-logo",
      attr: { alt: "", draggable: "false", decoding: "async" },
    });
    logo.addEventListener("error", () => art.remove());
    logo.src = obsiconsLogo;

    const content = card.createDiv({ cls: "obsicons-brand-content" });
    content.createDiv({ cls: "obsicons-brand-title", text: "Obsicons" });
    content.createEl("p", { cls: "obsicons-brand-description", text: texts.brandDescription });
    const credit = content.createEl("a", {
      cls: "obsicons-brand-badge",
      text: texts.brandBadge,
      href: "https://github.com/abismalmx",
    });
    credit.setAttribute("target", "_blank");
    credit.setAttribute("rel", "noopener noreferrer");
  }

  private renderSizeSetting(containerEl: HTMLElement, texts: Texts): void {
    const setting = new Setting(containerEl)
      .setName(texts.logoSize)
      .setDesc(texts.logoSizeDescription);
    setting.settingEl.addClass("obsicons-default-size-setting");
    const valueEl = setting.nameEl.createEl("span", {
      cls: "obsicons-size-value",
      text: `${this.plugin.service.getLogoSize()} px`,
    });

    setting.addSlider((slider) => {
      slider.sliderEl.setAttribute("aria-label", texts.logoSize);
      slider
        .setLimits(MIN_LOGO_SIZE, MAX_LOGO_SIZE, 1)
        .setValue(this.plugin.service.getLogoSize())
        .setDynamicTooltip()
        .onChange(async (value) => {
          const numeric = typeof value === "number" ? value : Number(value);
          valueEl.setText(`${numeric} px`);
          try {
            const result = await this.plugin.service.setLogoSize(numeric);
            if (!result.ok) new Notice(this.plugin.getTexts().saveError);
          } catch {
            new Notice(this.plugin.getTexts().saveError);
          }
        });
    });
  }

  private renderApplyAllSetting(containerEl: HTMLElement, texts: Texts): void {
    let selectedSize = this.plugin.service.getLogoSize();
    const setting = new Setting(containerEl)
      .setName(texts.applyAllSize)
      .setDesc(texts.applyAllSizeDescription);
    setting.settingEl.addClass("obsicons-apply-all-setting");
    const valueEl = setting.nameEl.createEl("span", {
      cls: "obsicons-size-value",
      text: `${selectedSize} px`,
    });

    setting.addSlider((slider) => {
      slider.sliderEl.setAttribute("aria-label", texts.applyAllSize);
      slider
        .setLimits(MIN_LOGO_SIZE, MAX_LOGO_SIZE, 1)
        .setValue(selectedSize)
        .setDynamicTooltip()
        .onChange((value) => {
          selectedSize = typeof value === "number" ? value : Number(value);
          valueEl.setText(`${selectedSize} px`);
        });
    });

    setting.addButton((button) => {
      button.setButtonText(texts.applyAllSizeButton).setCta();
      button.buttonEl.addClass("obsicons-apply-all-button");
      button.onClick(async () => {
        const currentTexts = this.plugin.getTexts();
        try {
          const result = await this.plugin.service.applyLogoSizeToAllIcons(selectedSize);
          if (!result.ok) {
            new Notice(currentTexts.storageError);
            return;
          }
          new Notice(currentTexts.applyAllSizeNotice);
        } catch {
          new Notice(currentTexts.storageError);
        }
      });
    });
  }

  private renderLanguageSetting(containerEl: HTMLElement, texts: Texts): void {
    const setting = new Setting(containerEl)
      .setName(texts.language)
      .setDesc(texts.languageDescription)
      .addDropdown((dropdown) => {
        dropdown.addOption("auto", texts.languageAuto);
        dropdown.addOption("en", texts.languageEnglish);
        dropdown.addOption("es", texts.languageSpanish);
        dropdown.setValue(this.plugin.service.getLanguageSetting());
        dropdown.onChange(async (value) => {
          const result = await this.plugin.service.setLanguage(value as LanguageSetting);
          if (!result.ok) {
            dropdown.setValue(this.plugin.service.getLanguageSetting());
            new Notice(this.plugin.getTexts().saveError);
          }
        });
      });
    setting.settingEl.addClass("obsicons-language-setting");
  }

  private renderLibraryItem(grid: HTMLElement, image: LibraryImage, texts: Texts): void {
    const item = grid.createDiv({ cls: "obsicons-library-item" });
    const thumbWrap = item.createDiv({ cls: "obsicons-library-thumb-wrap" });
    const url = this.plugin.service.getImageUrl(image);
    if (url) {
      const thumbnail = thumbWrap.createEl("img", {
        cls: "obsicons-library-thumb",
        attr: { alt: image.name, decoding: "async", loading: "lazy", draggable: "false" },
      });
      thumbnail.src = url;
      thumbnail.addEventListener("error", () => {
        thumbnail.remove();
        thumbWrap.createDiv({ cls: "obsicons-library-thumb-missing", text: texts.imageUnavailable });
      });
    } else {
      thumbWrap.createDiv({ cls: "obsicons-library-thumb-missing", text: texts.imageUnavailable });
    }

    const nameEl = item.createDiv({ cls: "obsicons-library-name", text: image.name });
    nameEl.setAttribute("title", image.name);

    const count = this.plugin.service.getAssignmentCount(image.id);
    item.createDiv({
      cls: "obsicons-library-meta",
      text: count === 0 ? texts.usageUnassigned : texts.usageAssigned(count),
    });

    const actions = item.createDiv({ cls: "obsicons-library-actions" });
    const assignButton = actions.createEl("button", {
      cls: "obsicons-library-assign",
      text: texts.assignToSelected,
      attr: { type: "button", title: texts.assignToSelectedTitle },
    });
    assignButton.addEventListener("click", () => {
      void this.assignToSelection(image);
    });

    const deleteButton = actions.createEl("button", {
      cls: "mod-warning obsicons-library-delete",
      text: texts.deleteImage,
      attr: { type: "button", title: texts.deleteImageTitle },
    });
    deleteButton.addEventListener("click", () => {
      void this.requestDelete(image);
    });
  }

  private updateSelectionInfo(): void {
    if (!this.selectedInfoEl) return;
    const texts = this.plugin.getTexts();
    const path = this.plugin.getSelectedTargetPath();
    this.selectedInfoEl.setText(path ? texts.selectedTarget(path) : texts.noSelectedTarget);
    this.selectedInfoEl.classList.toggle("is-empty", !path);
  }

  private async assignToSelection(image: LibraryImage): Promise<void> {
    const texts = this.plugin.getTexts();
    const path = this.plugin.getSelectedTargetPath();
    if (!path) {
      new Notice(texts.selectTargetFirst);
      return;
    }
    try {
      const result = await this.plugin.service.assign(path, image.id);
      if (!result.ok) {
        new Notice(result.error === "storage" ? texts.storageError : texts.targetUnavailable);
        return;
      }
      new Notice(texts.imageAssigned);
    } catch {
      new Notice(texts.storageError);
    }
  }

  private requestDelete(image: LibraryImage): void {
    const texts = this.plugin.getTexts();
    const count = this.plugin.service.getAssignmentCount(image.id);
    if (count > 0) {
      new ConfirmModal(this.app, {
        title: texts.deleteImageTitle,
        message: texts.inUseWarning(count),
        confirmText: texts.deleteImage,
        cancelText: texts.cancel,
        errorText: texts.storageError,
        onConfirm: () => this.performDelete(image),
      }).open();
      return;
    }
    void this.performDelete(image);
  }

  private async performDelete(image: LibraryImage): Promise<void> {
    const texts = this.plugin.getTexts();
    try {
      const result = await this.plugin.service.removeLibraryImage(image.id);
      if (!result.ok) {
        new Notice(result.error === "storage" ? texts.storageError : texts.imageNotFound);
        return;
      }
      if (result.fileDeleteFailed) new Notice(texts.deleteFileError);
      else new Notice(texts.imageDeleted);
    } catch {
      new Notice(texts.storageError);
    }
  }
}
