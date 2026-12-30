import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignmentsEqual,
  buildImageId,
  clampLogoSize,
  countImageAssignments,
  createDefaultData,
  DEFAULT_LOGO_SIZE,
  getAssignedPaths,
  isLanguageSetting,
  isValidImageId,
  isValidLibraryPath,
  isValidVaultPath,
  makeLibraryPath,
  MAX_LOGO_SIZE,
  MIN_LOGO_SIZE,
  planStartupCleanup,
  removeAssignmentsForPath,
  removeItemSizesForPath,
  remapAssignments,
  remapItemSizes,
  sanitizeImageName,
  sanitizeLanguageSetting,
  sanitizeStoredData,
  type LibraryImage,
  type IconsMotionData,
} from "../src/model.ts";

function image(overrides: Partial<LibraryImage> = {}): LibraryImage {
  return {
    id: "img-1",
    name: "logo.png",
    path: "images/img-1.png",
    format: "png",
    ...overrides,
  };
}

test("crea datos por defecto válidos", () => {
  const data = createDefaultData();
  assert.equal(data.schemaVersion, 2);
  assert.equal(data.logoSize, DEFAULT_LOGO_SIZE);
  assert.equal(data.logoSize, 16);
  assert.equal(data.language, "auto");
  assert.deepEqual(data.library, []);
  assert.deepEqual(data.assignments, {});
  assert.deepEqual(data.itemSizes, {});
  assert.notEqual(createDefaultData(), data);
});

test("sanea el ajuste de idioma con modo automático por defecto", () => {
  assert.equal(isLanguageSetting("auto"), true);
  assert.equal(isLanguageSetting("es"), true);
  assert.equal(isLanguageSetting("en"), true);
  assert.equal(isLanguageSetting("fr"), false);
  assert.equal(sanitizeLanguageSetting("es"), "es");
  assert.equal(sanitizeLanguageSetting("en"), "en");
  assert.equal(sanitizeLanguageSetting("auto"), "auto");
  assert.equal(sanitizeLanguageSetting("fr"), "auto");
  assert.equal(sanitizeLanguageSetting(undefined), "auto");
  assert.equal(sanitizeLanguageSetting(1), "auto");
});

test("limita el tamaño del logo al rango de 12 a 24 px", () => {
  assert.equal(MIN_LOGO_SIZE, 12);
  assert.equal(MAX_LOGO_SIZE, 24);
  assert.equal(clampLogoSize(1), 12);
  assert.equal(clampLogoSize(99), 24);
  assert.equal(clampLogoSize(20), 20);
  assert.equal(clampLogoSize(14.6), 15);
  assert.equal(clampLogoSize(Number.NaN), 16);
  assert.equal(clampLogoSize("20"), 16);
  assert.equal(clampLogoSize(undefined), 16);
});

test("sanea imágenes originales para usarlas como etiqueta visible", () => {
  assert.equal(sanitizeImageName("../../fotos/Logo Azul.PNG"), "Logo Azul.PNG");
  assert.equal(sanitizeImageName("C:\\Users\\a\\foto.jpg"), "foto.jpg");
  assert.equal(sanitizeImageName("  \n\t "), "Imagen");
  assert.equal(sanitizeImageName("a".repeat(200)).length, 120);
  assert.equal(sanitizeImageName("con\u0000trol\u001F.png"), "control.png");
});

test("valida rutas de la bóveda y rutas internas de la biblioteca", () => {
  assert.equal(isValidVaultPath("Carpeta/Nota.md"), true);
  assert.equal(isValidVaultPath("Nota con espacios.md"), true);
  assert.equal(isValidVaultPath("/"), false);
  assert.equal(isValidVaultPath("/absoluta.md"), false);
  assert.equal(isValidVaultPath("Carpeta/"), false);
  assert.equal(isValidVaultPath("Carpeta//Nota.md"), false);
  assert.equal(isValidVaultPath("Carpeta/../Nota.md"), false);
  assert.equal(isValidVaultPath("Carpeta\\Nota.md"), false);
  assert.equal(isValidVaultPath(".obsidian/plugins/iconsmotion/data.json"), false);

  assert.equal(isValidLibraryPath("images/img-abc.png"), true);
  assert.equal(isValidLibraryPath("images/../fuera.png"), false);
  assert.equal(isValidLibraryPath("images/sub/logo.png"), false);
  assert.equal(isValidLibraryPath("otra/img.png"), false);
  assert.equal(isValidLibraryPath("images/.oculto.png"), false);
  assert.equal(isValidLibraryPath("images/logo.png.exe"), false);
  assert.equal(isValidLibraryPath("images/logo.PNG"), false);

  assert.equal(isValidImageId("img-abc_123"), true);
  assert.equal(isValidImageId("x"), false);
  assert.equal(isValidImageId("../img"), false);
  assert.equal(isValidImageId("img con espacio"), false);
});

test("sanea datos almacenados corruptos sin lanzar errores", () => {
  for (const raw of [null, undefined, 42, "texto", [], { library: "no", assignments: [] }]) {
    const data = sanitizeStoredData(raw);
    assert.equal(data.logoSize, DEFAULT_LOGO_SIZE);
    assert.equal(data.language, "auto");
    assert.deepEqual(data.library, []);
    assert.deepEqual(data.assignments, {});
    assert.deepEqual(data.itemSizes, {});
  }

  const raw = {
    schemaVersion: 1,
    logoSize: 999,
    language: "fr",
    library: [
      image(),
      image({ id: "img-too-long-" + "x".repeat(100) }),
      image({ id: "img-2", path: "images/../fuera.png" }),
      image({ id: "img-3", path: "images/img-3.webp", format: "png" }),
      image({ id: "img-4", path: "images/img-4.gif", format: "webp" }),
      image({ id: "img-5", path: "images/img-5.jpg", format: "jpg", name: "  " }),
      { id: "img-6", name: 123, path: "images/img-6.png", format: "png" },
    ],
    assignments: {
      "Nota.md": "img-1",
      "Carpeta/Sub/Nota.md": "img-5",
      "Sin imagen.md": "img-inexistente",
      "/absoluta.md": "img-1",
      "../fuera.md": "img-1",
      ".obsidian/data.json": "img-1",
    },
    itemSizes: {
      "Nota.md": 20,
      "Carpeta/Sub/Nota.md": 5,
      "Sin imagen.md": 18,
      "/absoluta.md": 18,
      "Carpeta/Sub/Nota.md.invalid": "20",
    },
  };
  const data = sanitizeStoredData(raw);
  assert.equal(data.schemaVersion, 2);
  assert.equal(data.logoSize, 24);
  assert.equal(data.language, "auto");
  assert.deepEqual(data.library.map((item) => item.id), ["img-1", "img-5"]);
  assert.equal(data.library[1].name, "Imagen");
  assert.deepEqual(data.assignments, {
    "Nota.md": "img-1",
    "Carpeta/Sub/Nota.md": "img-5",
  });
  assert.deepEqual(data.itemSizes, {
    "Nota.md": 20,
    "Carpeta/Sub/Nota.md": 12,
  });
});

test("ignora identificadores duplicados en la biblioteca", () => {
  const data = sanitizeStoredData({
    library: [image(), image({ name: "otra.png" })],
    assignments: { "Nota.md": "img-1" },
  });
  assert.equal(data.library.length, 1);
  assert.equal(data.library[0].name, "logo.png");
});

test("remapea asignaciones al renombrar un archivo o una carpeta", () => {
  const assignments = {
    "Carpeta/Nota.md": "img-1",
    "Carpeta/Sub/Nota2.md": "img-2",
    "Carpeta/Subcarpeta/Nota3.md": "img-3",
    "Otra/Nota.md": "img-4",
  };

  const fileRenamed = remapAssignments(assignments, "Carpeta/Nota.md", "Carpeta/Renombrada.md");
  assert.deepEqual(fileRenamed, {
    "Carpeta/Renombrada.md": "img-1",
    "Carpeta/Sub/Nota2.md": "img-2",
    "Carpeta/Subcarpeta/Nota3.md": "img-3",
    "Otra/Nota.md": "img-4",
  });

  const folderRenamed = remapAssignments(assignments, "Carpeta", "Nueva/Carpeta");
  assert.deepEqual(folderRenamed, {
    "Nueva/Carpeta/Nota.md": "img-1",
    "Nueva/Carpeta/Sub/Nota2.md": "img-2",
    "Nueva/Carpeta/Subcarpeta/Nota3.md": "img-3",
    "Otra/Nota.md": "img-4",
  });
  assert.deepEqual(assignments, {
    "Carpeta/Nota.md": "img-1",
    "Carpeta/Sub/Nota2.md": "img-2",
    "Carpeta/Subcarpeta/Nota3.md": "img-3",
    "Otra/Nota.md": "img-4",
  });
});

test("remapea y elimina tamaños individuales junto con las rutas", () => {
  const sizes = {
    "Carpeta/Nota.md": 20,
    "Carpeta/Sub/Nota2.md": 14,
    "Otra.md": 22,
  };
  assert.deepEqual(remapItemSizes(sizes, "Carpeta", "Nueva/Carpeta"), {
    "Nueva/Carpeta/Nota.md": 20,
    "Nueva/Carpeta/Sub/Nota2.md": 14,
    "Otra.md": 22,
  });
  assert.deepEqual(remapItemSizes(sizes, "Otra.md", "Otra.md"), sizes);
  assert.deepEqual(remapItemSizes(sizes, "/", "Raiz"), sizes);
  assert.deepEqual(removeItemSizesForPath(sizes, "Carpeta"), { "Otra.md": 22 });
  assert.deepEqual(removeItemSizesForPath(sizes, "Otra.md"), {
    "Carpeta/Nota.md": 20,
    "Carpeta/Sub/Nota2.md": 14,
  });
  assert.deepEqual(removeItemSizesForPath(sizes, "/"), sizes);
});

test("no altera asignaciones al renombrar la raíz o la misma ruta", () => {
  const assignments = { "Nota.md": "img-1" };
  assert.deepEqual(remapAssignments(assignments, "/", "Otra"), assignments);
  assert.deepEqual(remapAssignments(assignments, "Nota.md", "Nota.md"), assignments);
});

test("elimina asignaciones de un archivo o de todo un árbol de carpeta", () => {
  const assignments = {
    "Carpeta": "img-1",
    "Carpeta/Nota.md": "img-2",
    "Carpeta/Sub/Nota2.md": "img-3",
    "Carpeta2/Nota3.md": "img-4",
    "Otra.md": "img-5",
  };
  assert.deepEqual(removeAssignmentsForPath(assignments, "Carpeta"), {
    "Carpeta2/Nota3.md": "img-4",
    "Otra.md": "img-5",
  });
  assert.deepEqual(removeAssignmentsForPath(assignments, "Carpeta/Nota.md"), {
    "Carpeta": "img-1",
    "Carpeta/Sub/Nota2.md": "img-3",
    "Carpeta2/Nota3.md": "img-4",
    "Otra.md": "img-5",
  });
  assert.deepEqual(removeAssignmentsForPath(assignments, "/"), assignments);
});

test("cuenta y lista las asignaciones de una imagen", () => {
  const assignments = { "a.md": "img-1", "b.md": "img-2", "carpeta": "img-1" };
  assert.equal(countImageAssignments(assignments, "img-1"), 2);
  assert.deepEqual(getAssignedPaths(assignments, "img-1"), ["a.md", "carpeta"]);
  assert.deepEqual(getAssignedPaths(assignments, "img-9"), []);
});

test("compara mapas de asignaciones", () => {
  assert.equal(assignmentsEqual({}, {}), true);
  assert.equal(assignmentsEqual({ a: "1" }, { a: "1" }), true);
  assert.equal(assignmentsEqual({ a: "1" }, { a: "2" }), false);
  assert.equal(assignmentsEqual({ a: "1" }, { b: "1" }), false);
  assert.equal(assignmentsEqual({ a: "1" }, { a: "1", b: "2" }), false);
});

test("limpia referencias inválidas al iniciar", () => {
  const data: IconsMotionData = {
    schemaVersion: 2,
    logoSize: 16,
    language: "auto",
    library: [
      image({ id: "img-ok", path: "images/img-ok.png" }),
      image({ id: "img-missing-file", path: "images/img-missing-file.png" }),
    ],
    assignments: {
      "Existe.md": "img-ok",
      "No existe.md": "img-ok",
      "Existe 2.md": "img-missing-file",
      "Existe 3.md": "img-ok",
    },
    itemSizes: {
      "Existe.md": 20,
      "No existe.md": 22,
      "Existe 2.md": 19,
      "Existe 3.md": 18,
    },
  };

  const plan = planStartupCleanup(data, {
    pathExists: (path) => path !== "No existe.md",
    imageFileExists: (img) => img.id === "img-ok",
  });

  assert.equal(plan.changed, true);
  assert.equal(plan.removedImages, 1);
  assert.equal(plan.removedAssignments, 2);
  assert.equal(plan.removedItemSizes, 2);
  assert.deepEqual(plan.data.library.map((item) => item.id), ["img-ok"]);
  assert.deepEqual(plan.data.assignments, { "Existe.md": "img-ok", "Existe 3.md": "img-ok" });
  assert.deepEqual(plan.data.itemSizes, { "Existe.md": 20, "Existe 3.md": 18 });
  assert.equal(plan.data.logoSize, 16);

  const cleanPlan = planStartupCleanup(plan.data, {
    pathExists: () => true,
    imageFileExists: () => true,
  });
  assert.equal(cleanPlan.changed, false);
  assert.equal(cleanPlan.removedAssignments, 0);
  assert.equal(cleanPlan.removedImages, 0);
  assert.equal(cleanPlan.removedItemSizes, 0);
  assert.equal(cleanPlan.data, plan.data);
});

test("genera rutas e identificadores estables y seguros", () => {
  assert.equal(makeLibraryPath("img-abc", "png"), "images/img-abc.png");
  assert.equal(makeLibraryPath("img-abc", "jpg"), "images/img-abc.jpg");
  assert.equal(makeLibraryPath("img-abc", "svg"), "images/img-abc.svg");

  const id = buildImageId(1700000000000, "AbC-123_xyz");
  assert.equal(id, "img-loyw3v28-abc123xyz");
  assert.equal(isValidImageId(id), true);

  const emptyRandom = buildImageId(1700000000000, "!!!");
  assert.equal(isValidImageId(emptyRandom), true);
  assert.equal(buildImageId(-5, "").startsWith("img-0-"), true);
});
