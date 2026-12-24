// Everything that differs between running as the native app (Tauri: Windows, macOS, Linux,
// Android, iOS) and running in a browser: opening and saving files. The rest of the app only
// calls these functions, so it behaves the same on every platform.

export const isNative = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** "Windows", "macOS", "Linux", "Android", "iOS" or "Web". */
export function platformName(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) return 'iOS';
  if (/windows/i.test(ua)) return 'Windows';
  if (/mac os x|macintosh/i.test(ua)) return 'macOS';
  if (/linux/i.test(ua)) return 'Linux';
  return 'Web';
}

export const isMobile = () => platformName() === 'Android' || platformName() === 'iOS';

/** Hand a file to the system share sheet (Save to Files, Drive, mail, …). False when unsupported or cancelled. */
async function shareFile(fileName: string, data: string | Uint8Array, type: string): Promise<boolean> {
  try {
    const file = new File([data as BlobPart], fileName, { type });
    if (!navigator.canShare?.({ files: [file] })) return false;
    await navigator.share({ files: [file], title: fileName });
    return true;
  } catch {
    return false;
  }
}

export interface PickedFile { name: string; data: Uint8Array }

/** Undo %-escapes in a content:// or file:// address; a plain path (which may contain "%") is kept. */
const unescapePath = (p: string) => {
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(p)) return p;
  try { return decodeURIComponent(p); } catch { return p; }
};

const baseName = (p: string) => {
  const last = unescapePath(p).split(/[\\/]/).pop() ?? p;
  // Android document URIs end in e.g. "primary:Download/My File.xml".
  return last.includes(':') ? last.slice(last.lastIndexOf(':') + 1).split('/').pop() ?? last : last;
};

let onRejected: (message: string) => void = () => {};
/** Where to report files that were picked but are not of the kind asked for. */
export function setRejectedFilesHandler(fn: (message: string) => void) { onRejected = fn; }

const extOf = (name: string) => (/\.([^./\\]+)$/.exec(name)?.[1] ?? '').toLowerCase();

/**
 * Let the player pick files. `extensions` without dots, e.g. ["xml"]. Files of another type (phones
 * show every file, and a file can be dropped on any picker) are left out, and the player is told why.
 */
export async function pickFiles(label: string, extensions: string[], multiple = true): Promise<PickedFile[]> {
  const picked = await pickAnyFiles(label, extensions, multiple);
  if (!extensions.length) return picked;
  // A name without an extension (some phone pickers) is let through; the importers check the content.
  const ok = picked.filter((f) => !extOf(f.name) || extensions.includes(extOf(f.name)));
  const wrong = picked.filter((f) => !ok.includes(f));
  if (wrong.length) {
    const list = extensions.map((e) => `.${e}`).join(', ');
    onRejected(`${wrong.map((f) => `“${f.name}”`).join(', ')} ${wrong.length > 1 ? 'were' : 'was'} not imported: this takes ${label.toLowerCase()} (${list}).`);
  }
  return ok;
}

async function pickAnyFiles(label: string, extensions: string[], multiple: boolean): Promise<PickedFile[]> {
  // Android's document picker gives the app only an address such as ".../document/msf:1000000016",
  // without the file's name, so files would be listed as "1000000016". The web file picker, which the
  // app's WebView answers with the same system picker, reports the real name, so Android uses it.
  if (isNative() && platformName() !== 'Android') {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { readFile } = await import('@tauri-apps/plugin-fs');
    // Phone pickers filter by file type unreliably (XML files often show greyed out), so they are not
    // filtered there; the importers check the content anyway.
    const mobile = isMobile();
    const picked = await open({ multiple, directory: false, ...(mobile ? {} : { filters: [{ name: label, extensions }] }) });
    const paths = picked === null ? [] : Array.isArray(picked) ? picked : [picked];
    return Promise.all(paths.map(async (p) => ({ name: baseName(String(p)), data: await readFile(String(p)) })));
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Phone pickers filter by file type unreliably (an XML file can be greyed out), so phones show
    // every file; the importers check the content anyway.
    if (!isMobile()) input.accept = extensions.map((e) => `.${e}`).join(',');
    input.multiple = multiple;
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = async () => {
      const files = [...(input.files ?? [])];
      input.remove();
      resolve(await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) }))));
    };
    input.addEventListener('cancel', () => { input.remove(); resolve([]); });
    input.click();
  });
}

/**
 * Read a text file's bytes: UTF-8 (the usual case), UTF-16 (with a byte order mark, or detected from
 * its zero bytes), the encoding named in an XML declaration, or else Windows-1252 / Latin-1, so
 * accented letters in older files come through.
 */
export function decodeText(data: Uint8Array): string {
  const strip = (t: string) => t.replace(/^\uFEFF/, '');
  if (data[0] === 0xff && data[1] === 0xfe) return strip(new TextDecoder('utf-16le').decode(data));
  if (data[0] === 0xfe && data[1] === 0xff) return strip(new TextDecoder('utf-16be').decode(data));
  // "<?" in UTF-16 without a byte order mark.
  if (data[0] === 0x3c && data[1] === 0 && data[2] === 0x3f && data[3] === 0) return new TextDecoder('utf-16le').decode(data);
  if (data[0] === 0 && data[1] === 0x3c && data[2] === 0 && data[3] === 0x3f) return new TextDecoder('utf-16be').decode(data);
  const head = new TextDecoder('latin1').decode(data.subarray(0, 200));
  const declared = /^\s*<\?xml[^>]*encoding\s*=\s*["']([\w.:-]+)["']/i.exec(head)?.[1]?.toLowerCase();
  if (declared && !/^utf-?8$/.test(declared)) {
    try { return strip(new TextDecoder(declared).decode(data)); } catch { /* unknown name: fall through */ }
  }
  try {
    return strip(new TextDecoder('utf-8', { fatal: true }).decode(data));
  } catch {
    return strip(new TextDecoder('windows-1252').decode(data));
  }
}

/**
 * Save a file the player names and places. Returns false when they cancel.
 * In a browser the file goes to the downloads folder.
 */
async function saveFile(fileName: string, data: string | Uint8Array, label: string, extension: string, type: string): Promise<boolean> {
  if (isNative()) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeFile, writeTextFile } = await import('@tauri-apps/plugin-fs');
      const path = await save({ defaultPath: fileName, ...(isMobile() ? {} : { filters: [{ name: label, extensions: [extension] }] }) });
      if (!path) return false;
      if (typeof data === 'string') await writeTextFile(path, data);
      else await writeFile(path, data);
      return true;
    } catch (e) {
      // Where the system has no save dialog (iOS), the share sheet offers "Save to Files".
      if (await shareFile(fileName, data, type)) return true;
      throw e;
    }
  }
  if (isMobile() && await shareFile(fileName, data, type)) return true;
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export const saveTextFile = (fileName: string, text: string, label = 'XML file', extension = 'xml') =>
  saveFile(fileName, text, label, extension, extension === 'xml' ? 'application/xml' : 'text/plain');

export const saveBinaryFile = (fileName: string, data: Uint8Array, label: string, extension: string, type: string) =>
  saveFile(fileName, data, label, extension, type);
