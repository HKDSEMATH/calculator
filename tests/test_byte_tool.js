const assert = require('node:assert/strict');
const Tokens = require('../js/tokens.js');
const ByteTool = require('../js/byte_tool.js');   // RED: 檔案不存在

const code = '?→A:?→B:A+B◢';                     // 12 bytes（test_tokens 已驗證）
const tokens = Tokens.tokenize(code);

// chunkByTokens：分段必須無損重組，且每段都由 token 邊界切出
const chunks = ByteTool.chunkByTokens(tokens, 5, code);
assert.equal(chunks.join(''), code, 'chunks rejoin to the original code');
assert.ok(chunks.length > 1, 'a 12-byte program splits at target 5');
assert.equal(Tokens.countBytes(chunks.join('')), 12);

// computeRowBytes：總和必須等於整體 byte 數
const rowBytes = ByteTool.computeRowBytes(chunks);
assert.equal(rowBytes.reduce((a, b) => a + b, 0), 12);
assert.equal(rowBytes.length, chunks.length);

// buildTokenDiff：B 多出 4 個 token 全部係 ins
const ops = ByteTool.buildTokenDiff(
  Tokens.tokenize('?→A'), Tokens.tokenize('?→A:A+1'));
assert.deepEqual(ops.map((o) => o.type),
  ['same', 'same', 'same', 'ins', 'ins', 'ins', 'ins']);
// A 多出嘅 token 係 del
const delOps = ByteTool.buildTokenDiff(Tokens.tokenize('?→A:A+1'), Tokens.tokenize('?→A'));
assert.deepEqual(delOps.map((o) => o.type),
  ['same', 'same', 'same', 'del', 'del', 'del', 'del']);

// renderTokenDiff：Goto 後要有空格；新增 token 用 diff-ins class
const html = ByteTool.renderTokenDiff(Tokens.tokenize('Goto 1'), Tokens.tokenize('Goto 1'));
assert.ok(html.includes('Goto 1'), 'SPACE_AFTER_KEYWORDS keeps "Goto 1" spaced');
const insHtml = ByteTool.renderTokenDiff(Tokens.tokenize('?→A'), Tokens.tokenize('?→A:A+1'));
assert.ok(insHtml.includes('diff-ins'), 'added tokens carry the diff-ins class');
assert.ok(!insHtml.includes('diff-del'), 'no deletions in this pair');

// wordCodeHtml：ASCII 渦變數學減號、EXP E 變 ᴇ
const word = ByteTool.wordCodeHtml('A-B 1E3');
assert.ok(word.includes('−') && !word.includes('-'), 'hyphen becomes U+2212');
assert.ok(word.includes('ᴇ'), 'EXP E becomes the small-cap glyph');

// boxMemoryKeys：真 M+ 入方框；180M+ 係隱式乘法唔入框
assert.ok(ByteTool.boxMemoryKeys('10→M+').includes('class="mem-key"'));
assert.ok(!ByteTool.boxMemoryKeys('180M+1').includes('mem-key'));

// italicConstantE：常數 e 斜體；關鍵字/指令 token 嘅 e 唔受影響
assert.ok(ByteTool.italicConstantE('e→Y').includes('<i>e</i>'));
assert.ok(!ByteTool.italicConstantE('Else').includes('<i>'));
// tokens.js 認得但原工具清單漏咗嘅 keyword（reviewer finding 1）
for (const word of ['Locate', 'Getkey', 'Return', 'Dec', 'Hex', 'Rec(', 'ClrMemory', 'WhileEnd', 'LpWhile']) {
  assert.ok(!ByteTool.italicConstantE(word).includes('<i>'),
    `italicConstantE must not italicize the e inside ${word}`);
}
// 數學常數 e 照舊斜體（喺運算式入面）
assert.ok(ByteTool.italicConstantE('1+e').includes('<i>e</i>'));
// P11 真實預設程式（含 Rec(）端到端：唔可以出現 R<i>e</i>c
const presets = require('../js/presets.js');
const p11 = presets.SCHOOL_PRESETS.find((p) => p.id === 'P11');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
assert.ok(p11.code.includes('Rec('), 'P11 really contains Rec(');
assert.ok(!/R<i>e<\/i>c/.test(ByteTool.italicConstantE(esc(p11.code))),
  'P11 Rec( must not get an italic e');

console.log('Byte tool pure-logic tests passed.');

// index.html 靜態接駁（Task 2 嘅 markup 要過呢啲）
const fs = require('node:fs');
const path = require('node:path');
const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
for (const id of ['btn-byte-tool', 'byte-tool-modal', 'byte-pane-breakdown',
                  'byte-pane-diff', 'byte-pane-reference', 'byte-code-input',
                  'byte-diff-a', 'byte-diff-b', 'byte-breakdown-tbody',
                  'byte-diff-view', 'btn-byte-copy-word', 'btn-byte-export-png',
                  'btn-byte-load-studio', 'btn-byte-load-b']) {
  assert.ok(page.includes(`id="${id}"`), `index.html contains #${id}`);
}
assert.ok(page.includes('js/byte_tool.js'), 'index.html loads js/byte_tool.js');
console.log('index.html byte-tool wiring tests passed.');

// i18n：新 UI 字串要有英文對應（Task 4）
const I18n = require('../js/i18n.js');
I18n.setLanguage('en', { updateUrl: false, document: null });
assert.equal(I18n.tr('Byte 工具 · 破解表 / Diff'), 'Byte Tool · Breakdown / Diff');
assert.equal(I18n.tr('逐行破解表'), 'Line-by-Line Breakdown');
assert.equal(I18n.tr('程式對比 Diff'), 'Program Diff');
assert.equal(I18n.tr('Token 參考'), 'Token Reference');
assert.equal(I18n.tr('由 Studio 載入'), 'Load from Studio');
assert.equal(I18n.tr('複製 Word 表格'), 'Copy Table for Word');
assert.equal(I18n.tr('匯出 PNG 圖片'), 'Export PNG Image');
assert.equal(I18n.tr('自動 40B 分行'), 'Auto rows of 40 B');
assert.equal(I18n.tr('按 : 分段'), 'Split at :');
assert.equal(I18n.tr('按換行分段'), 'Split at newlines');
// 動態字串（DYNAMIC）
assert.equal(I18n.t('byte.loaded', { slot: 'P1' }), 'Loaded code from P1');
assert.equal(I18n.t('byte.savedBadge', { saved: 9, pct: '75.0' }), '9 Bytes saved (75.0%)');
assert.equal(I18n.t('byte.extraBadge', { n: 3 }), '+3 Bytes');
assert.equal(I18n.t('byte.confirmLoadB', { slot: 'P2' }), 'Write Version B into P2? The current content stays in the undo history.');
assert.equal(I18n.t('byte.loadedB', { slot: 'P2' }), 'Written to P2 — open Studio to check; “Undo save” restores it.');
I18n.setLanguage('zh', { updateUrl: false, document: null });
console.log('Byte tool i18n tests passed.');
