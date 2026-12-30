# IconsMotion developer guide

## Project layout

The project root is the active source tree. `github/` is the self-contained publication copy generated for review; changes should normally be made in the active root and copied into that folder when the release set is refreshed.

| Path | Purpose |
| --- | --- |
| `src/main.ts` | Obsidian plugin lifecycle, settings registration, vault event hooks, context-menu actions, and routing between UI and service. |
| `src/service.ts` | Serialized library/data operations, image writes/deletes, URL cache, assignment changes, and startup cleanup. |
| `src/model.ts` | Data types, defaults, schema version 2, sanitization, path remapping, and cleanup planning. |
| `src/validation.ts` | Image metadata, size, binary signature, and SVG checks. |
| `src/metadata.ts` | Lossless format-aware removal of common descriptive image metadata while preserving animation and appearance-critical data. |
| `src/explorer.ts` | Adds and removes decorative images in File explorer rows and manages observers/cache. |
| `src/modals.ts`, `src/settings.ts` | Assignment dialog and settings/library UI. |
| `src/texts.ts` | English and Spanish interface strings. |
| `src/targets.ts`, `src/file-picker.ts` | Supported vault targets and native browser file picker. |
| `tests/` | Node test files for model, service, translations, and validation behavior. |
| `assets/iconsmotion-logo.webp` | First-party brand image embedded into the bundle as a data URI. |
| `imagenes-de-prueba/` | Format samples and Twemoji-derived graphics. Its attribution and CC BY 4.0 notice are kept with the samples. |
| `main.js` | Generated runtime bundle required by Obsidian; do not edit it by hand. |

## Architecture and data flow

```mermaid
flowchart LR
  User --> UI[Context menu, dialog, settings]
  UI --> Validation[Metadata and content validation]
  Validation --> Service[Serialized image/data service]
  Service --> Files[Vault adapter: plugin images/]
  Service --> Json[Obsidian plugin data: data.json]
  Json --> Explorer[File explorer renderer]
  Files --> Explorer
  VaultEvents[Rename/delete events] --> Service
```

`src/main.ts` loads plugin data, migrates the previous plugin ID's settings/images when needed, constructs the service with Obsidian's vault adapter, registers the settings tab and File explorer events, and validates stored references after startup. A file chosen from the device is checked before `service.ts` writes it to `vault.configDir/plugins/iconsmotion/images/`. The library entry uses a stable generated identifier and relative path; assignments map vault-relative paths to those IDs. Data saves go through Obsidian's plugin data API. `service.ts` queues mutations so concurrent UI actions do not interleave writes.

On rename, `src/model.ts` remaps assignment and size keys for the moved path and descendants. On delete, those keys are removed. The explorer renderer observes Obsidian's changing DOM and adds decorative images while preserving native row interaction. `onunload` disconnects observers and removes plugin-owned elements/styles.

## Data and security boundaries

The plugin stores no note body, absolute device path, account data, or telemetry. It makes no network requests in the inspected source. During import, `src/metadata.ts` removes common identifying metadata from PNG, JPEG, WebP, GIF, and SVG without decoding or recompressing raster pixels. It preserves color profiles, orientation, and animation data needed for the same appearance. Image validation in `src/validation.ts` checks PNG/JPEG/GIF/WebP signatures and applies a pattern-based SVG filter; rendering uses image elements, not SVG markup inserted into the DOM. This is defense in depth, not a complete SVG sanitizer or a guarantee against unknown proprietary metadata.

Important invariants when contributing:

- Validate an import before writing and preserve the previous assignment if storage fails.
- Keep library paths inside the plugin-owned image directory and use vault-relative item paths.
- Do not insert user-supplied SVG or names as HTML.
- Keep settings/data migration and cleanup behavior covered by model/service tests.
- Revoke object URLs and disconnect observers on removal/unload.

See [SECURITY.md](SECURITY.md) for scanner scope and remaining limits.

## Build and test

Requirements: Node.js with support for `--experimental-strip-types` (the checked-in test command uses it), npm, and Obsidian type definitions installed through the lockfile.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

`npm run dev` starts esbuild watch mode and writes `main.js` with inline source maps. Stop it with Ctrl+C. `npm run typecheck` runs `tsc --noEmit` across `src/` and `tests/`. `npm test` uses Node's built-in test runner on `tests/*.test.ts`. `npm run build` typechecks and bundles `src/main.ts` into production `main.js` (minified, no source map). It does not create `manifest.json` or `styles.css`; those remain project files copied alongside the bundle.

The test suite exercises pure model, service, localization, and validation behavior with test doubles. It does not launch Obsidian or prove compatibility on every desktop/mobile device or theme. The README records mobile emulation in Obsidian 1.16.2, not physical-device testing.

GitHub Actions runs the type check, test suite, and production build on pushes to `main` and pull requests. CodeQL analyzes the source, while OSV-Scanner checks dependencies on pushes, pull requests, tags, and a weekly schedule. The PR-only OSV check is expected to be skipped on pushes.

## Dependency and release workflow

The only dependency manifest is `package.json`, with `package-lock.json`; all listed packages are development/build dependencies. Obsidian APIs are external to the runtime bundle. Renovate configuration is in `renovate.json`; it can propose npm updates after the Renovate app is granted access and completes onboarding.

For a release, build production `main.js`, include it with `manifest.json` and `styles.css`, and keep version numbers aligned in `manifest.json` and `versions.json`. Review the full publication folder and security/license docs before distributing. Do not commit `node_modules/`, local vault data, or private credentials.

## Contributions

Changes should include focused tests when behavior changes in model/service/validation code, update both UI languages for user-facing strings, and preserve the security invariants above. Keep generated `main.js` synchronized with source for a published plugin package. The custom noncommercial license requires distributed forks to preserve the visible author credit; see [LICENSING.md](LICENSING.md).

