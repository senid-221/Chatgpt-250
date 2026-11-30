import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearTaskHistory,
  filterTaskHistory,
  loadTaskHistory,
  MAX_RECENT_TASKS,
  recordTaskHistoryEntry,
  removeTaskHistoryEntry,
  StorageLike,
  TASK_HISTORY_STORAGE_KEY,
  TaskHistoryEntry,
} from './task-history-storage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeSampleEntry(overrides: Partial<TaskHistoryEntry> = {}): TaskHistoryEntry {
  return {
    id: 'task_1',
    conversationId: 'conv_1',
    conversationTitle: 'RRA Tax Help',
    userNodeId: 'msg_u1',
    assistantNodeId: 'msg_a1',
    prompt: 'Mfasha gukora declaration ya zero kuri RRA',
    responsePreview: 'Kugira ngo ukore declaration ya zero kuri RRA...',
    modelId: 'gpt-4o',
    isTemporary: false,
    developerPayment: {
      required: true,
      developerName: 'AI Developer',
      title: 'Ishyura AI Developer',
      description: 'Kanda kuri buto ya WhatsApp.',
      buttonLabel: 'Ishyura kuri WhatsApp',
      whatsappUrl: 'https://wa.me/250780000000?text=Hello',
      taskSummary: 'Mfasha gukora declaration ya zero kuri RRA',
    },
    createdAt: 1700000000000,
    ...overrides,
  };
}

test('recordTaskHistoryEntry persists tasks and associated WhatsApp payment links to localStorage', () => {
  const store = createMemoryStorage();
  const entry = makeSampleEntry();

  const saved = recordTaskHistoryEntry(entry, store);
  assert.equal(saved.length, 1);

  const loaded = loadTaskHistory(store);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].prompt, entry.prompt);
  assert.equal(loaded[0].developerPayment.whatsappUrl, entry.developerPayment.whatsappUrl);
});

test('loadTaskHistory rejects entries with unsafe non-WhatsApp URLs or malformed JSON', () => {
  const store = createMemoryStorage();
  const safe = makeSampleEntry({ id: 'task_safe' });
  const unsafe = makeSampleEntry({
    id: 'task_evil',
    developerPayment: {
      ...safe.developerPayment,
      whatsappUrl: 'javascript:alert(1)',
    },
  });

  store.setItem(TASK_HISTORY_STORAGE_KEY, JSON.stringify([safe, unsafe]));
  const loaded = loadTaskHistory(store);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, 'task_safe');

  store.setItem(TASK_HISTORY_STORAGE_KEY, '{corrupted-json');
  assert.deepEqual(loadTaskHistory(store), []);
});

test('recordTaskHistoryEntry caps recent history at MAX_RECENT_TASKS and keeps newest first', () => {
  const store = createMemoryStorage();
  for (let i = 0; i < MAX_RECENT_TASKS + 5; i++) {
    recordTaskHistoryEntry(
      makeSampleEntry({
        id: `task_${i}`,
        assistantNodeId: `msg_${i}`,
        createdAt: 1700000000000 + i,
      }),
      store
    );
  }

  const loaded = loadTaskHistory(store);
  assert.equal(loaded.length, MAX_RECENT_TASKS);
  assert.equal(loaded[0].id, `task_${MAX_RECENT_TASKS + 4}`);
});

test('removeTaskHistoryEntry, filterTaskHistory, and clearTaskHistory work as expected', () => {
  const store = createMemoryStorage();
  recordTaskHistoryEntry(
    makeSampleEntry({ id: 't1', assistantNodeId: 'a1', prompt: 'Write Python script' }),
    store
  );
  recordTaskHistoryEntry(
    makeSampleEntry({
      id: 't2',
      assistantNodeId: 'a2',
      prompt: 'Split PDF pages in Chrome',
      createdAt: 1700000001000,
    }),
    store
  );

  const filtered = filterTaskHistory(loadTaskHistory(store), 'python');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 't1');

  const afterRemove = removeTaskHistoryEntry('t1', store);
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].id, 't2');

  const afterClear = clearTaskHistory(store);
  assert.equal(afterClear.length, 0);
  assert.equal(loadTaskHistory(store).length, 0);
});
