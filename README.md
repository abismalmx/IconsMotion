<div align="center">

<img src="assets/iconsmotion-logo.webp" alt="IconsMotion logo" width="150" />

# IconsMotion

**English** · [Leer en español](README.es.md)

</div>

IconsMotion is an Obsidian plugin that displays a custom image beside each selected folder or Markdown note in the File explorer. It stores images and assignments in the local vault and works on desktop and mobile.

## Features

- Assign, replace, and remove images from a file or folder context menu.
- Reuse images from a library without creating duplicate copies.
- Set a default icon size, an individual size, or apply one size to all icons (12–24 px; default 16 px).
- Choose automatic, English, or Spanish interface text.
- Import PNG, JPG/JPEG, WebP, GIF, and SVG files up to 10 MB.

## Requirements and installation

- Obsidian 1.5.0 or newer on desktop, Android, or iOS.
- For manual installation, copy the plugin folder to `<vault>/.obsidian/plugins/iconsmotion/`. It must contain `main.js`, `manifest.json`, and `styles.css`. Enable IconsMotion under **Settings → Community plugins**.
- To build from source, install Node.js and npm, run `npm ci`, then `npm run build`. The generated entry point is `main.js` in the project root.

## Guides

- [User guide](USER_GUIDE.md) · [Guía de usuario](USER_GUIDE.es.md)
- [Developer guide](DEVELOPER_GUIDE.md) · [Guía para desarrolladores](DEVELOPER_GUIDE.es.md)
- [Security](SECURITY.md) · [Seguridad](SECURITY.es.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## Privacy and limits

The plugin source does not make network requests or use accounts or telemetry. On import, IconsMotion removes common identifying metadata from supported image formats without recompressing raster pixels or flattening animation. Color profiles and image orientation are retained to preserve appearance. Processing is local. SVG checks reject several active or remote-content patterns, but are input filtering rather than a general-purpose XML security guarantee. See the [security guide](SECURITY.md).

Mobile support is declared in the plugin manifest. The project's recorded UI check used Obsidian 1.16.2 mobile emulation; physical Android and iOS devices have not been tested. First-party code and assets use the custom noncommercial terms in [`LICENSE`](LICENSE), including a required visible author credit in distributed copies. Commercial permission requests: `abismalmx.splurge748@8shield.net`. Sample graphics derived from Twemoji have separate CC BY 4.0 terms and attribution in `imagenes-de-prueba/LEEME.md`. See [`LICENSING.md`](LICENSING.md) for scope and details.

## Development

```sh
npm ci
npm run dev       # watch and rebuild main.js
npm run typecheck
npm test
npm run build     # typecheck and create production main.js
```

See the [developer guide](DEVELOPER_GUIDE.md) for the source map and workflow details. Report issues on [GitHub Issues](https://github.com/abismalmx/IconsMotion/issues).

