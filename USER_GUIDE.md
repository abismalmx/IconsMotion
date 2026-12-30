# IconsMotion user guide

## What IconsMotion does

IconsMotion associates an image in its library with a folder or Markdown note in the Obsidian vault. A small image is rendered in that item's File explorer row. Folder images do not pass down to notes inside the folder. IconsMotion does not change note contents.

## Install and start

Use Obsidian 1.5.0 or newer. Copy a built plugin folder containing `main.js`, `manifest.json`, and `styles.css` to `<vault>/.obsidian/plugins/iconsmotion/`, then enable IconsMotion in **Settings → Community plugins**. For a source build, follow the commands in [README.md](README.md#development).

On first use, open a note or folder's context menu in the File explorer and choose **Assign image**. Pick an image from the device or select one already in the library. An imported file is validated and copied to the plugin's image folder before its assignment is saved.

## Assignments and image library

- Each folder and note has its own assignment. A folder's image is not inherited by children.
- For an assigned item, the context menu offers **Change image** and **Remove image**. Removing an assignment leaves the image in the library.
- In **Settings → IconsMotion → Image library**, each entry shows a thumbnail and assignment count. Select an entry and use **Assign to selected item** to assign it to the current File explorer selection.
- Deleting a library image asks for confirmation when it is assigned. Confirming removes its assignments and the image from the library. Keep a backup of the vault if you need to recover deleted image files.

## Size and language

All sizes are whole pixels from 12 to 24; the initial default is 16 px.

- **Logo size** in settings controls items without an individual size and new assignments. Existing individual sizes stay as they are.
- **This logo's size** in the assign/change dialog affects only that item. **Use default size** removes its override. Overrides follow the item when it is renamed or moved.
- **Apply one size to all icons** changes the default and removes individual overrides.

The **Language** setting offers **Automatic**, **English**, and **Spanish**. Automatic follows Obsidian's language: language codes starting with `es` use Spanish; other codes use English.

## Image formats and storage

Supported formats are PNG, JPG/JPEG, WebP, GIF, and SVG, up to 10 MiB (10 × 1024 × 1024 bytes). The importer checks the extension and available MIME type, then verifies binary signatures for PNG/JPEG/GIF/WebP. SVG input must have an `<svg>` root and is rejected for patterns such as scripts, event attributes, external URLs, `foreignObject`, and `javascript:`. This filter cannot establish that every possible SVG is harmless.

Image files are stored under Obsidian's configuration directory at `plugins/iconsmotion/images/` (normally `.obsidian/plugins/iconsmotion/images/`). `data.json` stores the library, vault-relative assignments, size settings, language, and schema version. It does not store note contents or absolute device paths. During import, IconsMotion removes common descriptive metadata such as GPS, author, comments, and timestamps without recompressing raster images or flattening GIF/WebP animation. It keeps color profiles and orientation needed to preserve appearance. Processing is local and the cleaned image is what syncs with the vault. This removes common metadata fields, not information that is part of the visible pixels or unknown proprietary data embedded by a format extension.

On the first launch after upgrading from the previous plugin ID, IconsMotion copies the saved settings and image files into its new folder. It keeps the previous folder as a backup; after confirming that the library migrated correctly, you can disable and remove the old plugin installation.

## Renames, deletion, and sync

IconsMotion follows Obsidian rename events and updates assignments and individual sizes for renamed or moved items and folder descendants. Deleting a note or folder removes its assignments and size overrides; image files remain in the library. At startup, missing files and invalid references are cleaned from the plugin data and a notice may be shown.

Obsidian sync behavior depends on which configuration files and folders your sync setup includes. Confirm that `.obsidian/plugins/iconsmotion/` and its `images/` directory are synced if you want settings and images on other devices. The plugin does not provide its own sync service.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| IconsMotion does not appear | Confirm Obsidian is 1.5.0+, the folder is named `iconsmotion`, the three runtime files are present, and the plugin is enabled. |
| An image is rejected | Use a supported extension and matching file content; keep the file at or below 10 MiB. For SVG, remove scripts, event attributes, external references, or other blocked content. |
| The image is missing after restart | Confirm the file remains under `plugins/iconsmotion/images/` and check whether a sync or cleanup tool removed it. |
| The row has no image after moving an item | Wait for the File explorer to refresh; verify the item still exists and the assignment appears in settings. |
| Saving fails | Check free disk space and vault permissions. The previous assignment is kept when a replacement cannot be saved. |
| Library deletion removes icons elsewhere | The deleted image was shared by those assignments. Reimport the image and assign it again. |

If you report a problem, include Obsidian version, desktop/mobile platform, steps to reproduce, and a redacted error message. Do not attach private vault contents or original images unless you have checked their metadata and are comfortable sharing them.

## Support and security

Use the repository's GitHub Issues for ordinary bugs once the repository is published. For a suspected vulnerability, use GitHub's private vulnerability reporting if it is enabled for the repository; do not post exploit details publicly. See [SECURITY.md](SECURITY.md) for current status and scope.

## License and attribution

The custom noncommercial license requires distributed copies and forks to keep the visible username credit in the plugin settings or equivalent: **Creado por abismalmx** in Spanish or **Created by abismalmx** in English, linked to the author's GitHub profile. The sample images have separate terms; see [third-party notices](THIRD_PARTY_NOTICES.md).

