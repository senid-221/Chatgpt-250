import { DeveloperPaymentInfo, ModelId } from './types';

export const TASK_HISTORY_STORAGE_KEY = 'chatgpt_clone_task_history_v1';
export const MAX_RECENT_TASKS = 50;

export interface TaskHistoryEntry {
  id: string;
  conversationId: string;
  conversationTitle: string;
  userNodeId: string;
  assistantNodeId: string;
  prompt: string;
  responsePreview: string;
  modelId: ModelId;
  isTemporary: boolean;
  developerPayment: DeveloperPaymentInfo;
  createdAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const VALID_MODELS = new Set<ModelId>(['gpt-4o', 'o3-mini', 'gpt-4.5', 'gpt-4o-mini']);

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function isSafeWhatsAppUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'wa.me' || parsed.hostname === 'api.whatsapp.com')
    );
  } catch {
    return false;
  }
}

export function sanitizeTaskHistoryEntry(raw: unknown): TaskHistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const conversationId =
    typeof obj.conversationId === 'string' ? obj.conversationId.trim() : '';
  const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim() : '';
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : 0;

  if (!id || !conversationId || !prompt || !createdAt) {
    return null;
  }

  const rawPayment = obj.developerPayment;
  if (!rawPayment || typeof rawPayment !== 'object') return null;
  const pay = rawPayment as Record<string, unknown>;
  const whatsappUrl = typeof pay.whatsappUrl === 'string' ? pay.whatsappUrl.trim() : '';
  if (!isSafeWhatsAppUrl(whatsappUrl)) {
    return null;
  }

  const developerName =
    typeof pay.developerName === 'string' && pay.developerName.trim()
      ? pay.developerName.trim()
      : 'AI Developer';
  const title =
    typeof pay.title === 'string' && pay.title.trim()
      ? pay.title.trim()
      : `Pay ${developerName}`;
  const description = typeof pay.description === 'string' ? pay.description : '';
  const buttonLabel =
    typeof pay.buttonLabel === 'string' && pay.buttonLabel.trim()
      ? pay.buttonLabel.trim()
      : 'Pay via WhatsApp';
  const taskSummary = typeof pay.taskSummary === 'string' ? pay.taskSummary : prompt.slice(0, 120);

  const rawModel = typeof obj.modelId === 'string' ? (obj.modelId as ModelId) : 'gpt-4o';
  const modelId: ModelId = VALID_MODELS.has(rawModel) ? rawModel : 'gpt-4o';

  const status =
    pay.status === 'paid' ||
    pay.status === 'payment_required' ||
    pay.status === 'subscription_required'
      ? pay.status
      : undefined;
  const paidLabel =
    typeof pay.paidLabel === 'string' && pay.paidLabel.trim()
      ? pay.paidLabel.trim()
      : undefined;
  const priceLabel =
    typeof pay.priceLabel === 'string' && pay.priceLabel.trim()
      ? pay.priceLabel.trim()
      : undefined;

  return {
    id,
    conversationId,
    conversationTitle:
      typeof obj.conversationTitle === 'string' && obj.conversationTitle.trim()
        ? obj.conversationTitle.trim()
        : prompt.slice(0, 48),
    userNodeId: typeof obj.userNodeId === 'string' ? obj.userNodeId : '',
    assistantNodeId: typeof obj.assistantNodeId === 'string' ? obj.assistantNodeId : '',
    prompt: prompt.slice(0, 1000),
    responsePreview:
      typeof obj.responsePreview === 'string' ? obj.responsePreview.trim().slice(0, 400) : '',
    modelId,
    isTemporary: Boolean(obj.isTemporary),
    developerPayment: {
      required: true,
      ...(status ? { status } : {}),
      developerName,
      title,
      description,
      ...(priceLabel ? { priceLabel } : {}),
      buttonLabel,
      ...(paidLabel ? { paidLabel } : {}),
      whatsappUrl,
      taskSummary,
    },
    createdAt,
  };
}

export function loadTaskHistory(storage?: StorageLike): TaskHistoryEntry[] {
  const store = resolveStorage(storage);
  if (!store) return [];

  try {
    const raw = store.getItem(TASK_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(sanitizeTaskHistoryEntry)
      .filter((entry): entry is TaskHistoryEntry => entry !== null)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_RECENT_TASKS);
  } catch {
    return [];
  }
}

export function saveTaskHistory(
  entries: TaskHistoryEntry[],
  storage?: StorageLike
): TaskHistoryEntry[] {
  const normalized = entries
    .map(sanitizeTaskHistoryEntry)
    .filter((entry): entry is TaskHistoryEntry => entry !== null)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_RECENT_TASKS);

  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(TASK_HISTORY_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  return normalized;
}

export function recordTaskHistoryEntry(
  entry: TaskHistoryEntry,
  storage?: StorageLike
): TaskHistoryEntry[] {
  const sanitized = sanitizeTaskHistoryEntry(entry);
  const existing = loadTaskHistory(storage);
  if (!sanitized) return existing;

  const filtered = existing.filter(
    (item) =>
      item.id !== sanitized.id &&
      !(
        sanitized.assistantNodeId &&
        item.conversationId === sanitized.conversationId &&
        item.assistantNodeId === sanitized.assistantNodeId
      )
  );

  return saveTaskHistory([sanitized, ...filtered], storage);
}

export function removeTaskHistoryEntry(id: string, storage?: StorageLike): TaskHistoryEntry[] {
  const existing = loadTaskHistory(storage);
  const next = existing.filter((item) => item.id !== id);
  return saveTaskHistory(next, storage);
}

export function clearTaskHistory(storage?: StorageLike): TaskHistoryEntry[] {
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.removeItem(TASK_HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}

export function filterTaskHistory(
  entries: TaskHistoryEntry[],
  query: string
): TaskHistoryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  return entries.filter(
    (entry) =>
      entry.prompt.toLowerCase().includes(q) ||
      entry.responsePreview.toLowerCase().includes(q) ||
      entry.conversationTitle.toLowerCase().includes(q) ||
      entry.developerPayment.developerName.toLowerCase().includes(q)
  );
}
