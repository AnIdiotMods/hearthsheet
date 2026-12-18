/** The app's version from package.json, set at build time. */
declare const __APP_VERSION__: string;
/** True in the single-file HTML build (`vite build --mode single`), which runs from disk in a browser. */
declare const __SINGLE_FILE__: boolean;

/** pdf.js's worker code, loaded onto the page itself in the single-file build. */
declare module 'pdfjs-dist/build/pdf.worker.min.mjs' {
  export const WorkerMessageHandler: unknown;
}
