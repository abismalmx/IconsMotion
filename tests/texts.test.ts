import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TEXTS,
  TEXTS_EN,
  TEXTS_ES,
  getCleanedReferencesText,
  getImportErrorText,
  getTexts,
  resolveUiLanguage,
} from "../src/texts.ts";

test("conserva los textos exactos de la especificación en español", () => {
  assert.equal(TEXTS.assignImage, "Asignar imagen");
  assert.equal(TEXTS.changeImage, "Cambiar imagen");
  assert.equal(TEXTS.removeImage, "Quitar imagen");
  assert.equal(TEXTS.chooseFile, "Elegir archivo");
  assert.equal(TEXTS.imageLibrary, "Biblioteca de imágenes");
  assert.equal(TEXTS.logoSize, "Tamaño de los logos");
  assert.equal(TEXTS.decreaseLogoSize, "Disminuir tamaño del logo");
  assert.equal(TEXTS.increaseLogoSize, "Aumentar tamaño del logo");
  assert.equal(TEXTS.brandBadge, "Creado por abismalmx");
  assert.equal(
    TEXTS.libraryEmpty,
    "Todavía no hay imágenes. Asigna una imagen a una carpeta o nota para agregarla.",
  );
  assert.equal(TEXTS.formatError, "Este archivo no parece ser una imagen compatible.");
  assert.equal(
    TEXTS.storageError,
    "No se pudo guardar la imagen en la bóveda. Comprueba el espacio disponible e inténtalo de nuevo.",
  );
  assert.equal(
    TEXTS.inUseWarning(3),
    "Esta imagen está asignada a 3 elementos. Si la eliminas, esos elementos dejarán de mostrarla.",
  );
  assert.equal(
    TEXTS.inUseWarning(1),
    "Esta imagen está asignada a 1 elementos. Si la eliminas, esos elementos dejarán de mostrarla.",
  );
});

test("incluye la traducción al inglés con los mismos textos de interfaz", () => {
  assert.equal(TEXTS_EN.assignImage, "Assign image");
  assert.equal(TEXTS_EN.changeImage, "Change image");
  assert.equal(TEXTS_EN.removeImage, "Remove image");
  assert.equal(TEXTS_EN.chooseFile, "Choose file");
  assert.equal(TEXTS_EN.imageLibrary, "Image library");
  assert.equal(TEXTS_EN.brandBadge, "Created by abismalmx");
  assert.equal(TEXTS_EN.languageAuto, "Automatic");
  assert.equal(TEXTS_EN.languageEnglish, "English");
  assert.equal(TEXTS_EN.languageSpanish, "Spanish");
  assert.equal(TEXTS_EN.applyAllSizeButton, "Apply to all icons");
  assert.equal(
    TEXTS_EN.libraryEmpty,
    "There are no images yet. Assign an image to a folder or note to add one.",
  );
  assert.equal(TEXTS_EN.formatError, "This file doesn't look like a supported image.");
  assert.equal(
    TEXTS_EN.storageError,
    "Couldn't save the image to the vault. Check available space and try again.",
  );
  assert.match(TEXTS_EN.inUseWarning(3), /3 items/);
  assert.match(TEXTS_EN.inUseWarning(1), /1 item\./);
  assert.equal(getTexts("es"), TEXTS_ES);
  assert.equal(getTexts("en"), TEXTS_EN);
  assert.equal(TEXTS, TEXTS_ES);
});

test("resuelve el modo automático según el idioma de Obsidian", () => {
  assert.equal(resolveUiLanguage("auto", "es"), "es");
  assert.equal(resolveUiLanguage("auto", "es-419"), "es");
  assert.equal(resolveUiLanguage("auto", "es_MX"), "es");
  assert.equal(resolveUiLanguage("auto", "en"), "en");
  assert.equal(resolveUiLanguage("auto", "en-GB"), "en");
  assert.equal(resolveUiLanguage("auto", "fr"), "en");
  assert.equal(resolveUiLanguage("auto", ""), "en");
  assert.equal(resolveUiLanguage("es", "en-US"), "es");
  assert.equal(resolveUiLanguage("en", "es-419"), "en");
});

test("traduce los errores de importación a avisos en español e inglés", () => {
  assert.equal(getImportErrorText("format"), TEXTS_ES.formatError);
  assert.equal(getImportErrorText("storage"), TEXTS_ES.storageError);
  assert.equal(getImportErrorText("too-large"), TEXTS_ES.tooLargeError);
  assert.match(TEXTS_ES.tooLargeError, /10 MB/);

  assert.equal(getImportErrorText("format", TEXTS_EN), TEXTS_EN.formatError);
  assert.equal(getImportErrorText("storage", TEXTS_EN), TEXTS_EN.storageError);
  assert.equal(getImportErrorText("too-large", TEXTS_EN), TEXTS_EN.tooLargeError);
  assert.match(TEXTS_EN.tooLargeError, /10 MB/);
});

test("redacta el aviso de limpieza de referencias inválidas en ambos idiomas", () => {
  assert.equal(
    getCleanedReferencesText(2, 1),
    "IconsMotion: se limpiaron 2 asignaciones no válidas y 1 imagen que faltaba en la bóveda.",
  );
  assert.equal(
    getCleanedReferencesText(1, 0),
    "IconsMotion: se limpiaron 1 asignación no válida.",
  );
  assert.equal(
    getCleanedReferencesText(0, 2),
    "IconsMotion: se limpiaron 2 imágenes que faltaban en la bóveda.",
  );
  assert.equal(getCleanedReferencesText(0, 0), "IconsMotion: no había referencias no válidas.");

  assert.equal(
    getCleanedReferencesText(2, 1, TEXTS_EN),
    "IconsMotion: cleaned up 2 invalid assignments and 1 missing image in the vault.",
  );
  assert.equal(
    getCleanedReferencesText(1, 0, TEXTS_EN),
    "IconsMotion: cleaned up 1 invalid assignment.",
  );
  assert.equal(
    getCleanedReferencesText(0, 2, TEXTS_EN),
    "IconsMotion: cleaned up 2 missing images in the vault.",
  );
  assert.equal(
    getCleanedReferencesText(0, 0, TEXTS_EN),
    "IconsMotion: there were no invalid references.",
  );
});
