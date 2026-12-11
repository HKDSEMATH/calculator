const { spawnSync } = require('node:child_process');
const path = require('node:path');

const testFiles = [
  'test_tokens.js',
  'test_lcd.js',
  'test_math_engine.js',
  'test_interpreter.js',
  'test_presets_e2e.js',
  'test_storage.js',
  'test_app_controller.js',
  'test_byte_tool.js',
  'test_library.js'
];
let failures = 0;

for (const file of testFiles) {
  const result = spawnSync(process.execPath, [path.join(__dirname, file)], {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8'
  });
  const output = `${result.stdout || ''}${result.stderr || ''}`.trim();
  if (output) process.stdout.write(`${output}\n`);
  if (result.status !== 0) {
    failures += 1;
    process.stderr.write(`FAIL ${file} (exit ${result.status ?? 'unknown'})\n`);
  } else {
    process.stdout.write(`PASS ${file}\n`);
  }
}

process.stdout.write(`\n${testFiles.length - failures}/${testFiles.length} test suites passed.\n`);
if (failures) process.exitCode = 1;
