import {
  Attachment,
  CanvasArtifact,
  ChatModelOption,
  Conversation,
  DateGroup,
  MessageNode,
  ModelId,
  SearchResult,
  SiblingInfo,
} from './types';

export const ROOT_PARENT_KEY = '__root__';

export const CHAT_MODELS: ChatModelOption[] = [
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    shortName: 'ChatGPT',
    tagline: 'Great for most tasks',
    description: 'Fast, multimodal flagship model for writing, coding, analysis, and web search.',
    supportsReasoning: true,
    supportsSearch: true,
    supportsVision: true,
  },
  {
    id: 'o3-mini',
    name: 'o3-mini',
    shortName: 'o3-mini',
    tagline: 'Uses advanced reasoning',
    description: 'Deliberate step-by-step thinking for STEM, math, debugging, and architecture.',
    supportsReasoning: true,
    supportsSearch: true,
    supportsVision: true,
    badge: 'Reasoning',
  },
  {
    id: 'gpt-4.5',
    name: 'GPT-4.5',
    shortName: 'GPT-4.5',
    tagline: 'Deep synthesis & writing',
    description: 'High-depth reasoning and nuanced editorial intelligence for complex research.',
    supportsReasoning: true,
    supportsSearch: true,
    supportsVision: true,
    badge: 'Research preview',
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o mini',
    shortName: '4o mini',
    tagline: 'Faster for everyday tasks',
    description: 'Lightweight, low-latency responses for quick lookups, drafts, and summaries.',
    supportsReasoning: false,
    supportsSearch: true,
    supportsVision: true,
  },
];

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyConversation(options?: {
  id?: string;
  title?: string;
  modelId?: ModelId;
  projectId?: string | null;
  gptId?: string | null;
  isTemporary?: boolean;
  now?: number;
}): Conversation {
  const now = options?.now ?? Date.now();
  return {
    id: options?.id ?? createId('conv'),
    title: options?.title ?? 'New chat',
    createdAt: now,
    updatedAt: now,
    pinned: false,
    archived: false,
    isTemporary: options?.isTemporary ?? false,
    modelId: options?.modelId ?? 'gpt-4o',
    projectId: options?.projectId ?? null,
    gptId: options?.gptId ?? null,
    rootNodeIds: [],
    nodes: {},
    selectedChildByParent: {},
    artifacts: {},
  };
}

/**
 * Walks the active branch from root to the deepest selected descendant.
 */
export function getActiveThread(conversation: Conversation): MessageNode[] {
  const thread: MessageNode[] = [];
  let currentId: string | undefined =
    conversation.selectedChildByParent[ROOT_PARENT_KEY] ?? conversation.rootNodeIds[0];

  const visited = new Set<string>();
  while (currentId && !visited.has(currentId)) {
    const node: MessageNode | undefined = conversation.nodes[currentId];
    if (!node) break;
    visited.add(currentId);
    thread.push(node);
    if (node.childrenIds.length === 0) break;
    const selectedChild: string | undefined = conversation.selectedChildByParent[node.id];
    currentId =
      selectedChild && node.childrenIds.includes(selectedChild)
        ? selectedChild
        : node.childrenIds[node.childrenIds.length - 1];
  }

  return thread;
}

/**
 * Returns 1-based sibling index and total count for branch navigation (< 1 / 2 >).
 */
export function getSiblingInfo(conversation: Conversation, nodeId: string): SiblingInfo {
  const node = conversation.nodes[nodeId];
  if (!node) {
    return { index: 1, total: 1, siblingIds: [] };
  }
  const siblingIds =
    node.parentId === null
      ? conversation.rootNodeIds
      : conversation.nodes[node.parentId]?.childrenIds ?? [nodeId];
  const idx = siblingIds.indexOf(nodeId);
  return {
    index: idx >= 0 ? idx + 1 : 1,
    total: Math.max(1, siblingIds.length),
    siblingIds,
  };
}

/**
 * Switches the active sibling branch at `nodeId` to the previous or next sibling.
 */
export function switchBranch(
  conversation: Conversation,
  nodeId: string,
  direction: 'prev' | 'next'
): Conversation {
  const node = conversation.nodes[nodeId];
  if (!node) return conversation;

  const parentKey = node.parentId === null ? ROOT_PARENT_KEY : node.parentId;
  const siblingIds =
    node.parentId === null
      ? conversation.rootNodeIds
      : conversation.nodes[node.parentId]?.childrenIds ?? [];

  if (siblingIds.length <= 1) return conversation;

  const currentIdx = siblingIds.indexOf(nodeId);
  if (currentIdx === -1) return conversation;

  const nextIdx =
    direction === 'prev'
      ? Math.max(0, currentIdx - 1)
      : Math.min(siblingIds.length - 1, currentIdx + 1);

  if (nextIdx === currentIdx) return conversation;

  return {
    ...conversation,
    selectedChildByParent: {
      ...conversation.selectedChildByParent,
      [parentKey]: siblingIds[nextIdx],
    },
  };
}

/**
 * Appends a message as a child of `parentId` (or at root if `parentId === null`) and selects it.
 */
export function appendMessageNode(
  conversation: Conversation,
  parentId: string | null,
  nodeInput: Omit<MessageNode, 'parentId' | 'childrenIds'>
): Conversation {
  const newNode: MessageNode = {
    ...nodeInput,
    parentId,
    childrenIds: [],
  };

  const nextNodes: Record<string, MessageNode> = {
    ...conversation.nodes,
    [newNode.id]: newNode,
  };

  let nextRootIds = conversation.rootNodeIds;
  const parentKey = parentId === null ? ROOT_PARENT_KEY : parentId;

  if (parentId === null) {
    nextRootIds = [...conversation.rootNodeIds, newNode.id];
  } else if (nextNodes[parentId]) {
    nextNodes[parentId] = {
      ...nextNodes[parentId],
      childrenIds: [...nextNodes[parentId].childrenIds, newNode.id],
    };
  }

  return {
    ...conversation,
    updatedAt: nodeInput.createdAt,
    rootNodeIds: nextRootIds,
    nodes: nextNodes,
    selectedChildByParent: {
      ...conversation.selectedChildByParent,
      [parentKey]: newNode.id,
    },
  };
}

/**
 * Creates a sibling branch when editing a user message.
 */
export function createEditedUserBranch(
  conversation: Conversation,
  targetNodeId: string,
  newContent: string,
  attachments?: Attachment[],
  now = Date.now()
): { conversation: Conversation; newNodeId: string } {
  const target = conversation.nodes[targetNodeId];
  if (!target) {
    return { conversation, newNodeId: targetNodeId };
  }

  const newNodeId = createId('msg');
  const updated = appendMessageNode(conversation, target.parentId, {
    id: newNodeId,
    role: 'user',
    content: newContent,
    attachments: attachments ?? target.attachments,
    createdAt: now,
  });

  return { conversation: updated, newNodeId };
}

/**
 * Updates fields on an existing node immutably (used during streaming and feedback).
 */
export function updateMessageNode(
  conversation: Conversation,
  nodeId: string,
  updater: (node: MessageNode) => MessageNode
): Conversation {
  const existing = conversation.nodes[nodeId];
  if (!existing) return conversation;
  return {
    ...conversation,
    updatedAt: Date.now(),
    nodes: {
      ...conversation.nodes,
      [nodeId]: updater(existing),
    },
  };
}

/**
 * Derives a concise ChatGPT-style conversation title from the first user prompt.
 */
export function deriveChatTitle(prompt: string): string {
  const cleaned = prompt
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'New chat';
  const words = cleaned.split(' ');
  const slice = words.slice(0, 7).join(' ');
  if (slice.length > 44) {
    return slice.slice(0, 41).trimEnd() + '...';
  }
  return words.length > 7 ? `${slice}...` : slice;
}

/**
 * Groups non-archived, non-temporary conversations into ChatGPT's chronological sidebar buckets.
 */
export function groupConversationsByDate(
  conversations: Conversation[],
  nowTs = Date.now()
): DateGroup[] {
  const visible = conversations
    .filter((c) => !c.archived && !c.isTemporary)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const pinned = visible.filter((c) => c.pinned);
  const unpinned = visible.filter((c) => !c.pinned);

  const startOfToday = new Date(nowTs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const sevenDaysStart = todayStart - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysStart = todayStart - 30 * 24 * 60 * 60 * 1000;

  const buckets: Record<string, Conversation[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    'Previous 30 Days': [],
    Older: [],
  };

  for (const conv of unpinned) {
    if (conv.updatedAt >= todayStart) {
      buckets.Today.push(conv);
    } else if (conv.updatedAt >= yesterdayStart) {
      buckets.Yesterday.push(conv);
    } else if (conv.updatedAt >= sevenDaysStart) {
      buckets['Previous 7 Days'].push(conv);
    } else if (conv.updatedAt >= thirtyDaysStart) {
      buckets['Previous 30 Days'].push(conv);
    } else {
      buckets.Older.push(conv);
    }
  }

  const groups: DateGroup[] = [];
  if (pinned.length > 0) {
    groups.push({ label: 'Pinned', items: pinned });
  }
  for (const label of ['Today', 'Yesterday', 'Previous 7 Days', 'Previous 30 Days', 'Older']) {
    if (buckets[label].length > 0) {
      groups.push({ label, items: buckets[label] });
    }
  }
  return groups;
}

/**
 * Searches conversations by title and message contents, returning contextual snippets.
 */
export function searchConversations(conversations: Conversation[], query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  const nonTemp = conversations
    .filter((c) => !c.isTemporary)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  if (!q) {
    return nonTemp.map((c) => {
      const thread = getActiveThread(c);
      const lastMsg = thread[thread.length - 1];
      return {
        conversationId: c.id,
        title: c.title,
        snippet: lastMsg ? lastMsg.content.slice(0, 120).replace(/\s+/g, ' ') : 'Empty conversation',
        updatedAt: c.updatedAt,
        matchInTitle: false,
      };
    });
  }

  const results: SearchResult[] = [];
  for (const conv of nonTemp) {
    const titleMatch = conv.title.toLowerCase().includes(q);
    let matchedSnippet = '';

    const nodes = Object.values(conv.nodes);
    for (const node of nodes) {
      const idx = node.content.toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 36);
        const end = Math.min(node.content.length, idx + q.length + 72);
        const prefix = start > 0 ? '...' : '';
        const suffix = end < node.content.length ? '...' : '';
        matchedSnippet = prefix + node.content.slice(start, end).replace(/\s+/g, ' ') + suffix;
        break;
      }
    }

    if (titleMatch || matchedSnippet) {
      if (!matchedSnippet) {
        const thread = getActiveThread(conv);
        matchedSnippet = thread[0]?.content.slice(0, 110).replace(/\s+/g, ' ') || conv.title;
      }
      results.push({
        conversationId: conv.id,
        title: conv.title,
        snippet: matchedSnippet,
        updatedAt: conv.updatedAt,
        matchInTitle: titleMatch,
      });
    }
  }

  return results;
}

export interface ExtractedCanvasResult {
  cleanText: string;
  artifact: {
    title: string;
    language: string;
    content: string;
    isComplete: boolean;
  } | null;
}

/**
 * Extracts `<canvas_artifact title="..." language="...">...</canvas_artifact>` from streaming or finished text.
 */
export function extractCanvasArtifact(rawText: string): ExtractedCanvasResult {
  const openTagMatch = rawText.match(/<canvas_artifact\s+([^>]*)>/i);
  if (!openTagMatch || openTagMatch.index === undefined) {
    return { cleanText: rawText, artifact: null };
  }

  const attrs = openTagMatch[1];
  const titleMatch = attrs.match(/title="([^"]*)"/i);
  const langMatch = attrs.match(/language="([^"]*)"/i);
  const title = titleMatch?.[1] || 'Untitled document';
  const language = langMatch?.[1] || 'markdown';

  const contentStart = openTagMatch.index + openTagMatch[0].length;
  const closeIdx = rawText.indexOf('</canvas_artifact>', contentStart);

  if (closeIdx === -1) {
    // Still streaming the artifact body
    const content = rawText.slice(contentStart).replace(/^\n/, '');
    const before = rawText.slice(0, openTagMatch.index).trimEnd();
    return {
      cleanText: before,
      artifact: {
        title,
        language,
        content,
        isComplete: false,
      },
    };
  }

  const content = rawText.slice(contentStart, closeIdx).replace(/^\n/, '').replace(/\n$/, '');
  const before = rawText.slice(0, openTagMatch.index).trimEnd();
  const after = rawText.slice(closeIdx + '</canvas_artifact>'.length).trimStart();
  const combined = [before, after].filter(Boolean).join('\n\n');

  return {
    cleanText: combined,
    artifact: {
      title,
      language,
      content,
      isComplete: true,
    },
  };
}

/**
 * Updates or creates a CanvasArtifact inside a conversation and pushes a version if content changed.
 */
export function upsertCanvasArtifact(
  conversation: Conversation,
  artifactId: string,
  data: { title: string; language: string; content: string },
  pushVersion = false
): Conversation {
  const existing = conversation.artifacts[artifactId];
  const now = Date.now();

  if (!existing) {
    const created: CanvasArtifact = {
      id: artifactId,
      title: data.title,
      language: data.language,
      content: data.content,
      versions: [data.content],
      versionIndex: 0,
      updatedAt: now,
    };
    return {
      ...conversation,
      artifacts: {
        ...conversation.artifacts,
        [artifactId]: created,
      },
    };
  }

  let nextVersions = existing.versions;
  let nextIndex = existing.versionIndex;

  if (pushVersion && existing.versions[existing.versionIndex] !== data.content) {
    nextVersions = [...existing.versions.slice(0, existing.versionIndex + 1), data.content];
    nextIndex = nextVersions.length - 1;
  } else if (!pushVersion) {
    nextVersions = [...existing.versions];
    nextVersions[nextIndex] = data.content;
  }

  return {
    ...conversation,
    artifacts: {
      ...conversation.artifacts,
      [artifactId]: {
        ...existing,
        title: data.title,
        language: data.language,
        content: data.content,
        versions: nextVersions,
        versionIndex: nextIndex,
        updatedAt: now,
      },
    },
  };
}

/**
 * Exports the active thread of a conversation to clean Markdown.
 */
export function exportConversationMarkdown(conversation: Conversation): string {
  const thread = getActiveThread(conversation);
  const lines: string[] = [`# ${conversation.title}`, ''];
  for (const msg of thread) {
    const speaker = msg.role === 'user' ? 'User' : 'ChatGPT';
    lines.push(`## ${speaker}`);
    lines.push('');
    lines.push(msg.content);
    if (msg.sources && msg.sources.length > 0) {
      lines.push('');
      lines.push('**Sources:**');
      for (const s of msg.sources) {
        lines.push(`- [${s.title}](${s.url})`);
      }
    }
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

export function formatRelativeTime(timestamp: number, nowTs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowTs - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
