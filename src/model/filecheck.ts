// Checks that a picked file is the kind of file the importer expects, so a picture, a character
// file or a compendium file imported in the wrong place gets a clear message instead of an empty
// or broken result.

/** The name of the first element of an XML text, or '' if it does not look like XML. */
export function rootElementName(text: string): string {
  const t = text.replace(/^\uFEFF/, '');
  // Skip the declaration, comments, processing instructions and a doctype.
  const m = /^\s*(?:<\?[\s\S]*?\?>\s*|<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*<([A-Za-z_][\w.:-]*)/.exec(t.slice(0, 20000));
  return m ? m[1] : '';
}

/** Does the text contain bytes that never appear in a text file (a picture or archive renamed)? */
export const looksBinary = (text: string) => /[\u0000-\u0008\u000E-\u001A]/.test(text.slice(0, 4000));

const describe = (root: string) =>
  root === 'compendium' ? 'a compendium file (import it in the Compendium tab)'
    : root === 'pc' || root === 'character' ? 'a character file (import it in the Characters tab)'
      : `an XML file whose first element is <${root}>`;

function xmlProblem(text: string, want: string[]): string | null {
  if (looksBinary(text)) return 'this is not a text file (a picture, PDF or archive?).';
  const root = rootElementName(text);
  if (!root) return 'this is not an XML file.';
  if (want.includes(root)) return null;
  return `this is ${describe(root)}.`;
}

/** Why a file can't be a compendium, or null if it can. */
export const compendiumFileProblem = (_name: string, text: string) => xmlProblem(text, ['compendium']);

/** Why a file can't hold characters, or null if it can. */
export const characterFileProblem = (_name: string, text: string) => xmlProblem(text, ['pc', 'character']);
