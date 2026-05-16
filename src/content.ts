import { buildZip, ZipError } from './zip';
import {
  showChoiceModal,
  showErrorModal,
  showPickerChoiceModal,
  showProgressModal,
} from './modal';
import { disableSite, getSiteKey, isSiteDisabled } from './storage';

const bypassInputs = new WeakMap<HTMLInputElement, boolean>();
const extensionPickers = new WeakSet<HTMLInputElement>();

let pickerFiles: HTMLInputElement | null = null;
let pickerFolder: HTMLInputElement | null = null;
let siteDisabled = false;

async function refreshSiteDisabled(): Promise<void> {
  siteDisabled = await isSiteDisabled();
}

void refreshSiteDisabled();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.disabledSites) {
    void refreshSiteDisabled();
  }
});

/** File inputs we enhance: single or multiple files, but not folder-native pickers. */
function isInterceptableFileInput(el: Element | null): el is HTMLInputElement {
  if (!el || el.tagName !== 'INPUT') return false;
  const input = el as HTMLInputElement;
  return (
    input.type === 'file' &&
    !extensionPickers.has(input) &&
    !input.hasAttribute('webkitdirectory') &&
    !input.disabled &&
    !input.readOnly
  );
}

function resolveInterceptableInput(
  el: Element | null
): HTMLInputElement | null {
  if (!el || !isInterceptableFileInput(el)) return null;
  return bypassInputs.get(el) ? null : el;
}

function resolveFileInputFromClick(target: EventTarget | null): HTMLInputElement | null {
  if (!target || !(target instanceof Element)) return null;

  const direct = resolveInterceptableInput(target);
  if (direct) return direct;

  if (target.tagName === 'LABEL') {
    const label = target as HTMLLabelElement;
    const id = label.htmlFor;
    if (id) {
      const linked = resolveInterceptableInput(document.getElementById(id));
      if (linked) return linked;
    }
    const nested = label.querySelector('input[type="file"]');
    const fromNested = resolveInterceptableInput(nested);
    if (fromNested) return fromNested;
  }

  const labelAncestor = target.closest('label');
  if (labelAncestor) {
    const label = labelAncestor as HTMLLabelElement;
    const id = label.htmlFor;
    if (id) {
      const linked = resolveInterceptableInput(document.getElementById(id));
      if (linked) return linked;
    }
    const nested = label.querySelector('input[type="file"]');
    const fromNested = resolveInterceptableInput(nested);
    if (fromNested) return fromNested;
  }

  const inputAncestor = target.closest('input[type="file"]');
  return resolveInterceptableInput(inputAncestor);
}

function openNativeFilePicker(input: HTMLInputElement): void {
  bypassInputs.set(input, true);

  const clearBypass = () => {
    bypassInputs.delete(input);
  };

  const onDone = () => {
    window.clearTimeout(fallbackTimer);
    clearBypass();
  };

  input.addEventListener('change', onDone, { once: true });
  input.addEventListener('cancel', onDone, { once: true });

  const fallbackTimer = window.setTimeout(onDone, 60_000);

  input.click();
}

function createExtensionPicker(
  configure: (input: HTMLInputElement) => void
): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'file';
  input.style.display = 'none';
  configure(input);
  extensionPickers.add(input);
  document.documentElement.appendChild(input);
  return input;
}

function getPickerFiles(): HTMLInputElement {
  if (!pickerFiles) {
    pickerFiles = createExtensionPicker((input) => {
      input.multiple = true;
    });
  }
  return pickerFiles;
}

function getPickerFolder(): HTMLInputElement {
  if (!pickerFolder) {
    pickerFolder = createExtensionPicker((input) => {
      input.multiple = true;
      input.setAttribute('webkitdirectory', '');
    });
  }
  return pickerFolder;
}

function openFilePicker(input: HTMLInputElement): Promise<File[]> {
  return new Promise((resolve) => {
    const finish = () => {
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      const files = input.files ? Array.from(input.files) : [];
      input.value = '';
      resolve(files);
    };
    const onChange = () => finish();
    const onCancel = () => finish();
    input.addEventListener('change', onChange);
    input.addEventListener('cancel', onCancel);
    input.click();
  });
}

function injectZipFile(input: HTMLInputElement, zipFile: File): void {
  const dt = new DataTransfer();
  dt.items.add(zipFile);
  input.files = dt.files;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function handleZipFlow(targetInput: HTMLInputElement): Promise<void> {
  const pickerMode = await showPickerChoiceModal(targetInput.multiple);
  if (pickerMode === 'cancel') return;

  const picker =
    pickerMode === 'folder' ? getPickerFolder() : getPickerFiles();
  const files = await openFilePicker(picker);
  if (files.length === 0) return;

  const controller = new AbortController();
  const progress = showProgressModal();
  progress.onCancel(() => controller.abort());

  try {
    const zipFile = await buildZip(
      files,
      (pct, label) => progress.update(pct, label),
      controller.signal
    );
    progress.close();
    injectZipFile(targetInput, zipFile);
  } catch (err) {
    progress.close();
    if (err instanceof DOMException && err.name === 'AbortError') {
      return;
    }
    const message =
      err instanceof ZipError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'An unexpected error occurred while creating the ZIP.';
    await showErrorModal(message);
  }
}

function handleOriginalBehavior(targetInput: HTMLInputElement): void {
  openNativeFilePicker(targetInput);
}

async function onCaptureClick(event: MouseEvent): Promise<void> {
  if (siteDisabled) return;

  const targetInput = resolveFileInputFromClick(event.target);
  if (!targetInput) return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  const allowsMultiple = targetInput.multiple;
  const choice = await showChoiceModal(allowsMultiple);

  if (choice === 'cancel') return;

  if (choice === 'disable-site') {
    await disableSite(getSiteKey());
    siteDisabled = true;
    return;
  }

  if (choice === 'original') {
    handleOriginalBehavior(targetInput);
    return;
  }

  await handleZipFlow(targetInput);
}

document.addEventListener('click', onCaptureClick, true);
