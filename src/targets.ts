import { TAbstractFile, TFile, TFolder } from "obsidian";

export function isAssignableTarget(file: TAbstractFile | null | undefined): file is TFile | TFolder {
  if (!file) return false;
  if (file instanceof TFolder) return file.path !== "/" && file.path !== "";
  if (file instanceof TFile) return file.extension.toLowerCase() === "md";
  return false;
}
