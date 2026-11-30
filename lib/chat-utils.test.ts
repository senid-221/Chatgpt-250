import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendMessageNode,
  createEditedUserBranch,
  createEmptyConversation,
  deriveChatTitle,
  exportConversationMarkdown,
  extractCanvasArtifact,
  getActiveThread,
  getSiblingInfo,
  groupConversationsByDate,
  searchConversations,
  switchBranch,
  upsertCanvasArtifact,
} from './chat-utils';

test('branching and sibling navigation work cleanly for edits and regenerations', () => {
  let conv = createEmptyConversation({ id: 'c1', now: 1000 });
  conv = appendMessageNode(conv, null, {
    id: 'u1',
    role: 'user',
    content: 'First question',
    createdAt: 1001,
  });
  conv = appendMessageNode(conv, 'u1', {
    id: 'a1',
    role: 'assistant',
    content: 'First answer',
    createdAt: 1002,
  });
  // Regenerate -> second assistant sibling on u1
  conv = appendMessageNode(conv, 'u1', {
    id: 'a2',
    role: 'assistant',
    content: 'Second answer',
    createdAt: 1003,
  });

  let thread = getActiveThread(conv);
  assert.equal(thread.length, 2);
  assert.equal(thread[1].id, 'a2');

  const siblingInfo = getSiblingInfo(conv, 'a2');
  assert.equal(siblingInfo.index, 2);
  assert.equal(siblingInfo.total, 2);

  // Switch back to previous sibling a1
  conv = switchBranch(conv, 'a2', 'prev');
  thread = getActiveThread(conv);
  assert.equal(thread[1].id, 'a1');
  assert.equal(getSiblingInfo(conv, 'a1').index, 1);

  // Edit user message u1 -> creates root sibling u2
  const edited = createEditedUserBranch(conv, 'u1', 'Edited question', undefined, 1004);
  conv = edited.conversation;
  thread = getActiveThread(conv);
  assert.equal(thread.length, 1);
  assert.equal(thread[0].content, 'Edited question');
  assert.equal(getSiblingInfo(conv, thread[0].id).total, 2);
  assert.equal(getSiblingInfo(conv, thread[0].id).index, 2);

  // Switch back to u1 and confirm a1 subtree is preserved
  conv = switchBranch(conv, thread[0].id, 'prev');
  thread = getActiveThread(conv);
  assert.equal(thread.length, 2);
  assert.equal(thread[0].id, 'u1');
  assert.equal(thread[1].id, 'a1');
});

test('groupConversationsByDate places pinned, today, yesterday, 7-day, and excludes archived/temp', () => {
  const now = new Date('2026-11-29T15:00:00Z').getTime();
  const day = 24 * 60 * 60 * 1000;

  const pinned = {
    ...createEmptyConversation({ id: 'p1', title: 'Pinned chat', now: now - 10 * day }),
    pinned: true,
  };
  const today = createEmptyConversation({ id: 't1', title: 'Today chat', now: now - 1000 * 60 * 30 });
  const yesterday = createEmptyConversation({ id: 'y1', title: 'Yesterday chat', now: now - day });
  const week = createEmptyConversation({ id: 'w1', title: 'Week chat', now: now - 4 * day });
  const archived = {
    ...createEmptyConversation({ id: 'ar1', title: 'Archived chat', now }),
    archived: true,
  };
  const temp = createEmptyConversation({ id: 'tmp1', title: 'Temp chat', now, isTemporary: true });

  const groups = groupConversationsByDate([pinned, today, yesterday, week, archived, temp], now);
  assert.deepEqual(
    groups.map((g) => g.label),
    ['Pinned', 'Today', 'Yesterday', 'Previous 7 Days']
  );
  assert.equal(groups[0].items[0].id, 'p1');
  assert.equal(groups[1].items[0].id, 't1');
});

test('searchConversations matches both titles and message contents', () => {
  let c1 = createEmptyConversation({ id: 'c1', title: 'Docker compose setup', now: 2000 });
  c1 = appendMessageNode(c1, null, {
    id: 'm1',
    role: 'user',
    content: 'How do I configure postgres healthcheck?',
    createdAt: 2001,
  });
  let c2 = createEmptyConversation({ id: 'c2', title: 'Grocery list', now: 1000 });
  c2 = appendMessageNode(c2, null, {
    id: 'm2',
    role: 'user',
    content: 'Bananas and oats',
    createdAt: 1001,
  });

  const hits = searchConversations([c1, c2], 'healthcheck');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].conversationId, 'c1');
  assert.ok(hits[0].snippet.includes('healthcheck'));
});

test('extractCanvasArtifact parses both streaming and completed canvas tags', () => {
  const streaming = 'Here is your file:\n<canvas_artifact title="App.tsx" language="tsx">\nexport const x = 1;';
  const partial = extractCanvasArtifact(streaming);
  assert.equal(partial.cleanText, 'Here is your file:');
  assert.equal(partial.artifact?.title, 'App.tsx');
  assert.equal(partial.artifact?.language, 'tsx');
  assert.equal(partial.artifact?.content, 'export const x = 1;');
  assert.equal(partial.artifact?.isComplete, false);

  const complete = `${streaming}\n</canvas_artifact>\nLet me know if you want edits.`;
  const parsed = extractCanvasArtifact(complete);
  assert.equal(parsed.cleanText, 'Here is your file:\n\nLet me know if you want edits.');
  assert.equal(parsed.artifact?.isComplete, true);
  assert.equal(parsed.artifact?.content, 'export const x = 1;');
});

test('upsertCanvasArtifact tracks version history and exportConversationMarkdown formats thread', () => {
  let conv = createEmptyConversation({ id: 'c1', title: 'Demo Chat', now: 1000 });
  conv = appendMessageNode(conv, null, {
    id: 'u1',
    role: 'user',
    content: 'Write a hello world',
    createdAt: 1001,
  });
  conv = appendMessageNode(conv, 'u1', {
    id: 'a1',
    role: 'assistant',
    content: 'Hello world!',
    sources: [{ title: 'MDN', url: 'https://developer.mozilla.org', domain: 'developer.mozilla.org' }],
    createdAt: 1002,
  });

  conv = upsertCanvasArtifact(conv, 'art_1', { title: 'Hello.md', language: 'markdown', content: 'v1' }, true);
  conv = upsertCanvasArtifact(conv, 'art_1', { title: 'Hello.md', language: 'markdown', content: 'v2' }, true);
  assert.equal(conv.artifacts.art_1.versions.length, 2);
  assert.equal(conv.artifacts.art_1.versionIndex, 1);

  const md = exportConversationMarkdown(conv);
  assert.ok(md.includes('# Demo Chat'));
  assert.ok(md.includes('## User'));
  assert.ok(md.includes('## ChatGPT'));
  assert.ok(md.includes('[MDN](https://developer.mozilla.org)'));
});

test('deriveChatTitle truncates gracefully', () => {
  assert.equal(deriveChatTitle('   '), 'New chat');
  assert.equal(deriveChatTitle('Explain quantum entanglement simply'), 'Explain quantum entanglement simply');
  const long = deriveChatTitle('One two three four five six seven eight nine ten');
  assert.ok(long.endsWith('...'));
});
