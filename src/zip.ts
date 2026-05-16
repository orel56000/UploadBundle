import { zip } from 'fflate';

const MAX_TOTAL_BYTES = 500 * 1024 * 1024;

function normalizePath(raw: string): string {
  return raw.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

export class ZipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZipError';
  }
}

export async function buildZip(
  files: File[],
  onProgress: (pct: number, label: string) => void,
  signal?: AbortSignal
): Promise<File> {
  if (files.length === 0) {
    throw new ZipError('No files selected.');
  }

  function checkAbort(): void {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  }

  const paths = new Map<string, File>();
  let totalBytes = 0;

  for (const file of files) {
    checkAbort();
    const path = normalizePath(file.webkitRelativePath || file.name);
    if (!path) {
      throw new ZipError('A selected file has no name.');
    }
    if (paths.has(path)) {
      throw new ZipError(`Duplicate path in selection: ${path}`);
    }
    paths.set(path, file);
    totalBytes += file.size;
  }

  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new ZipError(
      `Total size (${formatBytes(totalBytes)}) exceeds the ${formatBytes(MAX_TOTAL_BYTES)} limit.`
    );
  }

  const entries = [...paths.entries()];
  const data: Record<string, Uint8Array> = {};
  const readWeight = 0.8;

  for (let i = 0; i < entries.length; i++) {
    checkAbort();
    const [path, file] = entries[i];
    onProgress(
      ((i / entries.length) * readWeight) * 100,
      `Reading ${path} (${i + 1}/${entries.length})…`
    );
    const buffer = await file.arrayBuffer();
    checkAbort();
    data[path] = new Uint8Array(buffer);
  }

  onProgress(80, 'Compressing…');
  checkAbort();

  const zipped = await new Promise<Uint8Array>((resolve, reject) => {
    zip(data, { level: 6 }, (err, result) => {
      if (err) {
        reject(new ZipError(err.message || 'Compression failed.'));
        return;
      }
      resolve(result);
    });
  });

  checkAbort();
  onProgress(100, 'Done');

  const blob = new Blob([zipped.slice()]);
  return new File([blob], 'upload.zip', { type: 'application/zip' });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
