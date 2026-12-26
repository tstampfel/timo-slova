/** The address of the next lesson of a session. `rest` are its glyphs, such as 'T' or 'T,O'. */
export function nextInSession(rest: string) {
  const [glyph, ...later] = rest.split(',');
  return { glyph, rest: later.join() };
}
