(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.I18n = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'fx50.language';

  // Static UI text and attribute values. Keys are the original Chinese strings.
  const EN = {
    // Page and toolbar
    'fx-50FH II 課堂計算機': 'fx-50FH II Classroom Calculator',
    'Casio fx-50FH II 課堂計算機及程式示範模擬器': 'Casio fx-50FH II classroom calculator and program demonstration simulator',
    '課堂工具列': 'Classroom toolbar',
    'fx-50FH II 課堂計算機首頁': 'fx-50FH II classroom calculator home',
    '課堂顯示設定': 'Classroom display settings',
    '教學模式 · 按鍵紅框': 'Teaching mode · key highlight',
    '自訂鍵盤': 'Custom keyboard',
    '投影佈局': 'Projector layout',
    '音效': 'Sound',
    '純淨模式': 'Clean mode',
    'Program Studio · 編輯程式': 'Program Studio · Edit program',
    '程式庫 · 一鍵注入': 'Program library · One-click inject',
    '鎖定畫面': 'Lock screen',
    '示範畫面已鎖定': 'Demo screen locked',
    '按右上角「鎖定畫面」即可繼續操作': 'Click “Lock screen” at the top right to continue',

    // Live key demonstration
    '按鍵示範': 'Key demonstration',
    '即時': 'Live',
    '按下計算機按鍵，輸入記錄會在此顯示。': 'Press a calculator key; the input log will appear here.',
    '暫停記錄': 'Pause log',
    '繼續記錄': 'Resume log',
    '刪紀錄末鍵': 'Delete last log key',
    '復原刪除': 'Undo delete',
    '分段': 'Split row',
    '回到最新': 'Back to latest',
    '清除紀錄': 'Clear log',
    'AC 清紀錄': 'AC clears log',
    '只刪除此段紀錄，不改動計算器': 'Delete this log row only; the calculator is unchanged',
    '只刪除紀錄；實際輸入請用 DEL 修正': 'Delete the log entry only; use DEL to edit the actual input',
    '復原最近一次刪除或清空紀錄，不改動計算器': 'Restore the last deleted or cleared log; the calculator is unchanged',
    '按鍵記錄': 'Key log',
    '提示及程式輸入指引會在此顯示。': 'Hints and program input guidance will appear here.',
    '已刪除該段紀錄；計算器未更改': 'Log row deleted; the calculator is unchanged',
    '記錄已暫停 · 修正計算器後再繼續': 'Log paused · fix the calculator, then resume',
    '已繼續記錄 · 下一鍵開始新段': 'Log resumed · the next key starts a new row',
    '已刪除末鍵紀錄；實際輸入請用 DEL 修正': 'Last log key deleted; use DEL to edit the actual entry',
    '已復原紀錄；計算器未更改': 'Log restored; the calculator is unchanged',
    '已清除紀錄；可按復原刪除還原': 'Log cleared; use Undo delete to restore',

    // Variable watch
    '變數監察': 'Variable watch',
    '統計模式數據': 'Statistics data',

    // Quick batch test
    '快速批次測試': 'Quick batch test',
    '測試輸入': 'Test input',
    '逗號或換行分隔': 'Comma or newline separated',
    '按輸入次序逐項執行': 'Run each item in input order',
    '測試執行': 'Run test',
    '測試結果會顯示在此。': 'Test results will appear here.',
    '例如：1, -3, 2': 'e.g. 1, -3, 2',
    '離線可用 · 資料只儲存於此裝置': 'Works offline · data stays on this device',

    // Calculator and LCD accessibility
    'Casio fx-50FH II 計算機': 'Casio fx-50FH II calculator',
    '雙行液晶顯示屏': 'Two-line LCD',
    '計算機狀態指示': 'Calculator status indicators',
    '輸入及提示': 'Input and hints',
    '計算結果': 'Calculation result',
    '計算機按鍵': 'Calculator keys',
    '控制按鍵': 'Control keys',
    'REPLAY 方向鍵': 'REPLAY direction keys',
    'REPLAY 上': 'REPLAY up',
    'REPLAY 左': 'REPLAY left',
    'REPLAY 確定': 'REPLAY confirm',
    'REPLAY 右': 'REPLAY right',
    'REPLAY 下': 'REPLAY down',
    '程式及倒數按鍵': 'Program and countdown keys',
    '科學函數按鍵': 'Scientific function keys',
    '數字及運算按鍵': 'Number and operator keys',
    '教學及測試工作區': 'Teaching and test workspace',
    '◀ ▶ 返回錯處': '◀ ▶ back to the error',

    // Program Studio
    '編輯程式': 'Edit program',
    '模式': 'Mode',
    '角度': 'Angle',
    '程式模式': 'Program mode',
    '角度單位': 'Angle unit',
    '關閉程式編輯器': 'Close Program Studio',
    '程式槽': 'Program slots',
    'P1 0 bytes · 合計 0 / 680 · 剩 680 bytes': 'P1 0 bytes · total 0 / 680 · 680 bytes left',
    '快速插入': 'Quick insert',
    '輸入 A': 'Input A',
    '弧標記': 'Radian mark',
    'If 區塊': 'If block',
    'While 迴圈': 'While loop',
    'For 迴圈': 'For loop',
    '解除 Program 680 B 容量限制': 'Unlock the 680 B program limit',
    '程式編輯工具': 'Program editing tools',
    '快速插入程式片段': 'Quick-insert snippets',
    '程式碼': 'Code',
    '程式碼編輯器': 'Code editor',
    '在此輸入計算機程式…': 'Enter a calculator program here…',
    '待檢查': 'Pending check',
    '符合規格': 'Compliant',
    '程式符合目前容量及模式檢查': 'Program passes the current capacity and mode checks',
    '每行可用': 'Per line use',
    '分隔指令': 'to separate commands',
    '680 B 上限 · 每列建議 ≤ 300 B': '680 B limit · recommended ≤ 300 B per line',
    '作者備註': 'Author notes',
    '記下解題思路或課堂備註…': 'Notes on the solution or lesson…',
    '不計入程式容量': 'Not counted in program size',
    '教學提示': 'Teaching hints',
    '輸入提示或學生觀察重點…': 'Enter hints or student observation points…',
    '示範時顯示': 'Shown during demonstration',
    '程式問題清單': 'Program issue list',
    '程式工具': 'Program tools',
    '學校範本': 'School templates',
    '選擇程式範本': 'Choose a program template',
    '選擇程式範本…': 'Choose a program template…',
    '載入範本': 'Load template',
    '點按插入符號': 'Click to insert symbols',
    '搜尋指令及符號': 'Search commands and symbols',
    '搜尋指令或符號…': 'Search commands or symbols…',
    '輸入關鍵字搜尋指令，或選擇分類。': 'Type a keyword to search commands, or choose a category.',
    '程式符號清單': 'Program symbol list',
    '下載文字': 'Download text',
    '匯出備份': 'Export backup',
    '匯入備份': 'Import backup',
    '撤銷保存': 'Undo save',
    '保存到 P1–P4': 'Save to P1–P4',
    '保存並運行': 'Save and run',

    // Keymap
    '使用電腦鍵盤輸入，或按一下快捷鍵以重新設定。': 'Use the computer keyboard, or click a shortcut to reassign it.',
    '執行 / 確認': 'Execute / confirm',
    '刪除一字': 'Delete one character',
    '全部清除': 'Clear all',
    'SHIFT 功能': 'SHIFT function',
    'ALPHA 功能': 'ALPHA function',
    '程式選單': 'Program menu',
    '變數': 'Variables',
    '數字及運算子': 'Digits and operators',
    '快捷鍵只在此頁面生效': 'Shortcuts only work on this page',
    '重設預設': 'Reset defaults',
    '關閉鍵盤設定': 'Close keyboard settings',
    '鍵盤快捷鍵清單': 'Keyboard shortcut list',
    '按下新快捷鍵…': 'Press a new shortcut…',

    // Program library
    '注入到': 'Inject into',
    '選擇程式槽': 'Choose a program slot',
    '關閉程式庫': 'Close program library',
    '15 個學校程式範本': '15 school program templates',
    '選擇一個學校程式，即時注入所選程式槽；原有資料會保留在撤銷記錄中。': 'Choose a school program to inject into the selected slot; the previous data stays in the undo history.',
    '找不到符合的指令或符號。': 'No matching command or symbol.',
    'FMLA 內建公式庫 v1 尚未啟用；請按 Prog 執行 P1–P4': 'The FMLA built-in formula library v1 is not enabled; press Prog to run P1–P4',

    // Symbol palette categories
    '基本按鍵': 'Basic keys',
    'ALPHA · 變數': 'ALPHA · Variables',
    '函數 · SHIFT 功能': 'Functions · SHIFT',
    'HYP · 雙曲函數': 'HYP · Hyperbolic',
    'CMPLX · 複數': 'CMPLX · Complex',
    '記憶 · M+': 'Memory · M+',
    '程式指令': 'Program commands',
    '比較': 'Comparisons',
    '角度 · 顯示': 'Angle · Display',
    'SD / REG · 統計': 'SD / REG · Statistics',
    'REG · 回歸': 'REG · Regression',
    'BASE · 進制': 'BASE · Number bases',

    // Symbol palette descriptions
    '小數點': 'Decimal point',
    '×10 的次方（EXP 鍵）': '×10 power (EXP key)',
    '加': 'Add',
    '減 / 負號': 'Subtract / negative sign',
    '乘': 'Multiply',
    '除': 'Divide',
    '分隔參數': 'Separate arguments',
    '左括號': 'Left parenthesis',
    '右括號': 'Right parenthesis',
    '上一次結果': 'Previous result',
    '圓周率（SHIFT EXP）': 'Pi (SHIFT EXP)',
    '自然常數（ALPHA ln）': 'Euler’s constant (ALPHA ln)',
    '分數鍵': 'Fraction key',
    '正弦': 'Sine',
    '餘弦': 'Cosine',
    '正切': 'Tangent',
    '反正弦（SHIFT sin）': 'Inverse sine (SHIFT sin)',
    '反餘弦（SHIFT cos）': 'Inverse cosine (SHIFT cos)',
    '反正切（SHIFT tan）': 'Inverse tangent (SHIFT tan)',
    '常用對數': 'Common logarithm',
    '自然對數': 'Natural logarithm',
    '10 的次方（SHIFT log）': '10 to a power (SHIFT log)',
    'e 的次方（SHIFT ln）': 'e to a power (SHIFT ln)',
    '平方根': 'Square root',
    '立方根（SHIFT x³）': 'Cube root (SHIFT x³)',
    '平方': 'Square',
    '立方': 'Cube',
    '倒數': 'Reciprocal',
    '次方': 'Power',
    '開方的「ˣ」（SHIFT ^，與 √( 配用）': 'Root index “ˣ” (SHIFT ^, used with √()',
    '階乘（SHIFT x⁻¹）': 'Factorial (SHIFT x⁻¹)',
    '百分比（SHIFT (）': 'Percent (SHIFT ()',
    '度分秒 / 角度符號': 'Degrees/minutes/seconds / angle',
    '絕對值（SHIFT )）': 'Absolute value (SHIFT ))',
    '四捨五入至顯示位數（SHIFT 0）': 'Round to displayed digits (SHIFT 0)',
    '隨機數（SHIFT .）': 'Random number (SHIFT .)',
    '隨機整數': 'Random integer',
    '排列（SHIFT ×）': 'Permutation (SHIFT ×)',
    '組合（SHIFT ÷）': 'Combination (SHIFT ÷)',
    '直角轉極座標（SHIFT +）': 'Rectangular to polar (SHIFT +)',
    '極座標轉直角（SHIFT −）': 'Polar to rectangular (SHIFT −)',
    '最大公因數': 'Greatest common divisor',
    '最小公倍數': 'Least common multiple',
    '雙曲正弦': 'Hyperbolic sine',
    '雙曲餘弦': 'Hyperbolic cosine',
    '雙曲正切': 'Hyperbolic tangent',
    '反雙曲正弦': 'Inverse hyperbolic sine',
    '反雙曲餘弦': 'Inverse hyperbolic cosine',
    '反雙曲正切': 'Inverse hyperbolic tangent',
    '虛數單位': 'Imaginary unit',
    '共軛複數': 'Complex conjugate',
    '幅角': 'Argument',
    '極式角度符號': 'Polar angle symbol',
    '實部': 'Real part',
    '虛部': 'Imaginary part',
    '把結果加入記憶 M': 'Add the result to memory M',
    '從記憶 M 減去結果（SHIFT M+）': 'Subtract the result from memory M (SHIFT M+)',
    '輸入並存入 A': 'Prompt and store in A',
    '存入變數': 'Store in a variable',
    '分隔指令': 'Separate commands',
    '顯示結果並暫停': 'Display the result and pause',
    '條件為真才執行': 'Execute only when the condition is true',
    '開始條件判斷': 'Start a conditional',
    '條件為真時': 'When the condition is true',
    '否則': 'Otherwise',
    '結束條件判斷': 'End the conditional',
    '計次迴圈': 'Counted loop',
    '迴圈終值': 'Loop end value',
    '迴圈步長': 'Loop step',
    '結束 For': 'End For',
    '條件迴圈': 'Conditional loop',
    '結束 While': 'End While',
    '跳出迴圈': 'Break out of the loop',
    '標籤（0–9）': 'Label (0–9)',
    '跳到標籤（0–9）': 'Jump to a label (0–9)',
    '清除記憶': 'Clear memory',
    '等於': 'Equal to',
    '不等於': 'Not equal to',
    '大於': 'Greater than',
    '小於': 'Less than',
    '大於或等於': 'Greater than or equal to',
    '小於或等於': 'Less than or equal to',
    '弧度標記；πʳ 在 Deg 模式等於 180°，勿用普通 r（SD/REG 的統計量）': 'Radian mark; πʳ is 180° in Deg mode. Do not use a plain r (the SD/REG statistic).',
    '還原一般顯示（Fix / Sci 後必須使用）': 'Restore normal display (required after Fix / Sci)',
    '固定小數位': 'Fixed decimal places',
    '科學記數法有效數字': 'Scientific notation significant digits',
    '加入數據': 'Add a data point',
    '清除統計數據': 'Clear statistics data',
    '數據個數': 'Number of data points',
    'x 之和': 'Sum of x',
    'x² 之和': 'Sum of x²',
    '平均數': 'Mean',
    '總體標準差': 'Population standard deviation',
    '樣本標準差': 'Sample standard deviation',
    'x 最小值': 'Minimum x',
    'x 最大值': 'Maximum x',
    '下四分位數': 'Lower quartile',
    '上四分位數': 'Upper quartile',
    '中位數': 'Median',
    'y 之和': 'Sum of y',
    'y² 之和': 'Sum of y²',
    'xy 之和': 'Sum of xy',
    'y 平均數': 'Mean of y',
    'y 總體標準差': 'Population standard deviation of y',
    'y 樣本標準差': 'Sample standard deviation of y',
    'y 最小值': 'Minimum y',
    'y 最大值': 'Maximum y',
    '回歸係數 a': 'Regression coefficient a',
    '回歸係數 b': 'Regression coefficient b',
    '相關係數 r': 'Correlation coefficient r',
    '按位與': 'Bitwise AND',
    '按位或': 'Bitwise OR',
    '按位異或': 'Bitwise XOR',
    '按位同或': 'Bitwise XNOR',
    '按位非': 'Bitwise NOT',
    '十進制': 'Decimal',
    '十六進制': 'Hexadecimal',
    '二進制': 'Binary',
    '八進制': 'Octal',

    // Byte Tool modal
    'Byte 工具 · 破解表 / Diff': 'Byte Tool · Breakdown / Diff',
    'Byte 工具': 'Byte Tool',
    '關閉 Byte 工具': 'Close Byte Tool',
    'Byte 工具分頁': 'Byte Tool tabs',
    '逐行破解表': 'Line-by-Line Breakdown',
    '程式對比 Diff': 'Program Diff',
    'Token 參考': 'Token Reference',
    '分段模式': 'Chunking mode',
    '自動 40B 分行': 'Auto rows of 40 B',
    '按 : 分段': 'Split at :',
    '按換行分段': 'Split at newlines',
    '由 Studio 載入': 'Load from Studio',
    '程式碼分段': 'Code chunk',
    '本行 Bytes': 'Line bytes',
    '累計': 'Running total',
    '程式總容量': 'Total program memory',
    '在此輸入或貼上 fx-50FH II 程式碼…': 'Type or paste fx-50FH II program code here…',
    '複製 Word 表格': 'Copy Table for Word',
    '匯出 PNG 圖片': 'Export PNG Image',
    'Version A（原始程式）': 'Version A (original program)',
    'Version B（優化程式）': 'Version B (optimized program)',
    '貼上 Version A 程式碼…': 'Paste Version A code here…',
    '貼上 Version B 程式碼…': 'Paste Version B code here…',
    '載入 B 到 Studio': 'Load B into Studio',
    '0 Bytes 差異': '0 Bytes difference',
    '尚未輸入比較內容…': 'Awaiting comparison input…',
    '由 A 移除': 'Erased from A',
    'B 新增': 'Added in B',
    '單一 1-Byte 指令 Token': 'Single 1-Byte command tokens',
    '類別': 'Category',
    '關鍵字 / 符號': 'Keywords / symbols',
    'Byte': 'Byte',
    '流程控制': 'Control flow',
    '函數（連開括號）': 'Functions with open paren',
    '跳轉與標籤': 'Jumps & labels',
    '記憶變數': 'Memory registers',
    '關係運算子': 'Relational operators',
    '指數與開方': 'Exponents & roots',
    '空白與換行': 'Whitespace & newlines',
    '（空格、換行）': '(spaces, newlines)',
    '省 Byte 優化技巧': 'Byte-saving techniques',
    '輸出前省略右括號': 'Omit closing parens before output',
    '緊接「:」或「◢」之前嘅右括號通常可以省略，每個省 1 byte。': 'A closing paren right before ":" or "◢" can usually be omitted, saving 1 byte each.',
    '用布林運算代替跳轉': 'Use boolean arithmetic instead of jumps',
    '條件運算會得出 1（真）或 0（假），可用 A+(B>0)×5→C 取代 If~Goto 結構。': 'Conditions evaluate to 1 (true) or 0 (false); arithmetic like A+(B>0)×5→C replaces If~Goto structures.',
    '連除法消除括號': 'Division chaining removes parentheses',
    '寫 ÷2÷A 而唔係 ÷(2A)，直接慳 2 bytes 括號。': 'Write ÷2÷A instead of ÷(2A) and save 2 bytes of parentheses.',
    '用 Ans 串連記憶體': 'Chain memory via Ans',
    '重用 Ans 寄存器可以連續運算而唔使分配臨時變數。': 'Reusing the Ans register allows sequential processing without temporary variables.',
    '0 Bytes': '0 Bytes',
    '未有表格可複製，請先輸入程式碼': 'Nothing to copy — enter program code first',
    '已複製表格 HTML（純文字模式）': 'Table HTML copied (plain-text mode)',
    '已複製 Word 表格到剪貼簿！': 'Word table copied to clipboard!',
    '正在生成 PNG…': 'Generating PNG…',
    'PNG 圖片已下載！': 'PNG image downloaded!',
    'PNG 生成失敗': 'PNG generation failed',
    'Version B 是空的！': 'Version B is empty!',
    '優化成功！Version B 用少啲記憶體。': 'Optimization successful! Version B uses less memory.',
    'Version B 用多過 Version A。': 'Version B uses MORE memory than Version A.',
    '兩個版本記憶體用量相同。': 'Both versions use the same memory.',
    '在 Version A 同 Version B 載入程式碼即可查看對比...': 'Load code into Version A and Version B to see the diff...',
    '由 Version A 移除': 'Erased from Version A',
    '在 Version B 新增': 'Added in Version B'
  };

  // Generated palette entries.
  for (let i = 0; i <= 9; i++) EN[`數字 ${i}`] = `Digit ${i}`;
  for (const name of ['A', 'B', 'C', 'D', 'X', 'Y', 'M']) EN[`變數 ${name}`] = `Variable ${name}`;

  const DYNAMIC = {
    'log.step': { zh: '第 {step} 步', en: 'Step {step}' },
    'log.stepLabel': { zh: '第 {step} 步：{label}', en: 'Step {step}: {label}' },
    'log.deleteRowAria': { zh: '刪除第 {row} 段紀錄', en: 'Delete log row {row}' },
    'log.clearedBy': { zh: '已按 {key} 清除紀錄；計算器照常操作', en: '{key} cleared the log; the calculator still works normally' },
    'log.breakHint': { zh: '已分段 · 下一鍵開始第 {n} 段', en: 'Row split · the next key starts row {n}' },
    'studio.errorNotice': { zh: '{message} · {slot} · 第 {line} 行 · byte {bytes} · 「{text}」', en: '{message} · {slot} · line {line} · byte {bytes} · “{text}”' },
    'studio.issueLine': { zh: '第 {line} 行 · byte {bytes} · {message}', en: 'Line {line} · byte {bytes} · {message}' },
    'studio.issuesCount': { zh: '{count} 個問題', en: '{count} issue(s)' },
    'studio.bytesLeft': { zh: '剩 {bytes} bytes', en: '{bytes} bytes left' },
    'studio.byteCounter': { zh: '{slot} {bytes} bytes · 合計 {total} / {limit} · {tail}', en: '{slot} {bytes} bytes · total {total} / {limit} · {tail}' },
    'studio.symbolCount': { zh: '{mode} · {matches} / {total} 個符號', en: '{mode} · {matches} / {total} symbols' },
    'studio.symbolInserted': { zh: '已插入：{text}', en: 'Inserted: {text}' },
    'language.switchToChinese': { zh: '切換至中文', en: 'Switch to Chinese' },
    'language.switchToEnglish': { zh: '切換至英文', en: 'Switch to English' },
    'byte.loaded': { zh: '已載入 {slot} 嘅程式碼', en: 'Loaded code from {slot}' },
    'byte.confirmLoadB': { zh: '將 Version B 寫入 {slot}？原有內容會保留在撤銷記錄。', en: 'Write Version B into {slot}? The current content stays in the undo history.' },
    'byte.loadedB': { zh: '已寫入 {slot}，請開啟 Studio 檢視（可用「撤銷保存」復原）', en: 'Written to {slot} — open Studio to check; “Undo save” restores it.' },
    'byte.savedBadge': { zh: '省回 {saved} Bytes ({pct}%)', en: '{saved} Bytes saved ({pct}%)' },
    'byte.extraBadge': { zh: '多 {n} Bytes', en: '+{n} Bytes' }
  };

  function readQueryLanguage() {
    try {
      const search = globalThis.location && globalThis.location.search;
      if (!search) return null;
      const value = new URLSearchParams(search).get('lang');
      return value === 'en' || value === 'zh' ? value : null;
    } catch (_) {
      return null;
    }
  }

  function readStoredLanguage() {
    try {
      const value = globalThis.localStorage && globalThis.localStorage.getItem(STORAGE_KEY);
      return value === 'en' || value === 'zh' ? value : null;
    } catch (_) {
      return null;
    }
  }

  let current = readQueryLanguage() || readStoredLanguage() || 'zh';

  function t(key, params = {}) {
    const entry = DYNAMIC[key];
    let text = entry ? entry[current] : key;
    for (const [name, value] of Object.entries(params)) {
      text = text.split(`{${name}}`).join(String(value));
    }
    return text;
  }

  function tr(zh) {
    return current === 'en' ? (EN[zh] || zh) : zh;
  }

  const skipSelector = [
    '#keystroke-log', '#keystroke-last', '#teaching-hint-card',
    '#lcd', '#lcd-top', '#lcd-bottom',
    '#studio-issues', '#studio-symbol-palette', '#studio-byte-counter',
    '#studio-compliance', '#studio-symbol-count', '#studio-symbol-inserted',
    '#studio-error-notice', '#preset-library-list', '#studio-preset-select',
    '#btn-language'
  ].join(',');
  const skipTags = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'CODE', 'PRE', 'CANVAS']);
  const textOriginals = new WeakMap();
  const attrOriginals = new WeakMap();

  function isSkipped(element) {
    return Boolean(element && element.closest && element.closest(skipSelector));
  }

  function translateText(node) {
    if (!node || !node.parentElement || isSkipped(node.parentElement)) return;
    const raw = node.nodeValue;
    if (!raw || !raw.trim()) return;
    const trimmed = raw.trim();
    if (!textOriginals.has(node)) {
      if (!Object.prototype.hasOwnProperty.call(EN, trimmed)) return;
      textOriginals.set(node, raw);
    }
    const original = textOriginals.get(node);
    const originalTrimmed = original.trim();
    const replacement = current === 'en' ? (EN[originalTrimmed] || originalTrimmed) : originalTrimmed;
    node.nodeValue = original.replace(originalTrimmed, replacement);
  }

  function translateAttrs(element) {
    if (!element || !element.getAttribute || isSkipped(element)) return;
    if (!attrOriginals.has(element)) attrOriginals.set(element, {});
    const originals = attrOriginals.get(element);
    for (const attr of ['aria-label', 'title', 'placeholder', 'alt', 'content']) {
      if (!element.hasAttribute(attr)) continue;
      if (!(attr in originals)) originals[attr] = element.getAttribute(attr);
      const original = originals[attr];
      if (!Object.prototype.hasOwnProperty.call(EN, original)) continue;
      element.setAttribute(attr, current === 'en' ? EN[original] : original);
    }
  }

  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      translateText(node);
      return;
    }
    if (node.nodeType !== 1) return;
    translateAttrs(node);
    if (skipTags.has(node.tagName)) return;
    for (const child of node.childNodes) walk(child);
  }

  function applyStatic(doc = globalThis.document) {
    if (!doc || !doc.documentElement) return;
    doc.documentElement.lang = current === 'en' ? 'en' : 'zh-HK';
    walk(doc.documentElement);
  }

  function updateUrl() {
    try {
      if (!globalThis.location || !globalThis.history || !globalThis.history.replaceState) return;
      const url = new URL(globalThis.location.href);
      if (current === 'en') url.searchParams.set('lang', 'en');
      else url.searchParams.delete('lang');
      const next = `${url.pathname}${url.search}${url.hash}`;
      globalThis.history.replaceState(null, '', next);
    } catch (_) {
      // URL updates are optional (file:// and restricted environments).
    }
  }

  function setLanguage(lang, options = {}) {
    if (lang !== 'en' && lang !== 'zh') return current;
    current = lang;
    try {
      if (globalThis.localStorage) globalThis.localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {
      // Storage is optional.
    }
    if (options.updateUrl !== false) updateUrl();
    applyStatic(options.document);
    return current;
  }

  function toggle(options = {}) {
    return setLanguage(current === 'en' ? 'zh' : 'en', options);
  }

  // Make a stored English choice shareable through the address bar.
  if (current === 'en' && !readQueryLanguage()) updateUrl();

  return {
    get current() { return current; },
    t,
    tr,
    applyStatic,
    setLanguage,
    toggle,
    EN,
    DYNAMIC
  };
});
