import { App, Modal, Notice } from "obsidian";
import { MAX_LOGO_SIZE, MIN_LOGO_SIZE } from "./model.ts";
import { pickImageFile } from "./file-picker.ts";
import type { Texts } from "./texts.ts";
import type IconsMotionPlugin from "./main.ts";

export class ImagePickerModal extends Modal {
  private importButton: HTMLButtonElement | null = null;
  private busy = false;
  private chosenSize: number | null = null;

  constructor(
    private readonly plugin: IconsMotionPlugin,
    private readonly targetPath: string,
    private readonly heading: string,
  ) {
    super(plugin.app);
  }

  onOpen(): void {
    const { contentEl } = this;
    const texts = this.plugin.getTexts();
    contentEl.empty();
    contentEl.addClass("iconsmotion-image-picker-modal");

    contentEl.createEl("h2", { text: this.heading });

    const target = this.plugin.app.vault.getAbstractFileByPath(this.targetPath);
    contentEl.createEl("p", {
      cls: "iconsmotion-picker-target",
      text: target ? texts.pickerTarget(target.name) : texts.pickerTargetFallback,
    });

    const fileRow = contentEl.createDiv({ cls: "iconsmotion-picker-file-row" });
    const importButton = fileRow.createEl("button", {
      cls: "mod-cta",
      text: texts.chooseFile,
      attr: { type: "button" },
    });
    this.importButton = importButton;
    importButton.addEventListener("click", () => {
      void this.handleChooseFile();
    });

    contentEl.createEl("p", { cls: "iconsmotion-picker-hint", text: texts.formatsHint });
    this.renderSizeControl(contentEl, texts);
    contentEl.createEl("h3", { text: texts.imageLibrary });

    const library = this.plugin.service.getLibrary();
    const currentImageId = this.plugin.service.getAssignment(this.targetPath);

    if (library.length === 0) {
      contentEl.createEl("p", { cls: "iconsmotion-library-empty", text: texts.libraryEmpty });
    } else {
      const grid = contentEl.createDiv({ cls: "iconsmotion-picker-grid" });
      for (const image of library) {
        const button = grid.createEl("button", {
          cls: "iconsmotion-picker-item",
          attr: {
            type: "button",
            title: texts.selectImageToAssign(image.name),
            "aria-label": texts.selectImageToAssign(image.name),
          },
        });
        if (image.id === currentImageId) {
          button.addClass("is-current");
          button.setAttribute("aria-current", "true");
        }
        const url = this.plugin.service.getImageUrl(image);
        const thumb = button.createEl("img", {
          cls: "iconsmotion-picker-thumb",
          attr: { alt: image.name, decoding: "async", loading: "lazy", draggable: "false" },
        });
        if (url) thumb.src = url;
        else thumb.addClass("iconsmotion-picker-thumb-missing");
        button.createDiv({ cls: "iconsmotion-picker-name", text: image.name });
        if (image.id === currentImageId) {
          button.createDiv({ cls: "iconsmotion-picker-current", text: texts.currentImageBadge });
        }
        button.addEventListener("click", () => {
          void this.handlePickLibraryImage(image.id);
        });
      }
    }

    const footer = contentEl.createDiv({ cls: "modal-button-container" });
    const closeButton = footer.createEl("button", {
      text: texts.close,
      attr: { type: "button" },
    });
    closeButton.addEventListener("click", () => this.close());
  }

  onClose(): void {
    this.contentEl.empty();
    this.importButton = null;
    this.chosenSize = null;
  }

  private renderSizeControl(containerEl: HTMLElement, texts: Texts): void {
    const service = this.plugin.service;
    const assigned = service.getAssignment(this.targetPath) !== undefined;
    const defaultSize = service.getLogoSize();
    let current = assigned ? service.getItemLogoSize(this.targetPath) : defaultSize;
    this.chosenSize = current;

    const section = containerEl.createDiv({ cls: "iconsmotion-picker-size" });
    const header = section.createDiv({ cls: "iconsmotion-picker-size-header" });
    header.createEl("span", { cls: "iconsmotion-picker-size-label", text: texts.itemLogoSize });
    const valueEl = header.createEl("span", {
      cls: "iconsmotion-picker-size-value",
      text: `${current} px`,
    });

    const controls = section.createDiv({ cls: "iconsmotion-size-controls" });
    const decrease = controls.createEl("button", {
      cls: "iconsmotion-size-button",
      text: "−",
      attr: {
        type: "button",
        "aria-label": texts.decreaseLogoSize,
        title: texts.decreaseLogoSize,
      },
    });
    const slider = controls.createEl("input", {
      cls: "iconsmotion-size-slider",
      attr: {
        type: "range",
        min: String(MIN_LOGO_SIZE),
        max: String(MAX_LOGO_SIZE),
        step: "1",
        value: String(current),
        "aria-label": texts.itemLogoSize,
      },
    });
    const increase = controls.createEl("button", {
      cls: "iconsmotion-size-button",
      text: "+",
      attr: {
        type: "button",
        "aria-label": texts.increaseLogoSize,
        title: texts.increaseLogoSize,
      },
    });

    const resetRow = section.createDiv({ cls: "iconsmotion-size-reset-row" });
    const resetButton = resetRow.createEl("button", {
      cls: "iconsmotion-size-reset-button",
      text: texts.useDefaultLogoSize(defaultSize),
      attr: { type: "button" },
    });

    const sync = (value: number): void => {
      current = value;
      this.chosenSize = value;
      valueEl.setText(`${value} px`);
      slider.value = String(value);
      decrease.disabled = value <= MIN_LOGO_SIZE;
      increase.disabled = value >= MAX_LOGO_SIZE;
      resetButton.disabled = value === defaultSize;
    };

    const revertWithError = (): void => {
      const reverted = service.getAssignment(this.targetPath)
        ? service.getItemLogoSize(this.targetPath)
        : service.getLogoSize();
      sync(reverted);
      new Notice(this.plugin.getTexts().saveError);
    };

    const apply = (value: number): void => {
      const next = Math.min(MAX_LOGO_SIZE, Math.max(MIN_LOGO_SIZE, Math.round(value)));
      sync(next);
      if (!assigned) return;
      void service
        .setItemLogoSize(this.targetPath, next)
        .then((result) => {
          if (!result.ok) revertWithError();
        })
        .catch(() => revertWithError());
    };

    decrease.addEventListener("click", () => apply(Number(slider.value) - 1));
    increase.addEventListener("click", () => apply(Number(slider.value) + 1));
    slider.addEventListener("input", () => apply(Number(slider.value)));
    resetButton.addEventListener("click", () => apply(defaultSize));
    sync(current);
  }

  private setImportingState(importing: boolean): void {
    const texts = this.plugin.getTexts();
    if (this.importButton && this.importButton.isConnected) {
      this.importButton.disabled = importing;
      this.importButton.setText(importing ? texts.importImage : texts.chooseFile);
    }
    const libraryButtons = this.contentEl.querySelectorAll<HTMLButtonElement>(".iconsmotion-picker-item");
    for (const button of Array.from(libraryButtons)) button.disabled = importing;
  }

  private async handleChooseFile(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const texts = this.plugin.getTexts();
    try {
      const file = await pickImageFile();
      if (!file) return;
      this.setImportingState(true);
      const result = await this.plugin.importAndAssign(
        this.targetPath,
        file,
        this.chosenSize ?? undefined,
      );
      if (result.ok || result.closeModal) {
        this.close();
        return;
      }
    } catch {
      new Notice(texts.storageError);
    } finally {
      this.busy = false;
      this.setImportingState(false);
    }
  }

  private async handlePickLibraryImage(imageId: string): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const ok = await this.plugin.assignFromLibrary(
        this.targetPath,
        imageId,
        this.chosenSize ?? undefined,
      );
      if (ok) {
        this.close();
        return;
      }
    } finally {
      this.busy = false;
    }
  }
}

export interface ConfirmModalOptions {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  errorText: string;
  onConfirm: () => void | Promise<void>;
}

export class ConfirmModal extends Modal {
  constructor(
    app: App,
    private readonly options: ConfirmModalOptions,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("iconsmotion-confirm-modal");
    contentEl.createEl("h2", { text: this.options.title });
    contentEl.createEl("p", { cls: "iconsmotion-confirm-message", text: this.options.message });

    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    const cancelButton = buttons.createEl("button", {
      text: this.options.cancelText,
      attr: { type: "button" },
    });
    cancelButton.addEventListener("click", () => this.close());

    const confirmButton = buttons.createEl("button", {
      cls: "mod-warning",
      text: this.options.confirmText,
      attr: { type: "button" },
    });
    confirmButton.addEventListener("click", () => {
      this.close();
      void Promise.resolve(this.options.onConfirm()).catch(() => {
        new Notice(this.options.errorText);
      });
    });

    cancelButton.focus();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
