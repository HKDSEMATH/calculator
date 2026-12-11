const assert = require('node:assert/strict');
const Library = require('../js/library.js');

assert.equal(Library.STORAGE_KEY, 'fx50.library.v1');
assert.deepEqual(Library.KEY_TO_LIBRARY, { '1': 'v1', '2': 'v2' });

assert.equal(Library.resolveLibraryKey('?lib=v1'), 'v1');
assert.equal(Library.resolveLibraryKey('?lib=v2'), 'v2');
assert.equal(Library.resolveLibraryKey('?lib=v2&lang=en'), 'v2');
assert.equal(Library.resolveLibraryKey('?lang=en&lib=v1'), 'v1');
assert.equal(Library.resolveLibraryKey('?lib=v2#app-shell'), 'v2');
assert.equal(Library.resolveLibraryKey('?lib=V2'), 'v2');      // 大小寫不敏感
assert.equal(Library.resolveLibraryKey('?lib=v9'), null);      // 非法值 → null
assert.equal(Library.resolveLibraryKey('?lib='), null);
assert.equal(Library.resolveLibraryKey('?lib'), null);
assert.equal(Library.resolveLibraryKey(''), null);
assert.equal(Library.resolveLibraryKey('?lang=en'), null);
assert.equal(Library.resolveLibraryKey(undefined), null);

// ---- fake DOM ----
const PROG = [{ id: 'P1', title: 'New P1' }];
const SCHOOL = [{ id: 'P1', title: 'School P1' }, { id: 'Z-1', title: 'Z one' }];

function makeEl(id) {
  return { id, hidden: false, textContent: '', dataset: {}, setAttribute() {}, querySelectorAll: () => [] };
}
function fakeEnv(search, opts = {}) {
  const els = {};
  const store = Object.assign({}, opts.store);
  const win = {
    location: { search, href: 'http://localhost/calculator/' + search },
    URLSearchParams,
    localStorage: opts.noStore ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }
      : { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    FX50: { Presets: { PROGRAM_LIBRARY: PROG, SCHOOL_PRESETS: SCHOOL } },
    _listeners: {},
    addEventListener(type, fn) { this._listeners[type] = fn; },
    history: { replaceState() {} }
  };
  const doc = { getElementById: (id) => (els[id] = els[id] || makeEl(id)), querySelectorAll: () => [] };
  return { doc, win, els, store };
}

// 1. V2
{
  const env = fakeEnv('?lib=v2');
  assert.equal(Library.apply(env.doc, env.win), 'v2');
  assert.equal(env.win.FX50.Presets.PROGRAM_LIBRARY, SCHOOL, 'V2 swaps in the school presets');
  assert.equal(env.els['version-gate'].hidden, true, 'gate hides after choosing');
  assert.equal(env.els['version-chip'].hidden, false);
  assert.equal(env.els['version-chip'].textContent, 'V2');
  assert.equal(env.store['fx50.library.v1'], 'v2', 'last choice is remembered');
}
// 2. V1 由 V2 狀態切回，必須取回原本陣列
{
  const env = fakeEnv('?lib=v2');
  Library.apply(env.doc, env.win);
  env.win.location.search = '?lib=v1';
  Library.apply(env.doc, env.win);
  assert.equal(env.win.FX50.Presets.PROGRAM_LIBRARY, PROG, 'V1 restores the original library');
}
// 3. 無參數 → 顯示選單、chip 隱藏、上次使用標記
{
  const env = fakeEnv('', { store: { 'fx50.library.v1': 'v2' } });
  assert.equal(Library.apply(env.doc, env.win), null);
  assert.equal(env.els['version-gate'].hidden, false, 'gate stays open without ?lib=');
  assert.equal(env.els['version-chip'].hidden, true);
  assert.equal(env.els['version-gate'].dataset.last, 'v2', 'last used is exposed for styling');
}
// 4. 非法值 → 顯示選單，不拋錯
{
  const env = fakeEnv('?lib=v9');
  assert.equal(Library.apply(env.doc, env.win), null);
  assert.equal(env.els['version-gate'].hidden, false);
}
// 5. localStorage 被封 → 照樣成功
{
  const env = fakeEnv('?lib=v1', { noStore: true });
  assert.equal(Library.apply(env.doc, env.win), 'v1');
  assert.equal(env.els['version-gate'].hidden, true);
}
// 6. 鍵盤：選單開著時 '2' 會跳版本；收起後 '1' 不可攔截
{
  const env = fakeEnv('');
  Library.apply(env.doc, env.win);
  const handler = env.win._listeners.keydown;
  assert.equal(typeof handler, 'function', 'gate binds a capture keydown handler');
  let prevented = false;
  handler({ key: '2', preventDefault() { prevented = true; }, stopPropagation() {} });
  assert.equal(prevented, true, 'number keys are captured while the gate is open');
  assert.equal(env.win.location.search, '?lib=v2');

  const env2 = fakeEnv('');
  Library.apply(env2.doc, env2.win);
  env2.win.location.search = '?lib=v1';
  Library.apply(env2.doc, env2.win);
  let prevented2 = false;
  env2.win._listeners.keydown({ key: '1', preventDefault() { prevented2 = true; }, stopPropagation() {} });
  assert.equal(prevented2, false, 'after choosing, digits reach the calculator');
}

// 7. 修飾鍵（Ctrl/Cmd/Alt + 數字）屬瀏覽器快捷鍵，選單開著也不可攔截
{
  const env = fakeEnv('');
  Library.apply(env.doc, env.win);
  const handler = env.win._listeners.keydown;
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    const event = { key: '2', preventDefault() { event.prevented = true; }, stopPropagation() {}, prevented: false };
    event[modifier] = true;
    handler(event);
    assert.equal(event.prevented, false, `${modifier}+2 must not be captured`);
    assert.equal(env.win.location.search, '', `${modifier}+2 must not navigate`);
  }
  let prevented = false;
  handler({ key: '2', preventDefault() { prevented = true; }, stopPropagation() {} });
  assert.equal(prevented, true, 'a plain 2 is still captured with the gate open');
  assert.equal(env.win.location.search, '?lib=v2');
}

// 8. ?lang=en 用鍵盤選版本時不可丟失
{
  const env = fakeEnv('?lang=en');
  Library.apply(env.doc, env.win);
  env.win._listeners.keydown({ key: '1', preventDefault() {}, stopPropagation() {} });
  assert.ok(env.win.location.search.includes('lib=v1'), 'lib is added');
  assert.ok(env.win.location.search.includes('lang=en'), 'lang survives the keyboard path');
  assert.deepEqual(
    [...new URLSearchParams(env.win.location.search).entries()].sort(),
    [['lang', 'en'], ['lib', 'v1']],
    'exactly the original params plus lib'
  );
}

// 9. 選單開著時：其他按鍵只截流，不 preventDefault（Enter 仍可開卡片）
{
  const env = fakeEnv('');
  Library.apply(env.doc, env.win);
  const handler = env.win._listeners.keydown;
  for (const key of ['a', 'Enter', ' ']) {
    let prevented = false;
    let stopped = false;
    handler({ key, preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
    assert.equal(stopped, true, `'${key}' must not reach the calculator behind the overlay`);
    assert.equal(prevented, false, `'${key}' must stay native: Enter/Space still activate a card`);
  }
}

// 10. 選單收起後：任何按鍵都不再干預
{
  const env = fakeEnv('?lib=v2');
  Library.apply(env.doc, env.win);
  assert.equal(env.els['version-gate'].hidden, true);
  let prevented = false;
  let stopped = false;
  env.win._listeners.keydown({ key: 'a', preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
  assert.equal(prevented, false, 'gate hidden: default untouched');
  assert.equal(stopped, false, 'gate hidden: propagation untouched');
}

// 11. 選單顯示時，卡片連結保留其他 query 參數
{
  const env = fakeEnv('?lang=en');
  const gate = env.doc.getElementById('version-gate');
  const cards = [
    { dataset: { lib: 'v1' }, setAttribute(name, value) { this[name] = value; } },
    { dataset: { lib: 'v2' }, setAttribute(name, value) { this[name] = value; } }
  ];
  gate.querySelectorAll = () => cards;
  Library.apply(env.doc, env.win);
  assert.ok(cards[0].href.includes('lib=v1'), 'v1 card keeps working');
  assert.ok(cards[0].href.includes('lang=en'), 'v1 card keeps lang');
  assert.ok(cards[1].href.includes('lib=v2'), 'v2 card keeps working');
  assert.ok(cards[1].href.includes('lang=en'), 'v2 card keeps lang');
}

// 12. originals 捕獲是 per-instance：全新的 Presets 不可拿到別的實例的陣列
{
  const freshProg = [{ id: 'F1', title: 'fresh v1' }];
  const freshSchool = [{ id: 'F2', title: 'fresh v2' }];
  const env = fakeEnv('?lib=v2');
  env.win.FX50.Presets.PROGRAM_LIBRARY = freshProg;
  env.win.FX50.Presets.SCHOOL_PRESETS = freshSchool;
  assert.equal(Library.apply(env.doc, env.win), 'v2');
  assert.equal(env.win.FX50.Presets.PROGRAM_LIBRARY, freshSchool, 'V2 uses this instance school presets');
  env.win.location.search = '?lib=v1';
  Library.apply(env.doc, env.win);
  assert.equal(env.win.FX50.Presets.PROGRAM_LIBRARY, freshProg, 'V1 restores this instance, not an earlier test');
}

// ---- index.html wiring ----
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.ok(html.includes('id="version-gate"'), 'gate markup exists');
assert.ok(html.includes('data-lib="v1"') && html.includes('data-lib="v2"'), 'both version cards exist');
assert.ok(html.includes('id="version-chip"'), 'toolbar chip exists');
assert.ok(html.includes('href="?" title="切換版本 · Switch version"'), 'chip returns to a clean query');
assert.ok(html.includes('src="js/library.js"'), 'library.js is loaded');
assert.ok(html.indexOf('src="js/library.js"') < html.indexOf('src="js/app.js"'), 'library.js runs before app.js');

console.log('Library pure-logic tests passed.');
console.log('Library wiring tests passed.');
