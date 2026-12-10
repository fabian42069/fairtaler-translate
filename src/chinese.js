// Offline help for Chinese: pinyin and English meanings per character, from
// the Unicode Unihan database (made into a table while building).
import { isKanji } from './japanese.js';

let tablePromise;
function loadHanzi() {
  if (!tablePromise) {
    tablePromise = import('./generated/hanzi-meanings.json').then((m) => m.default || m);
    tablePromise.catch(() => { tablePromise = null; });
  }
  return tablePromise;
}

// Each different character in the text, in order, with its pinyin and meanings.
export async function hanziMeanings(text) {
  const table = await loadHanzi();
  const seen = new Set();
  const out = [];
  for (const ch of text) {
    if (!isKanji(ch) || seen.has(ch)) continue;
    seen.add(ch);
    const [reading = '', ...meanings] = table[ch] || [];
    out.push({ kanji: ch, reading, meanings });
  }
  return out;
}
