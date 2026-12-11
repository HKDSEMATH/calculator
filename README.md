# fx-50FH II Classroom Calculator

A browser-based classroom simulator of the **CASIO fx-50FH II** programmable scientific calculator, built for HKDSE Mathematics teaching and demonstration.

**Live site:** <https://hkdsemath.github.io/calculator/>

## Versions

There is one site, <https://hkdsemath.github.io/calculator/>. Opening it shows a version picker:

- **V1** — the 15 new programs built from the top-level `Programs` folder (P1–P14 plus P2.1). The `Group by MC,M-L,LQ` subfolder is excluded.
- **V2** — the 15 original school presets (P1–P12 plus Z-1, Z-2, Z-3).

Both versions hold 15 programs; they differ in content, not in count. Each version has its own URL that opens it directly and can be bookmarked: <https://hkdsemath.github.io/calculator/?lib=v1> and <https://hkdsemath.github.io/calculator/?lib=v2>. Plain <https://hkdsemath.github.io/calculator/> always shows the picker.

<https://hkdsemath.github.io/calculatorLW/> has been retired: that project site is deleted, and <https://hkdsemath.pages.dev/calculatorLW/> serves a short pointer to the picker.

## Languages

Use the globe button at the start of the toolbar to switch between 中文 and English. Add `?lang=en` to the URL to open the English interface directly (for example, <https://hkdsemath.github.io/calculator/?lang=en>). The choice is saved in the browser. The version parameter can be combined with the language parameter, for example <https://hkdsemath.github.io/calculator/?lib=v2&lang=en>.

## What it does

- Two-line LCD drawn on canvas, matching the glass geometry of the physical unit.
- Full keypad with mouse/touch input and a keyboard mapping for classroom use.
- Calculator engine with COMP, CMPLX, BASE, SD and REG modes.
- BASIC-like program interpreter, Program Studio, byte counter, syntax checks and a one-click HKDSE preset library.
- Classroom tools: teaching mode (red key highlight), projection layout, custom keyboard, sound, clean mode and screen lock.
- Programs and settings persist in the browser's `localStorage`.

## Running locally

There is no build step. Serve the folder over HTTP:

```powershell
npx serve .
# or
python -m http.server 8000
```

Then open <http://localhost:8000/>. Opening `index.html` directly through `file://` may block some browser features.

## Tests

```powershell
node tests/run_all.js
```

The suite covers tokenization, the LCD renderer, the expression engine, the program interpreter, the school presets, storage, the byte counter, the version library and the app controller. All 9 suites pass.

## Project layout

```text
index.html
code_diff_visualizer.html
css/styles.css
js/tokens.js
js/lcd.js
js/math_engine.js
js/interpreter.js
js/presets.js
js/storage.js
js/i18n.js
js/byte_tool.js
js/library.js
js/app.js
assets/fx-50fh-ii-faceplate.png
tests/
THIRD_PARTY_LICENSE_CalcX.txt
```

## Reference and attribution

The LCD renderer is adapted from **CalcX** (`throwingogo-hub/fx-50fh-ii`), MIT licensed. The original permission notice is kept in [`THIRD_PARTY_LICENSE_CalcX.txt`](THIRD_PARTY_LICENSE_CalcX.txt).

The publishing pattern and hub card follow the **HKDSE Mathematics Revision Games** site: <https://hkdsemath.github.io/>.

## Disclaimer

CASIO, fx-50FH II and SUPER-FX PLUS are trademarks of CASIO Computer Co., Ltd. This project is an independent educational tool and is not affiliated with or endorsed by CASIO or the Hong Kong Examinations and Assessment Authority. The calculator faceplate image is included for educational demonstration.
