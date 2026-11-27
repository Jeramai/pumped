import { ACCEPTED_TYPES } from '@/lib/formats';

function readFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => entry.file(resolve, reject));
}

async function readDirectory(entry: FileSystemDirectoryEntry) {
  const reader = entry.createReader();
  const children: FileSystemEntry[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) return children;
    children.push(...batch);
  }
}

async function readEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) return [await readFile(entry as FileSystemFileEntry)];
  if (!entry.isDirectory) return [];
  const children = await readDirectory(entry as FileSystemDirectoryEntry);
  return (await Promise.all(children.map(readEntry))).flat();
}

const byName = (a: File, b: File) => a.name.localeCompare(b.name, undefined, { numeric: true });

/** Keeps the images; with none left, one file passes on so the single flow can explain its type. */
export function pickFiles(files: File[]) {
  if (files.length <= 1) return files;
  const images = files.filter((file) => ACCEPTED_TYPES.includes(file.type)).sort(byName);
  return images.length ? images : files.slice(0, 1);
}

// Entries must be taken while the drop event runs; the browser clears them afterwards.
export function droppedFiles(data: DataTransfer): Promise<File[]> {
  const entries = Array.from(data.items, (item) => item.webkitGetAsEntry?.() ?? null);
  if (!entries.some((entry) => entry?.isDirectory)) return Promise.resolve(pickFiles(Array.from(data.files)));
  return Promise.all(entries.map((entry) => (entry ? readEntry(entry) : []))).then((lists) => pickFiles(lists.flat()));
}
