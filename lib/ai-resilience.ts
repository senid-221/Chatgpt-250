const RETRYABLE_STATUSES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);
const RETRY_DELAYS_MS = [2000, 5000, 10000];

function parseNestedError(value: unknown): unknown {
  let current = value;
  for (let depth = 0; depth < 4; depth += 1) {
    if (typeof current !== 'string') return current;
    try {
      current = JSON.parse(current);
    } catch {
      return current;
    }
  }
  return current;
}

function errorDetails(error: unknown): { status?: number; message: string; code?: string } {
  const root = error && typeof error === 'object' ? (error as Record<string, unknown>) : {};
  const messageValue = root.message ?? error;
  const parsed = parseNestedError(messageValue);
  const nested =
    parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  const nestedError =
    nested.error && typeof nested.error === 'object'
      ? (nested.error as Record<string, unknown>)
      : {};
  const rawStatus = root.status ?? root.statusCode ?? root.code ?? nested.status ?? nested.code ?? nestedError.status ?? nestedError.code;
  const numericStatus = Number(rawStatus);
  const status = Number.isFinite(numericStatus) && numericStatus >= 100 && numericStatus <= 599
    ? numericStatus
    : undefined;
  const code = typeof rawStatus === 'string' ? rawStatus : undefined;
  const message =
    (typeof nestedError.message === 'string' && nestedError.message) ||
    (typeof nested.message === 'string' && nested.message) ||
    (typeof parsed === 'string' && parsed) ||
    (error instanceof Error ? error.message : 'The AI provider could not complete the request.');
  return { status, message, code };
}

export function isRetryableHttpStatus(status: number): boolean {
  return RETRYABLE_STATUSES.has(status);
}

export function isTransientAiError(error: unknown): boolean {
  const details = errorDetails(error);
  if (details.status && isRetryableHttpStatus(details.status)) return true;
  if (details.code === 'UNAVAILABLE' || details.code === 'RESOURCE_EXHAUSTED') return true;
  return /high demand|temporarily unavailable|resource exhausted|overloaded|\b503\b|\b429\b|ECONNRESET|ETIMEDOUT|fetch failed|socket hang up/i.test(details.message);
}

export function formatAiError(error: unknown): string {
  const details = errorDetails(error);
  if (details.status === 503 || details.code === 'UNAVAILABLE') {
    return 'Hoziana AI is temporarily busy (503). Your request is still saved in this chat. Please try again in a moment.';
  }
  if (details.status === 429 || details.code === 'RESOURCE_EXHAUSTED') {
    return 'The AI service has reached its temporary rate limit. Your request is still saved in this chat. Please try again shortly.';
  }
  if (details.status && details.status >= 500) {
    return 'The AI provider is temporarily unavailable. Your request is still saved in this chat. Please try again shortly.';
  }
  return details.message.slice(0, 600);
}

export async function withAiRetry<T>(
  operation: () => Promise<T>,
  options: {
    delaysMs?: number[];
    wait?: (ms: number) => Promise<void>;
    onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  } = {}
): Promise<T> {
  const delays = options.delaysMs ?? RETRY_DELAYS_MS;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isTransientAiError(error) || attempt >= delays.length) {
        throw error;
      }
      const delayMs = delays[attempt];
      options.onRetry?.(attempt + 1, delayMs, error);
      await wait(delayMs);
    }
  }
}
