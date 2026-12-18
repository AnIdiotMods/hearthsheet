// The app's version, its links (donations, bug reports, downloads), opening links in the
// browser, the launch counter behind the occasional donation reminder, and update checks.

import { isMobile, isNative, platformName } from './platform';

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
/** The single-file HTML version, opened from disk in a browser. */
export const IS_SINGLE_FILE: boolean = typeof __SINGLE_FILE__ !== 'undefined' && __SINGLE_FILE__;
/** Where this copy can look for a newer version: the installed apps, and the single HTML file. */
export const CAN_CHECK_UPDATES = () => isNative() || IS_SINGLE_FILE;
export const DONATE_URL = 'https://ko-fi.com/X4X32AR2BY';
export const BUG_REPORT_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdHCWfu0VURt5xYL1c80Op90yDAPoyCkdluUi7bWkp0SzJi0A/viewform?usp=publish-editor';
export const RELEASES_URL = 'https://github.com/AnIdiotMods/hearthsheet/releases/latest';
const LATEST_RELEASE_API = 'https://api.github.com/repos/AnIdiotMods/hearthsheet/releases/latest';

/** Open a web page in the system browser (in the native app) or a new tab. */
export async function openExternal(url: string): Promise<void> {
  if (isNative()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
      return;
    } catch { /* fall back to the webview */ }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Version, platform and browser engine, for bug reports. */
export function appDetails(): string {
  return [`Hearthsheet ${APP_VERSION}`, `Platform: ${platformName()}${isNative() ? ' app' : IS_SINGLE_FILE ? ' (single HTML file)' : ' (browser)'}`,
    `Engine: ${typeof navigator === 'undefined' ? 'unknown' : navigator.userAgent}`].join('\n');
}

// ---- donation reminder

export interface LaunchState { opens: number; neverAskDonate: boolean }
export const DONATE_EVERY = 10;

/** Count one launch. True when this launch should show the donation reminder (every 10th). */
export function countLaunch(s: LaunchState): { next: LaunchState; remind: boolean } {
  const next = { ...s, opens: s.opens + 1 };
  return { next, remind: !s.neverAskDonate && next.opens % DONATE_EVERY === 0 };
}

// ---- updates

/** Compare "1.2.10" with "1.2.9": positive when a is newer. Ignores a leading "v" and anything after "-". */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.replace(/^v/i, '').split('-')[0].split('.').map((x) => parseInt(x, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export type UpdateInfo =
  /** Desktop: the app downloads and installs it itself. */
  | { kind: 'install'; version: string; notes: string; install: (onProgress: (done: number, total: number | null) => void) => Promise<void> }
  /** Phones and the browser: a page to download it from. */
  | { kind: 'download'; version: string; notes: string; url: string };

/** Look for a newer release. Null when up to date; throws when the check itself fails. */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (isNative() && !isMobile()) {
    const { check } = await import('@tauri-apps/plugin-updater');
    const update = await check();
    if (!update) return null;
    return {
      kind: 'install', version: update.version, notes: update.body ?? '',
      install: async (onProgress) => {
        let done = 0, total: number | null = null;
        await update.downloadAndInstall((e) => {
          if (e.event === 'Started') total = e.data.contentLength ?? null;
          else if (e.event === 'Progress') { done += e.data.chunkLength; onProgress(done, total); }
        });
        const { relaunch } = await import('@tauri-apps/plugin-process');
        await relaunch();
      },
    };
  }
  // Android, iOS and the single HTML file cannot replace themselves; point to the newest release instead.
  const res = await fetch(LATEST_RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const rel = await res.json() as { tag_name: string; body?: string; html_url: string; assets?: { name: string; browser_download_url: string }[] };
  if (compareVersions(rel.tag_name, APP_VERSION) <= 0) return null;
  const want = IS_SINGLE_FILE ? /\.html$/i : platformName() === 'Android' ? /\.apk$/i : platformName() === 'iOS' ? /\.ipa$/i : null;
  const asset = want ? rel.assets?.find((a) => want.test(a.name)) : undefined;
  return { kind: 'download', version: rel.tag_name.replace(/^v/i, ''), notes: rel.body ?? '', url: asset?.browser_download_url ?? rel.html_url };
}
