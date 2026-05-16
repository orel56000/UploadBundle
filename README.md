# UploadBundle

Turn many files into one upload — a Chrome extension (Manifest V3) that improves file upload fields on websites.

When you click a file input, UploadBundle asks whether to use the normal file picker or select multiple files (or a folder) and upload them as one `upload.zip`.

## Features

- Intercepts clicks on `input[type="file"]` that are single-file **or** multi-file (without native folder support)
- Skips inputs that already use `webkitdirectory` (folder picker built in)
- **Original behavior** — opens the site’s native file picker unchanged
- **Multi files upload as ZIP** — pick multiple files or a folder, zip in the browser, inject `upload.zip` into the original input
- Progress UI while zipping; cancel at any step leaves the page unchanged
- Works with dynamically added inputs (event delegation)
- Preserves folder paths inside the ZIP when using folder selection
- **Disable for this site** — skip UploadBundle on that hostname permanently
- Extension popup lists disabled sites and lets you re-enable them

## Requirements

- [Node.js](https://nodejs.org/) 18+
- Google Chrome or Microsoft Edge (Chromium)

## Install dependencies

```bash
npm install
```

## Build

```bash
npm run build
```

Output is written to the `extension/` folder (includes `manifest.json`, `content.js`, and icons).

## Load as an unpacked extension

1. Run `npm run build`
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (top right)
4. Click **Load unpacked**
5. Select the **`extension`** folder inside this repository (`d:\github\UploadBundle\extension`)

> **Note:** The repo root contains the source `manifest.json`, but Chrome needs the built `extension/` folder. Do not load the repo root or `dist/` — load **`extension/`** after building.

To test, visit any page with a single-file upload control and click it.

## Development

```bash
npm run dev
```

Rebuild after changes (`npm run build`), then click **Reload** on the extension card in `chrome://extensions`.

## Project structure

```
manifest.json        MV3 manifest (source)
vite.config.ts       Vite build → extension/
src/
  content.ts         Click interception and orchestration
  modal.ts           Shadow DOM dialogs (choice, picker, progress, error)
  zip.ts             fflate ZIP builder with progress
  styles.css         Modal styles (injected into shadow root)
public/icons/        Extension icons
extension/           Build output (load this in Chrome)
popup.html           Extension popup (disabled sites manager)
```

## How it works

1. A content script registers a **capture-phase** `click` listener on `document`.
2. Clicks on single-file inputs (or their labels) are intercepted before the native dialog opens.
3. A custom modal offers **Original behavior** or **Multi files upload as ZIP**.
4. For ZIP mode, hidden pickers allow multi-file or folder selection.
5. Files are read and compressed with [fflate](https://github.com/101arrowz/fflate).
6. The resulting `upload.zip` is assigned via `DataTransfer`, and `input` / `change` events are dispatched.

## Limitations (MVP)

- Intercepts single-file and multi-file inputs; skips `webkitdirectory` inputs.
- Does not hook `showPicker()`, drag-and-drop zones, or `showOpenFilePicker()` yet.
- Folder selection uses `webkitdirectory` (Chrome / Edge).
- Large selections are loaded into memory (500 MB total soft limit).

## Future enhancements

- Intercept `HTMLInputElement.prototype.showPicker()` for programmatic opens
- Drag-and-drop zone support
- `showOpenFilePicker` (File System Access API) integration
- Firefox folder path compatibility (`mozFullPath`)

## License

See [LICENSE](LICENSE).
