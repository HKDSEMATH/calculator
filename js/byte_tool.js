(function (root, factory) {
  const dependencies = root && root.FX50 || {};
  const api = factory(dependencies);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.ByteTool = api;
    if (root.document) {
      if (root.document.readyState === 'loading') {
        root.document.addEventListener('DOMContentLoaded', () => api.init(root.document));
      } else {
        api.init(root.document);
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FX50) {
  'use strict';

  // i18n helpers: fall back to the zh source string when I18n is absent
  // (node tests) — dynamic strings still render, just untranslated.
  const tr = (zh) => (FX50.I18n && FX50.I18n.tr ? FX50.I18n.tr(zh) : zh);
  const tt = (key, params) => (FX50.I18n && FX50.I18n.t ? FX50.I18n.t(key, params) : key);

  /* ==========================================================================
     1. UTILITY
     ========================================================================== */

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  /* ==========================================================================
     2. BREAKDOWN TABLE ENGINE (ported from code_diff_visualizer.html,
        re-based onto js/tokens.js: token.pos is an ORIGINAL-code offset and
        the per-token weight is token.size, so no whitespace map is needed)
     ========================================================================== */

  /**
   * Chunks tokens into lines of roughly `targetSize` bytes (tokens are never split).
   * Chunks are cut from the ORIGINAL code string, so the spaces the teacher typed
   * (for example "Goto 1", "Lbl 2", "tan⁻¹ A") survive in the table and the Word copy.
   * Whitespace costs 0 bytes, so it never changes the running totals.
   */
  function chunkByTokens(tokens, targetSize, originalCode) {
    const chunks = [];
    let count = 0;
    let startOrig = 0;

    for (let idx = 0; idx < tokens.length; idx++) {
      const t = tokens[idx];
      count += t.size;
      if (count >= targetSize) {
        // End the chunk at the START of the next token so the gap between
        // the two tokens (spaces or a newline) stays on this row instead of
        // becoming an awkward leading blank in the next row.
        const endOrig = idx + 1 < tokens.length
          ? tokens[idx + 1].pos
          : originalCode.length;
        chunks.push(originalCode.slice(startOrig, endOrig));
        startOrig = endOrig;
        count = 0;
      }
    }
    if (startOrig < originalCode.length) {
      chunks.push(originalCode.slice(startOrig));
    }
    return chunks.length > 0 ? chunks : [""];
  }

  /**
   * Per-row byte counts for a list of chunks, computed from ONE tokenization
   * of the whole stream, so a token cut by a row boundary is counted once.
   * token.pos already indexes the joined original code, so each row simply
   * owns the tokens whose position falls inside its slice.
   */
  function computeRowBytes(chunks) {
    const Tokens = FX50.Tokens;
    const allTokens = Tokens.tokenize(chunks.join(''));
    const out = [];
    let tokenIdx = 0;
    let charOffset = 0;
    for (const chunk of chunks) {
      const end = charOffset + chunk.length;
      let n = 0;
      while (tokenIdx < allTokens.length && allTokens[tokenIdx].pos < end) {
        n += allTokens[tokenIdx].size;
        tokenIdx++;
      }
      out.push(n);
      charOffset = end;
    }
    return out;
  }

  /* ==========================================================================
     3. WORD EXPORT TYPOGRAPHY (verbatim from code_diff_visualizer.html)
     ========================================================================== */

  /**
   * HTML for a Word code cell that keeps the original spacing and line breaks.
   * Word-only typography: subtraction uses the math minus sign (U+2212) and
   * the exponent E is written as the calculator's small capital Exp glyph (ᴇ),
   * so it stays small even when Word pastes with its own font/size.
   */
  function wordCodeHtml(text) {
    return escapeHtml(text)
      .replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;')
      .replace(/ {2,}/g, m => '&nbsp;'.repeat(m.length))
      .replace(/\r?\n/g, '<br>')
      .replace(/-/g, '−')
      .replace(/(^|[^A-Za-z])E(?=[0-9−+–(])/g, (m, prefix) => prefix + 'ᴇ');
  }

  /**
   * M+ / M− are ONE key on the fx-50FH II, so the breakdown table draws them
   * inside a thin rectangle, exactly like the key on the calculator, and the
   * minus is always the maths minus (U+2212), never the ASCII hyphen.
   * The rule mirrors Tokens.tokenize(): an "M+" followed by an operand
   * character ("180M+", "M+(M²...") is implicit multiplication, not the
   * memory key, so that occurrence stays plain text and keeps its 1 byte.
   * Applied LAST, after italicConstantE(), so the style attribute is never
   * touched by the italic-e pass. The look-ahead therefore has to skip the
   * <i>...</i> tags that pass inserted; otherwise "M+e" (implicit
   * multiplication by the constant e) would be misread as a memory key.
   */
  const MEMORY_KEY_BOX_STYLE = "display:inline-block; vertical-align:-0.06em; border:1px solid currentColor; padding:0 3px; margin:0 1px; line-height:1.05;";
  // Word ignores display:inline-block for character borders. Use the same
  // markup Word itself writes for a framed run of text (a character border):
  // 1pt border plus mso-border-alt, on a white cell with black text. This
  // pastes as a real rectangle, with no rounded corners.
  const MEMORY_KEY_BOX_STYLE_WORD = "border:1pt solid windowtext; mso-border-alt:solid windowtext .5pt; padding:0 1pt 0 1pt;";

  function boxMemoryKeys(html, boxStyle = MEMORY_KEY_BOX_STYLE) {
    return html.replace(/M([+\-−])/g, (match, sign, offset, whole) => {
      // Skip whitespace, &nbsp;, <br> and inline tags (notably <i>e</i>)
      // before testing whether the next glyph can start an operand.
      const rest = whole.slice(offset + match.length)
        .replace(/^(?:\s|&nbsp;|<br\s*\/?>|<[^>]+>)*/, '');
      const after = rest.charAt(0);
      if (after && /[A-Za-z0-9().,eiπ]/.test(after)) return match;
      return `<span class="mem-key" style="${boxStyle}">M${sign === '+' ? '+' : '−'}</span>`;
    });
  }

  /**
   * The maths constant e is typeset italic; every other glyph of the code
   * cell stays upright. Instead of a hand-maintained keyword shield (which
   * drifted away from js/tokens.js — Locate/Getkey/Return/Dec/Hex/Rec( were
   * missing and their e got wrongly italicized, breaking preset P11), ask the
   * tokenizer itself: a word that tokenizes to exactly ONE token is a keyword
   * and keeps its upright e. A lone "e" (optionally "e(") is the constant.
   * The look-ahead therefore sees the <i>...</i> tags this pass inserted —
   * boxMemoryKeys() runs after and already skips inline tags.
   */
  function italicConstantE(html) {
    return html.replace(/[A-Za-z][A-Za-z0-9]*\(?/g, (word) => {
      const hasParen = word.endsWith('(');
      const bare = hasParen ? word.slice(0, -1) : word;
      if (bare === 'e') return hasParen ? '<i>e</i>(' : '<i>e</i>';
      const covers = (w) => {
        const toks = FX50.Tokens.tokenize(w);
        return toks.length === 1 && toks[0].text === w;
      };
      if (covers(word) || (hasParen && covers(bare))) return word;
      return word.replace(/e/g, '<i>e</i>');
    });
  }

  /* ==========================================================================
     4. TOKEN DIFF ENGINE (verbatim from code_diff_visualizer.html)
     ========================================================================== */

  /**
   * Token keywords that Casio displays with a space after them
   * ("Goto 1" instead of "Goto1"). Everything else stays glued together.
   */
  const SPACE_AFTER_KEYWORDS = new Set([
    'If', 'Then', 'Else', 'IfEnd', 'While', 'WhileEnd', 'Goto', 'Lbl',
    'For', 'To', 'Next', 'Step', 'Break',
    'Fix', 'Sci', 'Norm', 'Deg', 'Rad', 'Gra',
    'sin⁻¹', 'cos⁻¹', 'tan⁻¹'
  ]);

  /**
   * LCS token alignment: returns [{type:'same'|'del'|'ins', text}, ...]
   * 'del' means present in A only (erase), 'ins' means present in B only (add).
   * Common prefix/suffix are trimmed first so the DP stays small.
   */
  function buildTokenDiff(tokensA, tokensB) {
    const a = tokensA.map(t => t.text);
    const b = tokensB.map(t => t.text);
    const ops = [];

    let prefix = 0;
    while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;

    let suffix = 0;
    while (
      suffix < a.length - prefix &&
      suffix < b.length - prefix &&
      a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
    ) suffix++;

    for (let i = 0; i < prefix; i++) ops.push({ type: 'same', text: a[i] });

    const midA = a.slice(prefix, a.length - suffix);
    const midB = b.slice(prefix, b.length - suffix);
    const n = midA.length;
    const m = midB.length;

    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = midA[i] === midB[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    let i = 0, j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        ops.push({ type: 'same', text: midA[i] });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: 'del', text: midA[i] });
        i++;
      } else {
        ops.push({ type: 'ins', text: midB[j] });
        j++;
      }
    }
    while (i < n) ops.push({ type: 'del', text: midA[i++] });
    while (j < m) ops.push({ type: 'ins', text: midB[j++] });

    for (let k = a.length - suffix; k < a.length; k++) ops.push({ type: 'same', text: a[k] });

    return ops;
  }

  /**
   * Render the diff as one continuous code flow: unchanged tokens are plain,
   * erased tokens are red strikethrough, added tokens are green. No pills,
   * no borders, no gaps.
   */
  function renderTokenDiff(tokensA, tokensB) {
    if (tokensA.length === 0 && tokensB.length === 0) {
      return `<span class="diff-empty">${tr('在 Version A 同 Version B 載入程式碼即可查看對比...')}</span>`;
    }

    const ops = buildTokenDiff(tokensA, tokensB);
    let html = "";
    let prevText = "";

    for (const op of ops) {
      const sep = SPACE_AFTER_KEYWORDS.has(prevText) ? " " : "";
      const chunk = escapeHtml(op.text);

      if (op.type === 'same') {
        html += escapeHtml(sep) + chunk;
      } else if (op.type === 'del') {
        html += escapeHtml(sep) + `<span class="diff-del" title="${escapeHtml(tr('由 Version A 移除'))}">${chunk}</span>`;
      } else {
        html += escapeHtml(sep) + `<span class="diff-ins" title="${escapeHtml(tr('在 Version B 新增'))}">${chunk}</span>`;
      }
      prevText = op.text;
    }

    return html;
  }

  /* ==========================================================================
     5. DOM WIRING
     ========================================================================== */

  function init(doc) {
    if (!doc || doc.__fx50ByteToolStarted) return null;
    const modal = doc.getElementById('byte-tool-modal');
    if (!modal) return null;
    doc.__fx50ByteToolStarted = true;

    const byId = (id) => doc.getElementById(id);
    const Tokens = FX50.Tokens;
    const Storage = FX50.Storage;
    const codeInput = byId('byte-code-input');
    const modeSelect = byId('byte-chunk-mode');
    const totalBadge = byId('byte-total-badge');
    const tbody = byId('byte-breakdown-tbody');
    const tfoot = byId('byte-breakdown-tfoot');
    const wordBox = byId('byte-word-export-container');

    /* ----- toast ----- */
    function toast(message) {
      const container = byId('byte-toast-container');
      if (!container) return;
      const el = doc.createElement('div');
      el.className = 'byte-toast';
      el.textContent = message;
      container.appendChild(el);
      const show = globalThis.requestAnimationFrame || ((fn) => fn());
      show(() => el.classList.add('is-visible'));
      globalThis.setTimeout(() => {
        el.classList.remove('is-visible');
        globalThis.setTimeout(() => el.remove(), 300);
      }, 3000);
    }

    /* ----- modal open / close ----- */
    function selectTab(name) {
      for (const other of tabs) {
        const active = other.dataset.byteTab === name;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      for (const [key, pane] of Object.entries(panes)) {
        if (pane) pane.hidden = key !== name;
      }
      if (name === 'diff') renderDiff();
    }

    function openModal() {
      modal.hidden = false;
      // Spec 「分頁狀態重設」: every open starts on the breakdown tab, not
      // whichever tab was last used.
      selectTab('breakdown');
      modal.querySelector('button, input, textarea, select')?.focus();
    }
    function closeModal() {
      modal.hidden = true;
      byId('btn-byte-tool')?.focus();
    }
    byId('btn-byte-tool')?.addEventListener('click', openModal);
    byId('btn-byte-tool-close')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
    // Escape is handled by app.js's generic .modal-backdrop keydown listener;
    // opening focuses the first control so Esc works without clicking first.

    /* ----- tabs ----- */
    const tabs = [...doc.querySelectorAll('[data-byte-tab]')];
    const panes = {
      breakdown: byId('byte-pane-breakdown'),
      diff: byId('byte-pane-diff'),
      reference: byId('byte-pane-reference')
    };
    for (const tab of tabs) {
      tab.addEventListener('click', () => selectTab(tab.dataset.byteTab));
    }

    /* ----- shared slot helpers ----- */
    function activeSlot() {
      return doc.querySelector('.studio-slot-tab.is-active')?.dataset.slot || 'P1';
    }

    /* ----- breakdown table ----- */
    function renderBreakdown() {
      const code = codeInput.value;
      const total = Tokens.countBytes(code);
      totalBadge.textContent = `${total} B`;
      totalBadge.className = 'byte-badge ' +
        (total > 680 ? 'byte-badge-del' : total > 550 ? 'byte-badge-warn' : 'byte-badge-ok');
      tbody.innerHTML = '';
      tfoot.innerHTML = '';
      wordBox.innerHTML = '';
      if (!code) return;

      const tokens = Tokens.tokenize(code);
      const mode = modeSelect.value;
      let chunks;
      if (mode === 'colon') {
        chunks = code.split(':').map((s, idx, arr) => (idx < arr.length - 1 ? s + ':' : s)).filter((s) => s.length > 0);
      } else if (mode === 'newline') {
        chunks = code.split('\n').filter((s) => s.length > 0);
      } else {
        chunks = chunkByTokens(tokens, 40, code);
      }

      const rowBytes = computeRowBytes(chunks);
      let running = 0;
      tbody.innerHTML = chunks.map((chunkText, idx) => {
        running += rowBytes[idx];
        return `<tr>
          <td class="col-row">${idx + 1}</td>
          <td>${boxMemoryKeys(italicConstantE(escapeHtml(chunkText)))}</td>
          <td class="col-bytes">${rowBytes[idx]}</td>
          <td class="col-total">${running}</td>
        </tr>`;
      }).join('');
      tfoot.innerHTML = `<tr>
        <td colspan="2">${tr('程式總容量')}</td>
        <td class="col-bytes">${running} Bytes</td>
        <td class="col-total">${running} / 680 B</td>
      </tr>`;

      // Hidden MS Word copy buffer: white cell, black borders, original spacing.
      const wordRows = chunks.map((chunkText, idx) => `
        <tr>
          <td style="border: 1px solid #000000; padding: 6px 8px; text-align: center; font-weight: normal;">${idx + 1}</td>
          <td style="border: 1px solid #000000; padding: 6px 8px; font-family: 'Consolas', 'Courier New', monospace; font-size: 11pt; color: #000000; white-space: pre-wrap; font-weight: normal;">${boxMemoryKeys(italicConstantE(wordCodeHtml(chunkText)), MEMORY_KEY_BOX_STYLE_WORD)}</td>
          <td style="border: 1px solid #000000; padding: 6px 8px; text-align: center; font-weight: normal;">${rowBytes[idx]}</td>
        </tr>`).join('');
      wordBox.innerHTML = `
        <table id="word-table-export" border="1" cellspacing="0" cellpadding="0" style="border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; font-size: 10pt; color: #000000; background-color: #ffffff;">
          <thead>
            <tr>
              <th style="border: 1px solid #000000; padding: 6px 8px; text-align: center; width: 10%; font-weight: bold; color: #000000; background-color: #ffffff;">Row</th>
              <th style="border: 1px solid #000000; padding: 6px 8px; text-align: left; font-weight: bold; color: #000000; background-color: #ffffff;">Content</th>
              <th style="border: 1px solid #000000; padding: 6px 8px; text-align: center; width: 15%; font-weight: bold; color: #000000; background-color: #ffffff;">Bytes</th>
            </tr>
          </thead>
          <tbody>${wordRows}</tbody>
        </table>`;
    }

    codeInput.addEventListener('input', renderBreakdown);
    modeSelect.addEventListener('change', renderBreakdown);

    byId('btn-byte-load-studio').addEventListener('click', () => {
      const slot = activeSlot();
      const ws = Storage.loadWorkspace();
      codeInput.value = (ws.slots && ws.slots[slot] && ws.slots[slot].code) || '';
      renderBreakdown();
      toast(tt('byte.loaded', { slot }));
    });

    byId('btn-byte-copy-word').addEventListener('click', () => {
      const tableEl = byId('word-table-export');
      if (!tableEl) { toast(tr('未有表格可複製，請先輸入程式碼')); return; }
      const htmlContent = tableEl.outerHTML;
      const plainText = tableEl.innerText;
      const fallback = () => {
        const textArea = doc.createElement('textarea');
        textArea.value = htmlContent;
        doc.body.appendChild(textArea);
        textArea.select();
        doc.execCommand('copy');
        doc.body.removeChild(textArea);
        toast(tr('已複製表格 HTML（純文字模式）'));
      };
      if (globalThis.navigator?.clipboard && globalThis.ClipboardItem) {
        const item = new globalThis.ClipboardItem({
          'text/html': new Blob([htmlContent], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' })
        });
        globalThis.navigator.clipboard.write([item])
          .then(() => toast(tr('已複製 Word 表格到剪貼簿！')))
          .catch(fallback);
      } else {
        fallback();
      }
    });

    // PNG export needs the CDN html2canvas. It is injected dynamically and
    // ONLY when the browser reports it is online: a static <script src> that
    // fails while offline makes the browser itself log a red network error,
    // which the spec forbids ("斷網時 console 冇 error"). Offline we never
    // issue the request, so the console stays clean and the button hides.
    const pngBtn = byId('btn-byte-export-png');
    const syncPngButton = () => {
      pngBtn.hidden = typeof globalThis.html2canvas !== 'function' ||
        Boolean(globalThis.__html2canvasMissing);
    };
    syncPngButton();
    if (typeof globalThis.html2canvas !== 'function' && !globalThis.__html2canvasMissing) {
      const online = !globalThis.navigator || globalThis.navigator.onLine !== false;
      if (online) {
        const loader = doc.createElement('script');
        loader.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        loader.onload = syncPngButton;
        loader.onerror = () => {
          globalThis.__html2canvasMissing = true;
          syncPngButton();
        };
        (doc.head || doc.documentElement).appendChild(loader);
      } else {
        globalThis.__html2canvasMissing = true;
        syncPngButton();
      }
    }
    pngBtn.addEventListener('click', () => {
      if (typeof globalThis.html2canvas !== 'function') return;
      const target = doc.querySelector('#byte-pane-breakdown .byte-table-wrap');
      if (!target) return;
      toast(tr('正在生成 PNG…'));
      globalThis.html2canvas(target, { backgroundColor: '#ffffff', scale: 2 }).then((canvas) => {
        const link = doc.createElement('a');
        link.download = 'Casio_fx50FH_II_Program_Breakdown.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
        toast(tr('PNG 圖片已下載！'));
      }).catch(() => toast(tr('PNG 生成失敗')));
    });

    /* ----- diff ----- */
    function renderDiff() {
      const codeA = byId('byte-diff-a').value;
      const codeB = byId('byte-diff-b').value;
      const bytesA = Tokens.countBytes(codeA);
      const bytesB = Tokens.countBytes(codeB);
      byId('byte-diff-a-bytes').textContent = `${bytesA} B`;
      byId('byte-diff-b-bytes').textContent = `${bytesB} B`;

      const badge = byId('byte-diff-badge');
      const desc = byId('byte-diff-desc');
      const saved = bytesA - bytesB;
      const pct = bytesA > 0 ? ((saved / bytesA) * 100).toFixed(1) : '0';
      if (saved > 0) {
        badge.className = 'byte-badge byte-badge-ok';
        badge.textContent = tt('byte.savedBadge', { saved, pct });
        desc.textContent = tr('優化成功！Version B 用少啲記憶體。');
      } else if (saved < 0) {
        badge.className = 'byte-badge byte-badge-del';
        badge.textContent = tt('byte.extraBadge', { n: Math.abs(saved) });
        desc.textContent = tr('Version B 用多過 Version A。');
      } else {
        badge.className = 'byte-badge';
        badge.textContent = tr('0 Bytes 差異');
        desc.textContent = (codeA || codeB) ? tr('兩個版本記憶體用量相同。') : tr('尚未輸入比較內容…');
      }
      byId('byte-diff-view').innerHTML = renderTokenDiff(Tokens.tokenize(codeA), Tokens.tokenize(codeB));
    }

    byId('byte-diff-a').addEventListener('input', renderDiff);
    byId('byte-diff-b').addEventListener('input', renderDiff);

    byId('btn-byte-load-b').addEventListener('click', () => {
      const codeB = byId('byte-diff-b').value;
      if (!codeB) { toast(tr('Version B 是空的！')); return; }
      const slot = activeSlot();
      const ok = globalThis.confirm(tt('byte.confirmLoadB', { slot }));
      if (!ok) return;
      const ws = Storage.loadWorkspace();
      const current = (ws.slots && ws.slots[slot]) || {};
      Storage.saveSlot(slot, {
        title: current.title || `Program ${slot}`,
        mode: current.mode || 'COMP',
        angleUnit: current.angleUnit || 'Deg',
        code: codeB,
        notes: current.notes || '',
        hints: current.hints || ''
      });
      toast(tt('byte.loadedB', { slot }));
    });

    /* ----- initial paint ----- */
    renderBreakdown();
    renderDiff();

    // <option> is in i18n's skipTags, so the chunk-mode labels are
    // translated here instead (same pattern as studio-preset-select).
    const chunkOptionNodes = [...modeSelect.querySelectorAll('option')];
    const chunkOptionLabels = chunkOptionNodes.map((o) => o.textContent);
    const applyChunkLabels = () => {
      chunkOptionNodes.forEach((o, idx) => { o.textContent = tr(chunkOptionLabels[idx]); });
    };
    applyChunkLabels();

    // Re-render dynamic text in the newly selected language after the
    // language toggle rewrites the static markup (app.js registers its
    // listener first, so ours runs after setLanguage/applyLanguage).
    byId('btn-language')?.addEventListener('click', () => {
      globalThis.setTimeout(() => {
        applyChunkLabels();
        renderBreakdown();
        renderDiff();
      }, 0);
    });

    return { openModal, closeModal, renderBreakdown, renderDiff, toast };
  }

  return {
    escapeHtml,
    chunkByTokens,
    computeRowBytes,
    wordCodeHtml,
    boxMemoryKeys,
    italicConstantE,
    buildTokenDiff,
    renderTokenDiff,
    SPACE_AFTER_KEYWORDS,
    MEMORY_KEY_BOX_STYLE,
    MEMORY_KEY_BOX_STYLE_WORD,
    init
  };
});
