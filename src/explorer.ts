import type IconsMotionPlugin from "./main.ts";

const ICON_CLASS = "iconsmotion-icon";
const ICON_ERROR_CLASS = "iconsmotion-icon-error";
const ROW_SELECTOR = ".nav-file-title[data-path], .nav-folder-title[data-path]";
const CONTAINER_SELECTOR = ".nav-files-container";

export class ExplorerIntegration {
  private readonly containerObservers = new Map<HTMLElement, MutationObserver>();
  private readonly pendingContainers = new Set<HTMLElement>();
  private bodyObserver: MutationObserver | null = null;
  private refreshFrame = 0;
  private syncFrame = 0;
  private started = false;
  private destroyed = false;

  private readonly handleClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!target || typeof (target as Node).nodeType !== "number" || (target as Node).nodeType !== 1) return;
    const row = (target as Element).closest<HTMLElement>(ROW_SELECTOR);
    if (!row) return;
    if (!row.closest(CONTAINER_SELECTOR)) return;
    const path = row.getAttribute("data-path");
    if (path) this.plugin.setSelectedPath(path);
  };

  constructor(private readonly plugin: IconsMotionPlugin) {}

  start(): void {
    if (this.started) return;
    this.started = true;
    document.addEventListener("click", this.handleClick, true);
    this.observeBody();
    this.syncContainers();
  }

  syncAndRefresh(): void {
    if (this.destroyed) return;
    this.syncContainers();
    this.refreshAll();
  }

  refreshAll(): void {
    if (this.destroyed) return;
    for (const container of Array.from(this.containerObservers.keys())) {
      if (!container.isConnected) {
        this.detachContainer(container);
        continue;
      }
      this.refreshContainer(container);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    document.removeEventListener("click", this.handleClick, true);
    if (this.refreshFrame) cancelAnimationFrame(this.refreshFrame);
    if (this.syncFrame) cancelAnimationFrame(this.syncFrame);
    this.refreshFrame = 0;
    this.syncFrame = 0;

    for (const [container, observer] of this.containerObservers) {
      observer.disconnect();
      container.style.removeProperty("--iconsmotion-size");
    }
    this.containerObservers.clear();
    this.pendingContainers.clear();
    this.bodyObserver?.disconnect();
    this.bodyObserver = null;

    for (const icon of Array.from(document.querySelectorAll<HTMLElement>(`.${ICON_CLASS}`))) {
      icon.remove();
    }
    document.documentElement.style.removeProperty("--iconsmotion-size");
  }

  private observeBody(): void {
    if (!document.body) return;
    this.bodyObserver = new MutationObserver((mutations) => {
      if (this.destroyed) return;
      for (const mutation of mutations) {
        if (this.isInsideTrackedContainer(mutation.target)) continue;
        if (this.touchesContainer(mutation)) {
          this.scheduleContainerSync();
          break;
        }
      }
    });
    this.bodyObserver.observe(document.body, { childList: true, subtree: true });
  }

  private isInsideTrackedContainer(node: Node): boolean {
    for (const container of this.containerObservers.keys()) {
      if (container.contains(node)) return true;
    }
    return false;
  }

  private touchesContainer(mutation: MutationRecord): boolean {
    const check = (node: Node): boolean => {
      if (node.nodeType !== 1) return false;
      const element = node as Element;
      return element.matches(CONTAINER_SELECTOR) || element.querySelector(CONTAINER_SELECTOR) !== null;
    };
    for (const node of Array.from(mutation.addedNodes)) {
      if (check(node)) return true;
    }
    for (const node of Array.from(mutation.removedNodes)) {
      if (check(node)) return true;
    }
    return false;
  }

  private scheduleContainerSync(): void {
    if (this.destroyed || this.syncFrame) return;
    this.syncFrame = requestAnimationFrame(() => {
      this.syncFrame = 0;
      this.syncContainers();
    });
  }

  private syncContainers(): void {
    if (this.destroyed) return;
    const current = new Set<HTMLElement>();
    const containers = Array.from(document.querySelectorAll<HTMLElement>(CONTAINER_SELECTOR));
    for (const container of containers) {
      current.add(container);
      if (!this.containerObservers.has(container)) this.attachContainer(container);
    }
    for (const tracked of Array.from(this.containerObservers.keys())) {
      if (!current.has(tracked)) this.detachContainer(tracked);
    }
  }

  private attachContainer(container: HTMLElement): void {
    const observer = new MutationObserver(() => this.scheduleRefresh(container));
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-path"],
    });
    this.containerObservers.set(container, observer);
    this.refreshContainer(container);
  }

  private detachContainer(container: HTMLElement): void {
    const observer = this.containerObservers.get(container);
    observer?.disconnect();
    this.containerObservers.delete(container);
    this.pendingContainers.delete(container);
    container.style.removeProperty("--iconsmotion-size");
  }

  private scheduleRefresh(container: HTMLElement): void {
    if (this.destroyed) return;
    this.pendingContainers.add(container);
    if (this.refreshFrame) return;
    this.refreshFrame = requestAnimationFrame(() => {
      this.refreshFrame = 0;
      const pending = Array.from(this.pendingContainers);
      this.pendingContainers.clear();
      for (const candidate of pending) {
        if (!this.containerObservers.has(candidate)) continue;
        if (candidate.isConnected) this.refreshContainer(candidate);
        else this.detachContainer(candidate);
      }
    });
  }

  private refreshContainer(container: HTMLElement): void {
    const size = this.plugin.service.getLogoSize();
    container.style.setProperty("--iconsmotion-size", `${size}px`);
    const rows = Array.from(container.querySelectorAll<HTMLElement>(ROW_SELECTOR));
    for (const row of rows) this.syncRow(row);
  }

  private syncRow(row: HTMLElement): void {
    const path = row.getAttribute("data-path");
    const imageId = path && path !== "/" ? this.plugin.service.getAssignment(path) : undefined;
    const image = imageId ? this.plugin.service.getImage(imageId) : undefined;
    const existing = this.findDirectIcon(row);

    if (!image) {
      if (existing) existing.remove();
      return;
    }

    const url = this.plugin.service.getImageUrl(image);
    if (!url) {
      if (existing) existing.remove();
      return;
    }

    let icon = existing;
    if (!icon) {
      const created = document.createElement("img");
      created.className = ICON_CLASS;
      created.alt = "";
      created.setAttribute("aria-hidden", "true");
      created.draggable = false;
      created.decoding = "async";
      created.addEventListener("error", () => created.classList.add(ICON_ERROR_CLASS));
      created.addEventListener("load", () => created.classList.remove(ICON_ERROR_CLASS));
      const content = this.findTitleContent(row);
      if (content) row.insertBefore(created, content);
      else row.prepend(created);
      icon = created;
    }

    if (icon.dataset.iconsmotionImageId !== image.id) {
      icon.dataset.iconsmotionImageId = image.id;
      icon.classList.remove(ICON_ERROR_CLASS);
      icon.src = url;
    }

    const size = path ? this.plugin.service.getItemLogoSize(path) : this.plugin.service.getLogoSize();
    icon.style.setProperty("--iconsmotion-size", `${size}px`);
  }

  private findDirectIcon(row: HTMLElement): HTMLImageElement | null {
    for (const child of Array.from(row.children)) {
      if (child instanceof HTMLImageElement && child.classList.contains(ICON_CLASS)) return child;
    }
    return null;
  }

  private findTitleContent(row: HTMLElement): HTMLElement | null {
    for (const child of Array.from(row.children)) {
      if (
        child.classList.contains("nav-file-title-content") ||
        child.classList.contains("nav-folder-title-content")
      ) {
        return child as HTMLElement;
      }
    }
    return null;
  }
}
