/** Escape raw-text script delimiters while preserving JSON round trips. */
export function serializeForHtml(value:unknown):string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}
