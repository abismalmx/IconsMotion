import {
  MAX_IMAGE_MB,
  MAX_LOGO_SIZE,
  MIN_LOGO_SIZE,
  type ImageImportFailure,
  type LanguageSetting,
} from "./model.ts";

export type UiLanguage = "es" | "en";

export interface Texts {
  readonly assignImage: string;
  readonly changeImage: string;
  readonly removeImage: string;
  readonly chooseFile: string;
  readonly importImage: string;
  readonly imageLibrary: string;
  readonly logoSize: string;
  readonly logoSizeDescription: string;
  readonly decreaseLogoSize: string;
  readonly increaseLogoSize: string;
  readonly itemLogoSize: string;
  readonly useDefaultLogoSize: (size: number) => string;
  readonly libraryEmpty: string;
  readonly libraryDescription: string;
  readonly formatsHint: string;
  readonly storageInfo: (imagesPath: string) => string;
  readonly formatError: string;
  readonly storageError: string;
  readonly deleteFileError: string;
  readonly saveError: string;
  readonly tooLargeError: string;
  readonly inUseWarning: (count: number) => string;
  readonly pickerTarget: (name: string) => string;
  readonly pickerTargetFallback: string;
  readonly cancel: string;
  readonly close: string;
  readonly deleteImage: string;
  readonly assignToSelected: string;
  readonly assignToSelectedTitle: string;
  readonly deleteImageTitle: string;
  readonly usageUnassigned: string;
  readonly usageAssigned: (count: number) => string;
  readonly imageUnavailable: string;
  readonly selectedTarget: (path: string) => string;
  readonly noSelectedTarget: string;
  readonly selectTargetFirst: string;
  readonly targetUnavailable: string;
  readonly imageAssigned: string;
  readonly imageRemoved: string;
  readonly imageDeleted: string;
  readonly imageNotFound: string;
  readonly selectImageToAssign: (name: string) => string;
  readonly currentImageBadge: string;
  readonly cleanedReferences: (assignments: number, images: number) => string;
  readonly brandDescription: string;
  readonly brandBadge: string;
  readonly applyAllSize: string;
  readonly applyAllSizeDescription: string;
  readonly applyAllSizeButton: string;
  readonly applyAllSizeNotice: string;
  readonly language: string;
  readonly languageDescription: string;
  readonly languageAuto: string;
  readonly languageEnglish: string;
  readonly languageSpanish: string;
}

export const TEXTS_ES: Texts = {
  assignImage: "Asignar imagen",
  changeImage: "Cambiar imagen",
  removeImage: "Quitar imagen",
  chooseFile: "Elegir archivo",
  importImage: "Importando imagen…",
  imageLibrary: "Biblioteca de imágenes",
  logoSize: "Tamaño de los logos",
  logoSizeDescription: `Ajusta el tamaño predeterminado de los logos en el Explorador de archivos (de ${MIN_LOGO_SIZE} a ${MAX_LOGO_SIZE} px). Los iconos con tamaño individual conservan el suyo; el logo se adapta a la fila sin cambiar su altura ni recortar el nombre.`,
  decreaseLogoSize: "Disminuir tamaño del logo",
  increaseLogoSize: "Aumentar tamaño del logo",
  itemLogoSize: "Tamaño de este logo",
  useDefaultLogoSize: (size: number) => `Usar tamaño predeterminado (${size} px)`,
  libraryEmpty:
    "Todavía no hay imágenes. Asigna una imagen a una carpeta o nota para agregarla.",
  libraryDescription:
    "Reutiliza imágenes ya importadas en cualquier carpeta o nota sin volver a copiarlas.",
  formatsHint: `Formatos admitidos: PNG, JPG, WebP, GIF y SVG. Tamaño máximo: ${MAX_IMAGE_MB} MB por archivo.`,
  storageInfo: (imagesPath: string) =>
    `Los archivos se guardan en ${imagesPath} y no aparecen como notas ni adjuntos. Al importar, IconsMotion elimina metadatos descriptivos comunes, como GPS, autor, comentarios y fechas, sin recomprimir la imagen. Conserva perfiles de color y orientación para mantener su apariencia y los fotogramas de animaciones. Todo se procesa localmente.`,
  formatError: "Este archivo no parece ser una imagen compatible.",
  storageError:
    "No se pudo guardar la imagen en la bóveda. Comprueba el espacio disponible e inténtalo de nuevo.",
  deleteFileError:
    "No se pudo eliminar el archivo de la imagen de la bóveda. Comprueba el espacio disponible e inténtalo de nuevo.",
  saveError: "No se pudieron guardar los cambios de IconsMotion. Inténtalo de nuevo.",
  tooLargeError: `La imagen supera el tamaño máximo permitido de ${MAX_IMAGE_MB} MB. Elige un archivo más pequeño.`,
  inUseWarning: (count: number) =>
    `Esta imagen está asignada a ${count} elementos. Si la eliminas, esos elementos dejarán de mostrarla.`,
  pickerTarget: (name: string) => `Elige una imagen para «${name}».`,
  pickerTargetFallback: "Elige una imagen para el elemento seleccionado.",
  cancel: "Cancelar",
  close: "Cerrar",
  deleteImage: "Eliminar",
  assignToSelected: "Asignar al elemento seleccionado",
  assignToSelectedTitle:
    "Asignar esta imagen a la carpeta o nota seleccionada en el Explorador de archivos",
  deleteImageTitle: "Eliminar esta imagen de la biblioteca",
  usageUnassigned: "Sin asignar",
  usageAssigned: (count: number) =>
    count === 1 ? "Asignada a 1 elemento" : `Asignada a ${count} elementos`,
  imageUnavailable: "Imagen no disponible",
  selectedTarget: (path: string) => `Elemento seleccionado: ${path}`,
  noSelectedTarget:
    "Ningún elemento seleccionado. Selecciona una carpeta o nota en el Explorador de archivos para asignarle una imagen desde aquí.",
  selectTargetFirst: "Selecciona primero una carpeta o nota en el Explorador de archivos.",
  targetUnavailable: "La carpeta o nota seleccionada ya no está disponible.",
  imageAssigned: "Imagen asignada.",
  imageRemoved: "Imagen quitada.",
  imageDeleted: "Imagen eliminada de la biblioteca.",
  imageNotFound: "La imagen ya no está en la biblioteca.",
  selectImageToAssign: (name: string) => `Asignar «${name}»`,
  currentImageBadge: "Imagen actual",
  cleanedReferences: (assignments: number, images: number) => {
    const parts: string[] = [];
    if (assignments > 0) {
      parts.push(
        assignments === 1
          ? "1 asignación no válida"
          : `${assignments} asignaciones no válidas`,
      );
    }
    if (images > 0) {
      parts.push(
        images === 1
          ? "1 imagen que faltaba en la bóveda"
          : `${images} imágenes que faltaban en la bóveda`,
      );
    }
    if (parts.length === 0) return "IconsMotion: no había referencias no válidas.";
    return `IconsMotion: se limpiaron ${parts.join(" y ")}.`;
  },
  brandDescription:
    "Asigna iconos propios a tus carpetas y notas del Explorador de archivos. Todo se guarda localmente en tu bóveda.",
  brandBadge: "Creado por abismalmx",
  applyAllSize: "Tamaño para todos los iconos",
  applyAllSizeDescription:
    "Aplica un mismo tamaño a todos los iconos y lo establece como tamaño predeterminado, quitando los tamaños individuales.",
  applyAllSizeButton: "Aplicar a todos los iconos",
  applyAllSizeNotice: "Tamaño aplicado a todos los iconos.",
  language: "Idioma",
  languageDescription:
    "Elige el idioma de la interfaz de IconsMotion. El modo automático detecta el idioma de Obsidian.",
  languageAuto: "Automático",
  languageEnglish: "Inglés",
  languageSpanish: "Español",
};

export const TEXTS_EN: Texts = {
  assignImage: "Assign image",
  changeImage: "Change image",
  removeImage: "Remove image",
  chooseFile: "Choose file",
  importImage: "Importing image…",
  imageLibrary: "Image library",
  logoSize: "Logo size",
  logoSizeDescription: `Adjusts the default logo size in the File explorer (from ${MIN_LOGO_SIZE} to ${MAX_LOGO_SIZE} px). Icons with an individual size keep it; each logo fits the row without changing its height or clipping the name.`,
  decreaseLogoSize: "Decrease logo size",
  increaseLogoSize: "Increase logo size",
  itemLogoSize: "Size of this logo",
  useDefaultLogoSize: (size: number) => `Use default size (${size} px)`,
  libraryEmpty: "There are no images yet. Assign an image to a folder or note to add one.",
  libraryDescription:
    "Reuse images you already imported in any folder or note without copying them again.",
  formatsHint: `Supported formats: PNG, JPG, WebP, GIF and SVG. Maximum size: ${MAX_IMAGE_MB} MB per file.`,
  storageInfo: (imagesPath: string) =>
    `Files are stored in ${imagesPath} and do not appear as notes or attachments. On import, IconsMotion removes common descriptive metadata such as GPS, author, comments, and dates without recompressing the image. It keeps color profiles and orientation to preserve appearance, along with animation frames. Processing stays local.`,
  formatError: "This file doesn't look like a supported image.",
  storageError:
    "Couldn't save the image to the vault. Check available space and try again.",
  deleteFileError:
    "Couldn't delete the image file from the vault. Check available space and try again.",
  saveError: "Couldn't save IconsMotion changes. Please try again.",
  tooLargeError: `The image exceeds the maximum size of ${MAX_IMAGE_MB} MB. Choose a smaller file.`,
  inUseWarning: (count: number) =>
    count === 1
      ? "This image is assigned to 1 item. If you delete it, that item will stop showing it."
      : `This image is assigned to ${count} items. If you delete it, those items will stop showing it.`,
  pickerTarget: (name: string) => `Choose an image for “${name}”.`,
  pickerTargetFallback: "Choose an image for the selected item.",
  cancel: "Cancel",
  close: "Close",
  deleteImage: "Delete",
  assignToSelected: "Assign to selected item",
  assignToSelectedTitle:
    "Assign this image to the folder or note selected in the File explorer",
  deleteImageTitle: "Delete this image from the library",
  usageUnassigned: "Unassigned",
  usageAssigned: (count: number) =>
    count === 1 ? "Assigned to 1 item" : `Assigned to ${count} items`,
  imageUnavailable: "Image unavailable",
  selectedTarget: (path: string) => `Selected item: ${path}`,
  noSelectedTarget:
    "No item selected. Select a folder or note in the File explorer to assign an image to it from here.",
  selectTargetFirst: "Select a folder or note in the File explorer first.",
  targetUnavailable: "The selected folder or note is no longer available.",
  imageAssigned: "Image assigned.",
  imageRemoved: "Image removed.",
  imageDeleted: "Image deleted from the library.",
  imageNotFound: "The image is no longer in the library.",
  selectImageToAssign: (name: string) => `Assign “${name}”`,
  currentImageBadge: "Current image",
  cleanedReferences: (assignments: number, images: number) => {
    const parts: string[] = [];
    if (assignments > 0) {
      parts.push(
        assignments === 1 ? "1 invalid assignment" : `${assignments} invalid assignments`,
      );
    }
    if (images > 0) {
      parts.push(
        images === 1 ? "1 missing image in the vault" : `${images} missing images in the vault`,
      );
    }
    if (parts.length === 0) return "IconsMotion: there were no invalid references.";
    return `IconsMotion: cleaned up ${parts.join(" and ")}.`;
  },
  brandDescription:
    "Assign custom icons to folders and notes in the File explorer. Everything is stored locally in your vault.",
  brandBadge: "Created by abismalmx",
  applyAllSize: "Size for all icons",
  applyAllSizeDescription:
    "Applies the same size to every icon and sets it as the default size, removing individual sizes.",
  applyAllSizeButton: "Apply to all icons",
  applyAllSizeNotice: "Size applied to all icons.",
  language: "Language",
  languageDescription:
    "Choose the language of the IconsMotion interface. Automatic mode follows Obsidian's language.",
  languageAuto: "Automatic",
  languageEnglish: "English",
  languageSpanish: "Spanish",
};

/** Alias en español para compatibilidad con pruebas y código existente. */
export const TEXTS = TEXTS_ES;

export function resolveUiLanguage(
  setting: LanguageSetting,
  obsidianLanguage: string,
): UiLanguage {
  if (setting === "es") return "es";
  if (setting === "en") return "en";
  const normalized = (obsidianLanguage || "").trim().toLowerCase();
  return normalized.startsWith("es") ? "es" : "en";
}

export function getTexts(language: UiLanguage): Texts {
  return language === "en" ? TEXTS_EN : TEXTS_ES;
}

export function getImportErrorText(
  error: ImageImportFailure,
  texts: Texts = TEXTS_ES,
): string {
  if (error === "too-large") return texts.tooLargeError;
  if (error === "storage") return texts.storageError;
  return texts.formatError;
}

export function getCleanedReferencesText(
  assignments: number,
  images: number,
  texts: Texts = TEXTS_ES,
): string {
  return texts.cleanedReferences(assignments, images);
}
