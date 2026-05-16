import styles from './styles.css?inline';

export type ChoiceResult = 'original' | 'zip' | 'cancel' | 'disable-site';
export type PickerMode = 'files' | 'folder';

const HOST_ID = 'uploadbundle-root';

function getHost(): HTMLElement {
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    (document.body ?? document.documentElement).appendChild(host);
  }
  return host;
}

function getShadow(): ShadowRoot {
  const host = getHost();
  let shadow = host.shadowRoot;
  if (!shadow) {
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = styles;
    shadow.appendChild(style);
  }
  return shadow;
}

function removeOpenDialog(shadow: ShadowRoot): void {
  const open = shadow.querySelector('dialog[open]');
  if (open) {
    (open as HTMLDialogElement).close();
    open.remove();
  }
}

function showDialog(shadow: ShadowRoot, dialog: HTMLDialogElement): void {
  removeOpenDialog(shadow);
  shadow.appendChild(dialog);
  dialog.showModal();
  const first = dialog.querySelector<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  requestAnimationFrame(() => first?.focus());
}

function closeDialog(dialog: HTMLDialogElement): void {
  if (dialog.open) dialog.close();
  dialog.remove();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getChoiceCopy(allowsMultiple: boolean) {
  if (allowsMultiple) {
    return {
      title: 'Multiple files allowed',
      message:
        'This upload accepts several files at once. Use the site’s picker as usual, or pack everything into one ZIP before uploading.',
      originalLabel: 'Choose files normally',
      zipLabel: 'Upload as one ZIP',
    };
  }
  return {
    title: 'Single file only',
    message:
      'This upload only accepts one file. Pick a single file the usual way, or bundle multiple files—or a whole folder—into one ZIP.',
    originalLabel: 'Pick one file',
    zipLabel: 'Bundle files as ZIP',
  };
}

function getPickerCopy(allowsMultiple: boolean) {
  if (allowsMultiple) {
    return {
      title: 'What goes in the ZIP?',
      message:
        'The site’s picker can’t choose folders. Select a folder to include recursively, or hand-pick the files you want in the archive.',
      folderLabel: 'Choose a folder',
      filesLabel: 'Choose individual files',
      folderFirst: true,
    };
  }
  return {
    title: 'What goes in the ZIP?',
    message:
      'Add as many files as you need, or pick a folder to include with its structure preserved inside the archive.',
    folderLabel: 'Choose a folder',
    filesLabel: 'Choose files',
    folderFirst: false,
  };
}

export function showChoiceModal(allowsMultiple = false): Promise<ChoiceResult> {
  const copy = getChoiceCopy(allowsMultiple);

  return new Promise((resolve) => {
    const shadow = getShadow();

    const dialog = document.createElement('dialog');
    dialog.className = 'ub-dialog';
    dialog.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 id="ub-title" class="title">${escapeHtml(copy.title)}</h2>
          <button type="button" class="close-btn" aria-label="Close">&times;</button>
        </div>
        <p class="message">${escapeHtml(copy.message)}</p>
        <div class="actions">
          <button type="button" class="btn btn-primary" data-choice="original">${escapeHtml(copy.originalLabel)}</button>
          <button type="button" class="btn btn-secondary" data-choice="zip">${escapeHtml(copy.zipLabel)}</button>
          <button type="button" class="btn btn-disable" data-choice="disable-site">Disable for this site</button>
        </div>
      </div>
    `;

    const finish = (result: ChoiceResult) => {
      closeDialog(dialog);
      resolve(result);
    };

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish('cancel');
    });

    dialog.querySelector('.close-btn')?.addEventListener('click', () => finish('cancel'));
    dialog.querySelector('[data-choice="original"]')?.addEventListener('click', () =>
      finish('original')
    );
    dialog.querySelector('[data-choice="zip"]')?.addEventListener('click', () => finish('zip'));
    dialog.querySelector('[data-choice="disable-site"]')?.addEventListener('click', () =>
      finish('disable-site')
    );

    showDialog(shadow, dialog);
  });
}

export function showPickerChoiceModal(
  allowsMultiple = false
): Promise<PickerMode | 'cancel'> {
  const copy = getPickerCopy(allowsMultiple);
  const primaryMode = copy.folderFirst ? 'folder' : 'files';
  const secondaryMode = copy.folderFirst ? 'files' : 'folder';
  const primaryLabel = copy.folderFirst ? copy.folderLabel : copy.filesLabel;
  const secondaryLabel = copy.folderFirst ? copy.filesLabel : copy.folderLabel;

  return new Promise((resolve) => {
    const shadow = getShadow();

    const dialog = document.createElement('dialog');
    dialog.className = 'ub-dialog';
    dialog.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="title">${escapeHtml(copy.title)}</h2>
          <button type="button" class="close-btn" aria-label="Close">&times;</button>
        </div>
        <p class="message">${escapeHtml(copy.message)}</p>
        <div class="actions">
          <button type="button" class="btn btn-primary" data-mode="${primaryMode}">${escapeHtml(primaryLabel)}</button>
          <button type="button" class="btn btn-secondary" data-mode="${secondaryMode}">${escapeHtml(secondaryLabel)}</button>
          <button type="button" class="btn btn-ghost" data-mode="cancel">Go back</button>
        </div>
      </div>
    `;

    const finish = (result: PickerMode | 'cancel') => {
      closeDialog(dialog);
      resolve(result);
    };

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish('cancel');
    });

    dialog.querySelector('.close-btn')?.addEventListener('click', () => finish('cancel'));
    dialog.querySelector('[data-mode="files"]')?.addEventListener('click', () => finish('files'));
    dialog.querySelector('[data-mode="folder"]')?.addEventListener('click', () => finish('folder'));
    dialog.querySelector('[data-mode="cancel"]')?.addEventListener('click', () => finish('cancel'));

    showDialog(shadow, dialog);
  });
}

export interface ProgressHandle {
  update: (pct: number, label: string) => void;
  close: () => void;
  onCancel: (callback: () => void) => void;
}

export function showProgressModal(): ProgressHandle {
  const shadow = getShadow();
  const abortCallbacks: Array<() => void> = [];

  const dialog = document.createElement('dialog');
  dialog.className = 'ub-dialog';
  dialog.innerHTML = `
    <div class="card">
      <h2 class="title">Creating ZIP…</h2>
      <div class="progress-section">
        <p class="progress-label">Preparing…</p>
        <div class="progress-track">
          <div class="progress-fill"></div>
        </div>
      </div>
      <button type="button" class="btn btn-ghost" style="margin-top:16px" data-action="cancel">Cancel</button>
    </div>
  `;

  const labelEl = dialog.querySelector('.progress-label') as HTMLElement;
  const fillEl = dialog.querySelector('.progress-fill') as HTMLElement;

  dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
    abortCallbacks.forEach((cb) => cb());
  });

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    abortCallbacks.forEach((cb) => cb());
  });

  showDialog(shadow, dialog);

  return {
    update(pct: number, label: string) {
      labelEl.textContent = label;
      fillEl.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    },
    close() {
      closeDialog(dialog);
    },
    onCancel(callback: () => void) {
      abortCallbacks.push(callback);
    },
  };
}

export function showErrorModal(message: string): Promise<void> {
  return new Promise((resolve) => {
    const shadow = getShadow();

    const dialog = document.createElement('dialog');
    dialog.className = 'ub-dialog';
    dialog.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="title">Upload failed</h2>
          <button type="button" class="close-btn" aria-label="Close">&times;</button>
        </div>
        <p class="error-text"></p>
        <button type="button" class="btn btn-primary" data-action="ok">OK</button>
      </div>
    `;

    (dialog.querySelector('.error-text') as HTMLElement).textContent = message;

    const finish = () => {
      closeDialog(dialog);
      resolve();
    };

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish();
    });

    dialog.querySelector('[data-action="ok"]')?.addEventListener('click', finish);
    dialog.querySelector('.close-btn')?.addEventListener('click', finish);

    showDialog(shadow, dialog);
  });
}
