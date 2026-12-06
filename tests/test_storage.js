const assert = require('node:assert/strict');
const Storage = require('../js/storage.js');
assert.equal(globalThis.FX50.Storage, Storage, 'UMD build should expose the API on the FX50 namespace');

const slots = ['P1', 'P2', 'P3', 'P4'];

function slotData(title, code, extra = {}) {
  return {
    title,
    mode: 'COMP',
    angleUnit: 'Deg',
    code,
    notes: `${title} notes`,
    hints: `${title} hints`,
    updatedAt: '2026-12-06T00:00:00.000Z',
    ...extra
  };
}

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
try {
  const backing = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key) { return backing.has(key) ? backing.get(key) : null; },
      setItem(key, value) { backing.set(key, String(value)); }
    }
  });

  const first = slotData('First program', '?→A:A+1◢');
  const saved = Storage.saveSlot('P1', first);
  assert.deepEqual(saved.slots.P1, first, 'saveSlot should keep the supplied slot data');
  assert.deepEqual(Storage.loadWorkspace().slots.P1, first, 'saved slot should round-trip through loadWorkspace');

  const previous = slotData('Previous', '?→X:X+2◢');
  const next = slotData('Current', '?→X:X+3◢');
  Storage.saveSlot('P1', previous);
  Storage.saveSlot('P1', next);
  assert.deepEqual(Storage.undoSlot('P1'), previous, 'undo should return the previous snapshot');
  assert.deepEqual(Storage.loadWorkspace().slots.P1, previous, 'undo should restore the previous snapshot');

  let workspace = Storage.loadWorkspace();
  for (const [index, slot] of slots.entries()) {
    workspace.slots[slot] = slotData(`Program ${slot}`, `?→A:${index}+1◢`, {
      mode: index === 1 ? 'CMPLX' : 'COMP',
      notes: `Notes for ${slot}`
    });
  }
  workspace = Storage.saveSettings({
    teachingMode: true,
    soundEnabled: true,
    allowOver680: true,
    keymap: { Enter: 'EXE', Escape: 'AC' }
  });
  assert.equal(workspace.settings.projectionMode, false, 'partial setting updates should preserve other settings');
  assert.deepEqual(workspace.settings.keymap, { Enter: 'EXE', Escape: 'AC' });
  workspace = Storage.saveSettings({ keymap: { F2: 'Prog' } });
  assert.deepEqual(workspace.settings.keymap, { Enter: 'EXE', Escape: 'AC', F2: 'Prog' },
    'partial keymap updates should preserve existing bindings');
  workspace = Storage.saveSettings({ keymap: { Enter: 'EXE' } }, { replaceKeymap: true });
  assert.deepEqual(workspace.settings.keymap, { Enter: 'EXE' },
    'explicit keymap replacement should discard old custom bindings');
  const imported = Storage.importWorkspaceJson(Storage.exportWorkspaceJson(workspace));
  for (const slot of slots) assert.deepEqual(imported.slots[slot], workspace.slots[slot]);
  assert.deepEqual(imported.settings, workspace.settings);

  const invalidProgram = JSON.parse(JSON.stringify(workspace));
  invalidProgram.slots.P1.code = 42;
  assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidProgram)), /P1.*code.*string/i,
    'import should reject non-string program fields with a field-specific error');
  assert.throws(() => Storage.importWorkspaceJson('{"slots":{"P1":{"code":42}}}'), /P1.*code.*string/i,
    'the minimal malformed workspace should report its invalid P1 code before other missing slots');
  assert.throws(() => Storage.saveSlot('P1', { code: 42 }), /P1.*code.*string/i,
    'saveSlot should reject invalid fields as well as workspace import');
  const invalidUndoSnapshot = JSON.parse(JSON.stringify(workspace));
  invalidUndoSnapshot.undo = { P1: [{ code: 42 }] };
  assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidUndoSnapshot)), /P1.*code.*string/i,
    'import should validate slot fields inside undo snapshots');
  const invalidUpdatedAt = JSON.parse(JSON.stringify(workspace));
  invalidUpdatedAt.slots.P1.updatedAt = 42;
  assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidUpdatedAt)), /P1\.updatedAt.*string/i,
    'import should reject non-string updatedAt values');
  const nullableUpdatedAt = JSON.parse(JSON.stringify(workspace));
  nullableUpdatedAt.slots.P1.updatedAt = null;
  assert.equal(Storage.importWorkspaceJson(JSON.stringify(nullableUpdatedAt)).slots.P1.updatedAt, null,
    'null remains a valid updatedAt value');
  for (const [field, value] of [
    ['title', 42], ['mode', 'INVALID'], ['angleUnit', 'Turns'], ['code', 42],
    ['notes', false], ['hints', null]
  ]) {
    const invalidField = JSON.parse(JSON.stringify(workspace));
    invalidField.slots.P1[field] = value;
    assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidField)), /P1.*(string|mode|angleUnit)/i,
      `import should reject invalid P1.${field}`);
  }

  const invalidImportedKeymap = JSON.parse(JSON.stringify(workspace));
  invalidImportedKeymap.settings.keymap = ['Enter', 'EXE'];
  assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidImportedKeymap)), /keymap/i);
  invalidImportedKeymap.settings.keymap = { Enter: 1 };
  assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidImportedKeymap)), /keymap.*string/i);
  for (const setting of ['teachingMode', 'projectionMode', 'soundEnabled', 'cleanMode', 'allowOver680']) {
    assert.throws(() => Storage.saveSettings({ [setting]: 'true' }), new RegExp(`${setting}.*boolean`, 'i'));
    const invalidImportedSetting = JSON.parse(JSON.stringify(workspace));
    invalidImportedSetting.settings[setting] = 'true';
    assert.throws(() => Storage.importWorkspaceJson(JSON.stringify(invalidImportedSetting)),
      new RegExp(`${setting}.*boolean`, 'i'));
  }
  assert.throws(() => Storage.saveSettings({ keymap: 'not an object' }), /keymap.*plain object/i);
  assert.throws(() => Storage.saveSettings({ keymap: { Enter: 1 } }), /keymap.*string/i);

  assert.throws(() => Storage.importWorkspaceJson('{not json'), /JSON|parse|valid/i);
  assert.throws(() => Storage.importWorkspaceJson('{"settings":{}}'), /slots/i);

  const text = Storage.exportSlotText(slotData('Text backup', '?→B:B×2◢', {
    mode: 'CMPLX',
    notes: 'Keep this explanation',
    hints: 'Try a complex input'
  }));
  assert.match(text, /Text backup/);
  assert.match(text, /CMPLX/);
  assert.match(text, /\?→B:B×2◢/);
  assert.match(text, /Keep this explanation/);
  assert.match(text, /Try a complex input/);

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const error = new Error('Access denied');
      error.name = 'SecurityError';
      throw error;
    }
  });
  const fallbackData = slotData('Memory fallback', '?→M:M+1◢');
  assert.doesNotThrow(() => Storage.saveSlot('P4', fallbackData));
  assert.deepEqual(Storage.loadWorkspace().slots.P4, fallbackData,
    'localStorage SecurityError should transparently use in-memory storage');

  const staleWorkspace = JSON.stringify(Storage.loadWorkspace());
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() { return staleWorkspace; },
      setItem() {
        const error = new Error('Access denied');
        error.name = 'SecurityError';
        throw error;
      }
    }
  });
  delete require.cache[require.resolve('../js/storage.js')];
  const StorageWithWriteFailure = require('../js/storage.js');
  const writeFallback = slotData('Write fallback', '?→C:C+1◢');
  assert.doesNotThrow(() => StorageWithWriteFailure.saveSlot('P3', writeFallback));
  assert.deepEqual(StorageWithWriteFailure.loadWorkspace().slots.P3, writeFallback,
    'a SecurityError from setItem should not allow stale storage to replace memory');

  delete globalThis.localStorage;
  const noStorageData = slotData('No localStorage', '?→D:D+1◢');
  assert.doesNotThrow(() => StorageWithWriteFailure.saveSlot('P2', noStorageData));
  assert.deepEqual(StorageWithWriteFailure.loadWorkspace().slots.P2, noStorageData,
    'workspace should remain usable when localStorage is undefined');
  for (let index = 0; index < 12; index += 1) {
    StorageWithWriteFailure.saveSlot('P2', slotData(`History ${index}`, `?→D:${index}◢`));
  }
  assert.equal(StorageWithWriteFailure.loadWorkspace().undo.P2.length, 10,
    'undo history should retain no more than ten snapshots per slot');
} finally {
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
  } else {
    delete globalThis.localStorage;
  }
}

console.log('All workspace persistence and backup tests passed.');
