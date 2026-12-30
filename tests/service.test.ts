import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultData,
  type LibraryImage,
  type IconsMotionData,
} from "../src/model.ts";
import {
  IconsMotionService,
  type ChangeReason,
  type FilesystemAdapter,
  type ServiceDeps,
} from "../src/service.ts";
import type { ImportImageInput } from "../src/service.ts";

const PLUGIN_DIR = ".obsidian/plugins/iconsmotion";
const IMAGES_DIR = PLUGIN_DIR + "/images";
const encoder = new TextEncoder();

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const JPG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const SVG_BYTES = encoder.encode("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>");

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function bytesToText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

class FakeAdapter implements FilesystemAdapter {
  files = new Map<string, Uint8Array>();
  dirs = new Set<string>();
  failWrite = false;
  failRemove = false;
  failMkdir = false;
  resourcePathCalls = 0;
  removeCalls: string[] = [];

  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }

  async mkdir(path: string): Promise<void> {
    if (this.failMkdir) throw new Error("mkdir failed");
    this.dirs.add(path);
  }

  async writeBinary(path: string, data: ArrayBuffer): Promise<void> {
    if (this.failWrite) throw new Error("write failed");
    this.files.set(path, new Uint8Array(data));
  }

  async remove(path: string): Promise<void> {
    this.removeCalls.push(path);
    if (this.failRemove) throw new Error("remove failed");
    if (!this.files.has(path)) throw new Error("not found");
    this.files.delete(path);
  }

  getResourcePath(path: string): string {
    this.resourcePathCalls += 1;
    return "app://local/" + path;
  }

  put(path: string, bytes: Uint8Array): void {
    this.files.set(path, bytes);
  }

  hasFile(path: string): boolean {
    return this.files.has(path);
  }
}

function makeImage(id: string, format: LibraryImage["format"] = "png"): LibraryImage {
  return { id, name: id + "." + format, path: "images/" + id + "." + format, format };
}

function makeData(partial: Partial<IconsMotionData> = {}): IconsMotionData {
  return { ...createDefaultData(), ...partial };
}

function importInput(
  name: string,
  bytes: Uint8Array,
  type = "image/png",
  read?: () => Promise<ArrayBuffer>,
): ImportImageInput {
  return {
    name,
    type,
    size: bytes.byteLength,
    readBytes: read ?? (() => Promise.resolve(toArrayBuffer(bytes))),
  };
}

function createHarness(options: { initial?: Partial<IconsMotionData>; ids?: string[] } = {}) {
  const adapter = new FakeAdapter();
  const paths = new Set<string>();
  const reasons: ChangeReason[] = [];
  let saveCalls: IconsMotionData[] = [];
  let saved: IconsMotionData | null = null;
  let saveCount = 0;
  let failSave = false;
  const ids = options.ids ? [...options.ids] : [];
  let idIndex = 0;

  const deps: ServiceDeps = {
    adapter,
    configDir: ".obsidian",
    fileExists: (path) => paths.has(path),
    save: async (data) => {
      if (failSave) throw new Error("save failed");
      saveCount += 1;
      const clone = JSON.parse(JSON.stringify(data)) as IconsMotionData;
      saveCalls.push(clone);
      saved = clone;
    },
    onChange: (reason) => reasons.push(reason),
    generateId: options.ids
      ? () => {
          if (idIndex >= ids.length) throw new Error("ids exhausted");
          const id = ids[idIndex];
          idIndex += 1;
          return id;
        }
      : undefined,
  };

  const service = new IconsMotionService(deps, makeData(options.initial));

  return {
    service,
    adapter,
    paths,
    reasons,
    get saved() {
      return saved;
    },
    get saveCount() {
      return saveCount;
    },
    get saveCalls() {
      return saveCalls;
    },
    get failSave() {
      return failSave;
    },
    set failSave(value: boolean) {
      failSave = value;
    },
    resetSaveLog() {
      saveCalls = [];
      saveCount = 0;
    },
    addPath(path: string) {
      paths.add(path);
    },
    addImageFile(id: string, format: LibraryImage["format"] = "png", bytes = PNG_BYTES): LibraryImage {
      const image = makeImage(id, format);
      adapter.put(PLUGIN_DIR + "/" + image.path, bytes);
      return image;
    },
    assertImagesDirCreated() {
      assert.equal(adapter.dirs.has(IMAGES_DIR), true);
    },
  };
}

test("importa una imagen PNG válida a la carpeta oculta y conserva solo el nombre original", async () => {
  const harness = createHarness({ ids: ["img-test-1"] });
  const result = await harness.service.importImage(
    importInput("../../fotos/Mi Logo.PNG", PNG_BYTES, "image/png"),
  );

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.image, {
    id: "img-test-1",
    name: "Mi Logo.PNG",
    path: "images/img-test-1.png",
    format: "png",
  });
  assert.equal(harness.service.getLibrary().length, 1);
  assert.equal(harness.service.getAssignment("Nota.md"), undefined);
  harness.assertImagesDirCreated();

  const writtenPath = IMAGES_DIR + "/img-test-1.png";
  assert.equal(harness.adapter.hasFile(writtenPath), true);
  assert.deepEqual(Array.from(harness.adapter.files.get(writtenPath) ?? []), Array.from(PNG_BYTES));
  assert.equal(harness.saveCount, 1);
  assert.deepEqual(harness.saved?.library, [result.image]);
  assert.deepEqual(harness.reasons, ["library"]);

  const url = harness.service.getImageUrl(result.image);
  assert.equal(url, "app://local/" + PLUGIN_DIR + "/" + result.image.path);
  assert.equal(harness.adapter.resourcePathCalls, 1);
  assert.equal(harness.service.getImageUrl(result.image), url);
  assert.equal(harness.adapter.resourcePathCalls, 1);
});

test("importa JPEG y SVG con la extensión normalizada correcta", async () => {
  const harness = createHarness({ ids: ["img-foto", "img-icono"] });

  const jpg = await harness.service.importImage(importInput("Foto.JPEG", JPG_BYTES, "image/jpeg"));
  assert.equal(jpg.ok, true);
  if (jpg.ok) {
    assert.equal(jpg.image.format, "jpg");
    assert.equal(jpg.image.path, "images/img-foto.jpg");
    assert.equal(jpg.image.name, "Foto.JPEG");
  }

  const svg = await harness.service.importImage(importInput("icono.svg", SVG_BYTES, ""));
  assert.equal(svg.ok, true);
  if (svg.ok) {
    assert.equal(svg.image.format, "svg");
    assert.equal(svg.image.path, "images/img-icono.svg");
  }

  assert.equal(harness.service.getLibrary().length, 2);
  assert.equal(
    bytesToText(harness.adapter.files.get(IMAGES_DIR + "/img-icono.svg") ?? new Uint8Array()),
    bytesToText(SVG_BYTES),
  );
});

test("rechaza formatos no compatibles sin leer ni escribir archivos", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  let readCalled = false;
  const result = await harness.service.importImage({
    name: "virus.exe",
    type: "application/octet-stream",
    size: 100,
    readBytes: () => {
      readCalled = true;
      return Promise.resolve(toArrayBuffer(PNG_BYTES));
    },
  });
  assert.deepEqual(result, { ok: false, error: "format" });
  assert.equal(readCalled, false);
  assert.equal(harness.adapter.files.size, 0);
  assert.equal(harness.saveCount, 0);
  assert.equal(harness.service.getLibrary().length, 0);
});

test("rechaza contenido que no coincide con la extensión declarada", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  const result = await harness.service.importImage(
    importInput("falsa.png", encoder.encode("no es una imagen"), "image/png"),
  );
  assert.deepEqual(result, { ok: false, error: "format" });
  assert.equal(harness.adapter.files.size, 0);
  assert.equal(harness.saveCount, 0);
});

test("rechaza SVG con scripts o HTML sin guardarlo", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  const unsafe = encoder.encode("<svg><script>alert(1)</script></svg>");
  const result = await harness.service.importImage(importInput("malo.svg", unsafe, "image/svg+xml"));
  assert.deepEqual(result, { ok: false, error: "format" });
  assert.equal(harness.adapter.files.size, 0);
  assert.equal(harness.service.getLibrary().length, 0);
});

test("rechaza archivos mayores a 10 MB antes de leerlos", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  let readCalled = false;
  const result = await harness.service.importImage({
    name: "enorme.png",
    type: "image/png",
    size: 10 * 1024 * 1024 + 1,
    readBytes: () => {
      readCalled = true;
      return Promise.resolve(toArrayBuffer(PNG_BYTES));
    },
  });
  assert.deepEqual(result, { ok: false, error: "too-large" });
  assert.equal(readCalled, false);
  assert.equal(harness.adapter.files.size, 0);
  assert.equal(harness.saveCount, 0);
});

test("informa error de almacenamiento si falla la lectura del archivo elegido", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  const result = await harness.service.importImage({
    name: "foto.png",
    type: "image/png",
    size: PNG_BYTES.byteLength,
    readBytes: () => Promise.reject(new Error("lectura fallida")),
  });
  assert.deepEqual(result, { ok: false, error: "storage" });
  assert.equal(harness.adapter.files.size, 0);
  assert.equal(harness.service.getLibrary().length, 0);
  assert.equal(harness.saveCount, 0);
});

test("si falla la escritura no deja archivos ni entradas en la biblioteca", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  harness.adapter.failWrite = true;
  const result = await harness.service.importImage(importInput("foto.png", PNG_BYTES));
  assert.deepEqual(result, { ok: false, error: "storage" });
  assert.equal(harness.adapter.files.size, 0);
  assert.equal(harness.service.getLibrary().length, 0);
  assert.equal(harness.saveCount, 0);
  assert.deepEqual(harness.reasons, []);
});

test("si falla el guardado de datos tras copiar, revierte y elimina el archivo copiado", async () => {
  const harness = createHarness({ ids: ["img-x"] });
  harness.failSave = true;
  const result = await harness.service.importImage(importInput("foto.png", PNG_BYTES));
  assert.deepEqual(result, { ok: false, error: "storage" });
  assert.equal(harness.service.getLibrary().length, 0);
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-x.png"), false);
  assert.deepEqual(harness.reasons, []);
});

test("evita colisiones con archivos huérfanos ya existentes en la carpeta de imágenes", async () => {
  const harness = createHarness({ ids: ["img-existente", "img-nueva"] });
  harness.adapter.put(IMAGES_DIR + "/img-existente.png", new Uint8Array([1, 2, 3]));
  const result = await harness.service.importImage(importInput("foto.png", PNG_BYTES));
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.image.id, "img-nueva");
  assert.deepEqual(Array.from(harness.adapter.files.get(IMAGES_DIR + "/img-existente.png") ?? []), [1, 2, 3]);
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-nueva.png"), true);
});

test("serializa importaciones concurrentes sin perder entradas", async () => {
  const harness = createHarness();
  const [first, second] = await Promise.all([
    harness.service.importImage(importInput("uno.png", PNG_BYTES)),
    harness.service.importImage(importInput("dos.jpg", JPG_BYTES, "image/jpeg")),
  ]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (first.ok && second.ok) assert.notEqual(first.image.id, second.image.id);
  assert.equal(harness.service.getLibrary().length, 2);
  assert.equal(harness.adapter.files.size, 2);
  assert.equal(harness.saveCount, 2);
});

test("asigna una imagen a una nota o carpeta existente y valida los datos", async () => {
  const harness = createHarness({ ids: ["img-a", "img-b"] });
  await harness.service.importImage(importInput("a.png", PNG_BYTES));
  await harness.service.importImage(importInput("b.png", PNG_BYTES));
  harness.addPath("Carpeta");
  harness.addPath("Carpeta/Nota.md");
  harness.resetSaveLog();
  harness.reasons.length = 0;

  const assigned = await harness.service.assign("Carpeta/Nota.md", "img-a");
  assert.deepEqual(assigned, { ok: true });
  assert.equal(harness.service.getAssignment("Carpeta/Nota.md"), "img-a");
  assert.equal(harness.service.getAssignmentCount("img-a"), 1);
  assert.deepEqual(harness.saved?.assignments, { "Carpeta/Nota.md": "img-a" });
  assert.equal(harness.saveCount, 1);
  assert.deepEqual(harness.reasons, ["assign"]);

  assert.deepEqual(await harness.service.assign("Carpeta/NoExiste.md", "img-a"), { ok: false, error: "invalid" });
  assert.deepEqual(await harness.service.assign("/", "img-a"), { ok: false, error: "invalid" });
  assert.deepEqual(await harness.service.assign("Carpeta/Nota.md", "img-inexistente"), { ok: false, error: "not-found" });
  assert.equal(harness.saveCount, 1);

  const same = await harness.service.assign("Carpeta/Nota.md", "img-a");
  assert.deepEqual(same, { ok: true });
  assert.equal(harness.saveCount, 1);
});

test("si falla el guardado al asignar, conserva la asignación anterior intacta", async () => {
  const harness = createHarness({ ids: ["img-a", "img-b"] });
  await harness.service.importImage(importInput("a.png", PNG_BYTES));
  await harness.service.importImage(importInput("b.png", PNG_BYTES));
  harness.addPath("Nota.md");
  harness.resetSaveLog();
  harness.reasons.length = 0;
  await harness.service.assign("Nota.md", "img-a");

  harness.failSave = true;
  const result = await harness.service.assign("Nota.md", "img-b");
  assert.deepEqual(result, { ok: false, error: "storage" });
  assert.equal(harness.service.getAssignment("Nota.md"), "img-a");
  assert.deepEqual(harness.saved?.assignments, { "Nota.md": "img-a" });
  assert.equal(harness.saveCount, 1);
  assert.deepEqual(harness.reasons, ["assign"]);
});

test("quita una asignación y conserva la anterior si falla el guardado", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Nota.md": "img-a" },
    },
  });

  harness.failSave = true;
  const failed = await harness.service.unassign("Nota.md");
  assert.deepEqual(failed, { ok: false, error: "storage" });
  assert.equal(harness.service.getAssignment("Nota.md"), "img-a");

  harness.failSave = false;
  const removed = await harness.service.unassign("Nota.md");
  assert.deepEqual(removed, { ok: true });
  assert.equal(harness.service.getAssignment("Nota.md"), undefined);
  assert.deepEqual(harness.saved?.assignments, {});
  assert.deepEqual(harness.reasons, ["unassign"]);

  harness.resetSaveLog();
  assert.deepEqual(await harness.service.unassign("NoExistente.md"), { ok: true });
  assert.equal(harness.saveCount, 0);
});

test("guarda el tamaño del logo y revierte ante un fallo de guardado", async () => {
  const harness = createHarness();
  assert.equal(harness.service.getLogoSize(), 16);

  const saved = await harness.service.setLogoSize(13);
  assert.deepEqual(saved, { ok: true });
  assert.equal(harness.service.getLogoSize(), 13);
  assert.equal(harness.saved?.logoSize, 13);
  assert.deepEqual(harness.reasons, ["size"]);

  const clamped = await harness.service.setLogoSize(99);
  assert.deepEqual(clamped, { ok: true });
  assert.equal(harness.service.getLogoSize(), 24);
  assert.equal(harness.saved?.logoSize, 24);

  harness.resetSaveLog();
  const same = await harness.service.setLogoSize(24);
  assert.deepEqual(same, { ok: true });
  assert.equal(harness.saveCount, 0);

  const enlarged = await harness.service.setLogoSize(20);
  assert.deepEqual(enlarged, { ok: true });
  assert.equal(harness.service.getLogoSize(), 20);
  assert.equal(harness.saved?.logoSize, 20);

  harness.failSave = true;
  const failed = await harness.service.setLogoSize(12);
  assert.deepEqual(failed, { ok: false, error: "storage" });
  assert.equal(harness.service.getLogoSize(), 20);
});

test("actualiza asignaciones al renombrar archivos y carpetas", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a"), makeImage("img-b"), makeImage("img-c")],
      assignments: {
        "Carpeta/Nota.md": "img-a",
        "Carpeta/Sub/Nota2.md": "img-b",
        "Otra.md": "img-c",
      },
    },
  });

  const folderResult = await harness.service.handleRename("Carpeta", "Nueva");
  assert.deepEqual(folderResult, { changed: true, saveFailed: false });
  assert.deepEqual(harness.service.getData().assignments, {
    "Nueva/Nota.md": "img-a",
    "Nueva/Sub/Nota2.md": "img-b",
    "Otra.md": "img-c",
  });
  assert.deepEqual(harness.reasons, ["rename"]);

  const fileResult = await harness.service.handleRename("Otra.md", "Movida.md");
  assert.deepEqual(fileResult, { changed: true, saveFailed: false });
  assert.deepEqual(harness.service.getData().assignments, {
    "Nueva/Nota.md": "img-a",
    "Nueva/Sub/Nota2.md": "img-b",
    "Movida.md": "img-c",
  });

  harness.resetSaveLog();
  const unrelated = await harness.service.handleRename("Sin/Asignacion.md", "Otra/Cosa.md");
  assert.deepEqual(unrelated, { changed: false, saveFailed: false });
  assert.equal(harness.saveCount, 0);

  const rootRename = await harness.service.handleRename("/", "Raiz");
  assert.deepEqual(rootRename, { changed: false, saveFailed: false });

  harness.failSave = true;
  const failed = await harness.service.handleRename("Movida.md", "Fallida.md");
  assert.deepEqual(failed, { changed: false, saveFailed: true });
  assert.equal(harness.service.getAssignment("Movida.md"), "img-c");
  assert.equal(harness.service.getAssignment("Fallida.md"), undefined);
});

test("retira asignaciones al eliminar un archivo o una carpeta", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a"), makeImage("img-b")],
      assignments: {
        "Carpeta/Nota.md": "img-a",
        "Carpeta/Sub/Nota2.md": "img-b",
        "Otra.md": "img-a",
      },
    },
  });

  const fileResult = await harness.service.handleDelete("Otra.md");
  assert.deepEqual(fileResult, { changed: true, saveFailed: false });
  assert.deepEqual(harness.service.getData().assignments, {
    "Carpeta/Nota.md": "img-a",
    "Carpeta/Sub/Nota2.md": "img-b",
  });

  const folderResult = await harness.service.handleDelete("Carpeta");
  assert.deepEqual(folderResult, { changed: true, saveFailed: false });
  assert.deepEqual(harness.service.getData().assignments, {});
  assert.deepEqual(harness.reasons, ["delete", "delete"]);

  harness.resetSaveLog();
  assert.deepEqual(await harness.service.handleDelete("/"), { changed: false, saveFailed: false });
  assert.equal(harness.saveCount, 0);

  harness.failSave = true;
  const harness2 = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Nota.md": "img-a" },
    },
  });
  harness2.failSave = true;
  const failed = await harness2.service.handleDelete("Nota.md");
  assert.deepEqual(failed, { changed: false, saveFailed: true });
  assert.equal(harness2.service.getAssignment("Nota.md"), "img-a");
});

test("elimina una imagen de la biblioteca junto con sus asignaciones", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a"), makeImage("img-b")],
      assignments: { "Uno.md": "img-a", "Dos.md": "img-a", "Tres.md": "img-b" },
    },
  });
  harness.addImageFile("img-a");
  harness.addImageFile("img-b");

  const result = await harness.service.removeLibraryImage("img-a");
  assert.deepEqual(result, { ok: true, removedAssignments: 2, fileDeleteFailed: false });
  assert.deepEqual(harness.service.getLibrary().map((item) => item.id), ["img-b"]);
  assert.deepEqual(harness.service.getData().assignments, { "Tres.md": "img-b" });
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-a.png"), false);
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-b.png"), true);
  assert.deepEqual(harness.reasons, ["library"]);
  assert.deepEqual(harness.saved?.assignments, { "Tres.md": "img-b" });

  assert.deepEqual(await harness.service.removeLibraryImage("img-no-existe"), {
    ok: false,
    error: "not-found",
  });
});

test("elimina una imagen sin asignaciones y avisa si el archivo no se pudo borrar", async () => {
  const harness = createHarness({
    initial: { library: [makeImage("img-a"), makeImage("img-b")] },
  });
  harness.addImageFile("img-a");
  harness.addImageFile("img-b");

  const first = await harness.service.removeLibraryImage("img-a");
  assert.deepEqual(first, { ok: true, removedAssignments: 0, fileDeleteFailed: false });
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-a.png"), false);

  harness.adapter.failRemove = true;
  const second = await harness.service.removeLibraryImage("img-b");
  assert.deepEqual(second, { ok: true, removedAssignments: 0, fileDeleteFailed: true });
  assert.equal(harness.service.getLibrary().length, 0);
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-b.png"), true);
});

test("si falla el guardado al eliminar una imagen, conserva biblioteca, asignaciones y archivo", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Nota.md": "img-a" },
    },
  });
  harness.addImageFile("img-a");
  harness.failSave = true;

  const result = await harness.service.removeLibraryImage("img-a");
  assert.deepEqual(result, { ok: false, error: "storage" });
  assert.equal(harness.service.getLibrary().length, 1);
  assert.equal(harness.service.getAssignment("Nota.md"), "img-a");
  assert.equal(harness.adapter.hasFile(IMAGES_DIR + "/img-a.png"), true);
  assert.equal(harness.adapter.removeCalls.length, 0);
});

test("valida referencias al iniciar y limpia las inválidas avisando los conteos", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-ok"), makeImage("img-gone")],
      assignments: {
        "Existe.md": "img-ok",
        "NoExiste.md": "img-ok",
        "Existe2.md": "img-gone",
        "Existe3.md": "img-gone",
      },
    },
  });
  harness.addPath("Existe.md");
  harness.addPath("Existe2.md");
  harness.addPath("Existe3.md");
  harness.addImageFile("img-ok");

  const report = await harness.service.validateOnStartup();
  assert.deepEqual(report, { removedAssignments: 3, removedImages: 1, saveFailed: false });
  assert.deepEqual(harness.service.getLibrary().map((item) => item.id), ["img-ok"]);
  assert.deepEqual(harness.service.getData().assignments, { "Existe.md": "img-ok" });
  assert.equal(harness.saveCount, 1);
  assert.deepEqual(harness.reasons, ["cleanup"]);

  harness.resetSaveLog();
  const cleanReport = await harness.service.validateOnStartup();
  assert.deepEqual(cleanReport, { removedAssignments: 0, removedImages: 0, saveFailed: false });
  assert.equal(harness.saveCount, 0);
});

test("no borra datos si falla el guardado durante la validación inicial", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-ok")],
      assignments: { "NoExiste.md": "img-ok" },
    },
  });
  harness.addImageFile("img-ok");
  harness.failSave = true;

  const report = await harness.service.validateOnStartup();
  assert.deepEqual(report, { removedAssignments: 0, removedImages: 0, saveFailed: true });
  assert.equal(harness.service.getAssignment("NoExiste.md"), "img-ok");
  assert.equal(harness.service.getLibrary().length, 1);
  assert.deepEqual(harness.reasons, []);
});

test("trata como inválida la asignación si la comprobación de existencia falla", async () => {
  const adapter = new FakeAdapter();
  const deps: ServiceDeps = {
    adapter,
    configDir: ".obsidian",
    fileExists: () => {
      throw new Error("fallo de bóveda");
    },
    save: async () => undefined,
  };
  const service = new IconsMotionService(deps, {
    ...makeData(),
    library: [makeImage("img-a")],
  });
  const result = await service.assign("Nota.md", "img-a");
  assert.deepEqual(result, { ok: false, error: "invalid" });
  assert.equal(service.getAssignment("Nota.md"), undefined);
});

test("el tamaño predeterminado no cambia los tamaños individuales", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Nota.md": "img-a", "Otra.md": "img-a" },
      itemSizes: { "Otra.md": 22 },
    },
  });
  harness.addPath("Nota.md");
  harness.addPath("Otra.md");
  assert.equal(harness.service.getLogoSize(), 16);
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 16);
  assert.equal(harness.service.getItemLogoSize("Otra.md"), 22);
  assert.equal(harness.service.hasCustomLogoSize("Otra.md"), true);
  assert.equal(harness.service.hasCustomLogoSize("Nota.md"), false);

  const saved = await harness.service.setLogoSize(18);
  assert.deepEqual(saved, { ok: true });
  assert.equal(harness.service.getLogoSize(), 18);
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 18);
  assert.equal(harness.service.getItemLogoSize("Otra.md"), 22);
  assert.deepEqual(harness.saved?.itemSizes, { "Otra.md": 22 });
  assert.deepEqual(harness.reasons, ["size"]);
});

test("cambia el tamaño individual de un icono sin afectar al resto", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Nota.md": "img-a", "Otra.md": "img-a" },
    },
  });
  harness.addPath("Nota.md");
  harness.addPath("Otra.md");

  assert.deepEqual(await harness.service.setItemLogoSize("Nota.md", 22), { ok: true });
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 22);
  assert.equal(harness.service.getItemLogoSize("Otra.md"), 16);
  assert.equal(harness.service.getLogoSize(), 16);
  assert.deepEqual(harness.saved?.itemSizes, { "Nota.md": 22 });
  assert.deepEqual(harness.reasons, ["item-size"]);

  assert.deepEqual(await harness.service.setItemLogoSize("Nota.md", 16), { ok: true });
  assert.equal(harness.service.hasCustomLogoSize("Nota.md"), false);
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 16);
  assert.deepEqual(harness.saved?.itemSizes, {});
  assert.deepEqual(harness.reasons, ["item-size", "item-size"]);

  assert.deepEqual(await harness.service.setItemLogoSize("NoAsignada.md", 20), {
    ok: false,
    error: "invalid",
  });
  assert.deepEqual(await harness.service.setItemLogoSize("/", 20), {
    ok: false,
    error: "invalid",
  });

  harness.failSave = true;
  assert.deepEqual(await harness.service.setItemLogoSize("Nota.md", 21), {
    ok: false,
    error: "storage",
  });
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 16);
  assert.equal(harness.service.hasCustomLogoSize("Nota.md"), false);

  harness.failSave = false;
  assert.deepEqual(await harness.service.setItemLogoSize("Nota.md", 99), { ok: true });
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 24);
  assert.deepEqual(await harness.service.setItemLogoSize("Nota.md", 1), { ok: true });
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 12);
});

test("asigna con tamaño individual y conserva la excepción al cambiar de imagen", async () => {
  const harness = createHarness({
    initial: { library: [makeImage("img-a"), makeImage("img-b")] },
  });
  harness.addPath("Nota.md");

  assert.deepEqual(await harness.service.assign("Nota.md", "img-a", 22), { ok: true });
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 22);
  assert.deepEqual(harness.saved?.assignments, { "Nota.md": "img-a" });
  assert.deepEqual(harness.saved?.itemSizes, { "Nota.md": 22 });

  harness.resetSaveLog();
  assert.deepEqual(await harness.service.assign("Nota.md", "img-a", 22), { ok: true });
  assert.equal(harness.saveCount, 0);

  assert.deepEqual(await harness.service.assign("Nota.md", "img-b"), { ok: true });
  assert.equal(harness.service.getAssignment("Nota.md"), "img-b");
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 22);

  assert.deepEqual(await harness.service.assign("Nota.md", "img-b", 16), { ok: true });
  assert.equal(harness.service.hasCustomLogoSize("Nota.md"), false);
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 16);

  harness.resetSaveLog();
  assert.deepEqual(await harness.service.assign("Nota.md", "img-b", 20), { ok: true });
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 20);
  assert.equal(harness.service.getLogoSize(), 16);
  assert.equal(harness.saveCount, 1);
  assert.deepEqual(harness.saved?.assignments, { "Nota.md": "img-b" });

  harness.failSave = true;
  assert.deepEqual(await harness.service.assign("Nota.md", "img-a", 14), {
    ok: false,
    error: "storage",
  });
  assert.equal(harness.service.getAssignment("Nota.md"), "img-b");
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 20);
});

test("aplica un mismo tamaño a todos los iconos y lo guarda como predeterminado", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Nota.md": "img-a", "Otra.md": "img-a" },
      itemSizes: { "Otra.md": 22 },
      logoSize: 16,
    },
  });
  harness.addPath("Nota.md");
  harness.addPath("Otra.md");

  assert.deepEqual(await harness.service.applyLogoSizeToAllIcons(20), { ok: true });
  assert.equal(harness.service.getLogoSize(), 20);
  assert.equal(harness.service.getItemLogoSize("Nota.md"), 20);
  assert.equal(harness.service.getItemLogoSize("Otra.md"), 20);
  assert.equal(harness.service.hasCustomLogoSize("Otra.md"), false);
  assert.deepEqual(harness.saved?.itemSizes, {});
  assert.equal(harness.saved?.logoSize, 20);
  assert.deepEqual(harness.reasons, ["apply-all"]);

  harness.resetSaveLog();
  assert.deepEqual(await harness.service.applyLogoSizeToAllIcons(20), { ok: true });
  assert.equal(harness.saveCount, 0);

  harness.failSave = true;
  assert.deepEqual(await harness.service.applyLogoSizeToAllIcons(12), {
    ok: false,
    error: "storage",
  });
  assert.equal(harness.service.getLogoSize(), 20);
  assert.deepEqual(harness.service.getData().itemSizes, {});
});

test("conserva y limpia tamaños individuales al renombrar, borrar, desasignar y eliminar imagen", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-a")],
      assignments: { "Carpeta/Nota.md": "img-a", "Otra/Nota.md": "img-a", "Suelta.md": "img-a" },
      itemSizes: { "Carpeta/Nota.md": 22, "Otra/Nota.md": 20, "Suelta.md": 19 },
    },
  });

  await harness.service.handleRename("Carpeta", "Nueva");
  assert.equal(harness.service.getItemLogoSize("Nueva/Nota.md"), 22);
  assert.equal(harness.service.hasCustomLogoSize("Nueva/Nota.md"), true);
  assert.equal(harness.service.hasCustomLogoSize("Carpeta/Nota.md"), false);

  await harness.service.handleDelete("Nueva");
  assert.equal(harness.service.getAssignment("Nueva/Nota.md"), undefined);
  assert.equal(harness.service.hasCustomLogoSize("Nueva/Nota.md"), false);
  assert.equal(harness.service.getItemLogoSize("Otra/Nota.md"), 20);

  await harness.service.unassign("Suelta.md");
  assert.equal(harness.service.hasCustomLogoSize("Suelta.md"), false);
  assert.deepEqual(harness.service.getData().itemSizes, { "Otra/Nota.md": 20 });

  await harness.service.removeLibraryImage("img-a");
  assert.equal(harness.service.hasCustomLogoSize("Otra/Nota.md"), false);
  assert.deepEqual(harness.service.getData().itemSizes, {});
});

test("la validación inicial limpia tamaños individuales huérfanos", async () => {
  const harness = createHarness({
    initial: {
      library: [makeImage("img-ok")],
      assignments: { "Existe.md": "img-ok", "NoExiste.md": "img-ok" },
      itemSizes: { "Existe.md": 20, "NoExiste.md": 22 },
    },
  });
  harness.addPath("Existe.md");
  harness.addImageFile("img-ok");

  const report = await harness.service.validateOnStartup();
  assert.deepEqual(report, { removedAssignments: 1, removedImages: 0, saveFailed: false });
  assert.deepEqual(harness.service.getData().itemSizes, { "Existe.md": 20 });
});

test("guarda y valida el ajuste de idioma", async () => {
  const harness = createHarness();
  assert.equal(harness.service.getLanguageSetting(), "auto");

  assert.deepEqual(await harness.service.setLanguage("en"), { ok: true });
  assert.equal(harness.service.getLanguageSetting(), "en");
  assert.equal(harness.saved?.language, "en");
  assert.deepEqual(harness.reasons, ["language"]);

  harness.resetSaveLog();
  assert.deepEqual(await harness.service.setLanguage("en"), { ok: true });
  assert.equal(harness.saveCount, 0);

  assert.deepEqual(await harness.service.setLanguage("es"), { ok: true });
  assert.equal(harness.service.getLanguageSetting(), "es");

  harness.failSave = true;
  assert.deepEqual(await harness.service.setLanguage("en"), { ok: false, error: "storage" });
  assert.equal(harness.service.getLanguageSetting(), "es");
});

