import type { ImageFormat } from "./model.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function ascii(bytes: Uint8Array, start = 0, end = bytes.length): string {
  let value = "";
  for (let index = start; index < end; index += 1) value += String.fromCharCode(bytes[index]);
  return value;
}

function concat(parts: Uint8Array[], length: number): Uint8Array {
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.byteLength;
  }
  return output;
}

function minimalExifTiff(tiff: Uint8Array): Uint8Array | null {
  if (tiff.length < 8) return null;
  const littleEndian = tiff[0] === 0x49 && tiff[1] === 0x49;
  const bigEndian = tiff[0] === 0x4d && tiff[1] === 0x4d;
  if (!littleEndian && !bigEndian) return null;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  if (view.getUint16(2, littleEndian) !== 42) return null;
  const ifdOffset = view.getUint32(4, littleEndian);
  if (ifdOffset + 2 > tiff.length) return null;
  const count = view.getUint16(ifdOffset, littleEndian);
  for (let index = 0; index < count; index += 1) {
    const entry = ifdOffset + 2 + index * 12;
    if (entry + 12 > tiff.length) return null;
    if (view.getUint16(entry, littleEndian) !== 0x0112) continue;
    if (view.getUint16(entry + 2, littleEndian) !== 3 || view.getUint32(entry + 4, littleEndian) !== 1) {
      return null;
    }
    const orientation = view.getUint16(entry + 8, littleEndian);
    if (orientation < 1 || orientation > 8) return null;

    const output = new Uint8Array(26);
    output[0] = littleEndian ? 0x49 : 0x4d;
    output[1] = output[0];
    const result = new DataView(output.buffer);
    result.setUint16(2, 42, littleEndian);
    result.setUint32(4, 8, littleEndian);
    result.setUint16(8, 1, littleEndian);
    result.setUint16(10, 0x0112, littleEndian);
    result.setUint16(12, 3, littleEndian);
    result.setUint32(14, 1, littleEndian);
    result.setUint16(18, orientation, littleEndian);
    result.setUint32(22, 0, littleEndian);
    return output;
  }
  return null;
}

function exifTiff(payload: Uint8Array): Uint8Array | null {
  if (ascii(payload, 0, Math.min(payload.length, 6)) === "Exif\0\0") {
    return payload.subarray(6);
  }
  return payload;
}

function minimalExifPayload(payload: Uint8Array): Uint8Array | null {
  const tiff = exifTiff(payload);
  if (!tiff) return null;
  const minimal = minimalExifTiff(tiff);
  if (!minimal) return null;
  const output = new Uint8Array(6 + minimal.length);
  output.set(encoder.encode("Exif\0\0"));
  output.set(minimal, 6);
  return output;
}

function cleanJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let outputLength = 2;
  let offset = 2;
  let inScan = false;
  let orientationWritten = false;

  while (offset < bytes.length) {
    if (inScan) {
      let markerOffset = offset;
      while (markerOffset < bytes.length) {
        if (bytes[markerOffset] !== 0xff) {
          markerOffset += 1;
          continue;
        }
        let codeOffset = markerOffset + 1;
        while (codeOffset < bytes.length && bytes[codeOffset] === 0xff) codeOffset += 1;
        if (codeOffset >= bytes.length) return bytes;
        const code = bytes[codeOffset];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) {
          markerOffset = codeOffset + 1;
          continue;
        }
        break;
      }
      if (markerOffset >= bytes.length) {
        parts.push(bytes.subarray(offset));
        outputLength += bytes.length - offset;
        break;
      }
      parts.push(bytes.subarray(offset, markerOffset));
      outputLength += markerOffset - offset;
      offset = markerOffset;
      inScan = false;
    }

    const markerStart = offset;
    if (bytes[offset] !== 0xff) return bytes;
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) return bytes;
    const marker = bytes[offset];
    offset += 1;

    if (marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(bytes.subarray(markerStart, offset));
      outputLength += offset - markerStart;
      if (marker === 0xd9) break;
      continue;
    }

    if (offset + 2 > bytes.length) return bytes;
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return bytes;
    const segmentEnd = offset + segmentLength;
    const appMarker = marker >= 0xe0 && marker <= 0xef;
    let keep = !appMarker && marker !== 0xfe;
    let replacement: Uint8Array | null = null;
    if (marker === 0xe0 || marker === 0xee) keep = true;
    if (marker === 0xe2) keep = ascii(bytes, offset + 2, Math.min(segmentEnd, offset + 14)) === "ICC_PROFILE\0";
    if (marker === 0xe1 && !orientationWritten) {
      const payload = bytes.subarray(offset + 2, segmentEnd);
      if (ascii(payload, 0, 6) === "Exif\0\0") {
        const minimal = minimalExifPayload(payload);
        orientationWritten = true;
        if (minimal) {
          replacement = new Uint8Array(4 + minimal.length);
          replacement.set([0xff, 0xe1, ((minimal.length + 2) >>> 8) & 0xff, (minimal.length + 2) & 0xff]);
          replacement.set(minimal, 4);
        }
      }
    }
    if (keep) {
      parts.push(bytes.subarray(markerStart, segmentEnd));
      outputLength += segmentEnd - markerStart;
    } else if (replacement) {
      parts.push(replacement);
      outputLength += replacement.length;
    }
    offset = segmentEnd;
    if (marker === 0xda) inScan = true;
  }

  return outputLength === bytes.length ? bytes : concat(parts, outputLength);
}

const PNG_RENDERING_CHUNKS = new Set([
  "IHDR", "PLTE", "IDAT", "IEND", "tRNS", "cHRM", "gAMA", "iCCP", "sBIT", "sRGB",
  "bKGD", "hIST", "pHYs", "acTL", "fcTL", "fdAT", "cICP", "mDCv", "cLLi",
]);

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length, false);
  chunk.set(encoder.encode(type), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)), false);
  return chunk;
}

function cleanPng(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 8 || ascii(bytes, 0, 8) !== "\x89PNG\r\n\x1a\n") return bytes;
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let outputLength = 8;
  let offset = 8;
  let ended = false;
  let changed = false;

  while (offset + 12 <= bytes.length) {
    const length = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, false);
    const end = offset + 12 + length;
    if (end > bytes.length) return bytes;
    const type = ascii(bytes, offset + 4, offset + 8);
    if (type === "eXIf") {
      changed = true;
      const minimal = minimalExifTiff(bytes.subarray(offset + 8, offset + 8 + length));
      if (minimal) {
        const orientationOnly = makePngChunk("eXIf", minimal);
        parts.push(orientationOnly);
        outputLength += orientationOnly.length;
      }
    } else if (PNG_RENDERING_CHUNKS.has(type) || /^[A-Z]/.test(type)) {
      parts.push(bytes.subarray(offset, end));
      outputLength += end - offset;
    } else {
      changed = true;
    }
    offset = end;
    if (type === "IEND") {
      ended = true;
      break;
    }
  }

  if (!ended) return bytes;
  if (offset < bytes.length) changed = true;
  return !changed ? bytes : concat(parts, outputLength);
}

function writeUint32LE(bytes: Uint8Array, offset: number, value: number): void {
  new DataView(bytes.buffer, bytes.byteOffset + offset, 4).setUint32(0, value, true);
}

function cleanWebp(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 12 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 12) !== "WEBP") {
    return bytes;
  }
  const declaredEnd = new DataView(bytes.buffer, bytes.byteOffset + 4, 4).getUint32(0, true) + 8;
  if (declaredEnd < 12 || declaredEnd > bytes.length) return bytes;

  const parts: Uint8Array[] = [bytes.subarray(0, 12)];
  let bodyLength = 4;
  let offset = 12;
  let changed = false;
  let hasOrientation = false;
  while (offset + 8 <= declaredEnd) {
    const size = new DataView(bytes.buffer, bytes.byteOffset + offset + 4, 4).getUint32(0, true);
    const end = offset + 8 + size + (size & 1);
    if (end > declaredEnd) return bytes;
    const type = ascii(bytes, offset, offset + 4);
    if (type === "EXIF") {
      changed = true;
      const minimal = minimalExifPayload(bytes.subarray(offset + 8, offset + 8 + size));
      if (minimal) {
        hasOrientation = true;
        const chunk = new Uint8Array(8 + minimal.length + (minimal.length & 1));
        chunk.set(encoder.encode("EXIF"));
        writeUint32LE(chunk, 4, minimal.length);
        chunk.set(minimal, 8);
        parts.push(chunk);
        bodyLength += chunk.length;
      }
    } else if (type === "XMP ") {
      changed = true;
    } else {
      const chunk = bytes.slice(offset, end);
      if (type === "VP8X" && size >= 10) {
        chunk[8] &= ~0x04;
        if (!hasOrientation) chunk[8] &= ~0x08;
      }
      parts.push(chunk);
      bodyLength += chunk.byteLength;
    }
    offset = end;
  }
  if (offset !== declaredEnd) return bytes;
  if (!changed) return bytes;
  for (let index = 1; index < parts.length; index += 1) {
    const chunk = parts[index];
    if (ascii(chunk, 0, 4) === "VP8X" && chunk.length >= 18 && hasOrientation) chunk[8] |= 0x08;
  }
  const output = concat(parts, 12 + bodyLength);
  writeUint32LE(output, 4, output.length - 8);
  return output;
}

function readGifSubBlocks(bytes: Uint8Array, start: number): number | null {
  let offset = start;
  while (offset < bytes.length) {
    const size = bytes[offset];
    offset += 1;
    if (size === 0) return offset;
    offset += size;
    if (offset > bytes.length) return null;
  }
  return null;
}

function cleanGif(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 13 || !["GIF87a", "GIF89a"].includes(ascii(bytes, 0, 6))) return bytes;
  const packed = bytes[10];
  let offset = 13 + ((packed & 0x80) ? 3 * (1 << ((packed & 0x07) + 1)) : 0);
  if (offset > bytes.length) return bytes;
  const parts: Uint8Array[] = [bytes.subarray(0, offset)];
  let outputLength = offset;
  let ended = false;

  while (offset < bytes.length) {
    const blockStart = offset;
    const introducer = bytes[offset];
    offset += 1;
    if (introducer === 0x3b) {
      parts.push(bytes.subarray(blockStart, offset));
      outputLength += offset - blockStart;
      ended = true;
      break;
    }
    if (introducer === 0x21) {
      if (offset >= bytes.length) return bytes;
      const label = bytes[offset];
      offset += 1;
      let remove = label === 0xfe;
      if (label === 0xff) {
        if (offset >= bytes.length) return bytes;
        const appSize = bytes[offset];
        if (appSize !== 11 || offset + 1 + appSize > bytes.length) return bytes;
        const app = ascii(bytes, offset + 1, offset + 1 + appSize);
        remove = /^(?:XMP|EXIF|Exif|Adobe XMP)/i.test(app);
        offset += 1 + appSize;
      } else if (label === 0x01) {
        if (offset + 12 > bytes.length) return bytes;
        offset += 12;
      }
      const end = readGifSubBlocks(bytes, offset);
      if (end === null) return bytes;
      offset = end;
      if (!remove) {
        parts.push(bytes.subarray(blockStart, offset));
        outputLength += offset - blockStart;
      }
      continue;
    }
    if (introducer === 0x2c) {
      if (offset + 9 > bytes.length) return bytes;
      const imagePacked = bytes[offset + 8];
      offset += 9;
      if (imagePacked & 0x80) offset += 3 * (1 << ((imagePacked & 0x07) + 1));
      if (offset >= bytes.length) return bytes;
      offset += 1;
      const end = readGifSubBlocks(bytes, offset);
      if (end === null) return bytes;
      offset = end;
      parts.push(bytes.subarray(blockStart, offset));
      outputLength += offset - blockStart;
      continue;
    }
    return bytes;
  }

  if (!ended) return bytes;
  return outputLength === bytes.length ? bytes : concat(parts, outputLength);
}

const SVG_METADATA_NAMESPACES = new Set([
  "http://www.inkscape.org/namespaces/inkscape",
  "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd",
  "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  "http://purl.org/dc/elements/1.1/",
  "http://ns.adobe.com/xap/1.0/",
  "http://creativecommons.org/ns#",
]);

const SVG_METADATA_ATTRIBUTES = new Set([
  "author", "creator", "created", "modified", "date", "generator", "source", "rights",
  "license", "description", "subject", "keywords", "docname", "documentname",
  "export-filename", "export-xdpi", "export-ydpi",
]);

function cleanSvgFallback(text: string): string {
  const commentFree: string[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const start = text.indexOf("<!--", cursor);
    if (start === -1) {
      commentFree.push(text.slice(cursor));
      break;
    }
    const end = text.indexOf("-->", start + 4);
    if (end === -1) return text;
    commentFree.push(text.slice(cursor, start));
    cursor = end + 3;
  }
  let clean = commentFree.join("");
  for (const name of ["metadata", "title", "desc"]) {
    clean = clean.replace(new RegExp(`<${name}\\b[^>]*\\/>`, "gi"), "");
    clean = clean.replace(new RegExp(`<${name}\\b[^>]*>[\\s\\S]*?<\\/${name}\\s*>`, "gi"), "");
  }
  clean = clean.replace(/\s+(?:inkscape|sodipodi|rdf|dc|xmp|cc):[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
  clean = clean.replace(/\s+(?:author|creator|created|modified|date|generator|source|rights|license|description|subject|keywords|docname|documentname|export-filename|export-xdpi|export-ydpi)\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
  return clean;
}

function cleanSvg(bytes: Uint8Array): Uint8Array {
  let text: string;
  try {
    text = decoder.decode(bytes);
  } catch {
    return bytes;
  }

  if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    const clean = cleanSvgFallback(text);
    return clean === text ? bytes : encoder.encode(clean);
  }

  try {
    const document = new DOMParser().parseFromString(text, "image/svg+xml");
    if (document.querySelector("parsererror")) return bytes;
    const root = document.documentElement;
    const elements = [root, ...Array.from(root.querySelectorAll("*"))];
    for (const element of elements) {
      if (["metadata", "title", "desc", "namedview"].includes(element.localName.toLowerCase())) {
        element.parentNode?.removeChild(element);
        continue;
      }
      for (const attribute of Array.from(element.attributes)) {
        const namespace = attribute.namespaceURI ?? "";
        if (
          SVG_METADATA_NAMESPACES.has(namespace) ||
          SVG_METADATA_ATTRIBUTES.has(attribute.localName.toLowerCase())
        ) {
          element.removeAttributeNode(attribute);
        }
      }
    }
    for (let node = document.firstChild; node;) {
      const next = node.nextSibling;
      if (node.nodeType === 8 || node.nodeType === 10 || node.nodeType === 7) {
        document.removeChild(node);
      }
      node = next;
    }
    const clean = new XMLSerializer().serializeToString(document);
    return clean === text ? bytes : encoder.encode(clean);
  } catch {
    return bytes;
  }
}

/** Removes common descriptive metadata without decoding or recompressing image pixels. */
export function stripImageMetadata(format: ImageFormat, input: ArrayBuffer | Uint8Array): Uint8Array {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  switch (format) {
    case "jpg": return cleanJpeg(bytes);
    case "png": return cleanPng(bytes);
    case "webp": return cleanWebp(bytes);
    case "gif": return cleanGif(bytes);
    case "svg": return cleanSvg(bytes);
  }
}
