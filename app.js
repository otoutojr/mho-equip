/* 融光工房 ― UI */
'use strict';
const APP_VERSION = '2026.12.26-3';
const STORE_KEY = 'mho-equip:v1';
const PART_JP = { head: '頭', body: '胴', arm: '腕', waist: '腰', leg: '脚' };
const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'style') n.setAttribute('style', v); else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  for (const c of children) if (c != null && c !== false) n.append(c);
  return n;
};
const fmtInt = (v) => Math.round(v).toLocaleString('ja-JP');

// 武器種アイコン（自作のシルエット。24×24、塗りは currentColor）
const WICON = {
  '大剣': '<g transform="rotate(45 12 12)"><path d="M8.2 4.2 12 .8l3.8 3.4V15H8.2z"/><path d="M5.6 15h12.8v2.2H5.6z"/><path d="M10.9 17.2h2.2v4.4h-2.2z"/><circle cx="12" cy="22.3" r="1.5"/></g>',
  '太刀': '<g transform="rotate(45 12 12)"><path d="M11.1-1.2c2.3 4.6 2.7 10.6 2.2 16.6h-2.4c.6-5.6.7-11.2.2-16.6z"/><path d="M9.4 15.4h5.2v1.7H9.4z"/><path d="M11 17.1h2.1v6.6H11z"/></g>',
  '双剣': '<g transform="translate(12 12) scale(.92) translate(-12 -12)"><g transform="rotate(38 12 12)"><path d="M10.6 3.4 12 1.8l1.4 1.600v10h-2.800z"/><path d="M8.800 13.400h6.400v1.700H8.800z"/><path d="M11 15.100h2v4.900h-2z"/></g><g transform="rotate(-38 12 12)"><path d="M10.6 3.4 12 1.8l1.4 1.600v10h-2.800z"/><path d="M8.800 13.400h6.400v1.700H8.800z"/><path d="M11 15.100h2v4.900h-2z"/></g></g>',
  'ランス': '<g transform="rotate(45 12 12)"><path d="M12-1.5 14.6 13H9.4z"/><path d="M8 13h8l-1.3 2.6H9.3z"/><path d="M11 15.6h2v7h-2z"/></g><path d="M3.2 12.6c2.2.5 4.3.5 6.4-.4.6 3.6-.6 6.6-3.4 8.6-2.6-1.9-3.7-4.6-3-8.2z"/>',
  'ハンマー': '<g transform="translate(12 12) rotate(35) scale(.82) translate(-12 -12)"><path d="M3.800 1.600h16.400c.8 0 1.400.6 1.400 1.400v7c0 .8-.6 1.400-1.400 1.400H3.800c-.8 0-1.400-.6-1.400-1.400V3c0-.8.6-1.400 1.400-1.400z"/><path d="M10.700 11.400h2.600V23h-2.600z"/><path d="M9.800 22.400h4.400v2.200H9.800z"/></g>',
  'チャージアックス': '<g transform="rotate(35 12 12)"><path d="M10.9 1h2.2v22h-2.2z"/><path d="M13.1 2.4c5.4.6 8 3.4 8 6.6s-2.6 6-8 6.6z"/><path d="M10.9 4.6 6 6.2v5.6l4.9 1.6z"/></g>',
  'ヘビィボウガン': '<path d="M1 9h13.600V7.200h4.600V9h3.800v4h-3.600l-1 2.200h-3.800L13 20H9.200l1.600-4.800H6.200V13H1z"/><path d="M6.600 4.800h7v1.600h-7z"/>',
  '弓': '<path d="M6.400 1.600C15.800 4.400 19.600 8 19.600 12s-3.800 7.600-13.200 10.400l-.5-1.700C13.600 18.200 17.400 15.200 17.400 12S13.600 5.800 5.900 3.300z"/><path d="M5.700 2.400h1v19.200h-1z"/><path d="M2 11.300h15v1.400H2z"/><path d="M16.400 9.200 21.600 12l-5.200 2.800z"/>',
};
function wicon(type) {
  const span = document.createElement('span');
  span.innerHTML = `<svg class="wicon" viewBox="0 0 24 24" aria-hidden="true">${WICON[type] || ''}</svg>`;
  return span.firstChild;
}
// 行の左の札：武器は武器種アイコン（属性の色）、防具は部位の字
function plate(part, weaponType) {
  if (part === '武器') return el('span', { class: 'plate weapon', role: 'img', 'aria-label': '武器' }, wicon(weaponType || charWeaponType(currentChar())));
  return el('span', { class: 'plate', text: part });
}
// スキルの段位：on個を塗り、指定Lv（want）に届いていない分は朱の斜線で示す
function pips(on, max, want = 0) {
  const box = el('span', { class: 'pips', 'aria-hidden': 'true' });
  for (let i = 0; i < max; i++) box.append(el('i', { class: i < on ? 'on' : (i < want ? 'miss' : '') }));
  return box;
}

// レア16・17は日付で開く（ランクでは決まらない）。開く前でも、先に組み方を見られるように切り替えを出す（state.plan）
const SEASON_CAPS = [{ cap: 16, from: '2027-01-10T05:00:00+09:00', day: '1/10' }, { cap: 17, from: '2027-01-17T05:00:00+09:00', day: '1/17' }];
const capOpened = (cap) => { const x = SEASON_CAPS.find(v => v.cap === cap); return !x || Date.now() >= Date.parse(x.from); };
const state = loadState();
let DATA = null;
let MON_ICONS = {};
let CHAR_ICONS = {};
let worker = null;
let reqId = 0;
const cur = { armor: null, goal: null, weapon: null, goalWeapon: null, elemDps: {}, free: null };

function loadState() {
  const def = { char: 'hero', heroWeapon: 'hbg', heroElement: '火', rank: 56, target: 'normal', view: 'calc', seen: false, wants: {}, fix: { weapons: {}, armor: {}, rankCap: null } };
  let had = false;
  try { had = !!localStorage.getItem(STORE_KEY); } catch {}
  let st;
  try { st = Object.assign(def, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch { st = def; }
  if (st.charId) { if (st.charId.startsWith('hero_')) { st.char = 'hero'; st.heroWeapon = st.charId.slice(5); } else st.char = st.charId; delete st.charId; }
  for (const k of ['defeated', 'tune', 'map', 'orbTier', 'guildLv']) delete st[k];
  if (st.plan && !capOpened(st.plan)) st.plan = null; // まだ開いていないレアの下見は、開き直したら今のレアに戻す
  if (had && st.rank > 1) st.seen = true; // 前のデザインから使っている人には選択欄を閉じた状態で出す
  return st;
}
function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} }

async function loadData() {
  const q = `?v=${APP_VERSION}`;
  const [armor, skills, monsters, characters] = await Promise.all(
    ['armor', 'skills', 'monsters', 'characters'].map(n => fetch(`data/${n}.json${q}`).then(r => { if (!r.ok) throw new Error(n); return r.json(); }))
  );
  const [weapons, builds, esou] = await Promise.all(['weapons', 'builds', 'esou'].map(n => fetch(`data/${n}.json${q}`).then(r => (r.ok ? r.json() : null)).catch(() => null)));
  // 置いてあるモンスターの印の一覧（シリーズ名→拡張子）。無ければ仮の印だけ
  MON_ICONS = await fetch(`icons/mon/manifest.json${q}`).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  // キャラの顔アイコン（名前→拡張子）
  CHAR_ICONS = await fetch(`icons/char/manifest.json${q}`).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  return { armor, skills, monsters, characters, weapons, builds, esou };
}

function init() {
  loadData().then((d) => {
    DATA = d;
    BASE = { weapons: d.weapons ? JSON.stringify(d.weapons) : null, armor: JSON.stringify(d.armor) };
    applyFixes(false);
    if (!currentChar()) { state.char = 'hero'; state.heroWeapon = 'hbg'; }
    worker = new Worker('solver.js?v=' + APP_VERSION);
    worker.onmessage = onWorkerMessage;
    worker.postMessage({ type: 'init', armor: d.armor, skills: d.skills });
    renderRoster();
    renderPicker();
    renderRank(true);
    bindControls();
    renderPriorities();
    renderWants();
    solve();
  }).catch((err) => {
    $('#resultHint').textContent = `データを読み込めませんでした（${err.message}）。通信状態を確認して開き直してください。`;
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* ---------- 選択（上の1行と、「変更」で開く選択欄） ---------- */
const HERO_WEAPONS = [['gs', '大剣'], ['ls', '太刀'], ['db', '双剣'], ['lance', 'ランス'], ['hammer', 'ハンマー'], ['cb', 'チャアク'], ['hbg', 'ヘビィ'], ['bow', '弓']];
const HERO_ELEMENTS = ['火', '水', '雷', '氷', '龍'];
const CHAR_ORDER = ['yumia', 'pepe', 'fiya', 'stiria', 'midori', 'luca', 'cless', 'ensho', 'akenia', 'lord', 'haze', 'raya', 'madre', 'folio', 'brix', 'ryunosuke'];
const SHORT_WEAPON = { 'ヘビィボウガン': 'ヘビィ', 'チャージアックス': 'チャアク' };
const WEAPON_TYPE = { hbg: 'ヘビィボウガン', ls: '太刀', gs: '大剣', db: '双剣', lance: 'ランス', hammer: 'ハンマー', cb: 'チャージアックス', bow: '弓' };
function heroElement() { return HERO_ELEMENTS.includes(state.heroElement) ? state.heroElement : '火'; }
function charId() { return state.char === 'hero' ? `hero_${state.heroWeapon}` : state.char; }
function currentChar() { return DATA.characters.characters.find(c => c.id === charId()); }
function charElement(c) { return c.elementSelectable ? heroElement() : (c.element || '無'); }
function charWeaponType(c) { return c.elementSelectable ? WEAPON_TYPE[state.heroWeapon] : c.weapon; }
function uniqueChars() {
  const pos = (id) => { const i = CHAR_ORDER.indexOf(id); return i < 0 ? 99 : i; };
  return DATA.characters.characters.filter(c => !c.id.startsWith('hero_')).sort((a, b) => pos(a.id) - pos(b.id));
}
function selectChar(next) { Object.assign(state, next); saveState(); cur.elemDps = {}; wantOpen = false; renderRoster(); renderPicker(); renderPriorities(); solve(); }
function chip(label, selected, onclick, lead = null, cls = 'chip') { return el('button', { type: 'button', class: cls, 'aria-pressed': String(selected), onclick }, lead, label); }
const eldot = (e) => el('span', { class: 'eldot', 'data-el': e, 'aria-hidden': 'true', text: e });
// キャラの顔アイコン。icons/char/<名前>.拡張子 が置いてあれば丸い顔写真、無ければ属性ドット
function charFace(name, elem) {
  const ext = CHAR_ICONS[name];
  if (!ext) return eldot(elem);
  const wrap = el('span', { class: 'cface', 'aria-hidden': 'true' });
  const img = new Image(); img.className = 'cface-img'; img.alt = '';
  img.src = 'icons/char/' + encodeURIComponent(name) + '.' + ext + '?v=' + APP_VERSION;
  img.onerror = () => { wrap.innerHTML = ''; wrap.append(eldot(elem)); };
  wrap.append(img);
  return wrap;
}
const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
// 一番上の1行：いま何を見ているか
function renderWho() {
  const c = currentChar();
  const wt = SHORT_WEAPON[charWeaponType(c)] || charWeaponType(c);
  $('#whoName').textContent = `${c.elementSelectable ? '主人公' : c.name}・${wt}・${charElement(c)}`;
  $('#whoSub').textContent = `ランク${state.rank}・レア${rankCap()}まで`;
  // 属性の色は判子と武器の札（と属性を選ぶ札）だけに使う。朱（強化が要る所）と混ざらないように、ほかは墨と紙
  const e = charElement(c);
  document.documentElement.dataset.el = HERO_ELEMENTS.includes(e) ? e : '無';
  const stamp = $('#elStamp');
  const mark = HERO_ELEMENTS.includes(e) ? e : '';
  if (stamp.textContent !== mark) {
    stamp.textContent = mark;
    if (mark) { stamp.classList.remove('hit'); void stamp.offsetWidth; stamp.classList.add('hit'); } // 属性が変わったときだけ「ぽん」と押す（動きは CSS 側）
  }
}
// 上の帯：よく使うキャラを並べて、1回押すだけで切り替える（主人公はいつも先頭）。並べるキャラは下の札で選ぶ。
// state.roster が無いうちは ROSTER_DEFAULT（運営の手持ち）
const ROSTER_DEFAULT = ['pepe', 'fiya', 'stiria', 'midori', 'luca', 'cless', 'ensho', 'akenia', 'madre'];
const rosterIds = () => (Array.isArray(state.roster) ? state.roster : ROSTER_DEFAULT);
function renderRoster() {
  const box = $('#roster'), x = box.scrollLeft;
  box.innerHTML = '';
  // 選んである札は見出しを兼ねる：名前の下に武器と属性を出す
  const cc = currentChar(), subNow = `${SHORT_WEAPON[charWeaponType(cc)] || charWeaponType(cc)}・${charElement(cc)}`;
  const mk = (label, elem, on, fn, face = null) => {
    const lead = face || el('span', { class: 'rdot', 'aria-hidden': 'true', text: elem });
    const b = el('button', { type: 'button', class: 'rchip', 'aria-pressed': String(on), onclick: fn }, lead,
      on ? el('span', { class: 'rtext' }, el('span', { text: label }), el('span', { class: 'rsub', text: subNow })) : label);
    b.dataset.el = elem;
    return b;
  };
  // 主人公は、選んであるときにもう一度押すと武器と属性を選ぶ札が開く
  box.append(mk('主人公', heroElement(), state.char === 'hero', () => { if (state.char === 'hero') setPicker(true, '#heroSel'); else selectChar({ char: 'hero' }); }));
  const ids = rosterIds();
  for (const c of uniqueChars()) {
    if (!ids.includes(c.id) && state.char !== c.id) continue; // 並べていないキャラも、見ている間だけは出す
    const ce = HERO_ELEMENTS.includes(c.element) ? c.element : '無';
    box.append(mk(c.name, ce, state.char === c.id, () => { if (state.char !== c.id) selectChar({ char: c.id }); }, charFace(c.name, ce)));
  }
  box.append(el('button', { type: 'button', class: 'rchip more', 'aria-label': 'ほかのキャラやランクを選ぶ', onclick: () => setPicker(true, '#charHd'), text: '＋' }));
  box.scrollLeft = x;
  // 選んだ札が端で切れているときだけ、真ん中まで送る（位置を覚えやすいように、見えているときは動かさない）
  const on = box.querySelector('[aria-pressed="true"]');
  if (on && (on.offsetLeft < x + 16 || on.offsetLeft + on.offsetWidth > x + box.clientWidth - 16)) {
    const to = Math.max(0, on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2);
    if (box.scrollTo) box.scrollTo({ left: to, behavior: reduceMotion() ? 'auto' : 'smooth' }); else box.scrollLeft = to;
  }
}
// 下から出る札（dialog）。キャラは押した時点で切り替わるので「決定」は無い。外側を押すか「閉じる」で閉じる
let rosterEditing = false, pickClosing = null;
function setPicker(open, to) {
  const d = $('#picker');
  clearTimeout(pickClosing); d.classList.remove('closing'); // 閉じかけの途中で押し直されたら、閉じるのをやめる
  if (open) {
    rosterEditing = false; renderPicker();
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    d.scrollTop = 0;
    const tgt = to && $(to); // 主人公の札や「＋」から開いたときは、その所まで送る
    if (tgt && !tgt.hidden) d.scrollTop = Math.max(0, tgt.getBoundingClientRect().top - d.getBoundingClientRect().top - 12);
    d.firstElementChild.focus({ preventScroll: true }); // 最初のボタンに枠が出ないように、札そのものに焦点を置く
    $('#editBtn').setAttribute('aria-expanded', 'true');
    return;
  }
  if (!d.open) return;
  const done = () => { d.classList.remove('closing'); if (d.close) d.close(); else { d.removeAttribute('open'); onPickerClosed(); } };
  if (reduceMotion() || !d.close) done(); else { d.classList.add('closing'); pickClosing = setTimeout(done, 160); } // 下へ引っこむ動き（style.css の .closing）のあとで閉じる
}
function onPickerClosed() {
  $('#editBtn').setAttribute('aria-expanded', 'false');
  if (!state.seen) { state.seen = true; saveState(); }
}
function renderPicker() {
  const box = $('#charTabs'); box.innerHTML = '';
  const ids = rosterIds();
  const eb = $('#rosterEdit');
  eb.setAttribute('aria-pressed', String(rosterEditing));
  eb.textContent = rosterEditing ? '選び終わる' : '上に並べるキャラを選ぶ';
  const cchip = (label, elem, on, fn, face = null) => { const b = chip(el('span', { text: label }), on, fn, face || eldot(elem), 'face'); b.dataset.el = elem; return b; };
  const elemOf = (c) => (HERO_ELEMENTS.includes(c.element) ? c.element : '無');
  if (rosterEditing) {
    // 押すたびに、上の帯に並べる・並べないが切り替わる（塗ってあるのが並べるキャラ）
    for (const c of uniqueChars()) {
      const on = ids.includes(c.id);
      box.append(cchip(c.name, elemOf(c), on, () => { state.roster = on ? rosterIds().filter(x => x !== c.id) : [...rosterIds(), c.id]; saveState(); renderPicker(); renderRoster(); }, charFace(c.name, elemOf(c))));
    }
  } else {
    box.append(cchip('主人公', heroElement(), state.char === 'hero', () => selectChar({ char: 'hero' }))); // 主人公は武器と属性を選ぶので開いたまま
    const all = uniqueChars();
    for (const c of [...all.filter(x => ids.includes(x.id)), ...all.filter(x => !ids.includes(x.id))]) {
      box.append(cchip(c.name, elemOf(c), state.char === c.id, () => { selectChar({ char: c.id }); setPicker(false); }, charFace(c.name, elemOf(c))));
    }
  }
  $('#heroSel').hidden = state.char !== 'hero' || rosterEditing;
  const wt = $('#weaponTabs'); wt.innerHTML = '';
  for (const [id, label] of HERO_WEAPONS) wt.append(chip(label, state.heroWeapon === id, () => selectChar({ heroWeapon: id }), wicon(WEAPON_TYPE[id])));
  const et = $('#elementTabs'); et.innerHTML = '';
  for (const e of HERO_ELEMENTS) { const b = chip(`${e}属性`, heroElement() === e, () => selectChar({ heroElement: e }), eldot(e), 'chip el'); b.dataset.el = e; et.append(b); }
}
// 主人公だけ：属性ごとのDPS目安（押すとその属性に切り替え）
function renderElemFold() {
  const c = currentChar(), fold = $('#foldElem');
  if (!c.elementSelectable) { fold.hidden = true; return; }
  const now = heroElement();
  const rows = HERO_ELEMENTS.map(e => ({ e, v: e === now ? mainDps() : cur.elemDps[e] }));
  // 5属性とも同じ数字（鋭精武器など）なら、比べる意味が無いので出さない。数字がそろうまでも出さない
  const vs = rows.map(r => r.v);
  fold.hidden = vs.some(v => v == null) || Math.max(...vs) - Math.min(...vs) <= 0.5;
  if (fold.hidden) return;
  const box = $('#elemList'); box.innerHTML = '';
  rows.sort((a, b) => (b.v || 0) - (a.v || 0));
  for (const { e, v } of rows) {
    const on = now === e;
    box.append(el('button', { type: 'button', class: 'rowBtn', 'aria-pressed': String(on), onclick: () => { if (!on) selectChar({ heroElement: e }); } },
      el('span', { class: 'rowMain elRow' }, eldot(e), `${e}属性${on ? '（今の選択）' : ''}`),
      el('span', { class: 'rowSide', text: v ? fmtInt(v) : '―' })));
  }
}

/* ---------- 入れたいスキル（スキルごとに「Lvいくつ以上」を指定） ---------- */
// 主人公の「火属性ダメージUP」は、属性を変えても付いてくるように {属性} で持つ
function wantKey(c, name) { return c.elementSelectable && name === `${charElement(c)}属性ダメージUP` ? '{属性}属性ダメージUP' : name; }
function wantsFor(c, elem = charElement(c)) {
  const out = {};
  for (const [k, lv] of Object.entries((state.wants || {})[c.id] || {})) out[k.replace('{属性}', elem)] = lv;
  return out;
}
const skillMaxLv = (name) => { const sk = DATA.skills.skills.find(x => x.name === name); return Math.min(8, (sk && sk.maxLv) || 7); };
let wantOpen = false, wantCat = '効く順', wantTimer = null, wantMode = 'in';
// 外すスキル（全キャラ共通）。このスキルが1でも付く防具・組み合わせは使わない（体力が減る融光怪力など）
const banList = () => (state.ban = state.ban || []);
// 画面の下に短く出る知らせ。押し間違いは「元に戻す」で戻せる
let toastTimer = null;
function toast(text, undo) {
  let t = $('#toast');
  if (!t) { t = el('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.innerHTML = ''; t.classList.remove('out');
  t.append(el('span', { text }));
  if (undo) t.append(el('button', { type: 'button', class: 'toastUndo', onclick: () => { hideToast(); undo(); }, text: '元に戻す' }));
  t.hidden = false; void t.offsetWidth; t.classList.add('in');
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 4500);
}
function hideToast() {
  const t = $('#toast'); if (!t || t.hidden) return;
  clearTimeout(toastTimer); t.classList.remove('in'); t.classList.add('out');
  toastTimer = setTimeout(() => { t.hidden = true; t.classList.remove('out'); }, reduceMotion() ? 0 : 180);
}
function setBan(name, on, quiet) {
  const b = banList(), i = b.indexOf(name);
  if (on && i < 0 && !quiet) toast(`${name}を外しました`, () => setBan(name, false, true));
  if (on && i < 0) b.push(name); if (!on && i >= 0) b.splice(i, 1);
  saveState();
  cur.armor = null; cur.free = null;
  renderWants();
  clearTimeout(wantTimer); wantTimer = setTimeout(() => { cur.elemDps = {}; solve(); }, 250);
}
function setWant(name, lv, quiet) {
  const c = currentChar();
  state.wants = state.wants || {};
  const raw = (state.wants[c.id] = state.wants[c.id] || {});
  const k = wantKey(c, name);
  const prev = raw[k] || 0;
  if (!quiet && !prev && lv > 0) toast(`${name}を指定しました`, () => setWant(name, 0, true));
  if (!quiet && prev && lv <= 0) toast(`${name}の指定を外しました`, () => setWant(name, prev, true));
  if (lv <= 0) delete raw[k]; else raw[k] = Math.min(lv, skillMaxLv(name));
  saveState();
  cur.armor = null; cur.free = null;
  renderWants();
  clearTimeout(wantTimer); wantTimer = setTimeout(() => { cur.elemDps = {}; solve(); }, 250);
}
// 防具かセットスキルで付けられるスキルの名前
let armorSkillSet = null;
function armorSkillNames() {
  if (!armorSkillSet) {
    const set = new Set();
    for (const sr of DATA.armor.series) for (const p of sr.pieces) for (const k of p.skills) set.add(k.name);
    for (const st of (DATA.armor.sets || [])) for (const b of (st.bonuses || [])) if (b.skill) set.add(b.skill);
    for (const n of [...set]) if (n.startsWith('冒険団の力')) set.delete(n);
    armorSkillSet = set;
  }
  return armorSkillSet;
}
let shook = '', lastWant = {};
const WANT_CATS = ['効く順', '火力', '会心', '弾・矢', '生存', 'その他'];
function renderWants() {
  const c = currentChar();
  const box = $('#wantList'); box.innerHTML = '';
  const wants = wantsFor(c);
  const names = Object.keys(wants);
  const got = new Map(((cur.armor && cur.armor.wants) || []).map(w => [w.skill, w.lv]));
  let short = 0, shakeNow = false;
  for (const name of names) {
    const lv = wants[name], max = skillMaxLv(name);
    const have = cur.armor ? Math.min(got.get(name) || 0, lv) : lv; // 計算中は指定どおりに描く
    const miss = have < lv; if (miss) short++;
    const plus = el('button', { type: 'button', class: 'step', 'aria-label': `${name}の指定を1上げる`, onclick: () => setWant(name, lv + 1), text: '＋' });
    if (lv >= max) plus.disabled = true;
    const shake = miss && shook !== cur.key && !esouPending(); if (shake) shakeNow = true; // 届かない指定は、答えが出たときに1回だけ揺らす
    box.append(el('div', { class: 'want' + (shake ? ' shake' : '') },
      el('div', { class: 'wantName' }, name, miss ? el('span', { class: 'note need', text: (names.length > 1 ? 'ほかの指定と合わせると' : '今のランクでは') + (have ? `Lv${have}まで` : '付けられない') }) : null),
      el('button', { type: 'button', class: 'step', 'aria-label': lv > 1 ? `${name}の指定を1下げる` : `${name}の指定を外す`, onclick: () => setWant(name, lv - 1), text: lv > 1 ? '−' : '×' }),
      el('div', { class: 'wantLv' }, pips(have, max, lv), el('span', { class: 'lv' + (lastWant[name] && lastWant[name] !== lv ? (lv > lastWant[name] ? ' tickUp' : ' tickDown') : ''), text: `Lv${lv}以上` })),
      plus));
  }
  if (shakeNow) shook = cur.key;
  lastWant = { ...wants };
  for (const name of banList()) {
    box.append(el('div', { class: 'want ban' },
      el('div', { class: 'wantName' }, name),
      el('button', { type: 'button', class: 'step', 'aria-label': `${name}を外すのをやめる`, onclick: () => setBan(name, false), text: '×' }),
      el('div', { class: 'wantLv' }, el('span', { class: 'lv out', text: '外す' }))));
  }
  box.append(el('button', { type: 'button', class: 'addBtn', 'aria-expanded': String(wantOpen), 'aria-controls': 'wantPicker',
    onclick: () => { wantOpen = !wantOpen; renderWants(); }, text: 'スキルを指定' }));
  renderWantPicker(c, wants);
  // 下の1行：指定が効いているか、指定なしの最強とどれだけ違うか
  const note = $('#wantNote');
  if (!names.length) { note.textContent = ''; return; } // 外すだけのときは一言も出さない
  if (!cur.armor || esouPending()) { note.innerHTML = ''; note.append(waitDots()); return; }
  if (short) { note.innerHTML = ''; note.append(el('span', { class: 'need', text: '届かない指定があります。' }), '一番近い装備を出しています。'); return; }
  if (cur.free) {
    const a = mainDps(), f = fullDps(cur.weapon, cur.free.score, cur.free.totals);
    note.textContent = f - a > 0.5 ? `指定なしの最強（${fmtInt(f)}）より ${fmtPct((a / f - 1) * 100)}。` : '指定なしの最強と同じDPS。';
  } else note.textContent = '';
}
function renderWantPicker(c, wants) {
  const pk = $('#wantPicker'); pk.hidden = !wantOpen;
  if (!wantOpen) return;
  const cats = $('#wantCats'); cats.innerHTML = '';
  const modes = el('div', { class: 'chips modes', role: 'group', 'aria-label': '入れる・外す' });
  modes.append(chip('入れる', wantMode === 'in', () => { wantMode = 'in'; renderWants(); }), chip('外す', wantMode === 'out', () => { wantMode = 'out'; renderWants(); }));
  cats.append(modes);
  for (const k of WANT_CATS) cats.append(chip(k, wantCat === k, () => { wantCat = k; renderWants(); }));
  const W = effectiveWeights(c);
  const maxGain = (n) => { const a = W[n]; return a && a.length ? a[a.length - 1] : 0; };
  const banned = new Set(banList());
  let list = [...armorSkillNames()].filter(n => !(n in wants) && !banned.has(n));
  if (wantCat === '効く順') list = list.filter(n => maxGain(n) > 0.3).sort((a, b) => maxGain(b) - maxGain(a));
  else list = list.filter(n => { const sk = DATA.skills.skills.find(x => x.name === n); return ((sk && sk.category) || 'その他') === wantCat; }).sort((a, b) => a.localeCompare(b, 'ja'));
  const box = $('#wantChoices'); box.innerHTML = '';
  for (const n of list) {
    const g = maxGain(n);
    box.append(el('button', { type: 'button', class: 'rowBtn', onclick: () => { wantOpen = false; if (wantMode === 'out') setBan(n, true); else setWant(n, 1); } },
      el('span', { class: 'rowMain', text: n }),
      el('span', { class: 'rowSide', text: (g > 0.3 && c.scoreMode === 'log' ? `最大で${fmtGain(g)}・` : '') + `Lv${skillMaxLv(n)}まで` })));
  }
  if (!list.length) box.append(el('p', { class: 'note', text: wantCat === '効く順' ? 'このキャラのDPSに効くスキルは、もう全部指定しています。' : 'この種類のスキルはありません。' }));
}

/* ---------- ダメージモデル ---------- */
// アウかる（mhnowcalc.com）の期待値の式に合わせる。
//   物理 = 攻撃力 ×(1 + 与ダメ合計)×(1 + 会心率×0.25)
//   属性 = (属性値 + 属性攻撃力の加算)×(1 + 与ダメ合計 + 属性ダメージUP)×(1 + 会心率×(0.25 + 会心撃【属性】))
// 与ダメ系スキルは掛け算ではなく全部足し算。条件付きスキルは「効果が続いている割合」（キャラごとの見積もり）を掛ける。
// 属性ダメージの割合はキャラごとの見積もり（elementShare）。攻撃力:属性値＝2:1 の武器でその割合になるよう、属性側に倍率 s を掛ける
// 肉質：弱点の属性は物理より通る。アウかるのモンスター肉質図鑑（ゲームの肉質表、38体）で、いちばん通る属性の肉質 ÷ 物理の肉質は
// 通常種で約1.25倍（弱点部位の中央値）、融光種で約6倍（融光種は弱点属性だけ肉質が300〜500）。弱点の属性で戦う前提で、属性側にこの倍率も掛ける
const HITZONE = { normal: 1.25, yuko: 6 };
const BASE_AFF = 15;   // 基本の会心率（アウかるの既定値）
const CORE_CAP = 22.5; // 主人公などのコアパッシブ（会心率1%→与ダメ+0.25%）の上限
function skillDef(name) { return DATA.skills.skills.find(s => s.name === name.replace('{属性}', '火')); }
// 融光種が相手のときだけ効くスキル（融光感知）。通常種が相手のときは一覧に出さない
function yukoOnly(name) { const d = skillDef(name); return !!(d && d.levels && d.levels.length && d.levels.every(l => !l.pct && l.pctYuko)); }
// キャラ・属性・武器から計算の式を作る。ソルバー（solver.js）にも同じものを送って、組み合わせごとに計算する
function damageSpec(c, elem, weapon) {
  const m = c.model || {}, yuko = state.target === 'yuko';
  const es = m.elementShare ?? 0.35, st = weapon ? weapon.st : null;
  const sp = {
    A: st ? (st.attack || 0) : 600, E: st ? (st.element || 0) : 300, s: (es / (1 - es)) / 0.5 * (yuko ? HITZONE.yuko : HITZONE.normal),
    aff0: BASE_AFF + (st ? (st.affinity ?? weapon.w.affinity ?? 0) : 0),
    coreRate: Math.max(0, ((m.critPerPct ?? 0.0025) - 0.0025) * 100), coreCap: CORE_CAP,
    yuko: weapon && yuko && weapon.w.yukoBonus ? 1 + weapon.w.yukoBonus : 1, // 鋭精武器の「融光種へのダメージ+8%」
    skills: {},
    links: [], // 連動：need が lv 以上のとき skill に D を足す（背水の陣は融光怪力Lv3で常に発動）
  };
  for (const [name0, def] of Object.entries(c.modelSkills || {})) {
    if (def.elem && def.elem !== elem) continue; // 炎の奔流など、その属性のときだけのスキル
    const sk = skillDef(name0), levels = (sk && sk.levels) || [];
    const up = def.uptime ?? 1, share = def.share ?? 1;
    const t = { D: [], U: [], A: [], C: [], E: [] };
    const n = levels.length || (sk && sk.maxLv) || 1;
    for (let i = 0; i < n; i++) {
      const l = levels[i];
      let D = 0, U = 0, A = 0, C = 0, E = 0;
      if (!l) D = (def.fallback ?? 0.5) * (i + 1); // 数値が無いスキルは、Lvごとに少しだけ評価（同点のときの順番づけ）
      else {
        const pct = l.pct || 0, p = (yuko ? (l.pctYuko ?? pct) : pct) || 0;
        switch (def.kind) {
          case 'element': U = p * up; D = p * up * (def.core || 0); break; // core: 属性ダメージ1%が与ダメにもなるキャラ
          case 'crit': A = pct * up; break;
          case 'elemCrit': C = p; break;
          case 'proc': D = (def.chance ?? 0.75) * p * up; break;
          case 'flat': D = p * (def.value ?? 0.3); break;
          case 'fixed': D = (def.value ?? 0.03) * 100 * (l.lv || i + 1); break;
          default: D = p * up * share;
        }
        E = l.flatEl ? (l.flatEl === elem ? l.flat * up : 0) : (l.flat || 0); // Lv7 などの「属性攻撃力+50」。flatEl は「氷属性攻撃力+5」のように属性が決まっているもの
      }
      t.D.push(D); t.U.push(U); t.A.push(A); t.C.push(C); t.E.push(E);
    }
    const name = name0.replace('{属性}', elem || '火');
    sp.skills[name] = t;
    if (def.link && levels.length && (def.kind || 'dmg') === 'dmg') {
      const k = (def.link.uptime ?? 1) - up; // 連動したときに増える発動率の分
      sp.links.push({ skill: name, need: def.link.skill, lv: def.link.lv || 1, block: def.link.block || null,
        D: levels.map((l) => { const pct = l.pct || 0; return ((yuko ? (l.pctYuko ?? pct) : pct) || 0) * k * share; }) });
    }
  }
  return sp;
}
// 期待値（DPS目安）。tot はスキルの合計 {D: 与ダメ%, U: 属性ダメUP%, A: 会心率%, C: 会心撃【属性】%, E: 属性攻撃力}
function specDps(sp, tot) {
  const aff = sp.aff0 + (tot.A || 0), a = Math.max(-1, Math.min(1, aff / 100));
  const d = ((tot.D || 0) + Math.min(sp.coreCap, sp.coreRate * Math.max(0, aff))) / 100;
  const cp = 1 + 0.25 * a, ce = a >= 0 ? 1 + a * (0.25 + (tot.C || 0) / 100) : cp;
  const E = sp.E ? sp.E + (tot.E || 0) : 0;
  return (sp.A * (1 + d + (tot.P || 0) / 100) * cp + E * sp.s * (1 + d + (tot.U || 0) / 100) * ce) * sp.yuko;
}
// 防具に付いたスキルの合計（[{skill, lv}]）を、上の式に入れる合計に直す。連動（背水の陣など）も solver.js と同じに足す
function specTotals(sp, totals) {
  const tot = { D: 0, U: 0, A: 0, C: 0, E: 0, P: 0 }, lvOf = {};
  for (const t of totals) {
    lvOf[t.skill] = t.lv;
    const k = sp.skills[t.skill];
    if (!k || !t.lv) continue;
    const i = Math.min(t.lv, k.D.length) - 1;
    for (const f of 'DUACE') tot[f] += k[f][i];
  }
  for (const L of sp.links || []) { const a = lvOf[L.skill] || 0; if (a > 0 && (lvOf[L.need] || 0) >= L.lv && !(L.block && lvOf[L.block])) tot.D += L.D[Math.min(a, L.D.length) - 1]; }
  return tot;
}
// スキルを1つだけ積んだときの伸び（候補の絞り込みと「効く順」の表示に使う。足し算なので、重ねたときはこれより少し小さくなる）
// 連動するスキル（背水の陣）は、相手（融光怪力Lv3）がそろったときの伸びにする
function specWeights(sp) {
  const base = specDps(sp, {}), out = {};
  for (const [name, t] of Object.entries(sp.skills)) {
    const L = (sp.links || []).find(x => x.skill === name);
    out[name] = t.D.map((_, i) => 100 * Math.log(specDps(sp, { D: t.D[i] + (L ? L.D[Math.min(i, L.D.length - 1)] : 0), U: t.U[i], A: t.A[i], C: t.C[i], E: t.E[i] }) / base));
  }
  return out;
}
const weaponFor = (c, elem) => weaponCands(c, { elem: c.elementSelectable ? elem : charElement(c) })[0] || null;
const specFor = (c, elem, weapon = weaponFor(c, elem)) => (c.modelSkills && c.model) ? damageSpec(c, elem, weapon) : null;
function weightsFor(c, elem) {
  const yuko = state.target === 'yuko';
  const w = Object.assign({}, (yuko && c.weightsYuko) ? c.weightsYuko : (c.weights || {}));
  let out = w;
  if (c.elementSelectable) { out = {}; for (const [k, v] of Object.entries(w)) out[k.replace('{属性}', elem)] = v; }
  for (const [k, d] of Object.entries(c.modelSkills || {})) if (d.elem && d.elem !== elem) delete out[k]; // 氷のときだけの「冷気の奔流」などを、ほかの属性で数えない
  const sp = specFor(c, elem);
  if (sp) Object.assign(out, specWeights(sp));
  return out;
}
const effectiveWeights = (c) => weightsFor(c, charElement(c));
const mult = (score) => Math.exp((score || 0) / 100);
const gainPct = (w) => (mult(w) - 1) * 100;
const fmtGain = (w) => { const v = gainPct(w); return (v >= 0 ? '+' : '') + (v < 10 ? v.toFixed(1) : Math.round(v)) + '%'; };
const fmtPct = (v) => (v >= 0 ? '+' : '') + (Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v)) + '%';

/* ---------- 自分で直した数値（この端末に保存。攻略サイトより先にゲーム内で分かった数値を入れる） ---------- */
// state.fix = { weapons: {武器名: {レア: {attack, element}}}, armor: {防具id: {レア: {スキル名: Lv}}}, rankCap: [[ランク, レア], …] | null }
let BASE = null; // 配信データそのまま（直す前）
function fixes() {
  const f = (state.fix = state.fix || {});
  f.weapons = f.weapons || {}; f.armor = f.armor || {}; if (!('rankCap' in f)) f.rankCap = null;
  return f;
}
function applyFixes(reinit = true) {
  const fx = fixes();
  DATA.weapons = BASE.weapons ? JSON.parse(BASE.weapons) : null;
  DATA.armor = JSON.parse(BASE.armor);
  armorSkillSet = null;
  for (const [name, byR] of Object.entries(fx.weapons)) {
    const w = DATA.weapons && DATA.weapons.weapons.find(x => x.name === name);
    if (!w) continue;
    for (const [r, v] of Object.entries(byR)) {
      const prev = weaponStatsAt(w, +r) || {};
      w.stats[r] = { attack: v.attack, element: v.element, affinity: prev.affinity ?? w.affinity ?? 0, src: '自分で入力', user: true };
      w.maxRarity = Math.max(w.maxRarity || 0, +r);
    }
  }
  const pieces = new Map(DATA.armor.series.flatMap(sr => sr.pieces).map(p => [p.id, p]));
  for (const [id, byR] of Object.entries(fx.armor)) {
    const p = pieces.get(id);
    if (!p) continue;
    for (const [r, lvs] of Object.entries(byR)) {
      for (const [name, lv] of Object.entries(lvs)) {
        p.skills = p.skills.filter(k => !(k.name === name && (k.rarity ?? p.baseRarity) === +r));
        p.skills.push({ name, lv, rarity: +r, user: true });
      }
      p.docMax = Math.max(p.docMax || 0, +r);
      p.user = true;
    }
  }
  if (reinit && worker) worker.postMessage({ type: 'init', armor: DATA.armor, skills: DATA.skills });
}
function saveFixes() { saveState(); applyFixes(); cur.elemDps = {}; renderRank(false); solve(); }
const CAP_MAX = 17; // シーズン1でいちばん上のレア。シーズンが終わるとレア14に戻る
function capTable() { return (state.fix && state.fix.rankCap) || DATA.monsters.rankCap || []; }
// 「ランクRではレアCまで」と分かったときに、表全体をそれに合わせる
function setCapFix(rank, cap) {
  const at = {};
  for (const [r, c] of capTable()) at[c] = r;
  for (let c = 3; c <= CAP_MAX; c++) {
    if (c <= cap) { if (at[c] == null || at[c] > rank) at[c] = rank; }
    else if (at[c] != null && at[c] <= rank) at[c] = rank + 1;
  }
  fixes().rankCap = Object.keys(at).map(Number).sort((a, b) => a - b).map(c => [at[c], c]);
}
const stepBtn = (text, label, onclick) => el('button', { type: 'button', class: 'step', 'aria-label': label, onclick, text });
function fixToggle(make) {
  const wrap = el('div', { class: 'fixWrap' });
  const btn = el('button', { type: 'button', class: 'btn small', 'aria-expanded': 'false', text: '数値を直す' });
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open)); btn.textContent = open ? '数値を直す' : '閉じる';
    if (open) wrap.lastChild.remove(); else wrap.append(make());
  });
  wrap.append(btn);
  return wrap;
}
function rarityStepper(get, set, lo, hi) {
  const val = el('span', { class: 'fixVal', text: `レア${get()}` });
  const go = (d) => { const v = Math.min(hi, Math.max(lo, get() + d)); if (v !== get()) { set(v); val.textContent = `レア${v}`; } };
  return el('div', { class: 'fixLine' }, el('span', { class: 'fixLbl', text: '直すレア' }), stepBtn('−', 'レアを1下げる', () => go(-1)), val, stepBtn('＋', 'レアを1上げる', () => go(1)));
}
// 武器：レアごとの攻撃力・属性値
function weaponEditor(name0, r0) {
  const c = currentChar();
  const list = DATA.weapons.weapons.filter(w => w.type === charWeaponType(c) && w.element === charElement(c)).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  let w = list.find(x => x.name === name0) || list[0], r = r0;
  const box = el('div', { class: 'fix' });
  const draw = () => {
    box.innerHTML = '';
    const lo = w.baseRarity || 1, hi = Math.max(12, w.maxRarity || 12);
    r = Math.min(hi, Math.max(lo, r));
    const st = weaponStatsAt(w, r);
    const exact = st && w.stats[r] === st;
    const sel = el('select', { 'aria-label': '直す武器' }, ...list.map(x => { const o = el('option', { value: x.name, text: x.name }); if (x === w) o.selected = true; return o; }));
    sel.addEventListener('change', () => { w = list.find(x => x.name === sel.value); r = Math.min(w.maxRarity || 12, rankCap()); draw(); });
    const atk = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: '9999', value: exact ? st.attack : '', 'aria-label': '攻撃力' });
    const elv = el('input', { type: 'number', inputmode: 'numeric', min: '0', max: '9999', value: exact ? (st.element || 0) : '', 'aria-label': '属性値' });
    const info = exact ? `今のデータ：攻撃${st.attack}・属性${st.element || 0}${st.user ? '（自分で入力）' : st.est ? '（推定）' : ''}` : `レア${r}の数値はまだありません。`;
    const msg = el('p', { class: 'note need' });
    const save = el('button', { type: 'button', class: 'btn solid small', text: '保存', onclick: () => {
      const a = Math.round(+atk.value), e = Math.round(+elv.value);
      if (!(a > 0) || !(e >= 0) || elv.value === '') { msg.textContent = '攻撃力と属性値を数字で入れてください（属性が無い武器は0）。'; return; }
      const fx = fixes(); (fx.weapons[w.name] = fx.weapons[w.name] || {})[r] = { attack: a, element: e };
      saveFixes();
    } });
    const undo = (fixes().weapons[w.name] || {})[r] ? el('button', { type: 'button', class: 'btn small', text: 'このレアの修正を消す', onclick: () => {
      const fx = fixes(); delete fx.weapons[w.name][r]; if (!Object.keys(fx.weapons[w.name]).length) delete fx.weapons[w.name]; saveFixes();
    } }) : null;
    box.append(sel, rarityStepper(() => r, (v) => { r = v; draw(); }, lo, hi),
      el('div', { class: 'fixLine' }, el('label', { class: 'field' }, el('span', { text: '攻撃力' }), atk), el('label', { class: 'field' }, el('span', { text: '属性値' }), elv)),
      el('p', { class: 'note', text: info }), msg, el('div', { class: 'fixBtns' }, save, undo));
  };
  draw();
  return box;
}
// 直せるレアの上限。ふつうは12まで、ゲーム画面で最大レア13と出ていた防具（ディアネロ・融光種リオハート・融光種バルキン）はその防具の最大レアまで
const armorRarMax = (p) => p.maxRarity >= 15 ? CAP_MAX : Math.max(12, p.maxRarity || 12);
// 防具：そのレアで付いているスキルとLv
function armorEditor(part, id0, r0) {
  const all = DATA.armor.series.flatMap(sr => sr.pieces).filter(p => p.part === part).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  let p = all.find(x => x.id === id0) || all[0], r = r0, lv = null;
  // レアrの時点のLv（r以下で一番上のレアの値を採る。solver と同じ読み方）
  const levelsAt = () => {
    const m = new Map();
    for (const k of p.skills) { const kr = k.rarity ?? p.baseRarity; if (kr > r) continue; const cur0 = m.get(k.name); if (!cur0 || kr > cur0.r || (kr === cur0.r && k.lv > cur0.lv)) m.set(k.name, { lv: k.lv, r: kr }); }
    return new Map([...m].map(([n, v]) => [n, v.lv]));
  };
  const box = el('div', { class: 'fix' });
  const draw = () => {
    box.innerHTML = '';
    const rMax = armorRarMax(p);
    r = Math.min(rMax, Math.max(p.baseRarity, r));
    if (!lv) lv = levelsAt();
    const sel = el('select', { 'aria-label': '直す防具' }, ...all.map(x => { const o = el('option', { value: x.id, text: x.name }); if (x === p) o.selected = true; return o; }));
    sel.addEventListener('change', () => { p = all.find(x => x.id === sel.value); r = Math.max(p.baseRarity, Math.min(rankCap(), armorRarMax(p))); lv = null; draw(); });
    const rows = el('div', { class: 'fixSkills' });
    for (const [name, v] of lv) {
      const max = skillMaxLv(name);
      rows.append(el('div', { class: 'fixLine' }, el('span', { class: 'fixLbl', text: name }),
        stepBtn('−', `${name}を1下げる`, () => { lv.set(name, Math.max(0, v - 1)); draw(); }),
        el('span', { class: 'fixVal', text: v ? `Lv${v}` : '無し' }),
        stepBtn('＋', `${name}を1上げる`, () => { lv.set(name, Math.min(max, v + 1)); draw(); })));
    }
    const add = el('select', { 'aria-label': 'スキルを追加' }, el('option', { value: '', text: '＋ スキルを追加' }),
      ...[...armorSkillNames()].filter(n => !lv.has(n)).sort((a, b) => a.localeCompare(b, 'ja')).map(n => el('option', { value: n, text: n })));
    add.addEventListener('change', () => { if (add.value) { lv.set(add.value, 1); draw(); } });
    const save = el('button', { type: 'button', class: 'btn solid small', text: '保存', onclick: () => {
      const fx = fixes(); (fx.armor[p.id] = fx.armor[p.id] || {})[r] = Object.fromEntries(lv);
      saveFixes();
    } });
    const undo = (fixes().armor[p.id] || {})[r] ? el('button', { type: 'button', class: 'btn small', text: 'このレアの修正を消す', onclick: () => {
      const fx = fixes(); delete fx.armor[p.id][r]; if (!Object.keys(fx.armor[p.id]).length) delete fx.armor[p.id]; saveFixes();
    } }) : null;
    box.append(sel, rarityStepper(() => r, (v) => { r = v; lv = null; draw(); }, p.baseRarity, rMax),
      el('p', { class: 'note', text: `レア${r}まで強化したときに付いているスキルを、ゲームの表示どおりに合わせてください。` }), rows, add, el('div', { class: 'fixBtns' }, save, undo));
  };
  draw();
  return box;
}
// 強化上限（選択欄のランクの下）
let capFixOpen = false, capFixVal = null;
function renderCapFix() {
  const box = $('#capFix'); if (!box) return;
  box.innerHTML = '';
  const fixed = !!(state.fix && state.fix.rankCap);
  if (!capFixOpen) {
    box.append(el('button', { type: 'button', class: 'linkBtn', text: 'ゲームと違うときは直す', onclick: () => { capFixOpen = true; capFixVal = baseCap(); renderCapFix(); } }));
    return;
  }
  if (capFixVal == null) capFixVal = baseCap();
  const set = (v) => { capFixVal = Math.min(CAP_MAX, Math.max(2, v)); renderCapFix(); };
  box.append(el('div', { class: 'fix' },
    el('div', { class: 'fixLine' }, el('span', { class: 'fixLbl', text: `ランク${state.rank}の強化上限` }), stepBtn('−', '上限を1下げる', () => set(capFixVal - 1)),
      el('span', { class: 'fixVal', text: `レア${capFixVal}` }), stepBtn('＋', '上限を1上げる', () => set(capFixVal + 1))),
    el('div', { class: 'fixBtns' },
      el('button', { type: 'button', class: 'btn solid small', text: '保存', onclick: () => { setCapFix(state.rank, capFixVal); capFixOpen = false; saveFixes(); } }),
      fixed ? el('button', { type: 'button', class: 'btn small', text: '元の表に戻す', onclick: () => { fixes().rankCap = null; capFixOpen = false; saveFixes(); } }) : null,
      el('button', { type: 'button', class: 'btn small', text: 'やめる', onclick: () => { capFixOpen = false; renderCapFix(); } }))));
}
/* ---------- ランクで決まること ---------- */
function baseCap(rank = state.rank) {
  let cap = 2;
  for (const [r, c] of capTable()) if (rank >= r) cap = c;
  return cap;
}
function rankCap(rank = state.rank) { const cap = baseCap(rank); return cap >= 15 && state.plan ? Math.max(cap, Math.min(CAP_MAX, state.plan)) : cap; }
function orbTierFor(cap) {
  const t = DATA.monsters.orbCap || {};
  for (let i = 1; i <= 6; i++) if ((t[i] || t[String(i)] || 0) >= cap) return i;
  return 6;
}
function monsterOpen(name, rank) { const m = DATA.monsters.monsters.find(x => x.name === name); return !m || m.unlockRank == null || m.unlockRank <= rank; }
function mapOpen(name, rank) { const m = DATA.monsters.maps.find(x => x.name === name); return !m || m.unlockRank == null || m.unlockRank <= rank; }
const seriesHidden = (name) => { const sr = DATA.armor.series.find(x => x.name === name); return !!(sr && sr.gate && sr.gate.type === 'hidden'); };
function availableSeries(rank = state.rank) {
  return DATA.armor.series.filter((s) => {
    const g = s.gate || { type: 'basic' };
    if (g.type === 'monster') return (g.monsters || [g.monster]).some(n => monsterOpen(n, rank));
    if (g.type === 'map') return mapOpen(g.map, rank);
    if (g.type === 'rank') return rank >= g.rank; // 解放ランクが分からず、このランクの画面に並んでいたことだけ確認できたもの
    if (g.type === 'hidden') return false; // まだ作れないので、いったんおすすめに出さない
    return true;
  }).map(s => s.name);
}
function milestones() {
  const now = new Set(availableSeries());
  const ranks = new Set();
  for (const [r] of capTable()) if (r > state.rank) ranks.add(r);
  for (const m of DATA.monsters.monsters) if (m.unlockRank != null && m.unlockRank > state.rank && m.armorSeries.length) ranks.add(m.unlockRank);
  const later = baseCap() >= 15 ? SEASON_CAPS.filter(x => x.cap > rankCap()).map(x => ({ rank: state.rank, label: `レア${x.cap}`, why: capOpened(x.cap) ? '' : `${x.day}から`, series: availableSeries(), rarityCap: x.cap, orbTier: orbTierFor(x.cap) })) : [];
  return [...ranks].sort((a, b) => a - b).slice(0, 7).map((r) => {
    const cap = rankCap(r);
    const newMon = DATA.monsters.monsters.filter(m => m.unlockRank === r && m.armorSeries.some(sn => !now.has(sn))).map(m => m.name);
    const why = [];
    if (cap > rankCap(r - 1)) why.push(`レア${cap}まで強化`);
    if (newMon.length) why.push(newMon.join('・'));
    return { rank: r, label: `ランク${r}`, why: why.join('／'), series: availableSeries(r), rarityCap: cap, orbTier: orbTierFor(cap) };
  }).concat(later);
}

/* ---------- 武器 ---------- */
function weaponStatsAt(w, r) {
  const st = w.stats || {};
  if (st[r]) return st[r];
  const keys = Object.keys(st).map(Number).filter(k => k <= r).sort((a, b) => b - a);
  return keys.length ? st[keys[0]] : null;
}
// 武器だけの期待値（防具スキルなし）。上のダメージモデルと同じ式なので、DPS目安 ＝ これ × スキルの倍率
function weaponPower(c, w, st) {
  return specDps(damageSpec({ model: c.model, modelSkills: {} }, null, { w, st }), {});
}
function weaponCands(c, { rank = state.rank, cap = null, elem = charElement(c) } = {}) {
  const list = (DATA.weapons && DATA.weapons.weapons) || [];
  const type = charWeaponType(c);
  const rc = cap || rankCap(rank);
  const out = [];
  for (const w of list) {
    if (w.type !== type || w.element !== elem) continue;
    if ((w.baseRarity || 1) > rc) continue;
    if (w.minRank && rank < w.minRank) continue; // 鋭精武器は冒険ランク40＋6章クリアの鋭精チャレンジから
    if (!(w.monsters || []).every(m => monsterOpen(m, rank))) continue;
    const r = Math.min(w.maxRarity || rc, rc);
    const st = weaponStatsAt(w, r);
    if (!st) continue;
    out.push({ w, r, st, power: weaponPower(c, w, st) });
  }
  // 赤羽（冒険団）武器は数値上は同レアの武器と並ぶが、攻略サイトの終盤装備では1本も採用されておらず実戦では弱い。
  // ほかに作れる武器があるときは後ろに回す
  // 前のシーズンの鋭精武器（past）は、もう新しく作れないので、ほかに作れる武器があるときは後ろに回す
  const back = (x) => (x.w.guild ? 2 : x.w.past ? 1 : 0);
  return out.sort((a, b) => (back(a) - back(b)) || (b.power - a.power));
}
const BASE_POWER = 100; // 武器データが無いときの仮の値

/* ---------- controls ---------- */
// 数が変わったとき、上げたら下から・下げたら上から、数字を1こま送る
function retick(node, up) { node.classList.remove('tickUp', 'tickDown'); void node.offsetWidth; node.classList.add(up ? 'tickUp' : 'tickDown'); }
// 計算中の3つの点
const waitDots = () => el('span', { class: 'wait', role: 'img', 'aria-label': '計算中' }, el('i'), el('i'), el('i'));
function renderRank(syncInput) {
  const r = $('#rank');
  if (syncInput) r.value = state.rank;
  const rv = $('#rankVal'), was = Number(rv.textContent);
  rv.textContent = state.rank;
  if (was && was !== state.rank) retick(rv, state.rank > was);
  // 目盛り：強化できるレアが上がるランクに刻みを入れる（越えた刻みは墨）
  const nt = $('#rankNotches'); nt.innerHTML = '';
  for (const [rr] of capTable()) nt.append(el('i', { class: rr <= state.rank ? 'on' : '', style: `--q:${(rr - 1) / 59}` }));
  r.style.setProperty('--p', `${((state.rank - 1) / 59) * 100}%`);
  const step = capTable().find(([rr]) => rr > state.rank);
  $('#capNote').textContent = `レア${baseCap()}まで強化できる` + (step ? `。次はランク${step[0]}でレア${step[1]}` : '') + (state.fix && state.fix.rankCap ? '（自分で直した値）' : '');
  renderCapFix();
  renderRare();
  renderWho();
}
// レア15・16・17の切り替え。レア15まで強化できるランクのときだけ、「DPS目安」の見出しの場所に出す
function renderRare() {
  const box = $('#rareTabs'), base = baseCap(), on = base >= 15 && base < CAP_MAX;
  box.hidden = !on; $('#dpsLbl').classList.toggle('vh', on); box.innerHTML = '';
  if (!on) return;
  for (let c = base; c <= CAP_MAX; c++) {
    const x = capOpened(c) ? null : SEASON_CAPS.find(v => v.cap === c);
    box.append(el('button', { type: 'button', 'aria-pressed': String(rankCap() === c), 'aria-label': `レア${c}${x ? `（${x.day}から）` : ''}`,
      onclick: () => { state.plan = c > base ? c : null; saveState(); renderRare(); renderWho(); cur.elemDps = {}; solve(); } },
      el('span', { text: c === base ? `レア${c}` : String(c) }), x ? el('small', { text: x.day }) : null));
  }
}
function renderTarget() {
  document.querySelectorAll('#targetTabs button').forEach(b => b.setAttribute('aria-pressed', String((state.target || 'normal') === b.dataset.target)));
}
function setView(v) {
  state.view = v === 'db' ? 'db' : 'calc';
  $('#viewCalc').hidden = state.view !== 'calc';
  $('#viewDb').hidden = state.view !== 'db';
  $('#tabCalc').setAttribute('aria-selected', String(state.view === 'calc'));
  $('#tabDb').setAttribute('aria-selected', String(state.view === 'db'));
  if (DATA && cur.armor) renderMeter();
}
function bindControls() {
  let t = null;
  const apply = (v, live) => {
    state.rank = Math.min(60, Math.max(1, v));
    capFixVal = null;
    renderRank(!live);
    clearTimeout(t); t = setTimeout(() => { saveState(); cur.elemDps = {}; solve(); }, live ? 280 : 0);
  };
  $('#rank').addEventListener('input', (e) => apply(+e.target.value, true));
  document.querySelectorAll('.nudge').forEach(b => b.addEventListener('click', () => apply(state.rank + (+b.dataset.nudge), false)));
  document.querySelectorAll('#targetTabs button').forEach(b => b.addEventListener('click', () => {
    state.target = b.dataset.target; saveState(); renderTarget(); cur.elemDps = {}; renderPriorities(); solve();
  }));
  const pk = $('#picker');
  $('#editBtn').addEventListener('click', () => setPicker(!pk.open));
  $('#pickDone').addEventListener('click', () => setPicker(false));
  $('#rosterEdit').addEventListener('click', () => { rosterEditing = !rosterEditing; renderPicker(); });
  pk.addEventListener('click', (e) => { if (e.target === pk) setPicker(false); }); // 札の外（暗い所）を押したら閉じる
  pk.addEventListener('close', onPickerClosed);
  // 帯が画面の上に貼り付いたら、下の内容と重なっても読めるように紙の色を敷く
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => $('#roster').classList.toggle('stuck', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('#rosterTop'));
  $('#tabCalc').addEventListener('click', () => { setView('calc'); saveState(); });
  $('#tabDb').addEventListener('click', () => { setView('db'); saveState(); });
  renderTarget();
  setView(state.view);
  if (!state.seen) setPicker(true); // 初めて開いたときは、選ぶ札を開いておく
}

/* ---------- solving ---------- */
// 一度計算した答えは、このページを開いている間だけ覚えておく（通常⇄融光種などを行き来したときにすぐ出す）
const solveCache = new Map();
const solveKey = (c, wants) => JSON.stringify([c.id, charWeaponType(c), charElement(c), state.rank, rankCap(), state.target, wants, state.fix, banList()]);
function cacheSolve(key, val) { solveCache.set(key, val); if (solveCache.size > 60) solveCache.delete(solveCache.keys().next().value); }
// 計算中は、前の答えを薄くして残し、判子のまわりで点線を回す（画面の高さを変えない）
function setCalc(on) {
  $('#app').classList.toggle('calc', on);
  $('section.dps').setAttribute('aria-busy', String(on));
}
function solve() {
  if (!worker || !DATA) return;
  const c = currentChar();
  reqId++;
  const shown = !!cur.armor; // いま画面に前の答えが出ているか
  cur.armor = null; cur.goal = null; cur.alts = [];
  cur.plan = null; cur.esouDone = false; cur.lastBuilds = cur.lastCompare = cur.lastNext = null; cur.dbBest = null;
  cur.nextShown = null; cur.goalSame = null; for (let i = esouQ.length - 1; i >= 0; i--) if (esouQ[i].el) esouQ.splice(i, 1); syncNextFold();
  cur.weapon = weaponCands(c)[0] || null;
  cur.goalWeapon = weaponCands(c, { rank: 99, cap: CAP_MAX })[0] || null;
  renderWho();
  const W = effectiveWeights(c);
  const wants = wantsFor(c);
  cur.key = solveKey(c, wants);
  const hit = solveCache.get(cur.key);
  $('#resultHint').textContent = '';
  if (!hit && !shown) { // 最初の1回だけは、出せるものが無いので空の枠
    renderGear();
    for (const id of ['#skillTotals', '#candList']) { $(id).innerHTML = ''; $(id).append(el('p', { class: 'note' }, waitDots())); }
    $('#setNote').hidden = true;
  }
  setCalc(!hit);
  renderElemFold();
  for (const id of ['#compareList', '#nextList']) { $(id).innerHTML = ''; $(id).append(el('p', { class: 'note' }, waitDots())); }
  $('#goalBody').innerHTML = '';
  $('#cmpBlock').hidden = c.scoreMode !== 'log';
  cur.free = hit ? hit.free : null;
  if (hit) { cur.armor = hit.armor; cur.alts = hit.alts; cur.variants = hit.variants; cur.swaps = 0; cur.wasMain = new Set(); renderResult(); settleEsou(); }
  renderWants();
  const spec = specFor(c, charElement(c), cur.weapon);
  const now = { reqId, weights: W, spec, availableSeries: availableSeries(), rarityCap: rankCap(), orbTier: orbTierFor(rankCap()), ban: banList() };
  const jobs = [];
  // 指定があるときは、指定なしの最強も先に出して差を見せる
  if (!hit && Object.keys(wants).length) jobs.push({ ...now, type: 'solve', free: true, topN: 1, K: 12 });
  if (!hit) jobs.push({ ...now, type: 'solve', wants, topN: 12, K: 12, variants: true, vary: HP_COST });
  jobs.push(() => buildsJob(c, W, wants, spec));
  // ここから下は折りたたみの中身。いまの答えが出てから順に計算する
  jobs.push(() => { if (!cur.armor) { renderNext({ milestones: [] }); return null; }
    return { ...now, type: 'next', wants, milestones: milestones(), K: 12, baseScore: cur.armor.score, baseIds: cur.armor.pieces.map(p => p.id) }; });
  jobs.push(() => { const axes = compareAxes(c); if (!cur.armor || !axes.length) { renderCompare([]); return null; }
    return { ...now, type: 'compare', wants, axes, K: 12, baseScore: cur.armor.score }; });
  if (c.elementSelectable) for (const e of HERO_ELEMENTS) jobs.push({ ...now, type: 'solve', elem: e, weights: weightsFor(c, e), spec: specFor(c, e), wants: wantsFor(c, e), topN: 1, K: 10 });
  jobs.push({ reqId, type: 'solve', goal: true, weights: W, spec: specFor(c, charElement(c), cur.goalWeapon), wants, availableSeries: DATA.armor.series.map(s => s.name).filter(n => !seriesHidden(n)), rarityCap: CAP_MAX, orbTier: 6, topN: 1, K: 12, ban: banList() });
  runJobs(jobs);
}
// 計算の依頼は1つずつ送る。条件が変わったら残りは捨てて、新しい依頼に入れ替える
let jobQueue = [], jobBusy = false;
function runJobs(list) { jobQueue = list; pumpJobs(); }
function pumpJobs() {
  while (!jobBusy && jobQueue.length) {
    const j = jobQueue.shift();
    const msg = typeof j === 'function' ? j() : j;
    if (!msg) continue;
    jobBusy = true;
    worker.postMessage(msg);
  }
}

/* ---------- 先回りの計算 ---------- */
// いまの答えも折りたたみの中身も全部出し終えて手が空いたら、次に押しそうな所を先に計算して覚えておく（押した瞬間に答えが出る）。
// 順番：相手の切り替え（通常⇄融光種）→ 上の帯に並んでいるほかのキャラ。1つ終わるたびに次へ。途中で操作されたら、そちらが先
let preTimer = null;
const preTried = new Set(); // 一度頼んだ条件は、答えが返らなくても頼み直さない（同じ計算を繰り返さない）
function queuePrefetch() { clearTimeout(preTimer); preTimer = setTimeout(prefetchNext, 250); }
// state を一時的に差し替えて計算の依頼を作る（中は同期処理だけ。終わったら必ず戻す）
function withState(patch, fn) {
  const keep = {};
  for (const k of Object.keys(patch)) { keep[k] = state[k]; state[k] = patch[k]; }
  try { return fn(); } finally { Object.assign(state, keep); }
}
const preCtx = new Map();
// 先回りで出した防具に付ける絵装も、裏で計算して覚えておく（切り替えたときに待たせない）
function prefetchEsou(pre, armor) {
  const x = preCtx.get(pre); preCtx.delete(pre);
  if (!x || !armor || !esouOn(x.c)) return;
  const sp = withState({ target: x.target }, () => specFor(x.c, x.elem, x.weapon));
  const ask = (a, cb) => esouAsync(esouKey(x.c, x.elem, x.target, x.weapon, a), () => esouSearcher(x.c, sp, specTotals(sp, a.totals), x.elem), cb);
  ask(armor, (plans) => {
    // 絵装を入れると1位が入れ替わるとき（trySwap）は、入れ替わる先の絵装も計算しておく
    const hit = solveCache.get(pre), pl = plans[0];
    if (!hit || !pl) return;
    const plan = { elem: x.elem, tot: pl.tot };
    const val = (d) => withState({ target: x.target }, () => dpsOf(x.weapon, d.score) * esouMultWith(plan, x.c, x.weapon, d.totals));
    let best = null, bv = val(armor) * 1.0005;
    for (const d of [...(hit.variants || []), ...(hit.alts || [])]) { const v = val(d); if (v > bv) { bv = v; best = d; } }
    if (best) ask(best, () => {});
  });
}
function prefetchNext() {
  if (!worker || !DATA || jobBusy || jobQueue.length || !cur.armor || document.hidden) return;
  const plans = [{ target: state.target === 'yuko' ? 'normal' : 'yuko' }];
  if (state.char !== 'hero') plans.push({ char: 'hero' });
  for (const id of rosterIds()) if (id !== state.char) plans.push({ char: id });
  for (const patch of plans) {
    const msg = withState(patch, () => {
      const c = currentChar();
      if (!c) return null;
      const wants = wantsFor(c), key = solveKey(c, wants);
      if (solveCache.has(key) || preTried.has(key) || Object.keys(wants).length) return null; // 指定のあるキャラは「指定なしの最強」も要るので、押されてから計算する
      preTried.add(key);
      const weapon = weaponCands(c)[0] || null;
      preCtx.set(key, { c, elem: charElement(c), target: state.target, weapon }); // 答えが返ったら、絵装も先に計算しておく
      return { reqId: -1, pre: key, type: 'solve', weights: effectiveWeights(c), spec: specFor(c, charElement(c), weapon), wants,
        availableSeries: availableSeries(), rarityCap: rankCap(), orbTier: orbTierFor(rankCap()), ban: banList(), topN: 12, K: 12, variants: true, vary: HP_COST };
    });
    if (msg) { jobBusy = true; worker.postMessage(msg); return; }
  }
}

/* ---------- 攻略サイトの構成DB ---------- */
function dbBuildsFor(c) {
  const all = (DATA.builds && DATA.builds.builds) || [];
  const elem = charElement(c);
  return all.filter(b => b.charId === c.id && (!c.elementSelectable || !b.element || b.element === elem));
}
function buildsJob(c, W, wants, spec) {
  const list = dbBuildsFor(c);
  cur.dbList = list;
  if (!list.length) { renderBuilds([]); return null; }
  return { type: 'evalBuilds', reqId, weights: W, spec, wants, rarityCap: rankCap(),
    builds: list.map(b => ({ key: b.id, pieces: PARTS.map(part => (b.pieces[part] && b.pieces[part].id) || null) })) };
}
const PARTS = ['head', 'body', 'arm', 'waist', 'leg'];
const seriesOfPiece = (() => { let m = null; return (id) => {
  if (!m) { m = new Map(); for (const s of DATA.armor.series) for (const p of s.pieces) m.set(p.id, s.name); }
  return m.get(id);
}; })();
function weaponOpen(w, rank) {
  return (w.baseRarity || 1) <= rankCap(rank) && (!w.minRank || rank >= w.minRank) && (w.monsters || []).every(m => monsterOpen(m, rank));
}
// その構成の防具・武器が全部作れるようになるランク
function buildOpenRank(b) {
  const weapon = b.weapon && b.weapon.name ? DATA.weapons.weapons.find(w => w.name === b.weapon.name) : null;
  for (let r = 1; r <= 60; r++) {
    const avail = new Set(availableSeries(r));
    const armorOk = PARTS.every(part => { const p = b.pieces[part]; return !p || !p.id || avail.has(seriesOfPiece(p.id)); });
    if (armorOk && (!weapon || weaponOpen(weapon, r))) return r;
  }
  return null;
}
function refLabel(r) {
  const label = r.label && !/おすすめ装備|最強装備/.test(r.label) && r.label !== r.stage ? r.label : null;
  return [r.stage, r.rarityRange ? `レア${r.rarityRange}` : null, label].filter(Boolean).join('・');
}
// 同じサイトの同じ見出し（キャラページとまとめページの再掲など）は1つにまとめる
function uniqRefs(refs) {
  const seen = new Set();
  return refs.filter(r => { const k = r.source + '|' + (r.label || refLabel(r)); if (seen.has(k)) return false; seen.add(k); return true; });
}
// 行の部品。rarText は「強化が要るときだけ 元→先」を返す
const rarText = (base, r) => (r > base ? `レア${base} → ${r}` : `レア${r}`);
// 行の左：部位の札と、モンスターの印（武器は武器種の印）。計算の最強も攻略サイトの構成も同じ作り
function rowHead(part, name) {
  const parts = [].concat(name);
  if (part === '武器') return [el('span', { class: 'plate', text: '武' }), el('span', { class: 'micon-box' }, el('span', { class: 'wtile', 'aria-hidden': 'true' }, wicon(charWeaponType(currentChar())))), el('span', { class: 'rowMain' }, ...parts)];
  const icon = parts[0] instanceof Element && parts[0].classList.contains('micon-box') ? parts.shift() : el('span', { class: 'micon-box' });
  return [el('span', { class: 'plate', text: part }), icon, el('span', { class: 'rowMain' }, ...parts)];
}
const staticRow = (part, name, side, need) => el('div', { class: 'rowStatic' },
  ...rowHead(part, name), el('span', { class: 'rowSide' + (need ? ' need' : ''), text: side }));
const pieceLine = (p) => el('p', {}, `${PART_JP[p.part]}　`, ...armorLabel(p), `　${rarText(p.baseRarity, p.rarity)}`);
const skillLine = (totals) => totals.filter(t => t.value > 0.3 || t.skill === '弾導強化').map(t => `${t.skill}${t.lv}`).join('・');

function renderBuilds(rows) {
  cur.lastBuilds = rows;
  if (esouPending()) return;
  cur.dbBest = null;
  renderBuildList(rows);
  if (state.view === 'db') renderMeter();
}
function renderBuildList(rows) {
  const box = $('#dbList'); box.innerHTML = '';
  const oldMore = document.getElementById('dbMore'); if (oldMore) oldMore.remove();
  const c = currentChar();
  const list = cur.dbList || [];
  const hint = $('#dbHint');
  $('#dbCount').textContent = '';
  if (!DATA.builds) { hint.textContent = '構成DBがまだありません。'; return; }
  if (!list.length) { hint.textContent = `${c.elementSelectable ? `${charElement(c)}属性の` : ''}${c.name}の構成は、攻略サイトにまだ載っていません。「計算の最強」を見てください。`; return; }
  const byKey = new Map(rows.map(r => [r.key, r]));
  const cap = rankCap();
  const items = list.map((b) => {
    const row = byKey.get(b.id);
    const openAt = buildOpenRank(b);
    const wn = b.weapon ? (b.weapon.name || String(b.weapon.raw || '').replace(/[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+$/, '').trim()) : '';
    let wdef = wn ? DATA.weapons.weapons.find(w => w.name === wn) : null;
    // サイトが派生前の名前で載せている武器（融光種アクアアサルト → 融光種ウォーターキャノンなど）は、強化先までたどる
    const wbase = wdef;
    for (let i = 0; wdef && i < 4 && (wdef.maxRarity || 0) < cap; i++) {
      const next = DATA.weapons.weapons.find(w => w.derivesFrom === wdef.name);
      if (!next) break;
      wdef = next;
    }
    let wc = null;
    if (wdef) { const r = Math.max(Math.min(wdef.maxRarity || cap, cap), wdef.baseRarity || 1); const st = weaponStatsAt(wdef, r); if (st) wc = { w: wdef, r, st }; }
    // 武器の高レアの数値はサイトにそろっていないので、DPS目安は武器を「今作れる一番強い武器」にそろえて防具だけで比べる
    const dps = row ? fullDps(cur.weapon, row.score, row.set && row.set.totals) : 0;
    const cost = ((row && row.set && row.set.pieces) || []).reduce((t, p) => t + (p.rarity - p.baseRarity), 0);
    const ws = (row && row.wants) || [];
    return { b, row, openAt, wc, wbase, dps, cost, now: openAt != null && openAt <= state.rank, ws, meets: ws.every(w => w.lv >= w.want) };
  });
  // DPS目安が同じなら、複数サイトに載っている構成 → 強化の少ない構成の順
  items.sort((a, b) => (b.now - a.now) || (a.now ? (b.meets - a.meets) || (Math.round(b.dps) - Math.round(a.dps)) || (b.b.sourceCount - a.b.sourceCount) || (a.cost - b.cost)
    : (a.openAt || 99) - (b.openAt || 99)));
  const nNow = items.filter(x => x.now).length;
  cur.dbBest = Math.max(0, ...items.filter(x => x.now && x.row).map(x => x.dps)) || null;
  $('#dbCount').textContent = String(nNow);
  const hasWants = items.some(x => x.ws.length);
  hint.textContent = `作れる構成 ${nNow}件。レア${cap}まで強化したDPS目安の高い順` + (hasWants ? '（指定を満たす構成が先）' : '') + '。';
  const SHOW = 3;
  let more = null;
  const avail = new Set(availableSeries());
  const Wc = effectiveWeights(c);
  items.forEach((x, idx) => {
    if (idx === SHOW) {
      more = el('ol', {});
      box.after(el('details', { class: 'more', id: 'dbMore' }, el('summary', { text: `ほかの構成 ${items.length - SHOW}件を見る` }), more));
    }
    const { b, row } = x;
    const refs = uniqRefs(b.refs);
    const src = el('span', { class: 'bSrc' });
    refs.slice(0, 2).forEach((r, i) => { if (i) src.append(' / '); src.append(el('b', { text: r.source }), refLabel(r) ? ` ${refLabel(r)}` : ''); });
    if (refs.length > 2) src.append(` ほか${refs.length - 2}`);
    if (b.sourceCount > 1) src.append(`（${b.sourceCount}サイト一致）`);
    const head = el('div', { class: 'bHead' }, src,
      x.now && row ? el('span', { class: 'bDps', text: fmtInt(x.dps) }) : el('span', { class: 'rowSide', text: x.openAt ? `ランク${x.openAt}から` : '条件不明' }));
    const rowsBox = el('div', { class: 'rows card' });
    const wname = b.weapon ? (x.wc && x.wbase && x.wc.w !== x.wbase ? `${x.wbase.name} → ${x.wc.w.name}` : (b.weapon.name || b.weapon.raw)) : '―';
    if (b.weapon) rowsBox.append(staticRow('武器', wname, x.wc ? rarText(x.wc.w.baseRarity || 1, x.wc.r) : 'データなし', !!x.wc && x.wc.r > (x.wc.w.baseRarity || 1)));
    const pieceInfo = new Map(((row && row.set && row.set.pieces) || []).map(p => [p.id, p]));
    for (const part of PARTS) {
      const p = b.pieces[part];
      const info = p && p.id ? pieceInfo.get(p.id) : null;
      const locked = p && p.id && !avail.has(seriesOfPiece(p.id));
      rowsBox.append(staticRow(PART_JP[part], p ? (p.id ? armorLabel(p) : (p.name || p.raw)) : '―',
        info && !locked ? rarText(info.baseRarity, info.rarity) : (locked ? 'まだ作れない' : (p && !p.id ? 'データなし' : '')),
        !!info && !locked && info.rarity > info.baseRarity));
    }
    const totals = (row && row.set && row.set.totals) || [];
    const skills = x.now && totals.length ? el('p', { text: skillLine(totals) || 'DPSに効くスキルなし' }) : null;
    // 攻略サイトに載っているスキルLvに、今の強化上限ではまだ届かない分
    const have = new Map(totals.map(t => [t.skill, t.lv]));
    const want = new Map();
    for (const r of b.refs) for (const k of r.skills || []) if (k.lv) want.set(k.skill, Math.max(want.get(k.skill) || 0, k.lv));
    const gap = [...want].filter(([k, lv]) => (have.get(k) || 0) < lv && Wc[k] && (Wc[k][lv - 1] || 0) > 0.3).map(([k, lv]) => `${k} ${have.get(k) || 0}/${lv}`);
    const gapLine = x.now && row && gap.length ? el('p', { class: 'note', text: `サイトの想定まであと：${gap.join('・')}（強化上限が上がると揃う）` }) : null;
    // 防具が同じでサイトによって武器が違うとき
    const wname0 = b.weapon ? (b.weapon.name || b.weapon.raw) : null;
    const otherW = new Map();
    for (const r of b.refs) if (r.weapon && r.weapon !== wname0) otherW.set(r.weapon, [...new Set([...(otherW.get(r.weapon) || []), r.source])]);
    const det = el('details', { class: 'more' }, el('summary', { text: '解説と出典' }),
      el('div', { class: 'moreBody' },
        otherW.size ? el('p', { text: 'ほかのサイトの武器：' + [...otherW].map(([n, srcs]) => `${n}（${srcs.join('・')}）`).join('、') }) : null,
        ...refs.map(r => el('div', {},
          el('p', {}, el('b', { text: r.source }), ` ${refLabel(r)}`, r.updated ? `（${String(r.updated).slice(0, 10)}）` : ''),
          r.skills && r.skills.length ? el('p', { text: '掲載スキル：' + r.skills.map(k => `${k.skill}${k.lv ?? ''}`).join('・') }) : null,
          r.comment ? el('p', { text: r.comment }) : null,
          r.url ? el('p', {}, el('a', { href: r.url, target: '_blank', rel: 'noopener', text: '出典ページを開く' })) : null))));
    const wantLine = x.now && x.ws.length ? (x.meets ? el('p', { class: 'note', text: '指定を満たしています。' })
      : el('p', { class: 'note need', text: '指定に届かない：' + x.ws.filter(w => w.lv < w.want).map(w => `${w.skill} ${w.lv}/${w.want}`).join('・') })) : null;
    (more || box).append(el('li', { class: 'build' + (x.now ? '' : ' future') }, head, rowsBox, skills, wantLine, gapLine, det));
  });
}

function onWorkerMessage(e) {
  const msg = e.data;
  if (msg.type === 'done') { jobBusy = false; pumpJobs(); queuePrefetch(); return; }
  if (msg.pre) { // 先回りの計算の答え。画面には出さず、覚えておくだけ
    if (msg.type === 'result') { cacheSolve(msg.pre, { armor: msg.best, alts: msg.alts || [], variants: msg.variants || [], free: null }); prefetchEsou(msg.pre, msg.best); }
    return;
  }
  if (msg.reqId !== reqId) return;
  if (msg.free) { if (msg.type === 'result') { cur.free = msg.best; renderWants(); } return; }
  if (msg.elem) { if (msg.type === 'result') onElemResult(msg); return; }
  if (msg.goal) { if (msg.type === 'result') { cur.goal = msg.best; renderGoal(); } return; }
  if (msg.type === 'builds') { renderBuilds(msg.rows); return; }
  if (msg.type === 'result') {
    cur.armor = msg.best; cur.alts = msg.alts || []; cur.variants = msg.variants || [];
    cacheSolve(cur.key, { armor: cur.armor, alts: cur.alts, variants: cur.variants, free: cur.free });
    cur.swaps = 0; cur.wasMain = new Set(); renderResult(); settleEsou();
  }
  if (msg.type === 'next') renderNext(msg.next);
  if (msg.type === 'compare') renderCompare(msg.rows);
}
function onElemResult(msg) {
  const c = currentChar(), e = msg.elem;
  const wb = weaponCands(c, { elem: e })[0];
  if (!(msg.best && wb)) { cur.elemDps[e] = 0; renderElemFold(); return; }
  const raw = wb.power * mult(msg.best.score);
  if (!esouOn(c) || e === heroElement()) { cur.elemDps[e] = raw; renderElemFold(); return; } // 今の属性の行は上の数字をそのまま使う
  // ほかの属性は、その属性でいちばんいい絵装を付けた数字で比べる
  const sp = specFor(c, e, wb), id = reqId, totals = msg.best.totals;
  esouAsync(JSON.stringify(['el', c.id, e, state.target, wb.w.name, wb.r, totals.map(x => [x.skill, x.lv]), state.fix]),
    () => esouSearcher(c, sp, specTotals(sp, totals), e),
    (plans) => { if (id !== reqId) return; cur.elemDps[e] = raw * (1 + (plans[0] ? plans[0].gain : 0) / 100); renderElemFold(); }, true);
}

const dpsOf = (weapon, armorScore) => (weapon ? weapon.power : BASE_POWER) * mult(armorScore);

/* ---------- DPS ---------- */
let shownDps = 0, animFrame = null;
function animateNumber(target) {
  const node = $('#dpsNum');
  cancelAnimationFrame(animFrame);
  // NumberFlow（vendor/number-flow）：桁ごとに数字が回る。動きを減らす設定では回らない。読み込めなかったときは下の数え上げ
  if (window.customElements && customElements.get('number-flow')) {
    let flow = node.querySelector('number-flow');
    if (!flow) {
      node.textContent = '';
      flow = document.createElement('number-flow');
      flow.locales = 'ja-JP'; flow.format = { maximumFractionDigits: 0 };
      flow.transformTiming = { duration: 750, easing: 'cubic-bezier(.2, .8, .2, 1)' };
      flow.opacityTiming = { duration: 350, easing: 'ease-out' };
      flow.setAttribute('aria-hidden', 'true'); // 読み上げは隣の .vh（回っている途中の桁を読ませない）
      node.append(flow, el('span', { class: 'vh' }));
    }
    shownDps = target; flow.update(Math.round(target)); node.querySelector('.vh').textContent = fmtInt(target);
    return;
  }
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !shownDps) { shownDps = target; node.textContent = fmtInt(target); return; }
  const from = shownDps, t0 = performance.now(), dur = 420;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
    shownDps = from + (target - from) * ease; node.textContent = fmtInt(shownDps);
    if (k < 1) animFrame = requestAnimationFrame(step);
  };
  animFrame = requestAnimationFrame(step);
}
function renderMeter() {
  const sec = $('section.dps');
  if (!cur.armor) { cancelAnimationFrame(animFrame); shownDps = 0; $('#dpsNum').textContent = '―'; $('#dpsSub').textContent = ''; sec.classList.remove('wait'); return; }
  if (esouPending()) { sec.classList.add('wait'); return; } // 絵装の計算が終わるまで、前の数字を薄くして待つ
  sec.classList.remove('wait');
  const calc = mainDps();
  // 「攻略サイトの構成」を見ているときは、作れる構成のうち一番高い数字を出す
  const db = state.view === 'db' && cur.dbBest ? cur.dbBest : null;
  $('#dpsLbl').textContent = db ? '攻略サイトの最高' : 'DPS目安';
  animateNumber(db || calc);
  const sub = $('#dpsSub');
  const bare = !$('#rareTabs').hidden; // 見出しの場所をレアの切り替えに譲っているときは、何の数字かを式の頭に書く
  if (db) sub.textContent = (bare ? '攻略サイトの最高。' : '') + (db < calc - 0.5 ? `計算の最強 ${bare ? '' : fmtInt(calc)} より ${fmtPct((db / calc - 1) * 100)}`.replace('  ', '') : '計算の最強と同じ');
  else sub.textContent = `武器 ${cur.weapon ? fmtInt(cur.weapon.power) : '―'} × スキル ${mult(cur.armor.score).toFixed(2)}` + (cur.plan ? ` × 絵装 ${(1 + cur.plan.gain / 100).toFixed(2)}` : '');
  if (bare && !db) sub.prepend(el('span', { class: 'eq', text: 'DPS ＝ ' }));
  renderGoal();
}

/* ---------- 計算の最強：武器＋防具5部位 ---------- */
// 防具はシリーズ名（＝モンスター名。融光種は「融光種」まで付ける）で出す。頭にモンスターの印、部位は左の札、正式な名前は行を開くと出る
function armorLabel(p) {
  const s = (p.id && seriesOfPiece(p.id)) || p.name || p.raw || '―';
  return s === '―' ? ['―'] : [monIcon(s), s];
}
const yukoLabel = (s) => (s.startsWith('融光種') ? [el('span', { class: 'yk', role: 'img', 'aria-label': '融光種' }, '光'), s.slice(3)] : [s]);
// モンスターごとの小さな印。icons/mon/<シリーズ名>.png（webp・jpgも可）が置いてあればそれを使い、無ければ墨の仮の印（オリジナル）を出す。
// ゲーム内のモンスターアイコンは権利者のものなので同梱しない。使う場合は運営が自分で icons/mon/ に置く（icons/mon/README.md 参照）。
const monLabel = (() => { let m = null; return (series) => {
  if (!m) { m = new Map(); for (const s of DATA.armor.series) { const b = s.name.startsWith('融光種') ? s.name.slice(3) : s.name; if (!m.has(b)) m.set(b, b.slice(0, 2)); } }
  const b = series.startsWith('融光種') ? series.slice(3) : series;
  return m.get(b) || b.slice(0, 2);
}; })();
// key: icons/mon/ のファイル名（拡張子なし）。無いとき・manifest に載っていないときは、label の2字を入れた仮の印
function iconBox(key, label, yuko) {
  const box = el('span', { class: 'micon-box', 'aria-hidden': 'true' });
  box.append(el('span', { class: 'seal' + (yuko ? ' yk' : '') },
    el('span', { class: 'ml', text: label }), yuko ? el('span', { class: 'yb', text: '光' }) : null));
  const ext = key && MON_ICONS[key]; // manifest に載っているものだけ画像を読む（404を出さない）
  if (ext) {
    const img = new Image();
    img.onload = () => { box.innerHTML = ''; img.className = 'micon'; img.alt = ''; box.append(img); };
    img.src = 'icons/mon/' + encodeURIComponent(key) + '.' + ext + '?v=' + APP_VERSION;
  }
  return box;
}
function monIcon(series) { return iconBox(series, monLabel(series), series.startsWith('融光種')); }
function gearRow(part, name, side, need, body, key) {
  const sideEl = need ? el('span', { class: 'rowSide need', 'data-k': key }, el('span', { class: 'to', text: side }), el('span', { class: 'gain' })) : el('span', { class: 'rowSide', text: side });
  return el('details', { class: 'row' },
    el('summary', {}, ...rowHead(part, name), sideEl),
    el('div', { class: 'rowBody' }, ...body));
}
// 強化するとDPSが何%上がるか：ほかはぜんぶ強化してあるとして、そこだけ生産したてのレアに戻したときとの差
function upgradeGains() {
  const c = currentChar(), wb = cur.weapon, b = cur.armor, out = {};
  if (!wb || !b || !c.modelSkills) return out;
  const elem = charElement(c), pl = cur.plan && cur.plan.tot;
  const dps = (weapon, totals) => {
    const sp = specFor(c, elem, weapon), t = specTotals(sp, totals);
    if (pl) for (const f of 'DUAP') t[f] = (t[f] || 0) + pl[f];
    return specDps(sp, t);
  };
  const full = dps(wb, b.totals), base = wb.w.baseRarity || 1;
  const st0 = wb.r > base ? weaponStatsAt(wb.w, base) : null;
  if (st0) out.weapon = full / dps({ ...wb, r: base, st: st0 }, b.totals) - 1;
  for (const p of b.pieces) {
    if (p.rarity <= p.baseRarity) continue;
    const src = DATA.armor.series.flatMap(sr => sr.pieces).find(x => x.id === p.id); if (!src) continue;
    const at = {}; // 生産したてのときのLv
    for (const k of src.skills) if ((k.rarity ?? src.baseRarity) <= src.baseRarity) at[k.name] = Math.max(at[k.name] || 0, k.lv);
    const now = Object.fromEntries(p.skills.map(k => [k.name, k.lv]));
    const totals = b.totals.map(t => ({ skill: t.skill, lv: Math.min(t.max, (t.raw ?? t.lv) - (now[t.skill] || 0) + (at[t.skill] || 0)) }));
    out[p.id] = full / dps(wb, totals) - 1;
  }
  return out;
}
// 行の右に「+13%」を添え、いちばん伸びる1か所だけを朱の丸で囲む（どこから強化するかがひと目で分かるように）
function renderGains() {
  const g = upgradeGains(), sides = [...document.querySelectorAll('#gear .rowSide.need')];
  let top = null;
  for (const s of sides) {
    const v = g[s.dataset.k];
    s.querySelector('.gain').textContent = v == null ? '' : v >= 1 ? `DPS ×${(1 + v).toFixed(1)}` : `DPS ${fmtPct(v * 100)}`;
    s.classList.remove('first');
    if (v != null && (!top || v > top.v)) top = { v, s };
  }
  if (top) top.s.classList.add('first');
  queueMarks();
}
// 朱の手書きの丸（Rough Notation、vendor/rough-notation）。描き直すたびに前の丸は消す
let needMarks = [], markQueued = false;
function markNeeds() {
  markQueued = false;
  needMarks.forEach(a => a.remove()); needMarks = [];
  if (!window.RoughNotation) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const color = getComputedStyle(document.documentElement).getPropertyValue('--shu').trim() || '#b3311f';
  for (const s of document.querySelectorAll('#gear .rowSide.first')) {
    const a = RoughNotation.annotate(s, { type: 'circle', color, strokeWidth: 1.6, padding: [6, 9, 6, 9], animate: !reduce, animationDuration: 700 });
    a.show(); needMarks.push(a);
    const svg = s.nextElementSibling; // Rough Notation は丸の SVG を対象のすぐ後ろに入れる。飾りなので読み上げない
    if (svg && svg.classList.contains('rough-annotation')) svg.setAttribute('aria-hidden', 'true');
  }
}
const queueMarks = () => { if (!markQueued) { markQueued = true; requestAnimationFrame(markNeeds); } };
function renderGear() {
  const c = currentChar();
  queueMarks();
  const box = $('#gear'); box.innerHTML = '';
  const wb = cur.weapon;
  if (wb) {
    const { w, r, st } = wb;
    const need = r > (w.baseRarity || 1);
    const aff = st.affinity ?? w.affinity;
    const body = [el('p', { text: `${w.type}　攻撃${st.attack}・${w.element}${st.element || '―'}${aff ? `・会心${aff}%` : ''}${st.user ? '（自分で入力した数値）' : ''}` })];
    if (w.guild) body.push(el('p', { text: 'このランクで作れるほかの武器が無いので冒険団武器。モンスター武器が作れるようになったら乗り換え推奨。' }));
    if (w.apex) {
      const alt = weaponCands(c).find(x => !x.w.apex && !x.w.guild);
      body.push(el('p', { text: w.past ? 'シーズン0の鋭精武器。極意と覚醒の効果は切れていて、レア14まで。' : `鋭精武器。属性は作るときに選ぶ（分解すれば作り直せる）。${w.effect ? w.effect.replace(/【\s*|\s*】/g, '') : ''}` }));
      if (alt) body.push(el('p', { text: `この属性で作っていなければ：${alt.w.name}（レア${alt.r}・実効${fmtInt(alt.power)}）` }));
    }
    body.push(fixToggle(() => weaponEditor(w.name, r)));
    box.append(gearRow('武器', yukoLabel(w.name), rarText(w.baseRarity || 1, r), need, body, 'weapon'));
  } else if (DATA.weapons) {
    box.append(el('p', { class: 'note', text: `このランクで作れる${charElement(c)}属性の${charWeaponType(c)}が見つかりません。` }));
  }
  const b = cur.armor;
  if (!b) return;
  const capNow = rankCap();
  for (const p of b.pieces) {
    const need = p.rarity > p.baseRarity;
    const body = [el('p', { class: 'full', text: p.name }), el('p', { text: p.skills.map(k => `${k.name}${k.lv}`).join('・') || 'スキルなし' })];
    // スキルはレアp.rarityで揃う。それより上は、攻略サイトにスキルが載っているレア（docMax）までは増えないと分かっている
    if (capNow > p.rarity && capNow <= 15 && p.docMax >= capNow) body.push(el('p', { text: 'これ以上強化しても、DPSに効くスキルは増えません。' }));
    if ((fixes().armor[p.id])) body.push(el('p', { text: 'この防具は、自分で直した数値を使っています。' }));
    body.push(fixToggle(() => armorEditor(p.part, p.id, Math.max(p.rarity, Math.min(capNow, armorRarMax(p))))));
    box.append(gearRow(PART_JP[p.part], armorLabel(p), rarText(p.baseRarity, p.rarity), need, body, p.id));
  }
  renderGains();
}
function renderResult() {
  const b = cur.armor;
  renderGear();
  renderEsou();
  const hint = $('#resultHint'); hint.innerHTML = '';
  const tot = $('#skillTotals'); tot.innerHTML = '';
  const cands = $('#candList'); cands.innerHTML = '';
  const sn = $('#setNote'); sn.hidden = true;
  if (!b) {
    hint.textContent = 'このランクで作れる防具が見つかりませんでした。';
    for (const box of [tot, cands]) box.append(el('p', { class: 'note', text: '―' }));
    return;
  }
  const wanted = wantsFor(currentChar());
  const shown = b.totals.filter(t => t.value > 0.3 || (t.skill in wanted));
  const topGain = Math.max(1e-9, ...shown.map(t => gainPct(t.value))); // 棒の長さは、いちばん効くスキルを100%として
  for (const t of shown) {
    const info = DATA.skills.skills.find(s => s.name === t.skill);
    const eff = info && info.levels && info.levels[t.lv - 1] ? info.levels[t.lv - 1].effect : '';
    tot.append(el('details', { class: 'row two' },
      el('summary', { style: `--w:${t.value > 0.05 ? Math.max(1.5, gainPct(t.value) / topGain * 100).toFixed(1) : 0}%` }, el('span', { class: 'rowMain skl' }, t.skill, el('b', { class: 'lv', text: `Lv${t.lv}` })),
        el('span', { class: 'rowSide', text: t.value > 0.05 ? fmtGain(t.value) : '指定' })),
      el('div', { class: 'rowBody' }, eff ? el('p', { text: eff }) : null, el('p', { text: t.lv >= t.max ? 'これが最大Lv。' : `最大はLv${t.max}。` }),
        // 指定していないスキルは、ここから外せる（下の「スキルを指定」の一覧に入り、×で戻せる）
        t.skill in wanted ? null : el('div', { class: 'fixWrap' }, el('button', { type: 'button', class: 'btn small', onclick: () => setBan(t.skill, true), text: 'このスキルを外す' })))));
  }
  if (!shown.length) tot.append(el('p', { class: 'note', text: 'DPSに効くスキルが付く防具がまだありません。' }));
  if (b.setHits.length) { sn.hidden = false; sn.textContent = 'セットスキル：' + b.setHits.map(h => `${h.set}（${h.pieces}部位）で${h.skill}+${h.lv}`).join('、'); }
  if (esouPending()) cands.append(el('p', { class: 'note' }, waitDots())); else renderCandidates(b, cands);
}
// 強い装備の候補（1〜3位）。主なスキル（DPSを5%以上上げているもの）の組み合わせが同じものはまとめて、
// 組み方の違う候補だけ並べる（弱点攻撃1→洞察1 のような小さな入れ替えだけの構成は出さない）
const mainSig = (d) => d.totals.filter(t => t.value >= 4.9).map(t => t.skill).sort().join('|');
// 体力の上限が下がるスキル。1位に入っているときは、それを使わない候補も必ず並べる
const HP_COST = ['融光怪力'];
function renderCandidates(b, box) {
  const list = [b], seen = new Set([mainSig(b)]);
  const pool = [...(cur.variants || []), ...(cur.alts || [])].sort((x, y) => y.score - x.score);
  for (const d of pool) {
    const k = mainSig(d);
    if (seen.has(k)) continue;
    seen.add(k); list.push(d);
    if (list.length >= 3) break;
  }
  const has = (d, n) => d.totals.some(t => t.skill === n && t.lv > 0);
  for (const n of HP_COST) {
    if (!has(b, n) || list.slice(1).some(d => !has(d, n))) continue;
    const safe = pool.find(d => (d.without || []).includes(n));
    if (safe) list.splice(Math.min(list.length, 2), 1, safe);
  }
  const top = fullDps(cur.weapon, b.score, b.totals);
  // 見出しの1行は、DPSを5%以上上げている主なスキルだけ（効く順）。全部のスキルと防具は開くと出る
  // スキル名の途中では折り返さない（「・」の後ろでだけ折る）
  const mainLine = (d) => {
    let m = d.totals.filter(t => t.value >= 4.9).sort((x, y) => y.value - x.value);
    if (!m.length) m = d.totals.filter(t => t.value > 0.3 || t.skill === '弾導強化');
    if (!m.length) return [el('span', { text: '―' })];
    return m.map((t, i) => el('span', { class: 'nw', text: `${t.skill}${t.lv}${i < m.length - 1 ? '・' : ''}` }));
  };
  list.slice(1).forEach((d, i) => { // 1位は上の装備そのものなので並べない
    const dps = fullDps(cur.weapon, d.score, d.totals);
    box.append(el('details', { class: 'row two' },
      el('summary', {}, el('span', { class: 'rowMain erow' }, el('span', { class: 'erank', text: `${i + 2}位` }),
        el('span', { class: 'etext' }, el('span', { class: 'ename' }, ...mainLine(d)), d.without ? el('span', { class: 'esub', text: `${d.without.join('・')}なし` }) : null)),
        el('span', { class: 'rowSide', text: fmtPct((dps / top - 1) * 100) })),
      el('div', { class: 'rowBody' }, el('p', { text: `DPS目安 ${fmtInt(dps)}　${skillLine(d.totals) || '―'}` }), ...d.pieces.map(pieceLine))));
  });
  if (list.length < 2) box.append(el('p', { class: 'note', text: '組み方の違う候補はありません。' }));
}

/* ---------- 絵装 ---------- */
// data/esou.json（tools/import_aukaru_esou.py）。5枚・コスト合計12まで。1枠目がコアで、固有効果はコアだけ、セットはコアを2枚分に数える。
// 同じ絵柄は2枚入れない。サブステータスは Lv10 の一番いい値、筆入れは数えない。
// いまの武器と防具に足したときの DPS目安がいちばん高い5枚を、総当たりで探す。
const ESOU_SUB = { U: '属性ダメージ', A: '会心率' };
const esouName = (n) => n.replace(/^絵装・/, '');
// 条件つきの固有効果が乗っている時間の割合。キャラのモデル（modelSkills）の発動率から見積もる
function esouCoreRate(card, c) {
  const r = card.core && card.core.rule;
  if (!r) return 0;
  if (r.rate != null) return r.rate;
  if (r.chars && r.chars[c.id] != null) return r.chars[c.id];
  const wt = charWeaponType(c);
  if (r.weapons && r.weapons[wt] != null) return r.weapons[wt];
  let best = 0;
  for (const n of r.skills || []) { const d = (c.modelSkills || {})[n]; if (d) best = Math.max(best, (d.uptime ?? 1) * (d.share ?? 1)); }
  return best * (r.scale ?? 1);
}
// 総当たりは重い（コア数十 × 残り4枚の組み合わせ数万）ので、コア1つ分ずつ進められる形で返す：run(ms) を、結果が返るまで繰り返し呼ぶ
function esouSearcher(c, sp, base, elem) {
  const E = DATA.esou, F = ['D', 'U', 'A', 'P'];
  const zero = () => ({ D: 0, U: 0, A: 0, P: 0 });
  const addEff = (t, effects, rate) => { for (const e of effects || []) { if (e.el && e.el !== '全' && e.el !== elem) continue; t[e.f] += e.v * (e.cond ? rate : 1); } return t; };
  const dpsOfTot = (t) => specDps(sp, { D: base.D + t.D, U: base.U + t.U, A: base.A + t.A, P: base.P + t.P, C: base.C, E: base.E });
  const dps0 = dpsOfTot(zero());
  // セット：枚数ごとの合計。DPSに関係するセットだけ残す
  const setIds = [], setAt = {};
  for (const [sid, st] of Object.entries(E.sets)) {
    const at = [];
    for (let n = 0; n <= 6; n++) { const t = zero(); for (const g of st.stages) if (g.count <= n) addEff(t, g.effects, g.rate || 0); at.push(t); }
    if (F.some(f => at[6][f] > 0)) { setIds.push(sid); setAt[sid] = at; }
  }
  // サブステータスの付け方（枠の数だけ、DPSに効くものから選ぶ）
  const subProfiles = (card) => {
    const keys = Object.keys(card.sub).filter(k => (k === 'A' || sp.E > 0) && card.sub[k] > 0);
    if (!keys.length) return [[]];
    let out = [[]];
    for (let i = 0; i < card.slots; i++) out = out.flatMap(a => keys.filter(k => !a.length || k >= a[a.length - 1]).map(k => [...a, k]));
    return out;
  };
  const subTot = (card, subs) => { const t = zero(); for (const k of subs) t[k] += card.sub[k]; return t; };
  // コア以外：コスト・セット・サブが同じものは1つの「役」にまとめる（どのセットでもいいときは sid=null）
  const classes = new Map();
  for (const card of E.cards) for (const sid of [null, ...card.sets.filter(x => setAt[x])]) for (const subs of subProfiles(card)) {
    const t = subTot(card, subs), key = [card.cost, sid, ...F.map(f => t[f])].join('|');
    if (!classes.has(key)) classes.set(key, { key, cost: card.cost, sid, subs, t, cards: [] });
    classes.get(key).cards.push(card);
  }
  const K = [...classes.values()].sort((a, b) => a.cost - b.cost);
  // コア：固有効果も足す。中身が同じものは代表の1枚だけ調べる
  const cores = new Map();
  for (const card of E.cards) for (const sid of [null, ...card.sets.filter(x => setAt[x])]) for (const subs of subProfiles(card)) {
    const t = subTot(card, subs), rate = card.core ? esouCoreRate(card, c) : 0;
    if (card.core) addEff(t, card.core.effects, rate);
    const key = [card.cost, sid, ...F.map(f => t[f])].join('|');
    if (!cores.has(key)) cores.set(key, { card, sid, subs, t, rate, same: [] });
    else cores.get(key).same.push(card);
  }
  // 役に実際の絵装を割り当てる（同じ絵柄は使わない）
  const assign = (picks, used) => {
    const out = [];
    const go = (i) => {
      if (i === picks.length) return true;
      for (const card of picks[i].cards) { if (used.has(card.art)) continue; used.add(card.art); out.push(card); if (go(i + 1)) return true; out.pop(); used.delete(card.art); }
      return false;
    };
    return go(0) ? out : null;
  };
  const results = [];
  const runCore = (core) => {
    const cap = E.costLimit - core.card.cost, top = [];
    const cnt = {}, t = { ...core.t }, pick = [];
    if (core.sid) cnt[core.sid] = E.coreCount;
    const leaf = () => {
      const s = { ...t };
      for (const sid of setIds) { const n = cnt[sid]; if (n) { const g = setAt[sid][Math.min(6, n)]; for (const f of F) s[f] += g[f]; } }
      const dps = dpsOfTot(s);
      if (top.length < 6 || dps > top[top.length - 1].dps) { top.push({ dps, pick: [...pick], s }); top.sort((a, b) => b.dps - a.dps); if (top.length > 6) top.length = 6; }
    };
    const dfs = (start, left, cost) => {
      if (!left) { leaf(); return; }
      for (let i = start; i < K.length; i++) {
        const k = K[i];
        if (cost + k.cost + (left - 1) > cap) break; // K はコストの小さい順。残りを全部コスト1にしても収まらない
        pick.push(k); for (const f of F) t[f] += k.t[f]; if (k.sid) cnt[k.sid] = (cnt[k.sid] || 0) + 1;
        dfs(i, left - 1, cost + k.cost);
        pick.pop(); for (const f of F) t[f] -= k.t[f]; if (k.sid) cnt[k.sid]--;
      }
    };
    dfs(0, E.slots - 1, 0);
    for (const cand of top) {
      const cards = assign(cand.pick, new Set([core.card.art]));
      if (!cards) continue;
      const n = {}; if (core.sid) n[core.sid] = E.coreCount;
      for (const k of cand.pick) if (k.sid) n[k.sid] = (n[k.sid] || 0) + 1;
      results.push({ dps: cand.dps, gain: (cand.dps / dps0 - 1) * 100, tot: cand.s, core, others: cand.pick.map((k, i) => ({ k, card: cards[i] })),
        sets: setIds.filter(sid => E.sets[sid].stages.some(g => g.count <= (n[sid] || 0))).map(sid => ({ sid, name: E.sets[sid].name, n: Math.max(...E.sets[sid].stages.filter(g => g.count <= n[sid]).map(g => g.count)) })) });
      break;
    }
  };
  const finish = () => {
    results.sort((a, b) => b.dps - a.dps);
    // コアの絵装ごとに一番いい組み合わせを1つずつ
    const seen = new Set(), out = [];
    for (const r of results) { if (seen.has(r.core.card.name)) continue; seen.add(r.core.card.name); out.push(r); if (out.length >= 3) break; }
    return out;
  };
  const coreList = [...cores.values()];
  let ci = 0;
  // ms ミリ秒ぶんだけ進める。終わったら上位3つ、まだなら null
  return { run(ms) { const t0 = performance.now(); while (ci < coreList.length && performance.now() - t0 < ms) runCore(coreList[ci++]); return ci < coreList.length ? null : finish(); } };
}
const esouCache = new Map();
// ---- 数字はぜんぶ「絵装込み」 ----
// 絵装が効くキャラか
const esouOn = (c = currentChar()) => !!(DATA && DATA.esou && c && c.modelSkills && c.model);
// 絵装の計算が終わるまでは、数字を出さない（装備だけの数字が一瞬出て入れ替わるのを避ける）
const esouPending = () => esouOn() && !cur.esouDone;
// 今の絵装（1位の5枚）を、その武器と防具に足したときの倍率
const esouMult = (weapon, totals) => esouMultWith(cur.plan, currentChar(), weapon, totals);
function esouMultWith(pl, c, weapon, totals) {
  if (!pl || !totals) return 1;
  const sp = specFor(c, pl.elem, weapon); if (!sp) return 1;
  const b = specTotals(sp, totals), s = pl.tot;
  const d0 = specDps(sp, b), d1 = specDps(sp, { D: b.D + s.D, U: b.U + s.U, A: b.A + s.A, P: (b.P || 0) + s.P, C: b.C, E: b.E });
  return d0 > 0 ? d1 / d0 : 1;
}
const fullDps = (weapon, score, totals) => dpsOf(weapon, score) * esouMult(weapon, totals);
const mainDps = () => (cur.armor && !esouPending() ? fullDps(cur.weapon, cur.armor.score, cur.armor.totals) : null);
// 絵装まで入れると、ほかの候補の防具のほうが上になることがある（絵装が与ダメや属性を足すぶん、防具のスキルの値打ちが変わる）。
// そのときは1位を入れ替えて、絵装を選び直す。スキルを指定しているときは、指定を崩さないように入れ替えない
function trySwap() {
  if (!cur.plan || !cur.armor || (cur.swaps || 0) >= 2 || Object.keys(wantsFor(currentChar())).length) return false;
  let best = null, bv = fullDps(cur.weapon, cur.armor.score, cur.armor.totals) * 1.0005;
  for (const d of [...(cur.variants || []), ...(cur.alts || [])]) {
    if (cur.wasMain.has(d)) continue;
    const v = fullDps(cur.weapon, d.score, d.totals);
    if (v > bv) { bv = v; best = d; }
  }
  if (!best) return false;
  cur.swaps = (cur.swaps || 0) + 1; cur.wasMain.add(cur.armor);
  cur.alts = [cur.armor, ...(cur.alts || []).filter(d => d !== best)];
  cur.variants = (cur.variants || []).filter(d => d !== best);
  cur.armor = best;
  cacheSolve(cur.key, { armor: cur.armor, alts: cur.alts, variants: cur.variants, free: cur.free });
  return true;
}
// 防具の答えが出たあと・絵装の答えが出たあとに呼ぶ。絵装がまだなら薄くして待ち、出ていれば数字を全部出す
function settleEsou() {
  while (!esouPending() && trySwap()) renderResult();
  if (esouPending()) { setCalc(true); renderMeter(); renderWants(); return; }
  setCalc(false); refreshNumbers();
}
// 絵装の計算を待って、下の数字を出し直す
function refreshNumbers() {
  renderMeter(); renderGains();
  if (cur.armor) { const cands = $('#candList'); cands.innerHTML = ''; renderCandidates(cur.armor, cands); }
  renderWants();
  if (cur.lastBuilds) renderBuilds(cur.lastBuilds);
  if (cur.lastCompare) renderCompare(cur.lastCompare);
  if (cur.lastNext) renderNext(cur.lastNext);
  renderElemFold();
}
// ほかの属性の絵装は、裏で順に計算する
const esouQ = []; let esouQRun = false;
function esouAsync(key, mk, cb, el = false) {
  if (esouCache.has(key)) { cb(esouCache.get(key)); return; }
  esouQ.push({ key, mk, cb, el });
  if (!esouQRun) { esouQRun = true; setTimeout(esouPump, 0); }
}
function esouPump() {
  const j = esouQ[0];
  if (!j) { esouQRun = false; return; }
  j.s = j.s || j.mk();
  const plans = j.s.run(8);
  if (plans) { esouQ.shift(); if (esouCache.size > 40) esouCache.clear(); esouCache.set(j.key, plans); j.cb(plans); }
  setTimeout(esouPump, 0);
}
const esouSetLine = (r) => r.sets.map(x => `${x.name.replace(/^絵装の/, '')}${x.n}`).join('・') || '―';
// 絵装の印。同じモンスターの防具シリーズの印（icons/mon/）を使う。小型モンスターなど防具の無いものは、
// icons/mon/絵装・名前.拡張子 を置けば出る（無ければ仮の印）
const ESOU_ICON_ALIAS = { 'ランゴスタ': 'ランゴ', 'カンタロス': 'タロス' }; // 防具シリーズの名前がモンスター名と違う小型
const esouIconKey = (() => { let m = null; return (name) => {
  if (MON_ICONS[name]) return name;
  if (!m) { m = new Map(Object.entries(ESOU_ICON_ALIAS)); for (const sr of DATA.armor.series) for (const mon of ((sr.gate && sr.gate.monsters) || [])) if (!m.has(mon)) m.set(mon, sr.name); }
  const base = esouName(name); return m.get(base) || (MON_ICONS[base] ? base : null);
}; })();
function esouIcon(card) {
  const mon = esouName(card.name), yuko = mon.startsWith('融光種');
  return iconBox(esouIconKey(card.name), (yuko ? mon.slice(3) : mon).slice(0, 2), yuko);
}
// 名前の長い絵装（融光種〜）は字を少し小さくして1行に収める
const esouNameEl = (name) => el('span', { class: 'ename' + (name.length >= 11 ? ' xl' : name.length >= 9 ? ' long' : ''), text: name });
// サブステータスの札（属性は属性の色、会心は墨）
function esouSubChips(subs, elem) {
  const n = {}; for (const k of subs) n[k] = (n[k] || 0) + 1;
  const parts = ['U', 'A'].filter(k => n[k]).map(k => (k === 'U' ? `${elem}属性` : '会心') + (n[k] > 1 ? `×${n[k]}` : ''));
  return el('span', { class: 'rowSide subs', text: parts.join('・') || '―' });
}
// ます目に入る名前の折り返し位置（カタカナの途中で切れないように、言葉の切れ目で折る）
const NAME_CUT = [/^(ドス)(?=.)/, /^(ディア)(?=ブロス)/, /^(ラド)(?=バル)/, /^(ツィツィ)(?=ヤ)/, /^(クシャル)(?=ダ)/, /^(パオ)(?=ウ)/, /^(アン)(?=ジャ)/, /^(ルガ・)(?=エ)/, /^(ヴォル)(?=ガ)/, /^(ネル)(?=ギ)/, /^(クルル)(?=ヤ)/, /^(ジュラ)(?=ト)/, /^(パジャプー)(?=.)/, /^(.+)(?=亜種$)/];
function cutName(n) {
  for (const r of NAME_CUT) { const m = n.match(r); if (m) return [m[1], el('wbr'), n.slice(m[1].length)]; }
  return [n];
}
// 1位の5枚：同じセットを隣に並べて、下の括弧でセット名と枚数を示す。押すとその1枚の中身が下に出る
function esouTiles(r, elem) {
  const E = DATA.esou, rows = esouRows(r, elem); // 中身（サブ・固有効果・同じ役）は行の表示と同じものを使う
  const list = [{ card: r.core.card, cost: r.core.card.cost, sid: r.core.sid, subs: r.core.subs, core: true }, ...r.others.map(o => ({ card: o.card, cost: o.k.cost, sid: o.k.sid, subs: o.k.subs, any: !o.k.sid }))]
    .map((x, i) => ({ ...x, body: rows[i].querySelector('.rowBody') }));
  const groups = [];
  for (const x of list) { const k = x.any ? '' : x.sid || '-'; const g = groups.find(y => y.k === k); if (g) g.items.push(x); else groups.push({ k, items: [x] }); }
  const subKey = (x) => [...x.subs].sort().join(''), same = list.every(x => subKey(x) === subKey(list[0]));
  const subText = (x) => ['U', 'A'].map(k => [k, x.subs.filter(s => s === k).length]).filter(([, n]) => n).map(([k, n]) => (k === 'U' ? `${elem}属性` : '会心') + (n > 1 ? `×${n}` : '')).join('・') || '―';
  const strip = el('div', { class: 'tiles' }), detail = el('div', { class: 'tileBody rowBody', id: 'esouDetail', hidden: '' });
  const btns = [];
  for (const g of groups) {
    const box = el('div', { class: 'tg', style: `--n:${g.items.length}` });
    for (const x of g.items) {
      const full = esouName(x.card.name), yuko = full.startsWith('融光種');
      let icon = esouIcon(x.card); if (x.any) { icon = iconBox(null, '任意', false); icon.firstChild.classList.add('any'); }
      const b = el('button', { type: 'button', class: 'tile', 'aria-expanded': 'false', 'aria-controls': 'esouDetail', 'aria-label': `${x.core ? 'コア、' : ''}${x.any ? 'どの絵装でもよい' : full}、コスト${x.cost}、${subText(x)}` },
        el('span', { class: 'tIcon' }, icon, x.core ? el('b', { class: 'coreTag', text: 'コア' }) : null, yuko && !x.any ? el('b', { class: 'yk', text: '光' }) : null),
        el('span', { class: 'tName' }, ...(x.any ? ['どれでも'] : cutName(yuko ? full.slice(3) : full))),
        el('span', { class: 'tCost', text: `コスト${x.cost}` }), same ? null : el('span', { class: 'tCost', text: subText(x).replace('属性', '') }));
      b.addEventListener('click', () => {
        const on = b.getAttribute('aria-expanded') !== 'true';
        for (const y of btns) y.setAttribute('aria-expanded', 'false');
        b.setAttribute('aria-expanded', String(on)); detail.hidden = !on; detail.innerHTML = '';
        if (on) detail.append(el('p', { class: 'tHead', text: x.any ? 'どれでも' : full }), ...[...x.body.cloneNode(true).childNodes]);
      });
      btns.push(b); box.append(b);
    }
    const set = g.k && g.k !== '-' ? E.sets[g.k].name.replace(/^絵装の/, '') : '', n = g.items.length + (g.items.some(x => x.core) ? E.coreCount - 1 : 0);
    box.append(el('span', { class: 'tSet' + (set ? '' : ' none') }, set ? `${set}${n}` : ''));
    strip.append(box);
  }
  return el('div', { class: 'tilesWrap' }, strip, detail, same ? el('p', { class: 'tSub' }, 'サブは5枚とも ', el('b', { text: subText(list[0]) })) : null);
}
// 1枚＝1行：左の札（コア／コスト）、モンスターの印、名前とセット、右にサブステータス
function esouRows(r, elem) {
  const E = DATA.esou, rows = [];
  const setShort = (sid) => E.sets[sid].name.replace(/^絵装の/, '');
  const subText = (card, subs) => subs.length ? [...new Set(subs)].map(k => `${ESOU_SUB[k]}+${card.sub[k]}%${subs.filter(x => x === k).length > 1 ? ' ×2' : ''}`).join('、') : '奥義チャージ効率など';
  const line = (core, cost, card, sid, subs, body, any) => {
    let icon = esouIcon(card);
    if (any) { icon = iconBox(null, '任意', false); icon.firstChild.classList.add('any'); }
    return el('details', { class: 'row' },
      el('summary', {}, icon,
        el('span', { class: 'rowMain etext' },
          el('span', { class: 'glab' }, core ? el('b', { class: 'coreTag', text: 'コア' }) : null, `コスト${cost}・${sid ? setShort(sid) : 'セットはどれでも'}${card.season && !any ? `・${card.season}` : ''}`),
          esouNameEl(any || esouName(card.name))),
        esouSubChips(subs, elem)),
      el('div', { class: 'rowBody' }, el('p', { text: `サブ　${subText(card, subs)}` }), ...body));
  };
  const core = r.core;
  const coreBody = [];
  if (core.card.core) coreBody.push(el('p', { text: `固有効果　${core.card.core.text}` }));
  if (core.card.core && core.card.core.rule && core.card.core.effects.some(e => e.cond)) coreBody.push(el('p', { text: `発動率 ${Math.round(core.rate * 100)}% で計算（${core.card.core.rule.why}）` }));
  rows.push(line(true, core.card.cost, core.card, core.sid, core.subs, coreBody));
  for (const o of r.others) {
    const any = !o.k.sid; // セットを問わない枠は、コストとサブが合えばどの絵装でもいい
    const alts = o.k.cards.filter(x => x !== o.card && x.art !== core.card.art);
    const body = [];
    if (!any && alts.length) body.push(el('p', { class: 'ealts' }, '同じ役', ...alts.map(x => el('span', {}, esouIcon(x), esouName(x.name)))));
    if (any) body.push(el('p', { text: `コスト${o.k.cost}でこのサブが付けば、どの絵装でも同じ。` }));
    rows.push(line(false, o.k.cost, o.card, o.k.sid, o.k.subs, body, any ? `コスト${o.k.cost}の絵装` : null));
  }
  return rows;
}
// 総当たりに少し時間がかかるので、装備を出したあとで、画面を止めないように少しずつ計算する（前の答えは薄くして残す）。
// 計算の途中でキャラや相手を変えたら、古い計算は捨てる
let esouJob = 0;
const esouKey = (c, elem, target, weapon, armor) => JSON.stringify([c.id, elem, target, weapon && [weapon.w.name, weapon.r], armor.totals.map(t => [t.skill, t.lv]), state.fix]);
function renderEsou() {
  const box = $('#esou'), blk = $('#esouBlock');
  if (!box) return;
  const job = ++esouJob;
  const c = currentChar(), b = cur.armor;
  cur.plan = null; cur.esouDone = false;
  if (!esouOn(c) || !b) { blk.hidden = true; cur.esouDone = true; return; }
  blk.hidden = false;
  const elem = charElement(c), sp = specFor(c, elem, cur.weapon);
  const key = esouKey(c, elem, state.target, cur.weapon, b);
  if (esouCache.has(key)) { drawEsou(esouCache.get(key)); return; }
  $('section.dps').classList.add('wait');
  if (!box.firstChild) box.append(el('p', { class: 'note' }, waitDots()));
  box.classList.add('stale');
  const search = esouSearcher(c, sp, specTotals(sp, b.totals), elem);
  const tick = () => {
    if (job !== esouJob || cur.armor !== b) return;
    const plans = search.run(10);
    if (!plans) { setTimeout(tick, 0); return; }
    if (esouCache.size > 40) esouCache.clear();
    esouCache.set(key, plans);
    drawEsou(plans);
    settleEsou();
  };
  setTimeout(tick, 30);
}
function drawEsou(plans) {
  const box = $('#esou'), note = $('#esouNote'), blk = $('#esouBlock');
  blk.hidden = !plans.length;
  box.classList.remove('stale');
  box.innerHTML = ''; note.textContent = '';
  cur.esouDone = true; cur.plan = null;
  if (!plans.length) return;
  const c = currentChar(), elem = charElement(c), E = DATA.esou, best = plans[0];
  cur.plan = { elem, tot: best.tot, gain: best.gain };
  box.append(esouTiles(best, elem));
  const setBody = [];
  for (const x of best.sets) for (const g of E.sets[x.sid].stages) if (g.count <= x.n) setBody.push(el('p', { text: `${x.name} ${g.count}セット　${g.text}${g.rate ? `（発動率 ${Math.round(g.rate * 100)}% で計算）` : ''}` }));
  box.append(el('details', { class: 'row two' },
    el('summary', {}, el('span', { class: 'rowMain', text: 'セットの効果' }), el('span', { class: 'rowSide', text: `DPS ${fmtPct(best.gain)}` })),
    el('div', { class: 'rowBody' }, ...setBody)));
  // ほかの案（2位・3位）は1行に畳む
  const alts = plans.slice(1);
  if (alts.length) {
    const diff = (r) => fmtPct((r.dps / best.dps - 1) * 100);
    box.append(el('details', { class: 'row two' },
      el('summary', {}, el('span', { class: 'rowMain etext' }, 'ほかの絵装案', el('span', { class: 'esub', text: alts.map(r => `${esouName(r.core.card.name)} ${diff(r)}`).join('・') })), el('span', { class: 'rowSide' })),
      el('div', { class: 'rowBody rows altList' }, ...alts.map((r, i) => el('details', { class: 'row two' },
        el('summary', {}, el('span', { class: 'rowMain erow' }, el('span', { class: 'erank', text: `${i + 2}位` }), esouIcon(r.core.card),
          el('span', { class: 'etext' }, esouNameEl(esouName(r.core.card.name)), el('span', { class: 'esub', text: esouSetLine(r) }))),
          el('span', { class: 'rowSide', text: diff(r) })),
        el('div', { class: 'rowBody esouAlt' }, ...esouRows(r, elem)))))));
  }
  note.textContent = 'レジェンド・Lv10 で計算';
}

/* ---------- compare ---------- */
function compareAxes(c) {
  if (c.scoreMode !== 'log' || !c.modelSkills) return [];
  const elemName = charElement(c);
  const W = effectiveWeights(c);
  return (c.priorities || [])
    .filter(p => { const sp = c.modelSkills[p.skill]; return sp && (sp.kind === 'dmg' || sp.kind === 'element'); })
    .map(p => { const key = p.skill.replace('{属性}', elemName); const arr = W[key] || [0]; return { label: key, skill: key, max: arr[arr.length - 1] }; })
    .sort((a, b) => b.max - a.max).slice(0, 5);
}
function renderCompare(rows) {
  cur.lastCompare = rows;
  if (esouPending()) return;
  const box = $('#compareList'); box.innerHTML = '';
  if (!rows || !rows.length) { box.append(el('p', { class: 'note', text: '比べられる構成がまだありません。' })); return; }
  const dps = rows.map(r => fullDps(cur.weapon, r.score, r.set.totals));
  const top = Math.max(...dps);
  rows.forEach((r, i) => {
    box.append(el('details', { class: 'row two' },
      el('summary', {}, el('span', { class: 'rowMain', text: `${r.skill}を軸に` }),
        el('span', { class: 'rowSide', text: fmtInt(dps[i]) + (dps[i] < top - 0.5 ? `（${fmtPct((dps[i] / top - 1) * 100)}）` : '') })),
      el('div', { class: 'rowBody' }, el('p', { text: skillLine(r.set.totals) || '―' }), ...r.set.pieces.map(pieceLine))));
  });
}

/* ---------- これから変わること（次のランク・次のレア） ---------- */
// 「これから変わること」は、変わることがあるときだけ出す
function syncNextFold() { $('#foldNext').hidden = !(cur.nextShown > 0 || cur.goalSame === false); }
function renderNext(res) {
  cur.lastNext = res;
  if (esouPending()) return;
  const nl = $('#nextList'); nl.innerHTML = '';
  const c = currentChar();
  const base = cur.armor ? mainDps() : dpsOf(cur.weapon, 0);
  let last = base, shown = 0;
  for (const x of (res.milestones || [])) {
    const wb = weaponCands(c, { rank: x.rank })[0] || null;
    const dps = fullDps(wb, x.score, x.totals);
    if (dps <= last + 0.5) continue;
    last = dps; shown++;
    const weaponUp = wb && cur.weapon && (wb.w.name !== cur.weapon.w.name || wb.r !== cur.weapon.r);
    const parts = [];
    if (weaponUp) parts.push(`武器：${wb.w.name} レア${wb.r}`);
    if (x.changed.length) parts.push(`防具：${x.changed.join('・')}`);
    nl.append(el('details', { class: 'row two', open: '' },
      el('summary', {}, el('span', { class: 'rowMain', text: x.label }), el('span', { class: 'rowSide', text: `${fmtInt(dps)}（${fmtPct((dps / base - 1) * 100)}）` })),
      el('div', { class: 'rowBody' }, x.why ? el('p', { text: x.why }) : null, el('p', { text: parts.join('　') || x.skills }))));
  }
  cur.nextShown = shown; syncNextFold();
}
function renderGoal() {
  const box = $('#goalBody'); box.innerHTML = '';
  const b = cur.goal;
  if (!b || esouPending()) return;
  const gw = cur.goalWeapon;
  const goal = fullDps(gw, b.score, b.totals);
  const now = cur.armor ? mainDps() : 0;
  cur.goalSame = !!now && goal <= now + 0.5; syncNextFold();
  box.append(el('p', { class: 'note', text: '全部の武器・防具が作れて、最大まで強化できたとき。' }),
    el('div', { class: 'rows' }, el('details', { class: 'row two' },
      el('summary', {}, el('span', { class: 'rowMain', text: '到達点' }), el('span', { class: 'rowSide', text: `${fmtInt(goal)}${now ? `（今は${Math.round((now / goal) * 100)}%）` : ''}` })),
      el('div', { class: 'rowBody' },
        gw ? el('p', { text: `武器　${gw.w.name}　レア${gw.r}` }) : null,
        ...b.pieces.map(pieceLine), el('p', { text: skillLine(b.totals) || '―' })))));
}

/* ---------- スキルごとのDPS効果 ---------- */
function renderPriorities() {
  const c = currentChar();
  const list = $('#prioList'); list.innerHTML = '';
  $('#prioHint').textContent = c.scoreMode === 'log'
    ? `そのスキルを最大まで積むと${state.target === 'yuko' ? '（融光種相手で）' : ''}DPSが何%上がるか。押すと理由が出ます。`
    : '攻略サイトの推奨をもとにした優先度です。';
  const W = effectiveWeights(c);
  const elemName = charElement(c);
  const items = (c.priorities || []).map((p) => {
    const key = p.skill.replace('{属性}', elemName);
    const arr = W[key] || [];
    const lv = p.targetLv || arr.length;
    return { p, key, lv, w: arr.length ? arr[Math.min(lv, arr.length) - 1] : 0 };
  }).filter(({ key, w }) => !(w <= 0 && state.target !== 'yuko' && yukoOnly(key))).sort((a, b) => b.w - a.w);
  const TOP = 6;
  let rest = null;
  items.forEach(({ p, key, lv, w }, i) => {
    if (i === TOP) rest = el('div', { class: 'rows' });
    (rest || list).append(el('details', { class: 'row two' },
      el('summary', {}, el('span', { class: 'rowMain', text: `${key} Lv${lv}` }), el('span', { class: 'rowSide', text: c.scoreMode === 'log' ? fmtGain(w) : '' })),
      el('div', { class: 'rowBody' }, p.reason ? el('p', { text: p.reason }) : null,
        p.sources && p.sources.length ? el('p', { text: '出典：' + p.sources.join('・') }) : null)));
  });
  if (!items.length) list.append(el('p', { class: 'note', text: 'このキャラの優先スキルはまだ未登録です。' }));
  const sl = $('#sourceList'); sl.innerHTML = '';
  const tail = el('div', { class: 'moreBody' }), prose = el('div', { class: 'prose' });
  if (rest) tail.append(rest);
  tail.append(prose);
  if (rest || c.note || (c.sources && c.sources.length)) sl.append(el('details', { class: 'more' }, el('summary', { text: rest ? `ほかのスキル ${items.length - TOP}件と出典` : '出典' }), tail));
  if (c.note) prose.append(el('p', { text: c.note }));
  if (c.sources && c.sources.length) {
    const p = el('p', {}, '参照：');
    c.sources.forEach((u, i) => p.append(el('a', { href: u.url || u, target: '_blank', rel: 'noopener', text: u.title || `[${i + 1}]` }), ' '));
    prose.append(p);
  }
}

document.addEventListener('DOMContentLoaded', init);
