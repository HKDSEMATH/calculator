# fx-50FH II Classroom Calculator

A browser-based classroom simulator of the **CASIO fx-50FH II** programmable scientific calculator, built for HKDSE Mathematics teaching and demonstration.

**Live site:** <https://hkdsemath.github.io/calculator/>

## Versions

- **V1 — <https://hkdsemath.github.io/calculatorLW/>**: snapshot of the original school preset library.
- **V2 — <https://hkdsemath.github.io/calculator/>**: current version. The Program Library · One-click Injection is built from the top-level `Programs` folder; the `Group by MC,M-L,LQ` subfolder is excluded.

## Languages

Use the globe button at the start of the toolbar to switch between 中文 and English. Add `?lang=en` to the URL to open the English interface directly (for example, <https://hkdsemath.github.io/calculator/?lang=en>). The choice is saved in the browser.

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

The suite covers tokenization, the LCD renderer, the expression engine, the program interpreter, the school presets, storage and the app controller. All 7 suites pass.

## Project layout

```text
index.html
css/styles.css
js/tokens.js
js/lcd.js
js/math_engine.js
js/interpreter.js
js/presets.js
js/storage.js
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
