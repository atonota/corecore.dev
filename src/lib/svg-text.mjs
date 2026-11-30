// SVG text does not wrap by itself. This splits a label into lines of at most `max`
// characters at spaces, so a longer translation makes the box taller instead of overflowing.
export function wrapLabel(text, max = 28) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) line = word;
    else if (`${line} ${word}`.length <= max) line = `${line} ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}
