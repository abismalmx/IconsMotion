# Security policy

## Reporting a vulnerability

Please do not publish exploit details in a public issue. Report vulnerabilities through GitHub's private vulnerability reporting feature. If that feature becomes unavailable, contact the maintainer at `abismalmx.splurge748@8shield.net` with a concise description, affected version, impact, and reproduction steps. Do not include vault contents, original images, or credentials. The maintainer should acknowledge reports, assess impact, prepare a fix, and coordinate disclosure after users have a practical update path.

## Scope and security model

IconsMotion is a local Obsidian plugin. The inspected source uses the Obsidian vault/plugin APIs and browser APIs to read a user-selected image, validate it, write it under the plugin's configuration directory, and render it in the File explorer. The source has no account, telemetry, or network-request flow. Obsidian and the operating system remain part of the trusted computing base.

The plugin stores image bytes below `vault.configDir/plugins/iconsmotion/images/` and settings/assignments in Obsidian plugin data (`data.json`). It stores vault-relative item paths, image IDs, display names, formats, sizes, and language. It does not intentionally store note bodies or absolute device paths. On import, `src/metadata.ts` removes common identifying metadata such as GPS, author, comments, and timestamps from PNG, JPEG, WebP, GIF, and SVG without recompressing raster pixels or flattening animation. Color profiles and orientation are retained when needed to preserve appearance. Processing is local. Unknown proprietary metadata and information visible in the image pixels are outside this guarantee.

## Implemented controls and limits

| Area | Evidence in source | Limit |
| --- | --- | --- |
| Import limits | `src/validation.ts` caps a file at 10 MiB and checks extension/MIME consistency. PNG, JPEG, GIF, and WebP signatures are checked. | This does not defend against every malformed image decoder input or resource-exhaustion case. |
| Metadata removal | `src/metadata.ts` removes common descriptive chunks/segments and SVG metadata while preserving animation and color/orientation data. | Unknown proprietary metadata may remain. Pixel content is unchanged, so text, faces, or location clues visible in the image remain visible. |
| SVG input | A root `<svg>` is required; a pattern filter rejects scripts, event attributes, `foreignObject`, embedded HTML patterns, `javascript:`, entity declarations, `@import`, selected external URLs, and `data:text/html`. | Pattern matching is not a full standards-compliant XML sanitizer. SVG is rendered with `<img>` rather than injected markup. |
| Stored paths/data | `src/model.ts` validates image IDs, library paths, vault-relative paths, sizes, and settings; startup cleanup drops missing/invalid references. | The plugin cannot protect a vault from other local software or a compromised Obsidian process. |
| Writes and failures | `src/service.ts` serializes mutations and keeps the previous assignment if a replacement fails before commit. | Disk failure, vault corruption, or external modification can still cause loss; keep normal vault backups. |
| UI integration | `src/explorer.ts` uses decorative image elements, caches image URLs, and cleans up observers and elements on unload. | DOM behavior can change across Obsidian versions/themes; mobile emulation is not physical-device coverage. |
| Network | No network request code was found in the inspected plugin source. | Obsidian, installed plugins, operating system, and user-selected sync services may communicate independently. |

## Verification and audit evidence

Local filesystem scans ran on 2026-12-29. In the working directory, Gitleaks 8.30.1 scanned files including installed `node_modules/` and reported no findings. TruffleHog 3.101.0 scanned that directory without credential verification: it reported zero verified results and six unverified URI-pattern matches in `node_modules/@types/node` declaration examples; these are development dependency fixtures, not project credentials. OSV-Scanner 2.8.1 scanned the recognized `package-lock.json` and reported no known issues for the 41 packages it found. A separate scan of the publication root `github/` reported no Gitleaks findings, zero verified or unverified TruffleHog results, and no OSV issues in its 41-package lockfile.

The original working directory has no `.git` metadata, so its prior staged/untracked state and any history that existed before publication could not be scanned. The published repository history was scanned separately with Gitleaks and TruffleHog after creation. These local scans are not evidence about GitHub alerts.

The public repository is [abismalmx/IconsMotion](https://github.com/abismalmx/IconsMotion). Its root `SECURITY.md` is the security policy. GitHub private vulnerability reporting, Dependabot vulnerability alerts and security updates, secret scanning, and push protection are enabled. `.github/workflows/codeql.yml` is the advanced CodeQL setup; its latest run passed and there are no open CodeQL alerts. Renovate configuration is present, but app access/onboarding and bot activity are not confirmed.

## Response process

The maintainer should acknowledge a private report, confirm the affected version and impact, reproduce it without requesting sensitive vault data, prepare and review a fix, and publish an advisory or release note after a fix is available. Coordinate timing with the reporter. If a credential is exposed, revoke or rotate it promptly and assess whether Git history cleanup is needed. No automated vulnerability intake or response SLA is currently verified.

