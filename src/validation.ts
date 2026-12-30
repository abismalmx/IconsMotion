import {
  formatFromExtension,
  formatFromMime,
  getFileExtension,
  isImageFormat,
  MAX_IMAGE_BYTES,
  type ImageFormat,
} from "./model.ts";

export type ImageMetaError =
  | "unsupported-extension"
  | "unsupported-type"
  | "too-large"
  | "empty"
  | "type-mismatch";

export type ImageContentError = "empty" | "too-large" | "invalid-content";

export type MetaValidationResult =
  | { ok: true; format: ImageFormat; extension: string }
  | { ok: false; error: ImageMetaError };

export interface ImageMetaInput {
  name: string;
  type?: string;
  size: number;
}

export const ACCEPT_ATTRIBUTE =
  "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.svg";

const KNOWN_MIME_FORMATS: ReadonlySet<string> = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const UNKNOWN_MIME_TYPES: ReadonlySet<string> = new Set([
  "",
  "application/octet-stream",
  "binary/octet-stream",
]);

export function isAllowedImageExtension(extension: string): boolean {
  return formatFromExtension(extension) !== null;
}

function normalizeMime(type: string | undefined): string {
  if (typeof type !== "string") return "";
  return type.split(";")[0].trim().toLowerCase();
}

export function validateImageMeta(input: ImageMetaInput): MetaValidationResult {
  const extension = getFileExtension(input.name);
  const format = extension ? formatFromExtension(extension) : null;
  if (!extension || !format) return { ok: false, error: "unsupported-extension" };

  if (!Number.isFinite(input.size) || input.size < 0) return { ok: false, error: "empty" };
  if (input.size === 0) return { ok: false, error: "empty" };
  if (input.size > MAX_IMAGE_BYTES) return { ok: false, error: "too-large" };

  const mime = normalizeMime(input.type);
  if (mime && !UNKNOWN_MIME_TYPES.has(mime)) {
    if (!KNOWN_MIME_FORMATS.has(mime)) return { ok: false, error: "unsupported-type" };
    const mimeFormat = formatFromMime(mime);
    if (!mimeFormat || mimeFormat !== format) return { ok: false, error: "type-mismatch" };
  }

  return { ok: true, format, extension };
}

function hasPrefix(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.byteLength < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

function ascii(bytes: Uint8Array): string {
  let result = "";
  for (let i = 0; i < bytes.byteLength; i += 1) result += String.fromCharCode(bytes[i]);
  return result;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

const BLOCKED_SVG_PATTERNS: RegExp[] = [
  /<script\b/i,
  /<foreignObject\b/i,
  /<(?:iframe|object|embed|html|body|meta|link|base|form)\b/i,
  /\son[a-z]+\s*=/i,
  /javascript\s*:/i,
  /<!ENTITY\b/i,
  /@import\b/i,
  /(?:href|xlink:href|src)\s*=\s*["']\s*(?:https?:)?\/\//i,
  /url\(\s*["']?\s*(?:https?:)?\/\//i,
  /\bdata\s*:\s*text\/html/i,
];

interface RootTag {
  name: string;
  selfClosing: boolean;
}

function findRootTag(text: string): RootTag | null {
  let index = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const skipWhitespace = () => {
    while (index < text.length && /\s/.test(text[index])) index += 1;
  };
  skipWhitespace();

  while (index < text.length && text[index] === "<") {
    if (text.startsWith("<?", index)) {
      const end = text.indexOf("?>", index + 2);
      if (end === -1) return null;
      index = end + 2;
    } else if (text.startsWith("<!--", index)) {
      const end = text.indexOf("-->", index + 4);
      if (end === -1) return null;
      index = end + 3;
    } else if (text.slice(index, index + 9).toUpperCase() === "<!DOCTYPE") {
      let cursor = index + 9;
      let bracketDepth = 0;
      let quote: string | null = null;
      for (; cursor < text.length; cursor += 1) {
        const char = text[cursor];
        if (quote) {
          if (char === quote) quote = null;
        } else if (char === '"' || char === "'") {
          quote = char;
        } else if (char === "[") {
          bracketDepth += 1;
        } else if (char === "]") {
          bracketDepth = Math.max(0, bracketDepth - 1);
        } else if (char === ">" && bracketDepth === 0) {
          break;
        }
      }
      if (cursor >= text.length) return null;
      index = cursor + 1;
    } else {
      break;
    }
    skipWhitespace();
  }

  if (index >= text.length || text[index] !== "<") return null;
  const nameMatch = /^<([A-Za-z_][\w:.-]*)(?=[\s/>])/.exec(text.slice(index));
  if (!nameMatch) return null;
  const name = nameMatch[1];
  let cursor = index + nameMatch[0].length;
  let quote: string | null = null;

  for (; cursor < text.length; cursor += 1) {
    const char = text[cursor];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === ">") {
      break;
    }
  }
  if (cursor >= text.length) return null;

  const selfClosing = /\/\s*$/.test(text.slice(index, cursor));
  return { name, selfClosing };
}

export function validateSvgText(text: string): boolean {
  const root = findRootTag(text);
  if (!root || root.name !== "svg") return false;
  if (!root.selfClosing && !/<\/svg\s*>/i.test(text)) return false;

  const withoutComments = text.replace(/<!--[\s\S]*?-->/g, "");
  for (const pattern of BLOCKED_SVG_PATTERNS) {
    if (pattern.test(withoutComments)) return false;
  }
  return true;
}

function validateSvgBytes(bytes: Uint8Array): boolean {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return false;
  }
  return validateSvgText(text);
}

export function validateImageContent(
  format: ImageFormat,
  rawBytes: ArrayBuffer | Uint8Array,
): ImageContentError | null {
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
  if (bytes.byteLength === 0) return "empty";
  if (bytes.byteLength > MAX_IMAGE_BYTES) return "too-large";
  if (!isImageFormat(format)) return "invalid-content";

  switch (format) {
    case "png":
      return hasPrefix(bytes, PNG_SIGNATURE) ? null : "invalid-content";
    case "jpg":
      return hasPrefix(bytes, JPEG_SIGNATURE) ? null : "invalid-content";
    case "gif": {
      const signature = ascii(bytes.subarray(0, 6));
      return signature === "GIF87a" || signature === "GIF89a" ? null : "invalid-content";
    }
    case "webp": {
      const riff = ascii(bytes.subarray(0, 4));
      const webp = ascii(bytes.subarray(8, 12));
      return riff === "RIFF" && webp === "WEBP" ? null : "invalid-content";
    }
    case "svg":
      return validateSvgBytes(bytes) ? null : "invalid-content";
    default:
      return "invalid-content";
  }
}
