import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ACCEPT_ATTRIBUTE,
  validateImageContent,
  validateImageMeta,
  validateSvgText,
} from "../src/validation.ts";

const encoder = new TextEncoder();

function bytesFromText(text: string): Uint8Array {
  return encoder.encode(text);
}

function bytesFromNumbers(values: number[]): Uint8Array {
  return new Uint8Array(values);
}

test("valida metadatos correctos para PNG y JPG con mayúsculas", () => {
  const png = validateImageMeta({ name: "logo.png", type: "image/png", size: 1024 });
  assert.deepEqual(png, { ok: true, format: "png", extension: "png" });

  const jpg = validateImageMeta({ name: "FOTO.JPEG", type: "image/jpeg", size: 10 });
  assert.deepEqual(jpg, { ok: true, format: "jpg", extension: "jpeg" });

  const noMime = validateImageMeta({ name: "imagen.webp", type: "", size: 10 });
  assert.deepEqual(noMime, { ok: true, format: "webp", extension: "webp" });

  const octet = validateImageMeta({ name: "imagen.gif", type: "application/octet-stream", size: 10 });
  assert.deepEqual(octet, { ok: true, format: "gif", extension: "gif" });
});

test("rechaza extensiones no admitidas o nombres sin extensión válida", () => {
  for (const name of ["foto.bmp", "nota.txt", "sin-extension", ".png", "video.mp4"]) {
    const result = validateImageMeta({ name, type: "", size: 100 });
    assert.equal(result.ok, false, name);
    if (!result.ok) assert.equal(result.error, "unsupported-extension");
  }
});

test("rechaza tipos MIME no compatibles y discrepancias entre extensión y tipo", () => {
  const html = validateImageMeta({ name: "nota.png", type: "text/html", size: 100 });
  assert.equal(html.ok, false);
  if (!html.ok) assert.equal(html.error, "unsupported-type");

  const pdf = validateImageMeta({ name: "doc.pdf", type: "application/pdf", size: 100 });
  assert.equal(pdf.ok, false);
  if (!pdf.ok) assert.equal(pdf.error, "unsupported-extension");

  const mismatch = validateImageMeta({ name: "foto.png", type: "image/jpeg", size: 100 });
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.error, "type-mismatch");

  const svgMismatch = validateImageMeta({ name: "icono.svg", type: "image/png", size: 100 });
  assert.equal(svgMismatch.ok, false);
  if (!svgMismatch.ok) assert.equal(svgMismatch.error, "type-mismatch");
});

test("rechaza archivos vacíos y mayores al límite de 10 MB", () => {
  const empty = validateImageMeta({ name: "vacio.png", type: "image/png", size: 0 });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, "empty");

  const tooBig = validateImageMeta({ name: "grande.png", type: "image/png", size: 10 * 1024 * 1024 + 1 });
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.error, "too-large");

  const atLimit = validateImageMeta({ name: "limite.png", type: "image/png", size: 10 * 1024 * 1024 });
  assert.equal(atLimit.ok, true);
});

test("el atributo accept incluye los formatos admitidos", () => {
  for (const expected of ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"]) {
    assert.ok(ACCEPT_ATTRIBUTE.split(",").includes(expected), expected);
  }
});

test("valida firmas binarias de PNG, JPG, GIF y WebP", () => {
  assert.equal(validateImageContent("png", bytesFromNumbers([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), null);
  assert.equal(validateImageContent("png", bytesFromNumbers([0x89, 0x50, 0x00, 0x00])), "invalid-content");

  assert.equal(validateImageContent("jpg", bytesFromNumbers([0xff, 0xd8, 0xff, 0xe0])), null);
  assert.equal(validateImageContent("jpg", bytesFromNumbers([0x00, 0xd8, 0xff])), "invalid-content");

  assert.equal(validateImageContent("gif", bytesFromText("GIF89a...")), null);
  assert.equal(validateImageContent("gif", bytesFromText("GIF87a...")), null);
  assert.equal(validateImageContent("gif", bytesFromText("GIF90a...")), "invalid-content");

  assert.equal(validateImageContent("webp", bytesFromText("RIFF1234WEBPdata")), null);
  assert.equal(validateImageContent("webp", bytesFromText("RIFF1234WAVEdata")), "invalid-content");
});

test("rechaza contenido vacío o mayor al límite", () => {
  assert.equal(validateImageContent("png", new Uint8Array(0)), "empty");
  const large = new Uint8Array(10 * 1024 * 1024 + 1);
  large.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(validateImageContent("png", large), "too-large");
});

test("acepta SVG válidos con prólogo, comentarios y DOCTYPE sin entidades", () => {
  assert.equal(validateSvgText("<svg></svg>"), true);
  assert.equal(validateSvgText("<svg/>"), true);
  assert.equal(validateSvgText(`<?xml version="1.0" encoding="UTF-8"?>
<!-- comentario -->
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`), true);
  assert.equal(validateSvgText("<!-- <script>alert(1)</script> --><svg></svg>"), false);
});

test("rechaza SVG con contenido activo, HTML o referencias externas", () => {
  const blockedCases = [
    "<html><svg></svg></html>",
    "<svg><script>alert(1)</script></svg>",
    "<svg onload=\"alert(1)\"></svg>",
    "<svg><foreignObject><body>hola</body></foreignObject></svg>",
    "<svg><a href=\"javascript:alert(1)\"><rect/></a></svg>",
    "<!DOCTYPE svg [<!ENTITY xxe SYSTEM \"file:///etc/passwd\">]><svg></svg>",
    "<svg><image href=\"https://ejemplo.com/foto.png\"/></svg>",
    "<svg><style>@import url(https://ejemplo.com/x.css);</style></svg>",
    "<svg><rect style=\"fill:url(https://ejemplo.com/x.svg#a)\"/></svg>",
    "<svg><image href=\"data:text/html,<script>alert(1)</script>\"/></svg>",
    "<svg><rect/></svg><script>alert(1)</script>",
    "<svg><rect/>",
  ];
  for (const svg of blockedCases) {
    assert.equal(validateSvgText(svg), false, svg);
  }
  assert.equal(validateImageContent("svg", bytesFromText("<svg><script>x</script></svg>")), "invalid-content");
});

test("rechaza SVG con bytes que no son UTF-8", () => {
  const invalid = new Uint8Array([0xff, 0xfe, 0x00, 0x41]);
  assert.equal(validateImageContent("svg", invalid), "invalid-content");
});

test("acepta SVG UTF-8 con BOM y espacios iniciales", () => {
  const svg = "\uFEFF  \n <svg xmlns=\"http://www.w3.org/2000/svg\"></svg>";
  assert.equal(validateImageContent("svg", bytesFromText(svg)), null);
});
