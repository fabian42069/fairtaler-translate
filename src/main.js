import './offline.js';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import './style.css';
import { LANGUAGES, nameOf } from './languages.js';
import { speak, stop as stopSpeech, prepare as prepareSpeech, warmUp, VOICE_GROUPS, getChoices, setChoice } from './speech.js';
import { icon } from './icons.js';
import { hasKanji, isKanji, readingOf, kanjiMeanings } from './japanese.js';
import { hanziMeanings } from './chinese.js';
import { createIme } from './ime.js';
import { createDraw } from './draw.js';
import { AI_MODELS, getAiSettings, useAiModel, setDefaultAi, setAiField, isDefaultAi, currentAiLabel, aiReady, chat, testAi, systemPrompt, AiError, onBrowserModelStatus } from './ai.js';
import { PROVIDER_GROUPS, privacyTone, getProviderSettings, useProvider, setDefaultProvider, setProviderField, fieldKey, logoFor, providerName, translateText, isProviderError } from './providers.js';

const $ = (id) => document.getElementById(id);
const MAX = 5000;

/* ---------------- Storage ---------------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('tr.' + key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem('tr.' + key, JSON.stringify(value)); } catch { /* full or blocked */ } },
};

/* ---------------- State ---------------- */
const params = new URLSearchParams(location.search);
const valid = (c) => c === 'auto' || LANGUAGES.some(([k]) => k === c);

const state = {
  sl: valid(params.get('sl')) ? params.get('sl') : store.get('sl', 'en'),
  tl: valid(params.get('tl')) && params.get('tl') !== 'auto' ? params.get('tl') : store.get('tl', 'ja'),
  srcRecent: store.get('srcRecent', ['en', 'es', 'fr']),
  tgtRecent: store.get('tgtRecent', ['ja', 'es', 'en']),
  detected: null,
  result: '',
  resultFor: null, // { text, sl, tl } the result belongs to
  picker: null, // 'src' | 'tgt' | null
  pickerFocus: 0,
  drawer: null, // 'voices' | 'source' | 'ai' | null
};

/* ---------------- Elements ---------------- */
const el = {
  source: $('source'), output: $('output'), count: $('count'), clear: $('clear'),
  srcSide: $('src-side'), tgtSide: $('tgt-side'), swap: $('swap'),
  picker: $('picker'), pickerBody: $('picker-body'), pickerSearch: $('picker-search'),
  pickerBack: $('picker-back'), pickerClear: $('picker-clear'), panes: $('panes'),
  listenSrc: $('listen-src'), listenTgt: $('listen-tgt'), copy: $('copy'),
  info: $('info'), infoPop: $('info-pop'), infoClose: $('info-close'), infoEmpty: $('info-empty'), infoTitle: $('info-title'), jpCredit: $('jp-credit'), jpExtra: $('jp-extra'), jpReading: $('jp-reading'), jpKanji: $('jp-kanji'), tgtFoot: $('tgt-foot'),
  drawer: $('drawer'), scrim: $('scrim'), drawerTitle: $('drawer-title'),
  drawerList: $('drawer-list'), drawerTools: $('drawer-tools'), drawerClose: $('drawer-close'),
  toast: $('toast'),
};

/* ---------------- Static icons ---------------- */
el.infoClose.innerHTML = icon('close');
el.swap.innerHTML = icon('swap');
el.clear.innerHTML = icon('close');
el.listenSrc.innerHTML = icon('volume');
el.listenTgt.innerHTML = icon('volume');
el.copy.innerHTML = icon('copy');
el.pickerBack.innerHTML = icon('back');
el.pickerClear.innerHTML = icon('close');
el.drawerClose.innerHTML = icon('close');
document.querySelectorAll('[data-icon]').forEach((n) => { n.innerHTML = icon(n.dataset.icon); });

/* ---------------- Toast ---------------- */
let toastTimer;
/**
 * Pop-up for when the Ollama server is up but refuses this website: shows the
 * one setting to add on the server (OLLAMA_ORIGINS), so it's easy to fix later too.
 */
function showOllamaHelp(info, retry) {
  document.querySelector('.help-dialog')?.remove();
  const setting = `OLLAMA_ORIGINS=${info.origin}`;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const codeBox = (text, copy) => {
    const box = el('div', 'help-code');
    box.append(el('code', '', text));
    if (copy) {
      const b = el('button', 'help-copy');
      b.type = 'button';
      b.innerHTML = icon('copy') + '<span>Copy</span>';
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(text); b.querySelector('span').textContent = 'Copied'; } catch { toast('Couldn’t copy'); }
      });
      box.append(b);
    }
    return box;
  };
  const step = (n, ...content) => {
    const row = el('div', 'help-step');
    const body = el('div', 'help-step-body');
    body.append(...content);
    row.append(el('span', 'help-num', String(n)), body);
    return row;
  };

  const dlg = el('dialog', 'help-dialog');
  dlg.setAttribute('aria-labelledby', 'help-title');
  const head = el('div', 'help-head');
  const title = el('h2', '', 'Ollama blocked this website');
  title.id = 'help-title';
  const close = el('button', 'icon-btn');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.innerHTML = icon('close');
  head.append(title, close);

  const intro = el('p', 'help-intro', 'Your Ollama server is running, but it doesn’t allow this website yet. Two steps fix it:');
  const os = (name) => el('p', 'help-os', name);
  const label = (...parts) => { const p = el('p', 'help-label'); p.append(...parts); return p; };

  const s1 = step(1, el('span', 'help-step-title', 'Allow this website'),
    os('On Linux'),
    label('Open Ollama’s settings with this command:'), codeBox('sudo systemctl edit ollama', true),
    label('Then paste this line under ', el('code', '', '[Service]'), ' and save:'), codeBox(`Environment="${setting}"`, true),
    os('On Docker'),
    label('Add this to the container’s environment:'), codeBox(`-e ${setting}`, true));
  const s2 = step(2, el('span', 'help-step-title', 'Restart Ollama'),
    os('On Linux'), codeBox('sudo systemctl restart ollama', true),
    os('On Docker'),
    label('Recreate the container so it picks up the new setting:'), codeBox('docker compose up -d', true));
  const note = el('p', 'help-note', 'Other websites that use your Ollama? Add them after a comma. The Android app doesn’t need this.');

  const actions = el('div', 'help-actions');
  const closeBtn = el('button', 'text-btn', 'Close');
  closeBtn.type = 'button';
  const again = el('button', 'help-primary');
  again.type = 'button';
  again.innerHTML = icon('refresh') + '<span>Try again</span>';
  actions.append(closeBtn, again);

  dlg.append(head, intro, s1, s2, note, actions);
  document.body.append(dlg);
  const shut = () => { dlg.close(); dlg.remove(); };
  close.addEventListener('click', shut);
  closeBtn.addEventListener('click', shut);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) shut(); });
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));
  again.addEventListener('click', () => { shut(); retry?.(); });
  dlg.showModal();
}

function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('is-shown'), 2600);
}

/* ---------------- Language bar ---------------- */
function pushRecent(list, code) {
  const next = [code, ...list.filter((c) => c !== code)].slice(0, 3);
  return next;
}

function effectiveSource() {
  return state.sl === 'auto' ? state.detected : state.sl;
}

function tab(code, label, active, side) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'lang-tab' + (active ? ' is-active' : '');
  b.textContent = label;
  b.setAttribute('role', 'tab');
  b.setAttribute('aria-selected', String(active));
  b.addEventListener('click', () => chooseLanguage(side, code));
  return b;
}

function moreButton(side) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'icon-btn lang-more' + (state.picker === side ? ' is-open' : '');
  b.innerHTML = icon('expand');
  b.setAttribute('aria-label', side === 'src' ? 'More source languages' : 'More target languages');
  b.setAttribute('aria-expanded', String(state.picker === side));
  b.addEventListener('click', () => togglePicker(side));
  return b;
}

function selectButton(side, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'lang-select';
  b.innerHTML = `<span></span>${icon('expand')}`;
  b.firstChild.textContent = label;
  b.setAttribute('aria-label', (side === 'src' ? 'Source language: ' : 'Target language: ') + label);
  b.addEventListener('click', () => togglePicker(side));
  return b;
}

function detectLabel() {
  return state.sl === 'auto' && state.detected ? `${nameOf(state.detected)} - Detected` : 'Detect language';
}

const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 500));
let warmTimer;
let lastTypedAt = 0;
function scheduleWarmUp() {
  clearTimeout(warmTimer);
  // Load the voices for the chosen languages in the background, target first,
  // but never while the person is typing.
  const wait = Math.max(800, lastTypedAt + 1000 - Date.now());
  warmTimer = setTimeout(() => idle(() => {
    if (Date.now() - lastTypedAt < 1000) { scheduleWarmUp(); return; }
    warmUp(state.tl);
    const src = effectiveSource();
    if (src && src !== state.tl) warmUp(src);
  }), wait);
}

function renderLangbar() {
  scheduleWarmUp();
  updateJapaneseTools();
  const src = el.srcSide;
  src.replaceChildren();
  src.setAttribute('role', 'tablist');
  src.append(tab('auto', detectLabel(), state.sl === 'auto', 'src'));
  for (const c of state.srcRecent) src.append(tab(c, nameOf(c), state.sl === c, 'src'));
  src.append(moreButton('src'));
  src.append(selectButton('src', state.sl === 'auto' ? detectLabel() : nameOf(state.sl)));

  const tgt = el.tgtSide;
  tgt.replaceChildren();
  tgt.setAttribute('role', 'tablist');
  for (const c of state.tgtRecent) tgt.append(tab(c, nameOf(c), state.tl === c, 'tgt'));
  tgt.append(moreButton('tgt'));
  tgt.append(selectButton('tgt', nameOf(state.tl)));

  el.swap.disabled = state.sl === 'auto' && !state.detected;
}

function chooseLanguage(side, code) {
  if (side === 'src') {
    if (code === state.tl && code !== 'auto') { state.tl = effectiveSource() || pickOther(code); state.tgtRecent = pushRecent(state.tgtRecent, state.tl); }
    state.sl = code;
    if (code !== 'auto') state.srcRecent = pushRecent(state.srcRecent, code);
  } else {
    if (code === state.sl) {
      const prev = state.tl;
      state.sl = prev;
      state.srcRecent = pushRecent(state.srcRecent, prev);
    }
    state.tl = code;
    state.tgtRecent = pushRecent(state.tgtRecent, code);
  }
  if (state.sl !== 'auto') state.detected = null;
  persistLangs();
  closePicker();
  renderLangbar();
  requestTranslation(true);
}

function pickOther(code) {
  return ['en', 'es', 'fr'].find((c) => c !== code);
}

function persistLangs() {
  store.set('sl', state.sl);
  store.set('tl', state.tl);
  store.set('srcRecent', state.srcRecent);
  store.set('tgtRecent', state.tgtRecent);
}

function swap() {
  const from = effectiveSource();
  if (!from) return;
  const to = state.tl;
  const translated = state.result && state.resultFor && state.resultFor.text === el.source.value ? state.result : '';
  state.sl = to;
  state.tl = from;
  state.detected = null;
  state.srcRecent = pushRecent(state.srcRecent, to);
  state.tgtRecent = pushRecent(state.tgtRecent, from);
  if (translated) {
    const old = el.source.value;
    el.source.value = translated;
    ime.commitAll();
    showResult(old, { text: translated, sl: to, tl: from });
  }
  persistLangs();
  closePicker();
  renderLangbar();
  onInput(false);
  requestTranslation(true);
}

/* ---------------- Language picker ---------------- */
function togglePicker(side) {
  if (state.picker === side) closePicker();
  else openPicker(side);
}

function openPicker(side) {
  state.picker = side;
  state.pickerFocus = 0;
  el.pickerSearch.value = '';
  el.pickerClear.hidden = true;
  el.picker.hidden = false;
  el.panes.hidden = true;
  el.picker.setAttribute('aria-label', side === 'src' ? 'Translate from' : 'Translate to');
  renderPicker();
  renderLangbar();
  // Focus the search field so typing filters straight away.
  requestAnimationFrame(() => el.pickerSearch.focus({ preventScroll: true }));
}

function closePicker() {
  if (!state.picker) return;
  state.picker = null;
  el.picker.hidden = true;
  el.panes.hidden = false;
  renderLangbar();
}

function pickerItem(code, selected) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'picker-item' + (selected ? ' is-selected' : '');
  b.dataset.code = code;
  b.innerHTML = `<span class="tick">${icon('check')}</span><span></span>`;
  b.lastChild.textContent = nameOf(code);
  b.addEventListener('click', () => chooseLanguage(state.picker, code));
  return b;
}

function section(title, codes, current) {
  const s = document.createElement('div');
  s.className = 'picker-section';
  if (title) {
    const h = document.createElement('h3');
    h.textContent = title;
    s.append(h);
  }
  const g = document.createElement('div');
  g.className = 'picker-grid';
  for (const c of codes) g.append(pickerItem(c, c === current));
  s.append(g);
  return s;
}

function renderPicker() {
  const side = state.picker;
  if (!side) return;
  const current = side === 'src' ? state.sl : state.tl;
  const q = el.pickerSearch.value.trim().toLowerCase();
  const all = LANGUAGES.map(([c]) => c);
  el.pickerBody.replaceChildren();

  if (q) {
    const pool = side === 'src' ? ['auto', ...all] : all;
    const hits = pool.filter((c) => nameOf(c).toLowerCase().includes(q) || c.toLowerCase() === q);
    if (!hits.length) {
      const p = document.createElement('div');
      p.className = 'picker-empty';
      p.textContent = 'No results';
      el.pickerBody.append(p);
      return;
    }
    el.pickerBody.append(section(null, hits, current));
  } else {
    const recent = side === 'src' ? state.srcRecent : state.tgtRecent;
    el.pickerBody.append(section('Recent languages', side === 'src' ? ['auto', ...recent] : recent, current));
    el.pickerBody.append(section('All languages', side === 'src' ? ['auto', ...all] : all, current));
  }
  markPickerFocus();
}

function pickerItems() {
  return [...el.pickerBody.querySelectorAll('.picker-item')];
}

function markPickerFocus() {
  const items = pickerItems();
  items.forEach((n, i) => n.classList.toggle('is-focused', !!el.pickerSearch.value.trim() && i === state.pickerFocus));
}

el.pickerSearch.addEventListener('input', () => {
  el.pickerClear.hidden = !el.pickerSearch.value;
  state.pickerFocus = 0;
  renderPicker();
});
el.pickerSearch.addEventListener('keydown', (e) => {
  const items = pickerItems();
  if (e.key === 'ArrowDown') { e.preventDefault(); state.pickerFocus = Math.min(items.length - 1, state.pickerFocus + 1); markPickerFocus(); items[state.pickerFocus]?.scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); state.pickerFocus = Math.max(0, state.pickerFocus - 1); markPickerFocus(); items[state.pickerFocus]?.scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    const pick = el.pickerSearch.value.trim() ? items[state.pickerFocus] : null;
    if (pick) chooseLanguage(state.picker, pick.dataset.code);
  }
});
el.pickerClear.addEventListener('click', () => {
  el.pickerSearch.value = '';
  el.pickerClear.hidden = true;
  renderPicker();
  el.pickerSearch.focus();
});
el.pickerBack.addEventListener('click', closePicker);

/* ---------------- Translation ---------------- */
async function translate(text, sl, tl, signal) {
  return translateText(text, sl, tl, signal);
}

let debounce;
let inflight;
let seq = 0;

function requestTranslation(immediate = false) {
  clearTimeout(debounce);
  const text = el.source.value;
  if (!text.trim()) {
    inflight?.abort();
    state.detected = null;
    showResult('', null);
    renderLangbar();
    return;
  }
  if (state.result) el.output.classList.add('is-pending');
  debounce = setTimeout(run, immediate ? 0 : 350);
}

async function run() {
  const text = el.source.value;
  if (!text.trim()) return;
  const sl = state.sl;
  const tl = state.tl;
  const my = ++seq;
  inflight?.abort();
  inflight = new AbortController();
  if (!state.result) {
    el.output.className = 'output is-pending';
    el.output.textContent = 'Translating...';
  }
  try {
    const r = await translate(text, sl, tl, inflight.signal);
    if (my !== seq) return;
    if (sl === 'auto') {
      state.detected = r.detected && r.detected !== 'auto' ? r.detected : null;
      renderLangbar();
    }
    showResult(r.text, { text, sl, tl });
    // The AI panel follows new translations until a chat has started.
    if (ai.open && !ai.messages.length && !ai.controller) ai.context = aiContextNow();
  } catch (err) {
    if (err.name === 'AbortError' || my !== seq) return;
    state.result = '';
    state.resultFor = null;
    el.output.className = 'output is-error';
    el.output.textContent = navigator.onLine === false && !['libre', 'ollama'].includes(getProviderSettings().id)
      ? 'You appear to be offline. Connect to the internet to translate.'
      : isProviderError(err) ? err.message
      : `Translation isn’t available right now (${providerName(getProviderSettings().id)}). Please try again in a moment.`;
    el.tgtFoot.hidden = true;
    jpSeq++;
    el.jpExtra.hidden = true;
  }
}

function showResult(text, meta) {
  state.result = text;
  state.resultFor = meta;
  if (!text) {
    el.output.className = 'output is-empty';
    el.output.textContent = 'Translation';
    el.tgtFoot.hidden = true;
    closeInfo();
  } else {
    el.output.className = 'output';
    el.output.textContent = text;
    el.output.lang = meta ? meta.tl : '';
    el.tgtFoot.hidden = false;
  }
  renderJapanese(text, meta);
  srcChars.update(); // the source language may just have been detected
  schedulePrepare(text, meta);
  syncUrl();
}

/* ---------------- Speech made ahead of time ---------------- */
let prepareTimer;
const TYPING_PAUSE = 1000; // speech work starts only after 1 s without typing
function schedulePrepare(text, meta) {
  clearTimeout(prepareTimer);
  if (!text || !meta) { prepareSpeech('', null); return; }
  const wait = Math.max(0, lastTypedAt + TYPING_PAUSE - Date.now());
  prepareTimer = setTimeout(() => {
    // Typed again meanwhile: wait for the next pause (the newer translation reschedules).
    if (Date.now() - lastTypedAt < TYPING_PAUSE) return;
    if (state.result !== text) return;
    prepareSpeech(text, meta.tl);
  }, wait);
}

/* ---------------- Japanese: reading + kanji meanings ---------------- */
let jpSeq = 0;
async function renderJapanese(text, meta) {
  const my = ++jpSeq;
  const japanese = !!(text && meta && meta.tl === 'ja' && hasKanji(text));
  tgtChars.update();
  if (!japanese) {
    el.jpExtra.hidden = true;
    return;
  }
  el.jpExtra.hidden = false;
  el.jpReading.textContent = 'Loading reading…';
  el.jpReading.classList.add('is-loading');

  try {
    let reading;
    try { reading = await readingOf(text); }
    catch { await new Promise((r) => setTimeout(r, 1000)); if (my !== jpSeq) return; reading = await readingOf(text); } // one quiet retry
    if (my !== jpSeq) return;
    el.jpReading.textContent = reading;
    el.jpReading.classList.remove('is-loading');
  } catch (err) {
    console.warn('reading failed', err);
    if (my !== jpSeq) return;
    el.jpReading.textContent = 'Reading isn’t available right now';
  }
}

/* ---------------- 漢字: the characters and their meanings ----------------
 * A 漢字 button shows when Japanese or Chinese is chosen, under the text you
 * write and under the translation. Japanese uses KANJIDIC, Chinese Unihan. */
const hanLang = (code) => (code === 'ja' ? 'ja' : code === 'zh-CN' || code === 'zh-TW' ? 'zh' : null);

function charItem({ kanji, reading, meanings }, lang) {
  const li = document.createElement('li');
  const k = document.createElement('span');
  k.className = 'jp-k';
  k.lang = lang === 'zh' ? 'zh' : 'ja';
  k.textContent = kanji;
  li.append(k);
  if (reading) {
    const r = document.createElement('span');
    r.className = 'jp-more';
    r.textContent = ` ${reading}`;
    li.append(r);
  }
  const m = document.createElement('span');
  m.className = 'jp-m';
  m.textContent = meanings[0] || 'no meaning listed';
  li.append(' - ', m);
  if (meanings.length > 1) {
    const more = document.createElement('span');
    more.className = 'jp-more';
    more.textContent = ', ' + meanings.slice(1).join(', ');
    li.append(more);
  }
  return li;
}

function charPop(o) {
  let seq = 0;
  const isOpen = () => !o.pop.hidden;
  async function render() {
    const my = ++seq;
    const lang = hanLang(o.lang());
    const text = o.text() || '';
    const zh = lang === 'zh';
    const word = zh ? 'Chinese characters' : 'Kanji';
    o.title.textContent = `${word} ${o.where}`;
    o.button.setAttribute('aria-label', `${word} ${o.where}`);
    o.button.lang = zh ? 'zh' : 'ja';
    o.credit.textContent = zh
      ? 'Pinyin and meanings: Unihan database (Unicode).'
      : 'Kanji meanings: KANJIDIC (EDRDG, CC BY-SA 4.0).';
    const any = !!lang && [...text].some(isKanji);
    o.list.hidden = !any;
    o.credit.hidden = !any;
    o.empty.hidden = any;
    if (!any) {
      o.list.replaceChildren();
      o.empty.textContent = o.emptyText(zh);
      return;
    }
    let items = [];
    try { items = await (zh ? hanziMeanings(text) : kanjiMeanings(text)); } catch { /* table not loaded */ }
    if (my !== seq) return;
    o.list.replaceChildren(...items.map((it) => charItem(it, lang)));
  }
  function open() {
    render();
    o.pop.hidden = false;
    o.button.classList.add('is-on');
    o.button.setAttribute('aria-expanded', 'true');
  }
  function close() {
    o.pop.hidden = true;
    o.button.classList.remove('is-on');
    o.button.setAttribute('aria-expanded', 'false');
  }
  o.button.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen()) close(); else open();
  });
  o.close.innerHTML = icon('close');
  o.close.addEventListener('click', close);
  document.addEventListener('click', (e) => {
    if (isOpen() && !o.pop.contains(e.target) && !o.button.contains(e.target)) close();
  });
  return {
    isOpen,
    close,
    /** Shows the button for Japanese and Chinese, and refreshes an open pop-up. */
    update() {
      o.button.hidden = !hanLang(o.lang());
      if (o.button.hidden) close();
      else if (isOpen()) render();
    },
  };
}

const tgtChars = charPop({
  button: el.info, pop: el.infoPop, close: el.infoClose, title: el.infoTitle,
  empty: el.infoEmpty, list: el.jpKanji, credit: el.jpCredit,
  where: 'in this translation',
  lang: () => state.tl,
  text: () => (state.resultFor && state.resultFor.tl === state.tl ? state.result : ''),
  emptyText: (zh) => `This translation has no ${zh ? 'Chinese characters' : 'kanji'} to explain.`,
});
const srcChars = charPop({
  button: $('src-kanji'), pop: $('src-kanji-pop'), close: $('src-kanji-close'), title: $('src-kanji-title'),
  empty: $('src-kanji-empty'), list: $('src-kanji-list'), credit: $('src-kanji-credit'),
  where: 'in your text',
  lang: () => (state.sl === 'auto' ? state.detected : state.sl),
  text: () => el.source.value,
  emptyText: (zh) => `Write ${zh ? 'Chinese' : 'Japanese'} with ${zh ? 'characters' : 'kanji'}, and their meanings show here.`,
});
const closeInfo = () => tgtChars.close();

/* ---------------- Source input ---------------- */
// The text box grows with the text. The page never gets taller than the screen:
// when space runs out the translator stops growing and the text scrolls inside it.
function autosize() {
  const top = el.source.scrollTop;
  el.source.style.height = 'auto';
  el.source.style.height = el.source.scrollHeight + 'px';
  el.source.scrollTop = top;
}

function onInput(translateNow = true) {
  const len = el.source.value.length;
  el.count.textContent = `${len.toLocaleString('en-US')} / 5,000`;
  el.count.classList.toggle('is-full', len >= MAX);
  el.clear.hidden = len === 0;
  el.listenSrc.hidden = len === 0;
  autosize();
  srcChars.update();
  if (translateNow) requestTranslation();
}

el.source.addEventListener('input', (e) => {
  // Typing: drop speech that was waiting to be made, so it can't slow the keyboard down.
  lastTypedAt = Date.now();
  clearTimeout(prepareTimer);
  prepareSpeech('', null);
  ime.handleInput(e); // romaji -> kana when typing Japanese
  onInput();
});

/* ---------------- Japanese typing and drawing ---------------- */
const imeToggle = $('ime-toggle');
const drawBtn = $('draw-btn');
let imeOn = store.get('imeOn', true);
const ime = createIme({
  textarea: el.source,
  bar: $('ime-bar'),
  isActive: () => state.sl === 'ja' && imeOn,
  onChange: () => onInput(),
});
const draw = createDraw({
  pop: $('draw-pop'),
  canvas: $('draw-canvas'),
  candidates: $('draw-cands'),
  status: $('draw-status'),
  onPick: (ch) => {
    const v = el.source.value;
    const a = el.source.selectionStart ?? v.length;
    const b = el.source.selectionEnd ?? v.length;
    el.source.value = (v.slice(0, a) + ch + v.slice(b)).slice(0, MAX);
    const caret = Math.min(a + ch.length, el.source.value.length);
    el.source.setSelectionRange(caret, caret);
    ime.commitAll();
    onInput();
  },
});
drawBtn.innerHTML = icon('pen');
$('draw-close').innerHTML = icon('close');
$('draw-close').addEventListener('click', () => closeDraw());
$('draw-undo').addEventListener('click', () => draw.undo());
$('draw-clear').addEventListener('click', () => draw.clear());
function closeDraw() {
  draw.close();
  drawBtn.classList.remove('is-on');
  drawBtn.setAttribute('aria-expanded', 'false');
}
drawBtn.addEventListener('click', () => {
  if (draw.isOpen()) { closeDraw(); return; }
  draw.open();
  drawBtn.classList.add('is-on');
  drawBtn.setAttribute('aria-expanded', 'true');
});
function renderImeToggle() {
  imeToggle.textContent = imeOn ? 'あ' : 'A';
  imeToggle.classList.toggle('is-on', imeOn);
  imeToggle.setAttribute('aria-pressed', String(imeOn));
  imeToggle.setAttribute('aria-label', imeOn ? 'Romaji to Japanese is on' : 'Romaji to Japanese is off');
}
imeToggle.addEventListener('click', () => {
  imeOn = !imeOn;
  store.set('imeOn', imeOn);
  renderImeToggle();
  ime.refresh();
  toast(imeOn ? 'Typing romaji now writes Japanese' : 'Typing is left as it is');
  el.source.focus();
});
function updateJapaneseTools() {
  srcChars.update();
  tgtChars.update();
  const ja = state.sl === 'ja';
  imeToggle.hidden = !ja;
  drawBtn.hidden = !ja;
  if (!ja && draw.isOpen()) closeDraw();
  if (ja) ime.preload();
  ime.refresh();
  renderImeToggle();
}
el.clear.addEventListener('click', () => {
  el.source.value = '';
  ime.commitAll();
  onInput();
  el.source.focus();
});

/* ---------------- Speech ---------------- */
async function listen(text, code, button) {
  const problem = await speak(text, code, button);
  if (problem) toast(problem);
}
el.listenSrc.addEventListener('click', () => listen(el.source.value, effectiveSource(), el.listenSrc));
el.listenTgt.addEventListener('click', () => listen(state.result, state.tl, el.listenTgt));

/* ---------------- Copy ---------------- */
el.copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(state.result); toast('Translation copied'); }
  catch { toast('Couldn’t copy the translation'); }
});

function openDrawer(kind) {
  state.drawer = kind;
  el.drawerTitle.textContent = { voices: 'Voices', source: 'Translation provider', ai: 'AI model' }[kind];
  el.drawer.classList.add('is-open');
  el.drawer.setAttribute('aria-hidden', 'false');
  el.scrim.hidden = false;
  renderDrawer();
  el.drawerClose.focus();
}

function closeDrawer() {
  if (state.drawer === 'voices') stopSpeech();
  state.drawer = null;
  el.drawer.classList.remove('is-open');
  el.drawer.setAttribute('aria-hidden', 'true');
  el.scrim.hidden = true;
}

function renderSource() {
  el.drawerTools.replaceChildren();
  const settings = getProviderSettings();
  const intro = document.createElement('p');
  intro.className = 'voices-intro';
  intro.textContent = 'Choose where your text is sent to be translated. Tapping a provider uses it for this visit; “Make default” uses it every time you open the page. For your safety the page can only reach the services listed here and servers on this computer.';

  const sections = PROVIDER_GROUPS.map((group) => {
    const sec = document.createElement('section');
    sec.className = 'voice-group';
    const h = document.createElement('h3');
    h.textContent = group.title;
    sec.append(h);
    for (const p of group.providers) {
      const inUse = settings.id === p.id;
      const isDefault = settings.defaultId === p.id;
      const card = document.createElement('div');
      card.className = 'source-card' + (inUse ? ' is-selected' : '');
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'voice-pick';
      pick.setAttribute('role', 'radio');
      pick.setAttribute('aria-checked', String(inUse));
      pick.innerHTML = `<span class="voice-tick">${icon('check', 20)}</span><span class="src-logo-wrap">${logoFor(p)}</span><span class="voice-text"><span class="voice-name"></span><span class="source-badges"><span class="source-badge"></span></span><span class="voice-note"></span></span>`;
      pick.querySelector('.voice-name').textContent = p.name;
      pick.querySelector('.source-badge').textContent = p.privacy;
      const tone = privacyTone(p.privacy);
      if (tone) pick.querySelector('.source-badge').classList.add('tone-' + tone);
      if (isDefault) {
        const d = document.createElement('span');
        d.className = 'source-badge is-default';
        d.textContent = 'Default';
        pick.querySelector('.source-badges').prepend(d);
      }
      pick.querySelector('.voice-note').textContent = p.note;
      pick.addEventListener('click', () => {
        useProvider(p.id);
        renderSource();
        toast(`Translations now come from ${p.name}`);
        requestTranslation(true);
      });
      card.append(pick);

      if (inUse) {
        const form = document.createElement('div');
        form.className = 'source-fields';
        for (const f of p.fields || []) {
          const label = document.createElement('label');
          label.className = 'source-field';
          const span = document.createElement('span');
          span.textContent = f.label;
          let input;
          if (f.options) {
            input = document.createElement('select');
            for (const o of f.options) {
              const opt = document.createElement('option');
              opt.value = o;
              opt.textContent = o.replace(/^https?:\/\//, '');
              input.append(opt);
            }
          } else {
            input = document.createElement('input');
            input.type = f.secret ? 'password' : 'text';
            input.placeholder = f.placeholder || '';
            input.spellcheck = false;
            input.autocomplete = 'off';
          }
          input.value = settings.fields[fieldKey(p, f)] ?? '';
          input.addEventListener('change', () => {
            setProviderField(p, f, input.value.trim());
            requestTranslation(true);
          });
          label.append(span, input);
          form.append(label);
        }
        const actions = document.createElement('div');
        actions.className = 'source-actions';
        const test = document.createElement('button');
        test.type = 'button';
        test.className = 'text-btn';
        test.textContent = 'Test connection';
        test.addEventListener('click', async () => {
          test.disabled = true;
          try {
            const r = await translateText('Hello', 'en', p.id === 'apertium' ? 'es' : 'ja');
            toast(r.text ? `Works: “Hello” → “${r.text}”` : 'Connected, but no translation came back');
          } catch (err) {
            toast(isProviderError(err) ? err.message : 'Couldn’t connect');
          } finally {
            test.disabled = false;
          }
        });
        actions.append(test);
        if (!isDefault) {
          const def = document.createElement('button');
          def.type = 'button';
          def.className = 'text-btn';
          def.textContent = 'Make default';
          def.addEventListener('click', () => {
            setDefaultProvider(p.id);
            renderSource();
            toast(`${p.name} is now your default provider`);
          });
          actions.append(def);
        }
        form.append(actions);
        card.append(form);
      }
      sec.append(card);
    }
    return sec;
  });
  el.drawerList.replaceChildren(intro, ...sections);
}

function renderVoices() {
  el.drawerTools.replaceChildren();
  const intro = document.createElement('p');
  intro.className = 'voices-intro';
  intro.textContent = 'All voices run on this device; nothing you listen to is sent anywhere. Press play to hear a voice, then pick the one you like. Your chosen voices load in the background, and new translations are turned into speech ahead of time (kept in memory only, never saved).';
  const choices = getChoices();
  const sections = VOICE_GROUPS.map((group) => {
    const sec = document.createElement('section');
    sec.className = 'voice-group';
    const h = document.createElement('h3');
    h.textContent = group.title;
    sec.append(h);
    for (const v of group.voices) {
      const row = document.createElement('div');
      row.className = 'voice-row' + (choices[group.key] === v.id ? ' is-selected' : '');
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'voice-pick';
      pick.setAttribute('role', 'radio');
      pick.setAttribute('aria-checked', String(choices[group.key] === v.id));
      pick.innerHTML = `<span class="voice-tick">${icon('check', 20)}</span><span class="voice-text"><span class="voice-name"></span><span class="voice-note"></span></span>`;
      pick.querySelector('.voice-name').textContent = v.name;
      pick.querySelector('.voice-note').textContent = `${v.engine} · ${v.note}`;
      pick.addEventListener('click', () => {
        setChoice(group.key, v.id);
        renderVoices();
        toast(`${group.title}: ${v.name}`);
        scheduleWarmUp();
        if (state.result && state.resultFor) schedulePrepare(state.result, state.resultFor);
      });
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'icon-btn voice-play';
      play.innerHTML = icon('play');
      play.setAttribute('aria-label', `Play a sample of ${v.name}`);
      play.addEventListener('click', async () => {
        const problem = await speak(group.sample.text, group.sample.lang, play, v.id);
        if (problem) toast(problem);
      });
      row.append(pick, play);
      sec.append(row);
    }
    return sec;
  });
  const credits = document.createElement('p');
  credits.className = 'voices-credit';
  credits.textContent = 'Voices: Kokoro-82M (Apache 2.0); Piper Plus (MIT) with the CSS10 voice and the Tsukuyomi-chan voice (credit: Piper Plus:つくよみちゃん); eSpeak NG (GPL-3.0).';
  el.drawerList.replaceChildren(intro, ...sections, credits);
}

function renderDrawer() {
  const kind = state.drawer;
  if (kind === 'voices') { renderVoices(); return; }
  if (kind === 'source') { renderSource(); return; }
  if (kind === 'ai') { renderAiModels(); return; }
}

$('open-voices').addEventListener('click', () => openDrawer('voices'));
$('open-source').addEventListener('click', () => openDrawer('source'));
$('open-ai-models').addEventListener('click', () => openDrawer('ai'));
el.drawerClose.addEventListener('click', closeDrawer);
el.scrim.addEventListener('click', closeDrawer);


el.swap.addEventListener('click', swap);

/* ---------------- Keyboard ---------------- */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (draw.isOpen()) closeDraw();
    else if (tgtChars.isOpen()) closeInfo();
    else if (srcChars.isOpen()) srcChars.close();
    else if (state.drawer) closeDrawer();
    else if (state.picker) closePicker();
    else if (ai.open) closeAi();
  }
  if (e.ctrlKey && e.shiftKey && (e.key === 'S' || e.key === 's')) { e.preventDefault(); swap(); }
});

/* ---------------- AI model (for "Ask AI") ---------------- */
function renderAiModels() {
  el.drawerTools.replaceChildren();
  const settings = getAiSettings();
  const intro = document.createElement('p');
  intro.className = 'voices-intro';
  intro.textContent = 'Choose the AI you chat with when you tap “Ask AI”. Tapping a model uses it for this visit; “Make default” uses it every time you open the page. Your API keys are kept in this browser only and are sent only to the service they belong to. They’re ordered from most to least private: Ollama and the model in your browser keep everything on your own devices; online AI services see what you ask them.';

  const sec = document.createElement('section');
  sec.className = 'voice-group';
  for (const m of AI_MODELS) {
    const inUse = settings.id === m.id;
    const card = document.createElement('div');
    card.className = 'source-card' + (inUse ? ' is-selected' : '');
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'voice-pick';
    pick.setAttribute('role', 'radio');
    pick.setAttribute('aria-checked', String(inUse));
    pick.innerHTML = `<span class="voice-tick">${icon('check', 20)}</span><span class="src-logo-wrap">${m.logo}</span><span class="voice-text"><span class="voice-name"></span><span class="source-badges"><span class="source-badge"></span></span><span class="voice-note"></span></span>`;
    pick.querySelector('.voice-name').textContent = m.name;
    pick.querySelector('.source-badge').textContent = m.privacy;
    const tone = privacyTone(m.privacy);
    if (tone) pick.querySelector('.source-badge').classList.add('tone-' + tone);
    if (isDefaultAi(m.id)) {
      const d = document.createElement('span');
      d.className = 'source-badge is-default';
      d.textContent = 'Default';
      pick.querySelector('.source-badges').prepend(d);
    }
    pick.querySelector('.voice-note').textContent = m.note;
    pick.addEventListener('click', () => {
      useAiModel(m.id);
      renderAiModels();
      renderAiChip();
      toast(`Ask AI now uses ${m.name} for this visit`);
    });
    card.append(pick);

    if (inUse) {
      const form = document.createElement('div');
      form.className = 'source-fields';
      for (const f of m.fields) {
        const label = document.createElement('label');
        label.className = 'source-field';
        const span = document.createElement('span');
        span.textContent = f.label;
        let input;
        if (f.options) {
          input = document.createElement('select');
          for (const [value, text] of f.options) {
            const opt = document.createElement('option');
            opt.value = value;
            opt.textContent = text;
            input.append(opt);
          }
        } else {
          input = document.createElement('input');
          input.type = f.secret ? 'password' : 'text';
          input.placeholder = f.placeholder || '';
          input.spellcheck = false;
          input.autocomplete = 'off';
          if (f.listModels) {
            const list = document.createElement('datalist');
            list.id = `ai-models-${m.id}`;
            input.setAttribute('list', list.id);
            label.append(list);
          }
        }
        input.value = settings.fields[m.id + '.' + f.key] ?? '';
        input.addEventListener('change', () => {
          setAiField(m.id, f.key, input.value.trim());
          renderAiChip();
        });
        label.prepend(span);
        label.append(input);
        form.append(label);
      }
      const actions = document.createElement('div');
      actions.className = 'source-actions';
      const test = document.createElement('button');
      test.type = 'button';
      test.className = 'text-btn';
      test.textContent = m.id === 'browser' ? 'Download & test' : m.fields.some((f) => f.listModels) ? 'Test & load models' : 'Test connection';
      test.addEventListener('click', async () => {
        test.disabled = true;
        try {
          if (m.id === 'browser') onBrowserModelStatus((t) => t && toast(t));
          const names = await testAi(m.id);
          if (names === null) { toast('The AI model is ready in your browser'); return; }
          const list = form.querySelector('datalist');
          if (list) {
            list.replaceChildren(...names.map((n) => Object.assign(document.createElement('option'), { value: n })));
          }
          toast(names.length ? `Works: ${names.length} models available${list ? ' (tap the Model field to pick one)' : ''}` : 'Connected, but no models were listed');
        } catch (err) {
          if (err.ollamaBlocked) showOllamaHelp(err.ollamaBlocked, () => test.click());
          else toast(err instanceof AiError ? err.message : 'Couldn’t connect');
        } finally {
          test.disabled = false;
        }
      });
      actions.append(test);
      if (!isDefaultAi(m.id)) {
        const def = document.createElement('button');
        def.type = 'button';
        def.className = 'text-btn';
        def.textContent = 'Make default';
        def.addEventListener('click', () => {
          setDefaultAi(m.id);
          renderAiModels();
          renderAiChip();
          toast(`${m.name} is now your default AI model`);
        });
        actions.append(def);
      }
      form.append(actions);
      card.append(form);
    }
    sec.append(card);
  }
  el.drawerList.replaceChildren(intro, sec);
}

/* ---------------- Ask AI (chat panel) ---------------- */
const ai = { open: false, messages: [], context: null, controller: null };
let aiHideTimer;
const aiEl = {
  panel: $('ai-panel'), chip: $('ai-model-chip'), list: $('ai-messages'),
  sugg: $('ai-suggestions'), form: $('ai-form'), input: $('ai-input'), send: $('ai-send'), body: $('ai-body'),
  button: $('ask-ai'),
};
aiEl.button.innerHTML = `${icon('sparkle', 18)}<span>Ask AI</span>`;
$('ai-new').innerHTML = icon('refresh');
$('ai-close').innerHTML = icon('close');
aiEl.send.innerHTML = icon('send');

const SUGGESTIONS = [
  'Explain this translation',
  'Is this translation natural?',
  'Did I write it correctly?',
  'Explain the grammar',
];

function aiContextNow() {
  const m = state.resultFor;
  if (!m) return null;
  const sl = m.sl === 'auto' ? (state.detected || 'auto') : m.sl;
  return {
    sourceText: m.text,
    sourceLang: sl === 'auto' ? 'language not detected' : nameOf(sl),
    targetLang: nameOf(m.tl),
    translation: state.result,
    provider: providerName(getProviderSettings().id),
  };
}
const sameContext = (a, b) => !!a && !!b && a.sourceText === b.sourceText && a.translation === b.translation && a.targetLang === b.targetLang;

function renderAiChip() {
  const { name, model } = currentAiLabel();
  aiEl.chip.innerHTML = `${icon('chip', 16)}<span></span>`;
  aiEl.chip.querySelector('span').textContent = model && model !== name ? `${name} · ${model}` : name;
}

// Minimal, safe formatting for answers: **bold**, `code` and line breaks.
function formatAnswer(text) {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/^#{1,6}\s+(.+)$/gm, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function aiBubble(role, text) {
  const b = document.createElement('div');
  b.className = 'ai-msg ' + role;
  if (role === 'assistant') b.innerHTML = formatAnswer(text);
  else b.textContent = text;
  return b;
}


function renderAiChat() {
  aiEl.list.replaceChildren(...ai.messages.map((m) => aiBubble(m.role, m.content)));
  aiEl.sugg.replaceChildren();
  if (!aiReady()) {
    const note = document.createElement('div');
    note.className = 'ai-note';
    const p = document.createElement('p');
    p.textContent = `To chat, add your ${currentAiLabel().name} API key first, or pick a model that needs no key.`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'text-btn';
    btn.textContent = 'Choose AI model';
    btn.addEventListener('click', () => openDrawer('ai'));
    note.append(p, btn);
    aiEl.list.append(note);
    return;
  }
  if (!ai.messages.length) {
    SUGGESTIONS.forEach((s, i) => {
      const chip = document.createElement('button');
      chip.style.setProperty('--i', i);
      chip.type = 'button';
      chip.className = 'ai-suggestion';
      chip.textContent = s;
      chip.addEventListener('click', () => sendToAi(s));
      aiEl.sugg.append(chip);
    });
  }
}

function setAiBusy(busy) {
  aiEl.send.innerHTML = icon(busy ? 'stop' : 'send');
  aiEl.send.setAttribute('aria-label', busy ? 'Stop' : 'Send');
  aiEl.send.classList.toggle('is-busy', busy);
}

function openAi() {
  const ctx = aiContextNow();
  if (!sameContext(ctx, ai.context)) { stopAi(); ai.messages = []; ai.context = ctx; }
  ai.open = true;
  clearTimeout(aiHideTimer);
  aiEl.panel.hidden = false;
  void aiEl.panel.offsetHeight; // start from the closed state, so the box glides open
  aiEl.panel.classList.add('is-open');
  aiEl.button.setAttribute('aria-expanded', 'true');
  document.body.classList.add('ai-open');
  renderAiChip();
  renderAiChat();
  aiEl.input.focus();
}

function closeAi() {
  ai.open = false;
  aiEl.panel.classList.remove('is-open');
  // Hide it once it has glided shut (the timer also covers reduced motion and background tabs).
  clearTimeout(aiHideTimer);
  aiHideTimer = setTimeout(() => { if (!ai.open) aiEl.panel.hidden = true; }, 360);
  aiEl.button.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('ai-open');
}

function stopAi() {
  if (ai.controller) ai.controller.abort();
  ai.controller = null;
  setAiBusy(false);
}

async function sendToAi(text) {
  text = text.trim();
  if (!text || ai.controller || !ai.context) return;
  if (!aiReady()) { renderAiChat(); return; }
  ai.messages.push({ role: 'user', content: text });
  aiEl.input.value = '';
  autosizeAi();
  renderAiChat();
  aiEl.list.querySelector('.ai-msg.user:last-of-type')?.classList.add('is-new');
  const bubble = aiBubble('assistant', '');
  bubble.classList.add('is-typing', 'is-new');
  aiEl.list.append(bubble);
  aiEl.body.scrollTop = aiEl.body.scrollHeight;

  const controller = new AbortController();
  ai.controller = controller;
  setAiBusy(true);
  let answer = '';
  // The model in the browser may first have to be downloaded: show how far along it is.
  onBrowserModelStatus((t) => { if (!answer) bubble.textContent = t; });
  try {
    const full = await chat({
      system: systemPrompt(ai.context),
      messages: ai.messages.map((m) => ({ role: m.role, content: m.content })),
      signal: controller.signal,
      onText: (piece) => {
        answer += piece;
        bubble.classList.remove('is-typing');
        bubble.innerHTML = formatAnswer(answer);
        const nearBottom = aiEl.body.scrollHeight - aiEl.body.scrollTop - aiEl.body.clientHeight < 80;
        if (nearBottom) aiEl.body.scrollTop = aiEl.body.scrollHeight;
      },
    });
    answer = full || answer;
    if (!answer.trim()) throw new AiError('The AI didn’t answer. Try again.');
    ai.messages.push({ role: 'assistant', content: answer });
  } catch (err) {
    if (controller.signal.aborted) {
      // Stopped: keep what arrived so far as the answer.
      if (answer.trim()) ai.messages.push({ role: 'assistant', content: answer });
      else ai.messages.pop();
    } else {
      ai.messages.pop(); // the question goes back into the box, to try again
      aiEl.input.value = text;
      autosizeAi();
      bubble.remove();
      const e = document.createElement('div');
      e.className = 'ai-msg error';
      e.textContent = err instanceof AiError ? err.message : 'Something went wrong. Try again.';
      aiEl.list.append(e);
      if (err.ollamaBlocked) showOllamaHelp(err.ollamaBlocked, () => aiEl.form.requestSubmit());
    }
  } finally {
    if (ai.controller === controller) ai.controller = null;
    setAiBusy(false);
    if (ai.open) {
      const errors = [...aiEl.list.querySelectorAll('.ai-msg.error')];
      renderAiChat();
      aiEl.list.append(...errors);
      aiEl.body.scrollTop = aiEl.body.scrollHeight;
    }
  }
}

function autosizeAi() {
  aiEl.input.style.height = 'auto';
  aiEl.input.style.height = Math.min(aiEl.input.scrollHeight, 160) + 'px';
}

aiEl.button.addEventListener('click', () => (ai.open ? closeAi() : openAi()));
$('ai-close').addEventListener('click', closeAi);
$('ai-new').addEventListener('click', () => { stopAi(); ai.messages = []; ai.context = aiContextNow(); renderAiChat(); aiEl.input.focus(); });
aiEl.chip.addEventListener('click', () => openDrawer('ai'));
aiEl.form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (ai.controller) stopAi();
  else sendToAi(aiEl.input.value);
});
aiEl.input.addEventListener('input', autosizeAi);
aiEl.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); aiEl.form.requestSubmit(); }
});

/* ---------------- Address bar ---------------- */
let urlTimer;
function syncUrl() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const p = new URLSearchParams();
    p.set('sl', state.sl);
    p.set('tl', state.tl);
    if (el.source.value) p.set('text', el.source.value);
    p.set('op', 'translate');
    history.replaceState(null, '', `${location.pathname}?${p}`);
  }, 300);
}

/* ---------------- Start ---------------- */
if (state.sl !== 'auto' && !state.srcRecent.includes(state.sl)) state.srcRecent = pushRecent(state.srcRecent, state.sl);
if (!state.tgtRecent.includes(state.tl)) state.tgtRecent = pushRecent(state.tgtRecent, state.tl);
if (state.sl === state.tl) state.tl = pickOther(state.sl);

renderLangbar();
const initialText = params.get('text');
if (initialText) {
  el.source.value = initialText.slice(0, MAX);
  ime.commitAll();
  onInput();
} else {
  onInput(false);
}
window.addEventListener('resize', autosize);
