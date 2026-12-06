(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.Storage = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'fx50.workspace.v1';
  const SLOT_IDS = ['P1', 'P2', 'P3', 'P4'];
  const DEFAULT_SETTINGS = {
    teachingMode: false,
    projectionMode: false,
    soundEnabled: false,
    cleanMode: false,
    allowOver680: false,
    keymap: {}
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function defaultSlot(slot) {
    return {
      title: `Program ${slot}`,
      mode: 'COMP',
      angleUnit: 'Deg',
      code: '',
      notes: '',
      hints: '',
      updatedAt: null
    };
  }

  function isPlainObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }

  function normalizeSlot(slot, data) {
    if (!isPlainObject(data)) throw new Error(`Invalid ${slot} slot: expected a plain object.`);
    for (const field of ['title', 'mode', 'angleUnit', 'code', 'notes', 'hints']) {
      if (Object.hasOwn(data, field) && typeof data[field] !== 'string') {
        throw new Error(`Invalid ${slot}.${field}: expected a string.`);
      }
    }
    if (Object.hasOwn(data, 'updatedAt') && data.updatedAt !== null && typeof data.updatedAt !== 'string') {
      throw new Error(`Invalid ${slot}.updatedAt: expected a string or null.`);
    }
    if (data.mode !== undefined && !['COMP', 'CMPLX', 'BASE', 'SD', 'REG'].includes(data.mode)) {
      throw new Error(`Invalid ${slot}.mode: expected one of COMP, CMPLX, BASE, SD, REG.`);
    }
    if (data.angleUnit !== undefined && !['Deg', 'Rad', 'Gra'].includes(data.angleUnit)) {
      throw new Error(`Invalid ${slot}.angleUnit: expected Deg, Rad, or Gra.`);
    }
    return { ...defaultSlot(slot), ...data };
  }

  function normalizeKeymap(keymap) {
    if (!isPlainObject(keymap)) {
      throw new Error('Invalid settings.keymap: expected a plain object mapping strings to strings.');
    }
    for (const key of Reflect.ownKeys(keymap)) {
      if (typeof key !== 'string' || typeof keymap[key] !== 'string') {
        throw new Error('Invalid settings.keymap: every key and value must be a string.');
      }
    }
    return { ...keymap };
  }

  function normalizeSettings(settings, baseSettings = DEFAULT_SETTINGS) {
    if (!isPlainObject(settings)) throw new Error('Invalid settings: expected a plain object.');
    for (const flag of ['teachingMode', 'projectionMode', 'soundEnabled', 'cleanMode', 'allowOver680']) {
      if (Object.hasOwn(settings, flag) && typeof settings[flag] !== 'boolean') {
        throw new Error(`Invalid settings.${flag}: expected a boolean.`);
      }
    }
    const keymap = Object.hasOwn(settings, 'keymap')
      ? normalizeKeymap(settings.keymap)
      : normalizeKeymap(baseSettings.keymap || {});
    return { ...baseSettings, ...settings, keymap };
  }

  function createDefaultWorkspace() {
    const workspace = { slots: {}, undo: {}, settings: clone(DEFAULT_SETTINGS) };
    for (const slot of SLOT_IDS) {
      workspace.slots[slot] = defaultSlot(slot);
      workspace.undo[slot] = [];
    }
    return workspace;
  }

  let memoryWorkspace = createDefaultWorkspace();
  let storageUnavailable = false;

  function getLocalStorage() {
    if (storageUnavailable) return undefined;
    try {
      return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
    } catch (_) {
      storageUnavailable = true;
      return undefined;
    }
  }

  function normalizeWorkspace(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Invalid workspace: expected a JSON object.');
    }
    if (!value.slots || typeof value.slots !== 'object' || Array.isArray(value.slots)) {
      throw new Error('Invalid workspace: missing or invalid slots object.');
    }

    const workspace = createDefaultWorkspace();
    for (const slot of SLOT_IDS) {
      const data = value.slots[slot];
      if (data === undefined) throw new Error(`Invalid workspace: missing or invalid ${slot} slot.`);
      workspace.slots[slot] = normalizeSlot(slot, data);
    }

    if (value.undo !== undefined) {
      if (!value.undo || typeof value.undo !== 'object' || Array.isArray(value.undo)) {
        throw new Error('Invalid workspace: undo must be an object.');
      }
      for (const slot of SLOT_IDS) {
        const history = value.undo[slot] === undefined ? [] : value.undo[slot];
        if (!Array.isArray(history)) throw new Error(`Invalid workspace: ${slot} undo history must be an array.`);
        workspace.undo[slot] = history.slice(-10).map((snapshot) => {
          if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
            throw new Error(`Invalid workspace: ${slot} undo snapshot must be an object.`);
          }
          return normalizeSlot(slot, snapshot);
        });
      }
    }

    if (value.settings !== undefined) {
      workspace.settings = normalizeSettings(value.settings);
    }
    return workspace;
  }

  function persistWorkspace(workspace) {
    memoryWorkspace = clone(workspace);
    const storage = getLocalStorage();
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch (_) {
      // Some file:// origins expose localStorage but reject all access. Memory remains current.
      storageUnavailable = true;
    }
  }

  function loadWorkspace() {
    const storage = getLocalStorage();
    if (storage) {
      try {
        const serialized = storage.getItem(STORAGE_KEY);
        if (serialized) {
          const parsed = normalizeWorkspace(JSON.parse(serialized));
          memoryWorkspace = clone(parsed);
          return clone(parsed);
        }
      } catch (_) {
        // Fall through to the last in-memory workspace if storage is blocked or corrupt.
        storageUnavailable = true;
      }
    }
    return clone(memoryWorkspace);
  }

  function saveSlot(slot, data) {
    if (!SLOT_IDS.includes(slot)) throw new Error(`Unknown program slot: ${slot}`);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Slot data must be an object.');
    }
    const workspace = loadWorkspace();
    const previous = workspace.slots[slot];
    workspace.undo[slot].push(clone(previous));
    if (workspace.undo[slot].length > 10) workspace.undo[slot].shift();
    workspace.slots[slot] = normalizeSlot(slot, data);
    workspace.slots[slot].updatedAt = data.updatedAt || new Date().toISOString();
    persistWorkspace(workspace);
    return clone(workspace);
  }

  function undoSlot(slot) {
    if (!SLOT_IDS.includes(slot)) throw new Error(`Unknown program slot: ${slot}`);
    const workspace = loadWorkspace();
    if (workspace.undo[slot].length === 0) return null;
    const restored = workspace.undo[slot].pop();
    workspace.slots[slot] = clone(restored);
    persistWorkspace(workspace);
    return clone(restored);
  }

  function saveSettings(partialSettings, options = {}) {
    const workspace = loadWorkspace();
    const settings = normalizeSettings(partialSettings, workspace.settings);
    if (Object.hasOwn(partialSettings, 'keymap') && options.replaceKeymap !== true) {
      settings.keymap = { ...workspace.settings.keymap, ...settings.keymap };
    }
    workspace.settings = settings;
    persistWorkspace(workspace);
    return clone(workspace);
  }

  function exportWorkspaceJson(workspace) {
    return JSON.stringify(workspace, null, 2);
  }

  function importWorkspaceJson(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (error) {
      throw new Error(`Invalid workspace JSON: ${error.message}`);
    }
    const workspace = normalizeWorkspace(parsed);
    persistWorkspace(workspace);
    return clone(workspace);
  }

  function exportSlotText(slotData) {
    if (!slotData || typeof slotData !== 'object' || Array.isArray(slotData)) {
      throw new Error('Slot data must be an object.');
    }
    const text = (value) => value === undefined || value === null ? '' : String(value);
    return [
      `Title: ${text(slotData.title)}`,
      `Mode: ${text(slotData.mode)}`,
      `Angle unit: ${text(slotData.angleUnit)}`,
      '',
      'Program:',
      text(slotData.code),
      '',
      'Notes:',
      text(slotData.notes),
      '',
      'Teaching hints:',
      text(slotData.hints),
      ''
    ].join('\n');
  }

  return {
    loadWorkspace,
    saveSlot,
    undoSlot,
    saveSettings,
    exportWorkspaceJson,
    importWorkspaceJson,
    exportSlotText
  };
});
