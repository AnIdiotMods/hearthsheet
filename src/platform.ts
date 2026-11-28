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

const baseName = (p: string) => {
  const last = decodeURIComponent(p).split(/[\\/]/).pop() ?? p;
  // Android document URIs end in e.g. "primary:Download/My File.xml".
  return last.includes(':') ? last.slice(last.lastIndexOf(':') + 1).split('/').pop() ?? last : last;
};

/** Let the player pick files. `extensions` without dots, e.g. ["xml"]. */
export async function pickFiles(label: string, extensions: string[], multiple = true): Promise<PickedFile[]> {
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

export const decodeText = (data: Uint8Array) => new TextDecoder('utf-8').decode(data);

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
