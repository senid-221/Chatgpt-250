import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAiError,
  isTransientAiError,
  withAiRetry,
} from './ai-resilience';

test('retries transient provider failures and succeeds when the provider recovers', async () => {
  let attempts = 0;
  const result = await withAiRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw Object.assign(new Error('Service Unavailable'), { status: 503 });
      }
      return 'website generated';
    },
    { delaysMs: [0, 0], wait: async () => undefined }
  );

  assert.equal(result, 'website generated');
  assert.equal(attempts, 3);
});

test('does not retry non-transient client errors', async () => {
  let attempts = 0;
  await assert.rejects(
    withAiRetry(
      async () => {
        attempts += 1;
        throw Object.assign(new Error('Invalid API key'), { status: 401 });
      },
      { delaysMs: [0, 0], wait: async () => undefined }
    ),
    /Invalid API key/
  );
  assert.equal(attempts, 1);
});

test('recognizes nested Gemini UNAVAILABLE errors and formats a safe message', () => {
  const error = new Error(JSON.stringify({
    error: {
      code: '503',
      message: 'This model is currently experiencing high demand.',
      status: 'UNAVAILABLE',
    },
  }));

  assert.equal(isTransientAiError(error), true);
  assert.match(formatAiError(error), /temporarily busy \(503\)/);
  assert.match(formatAiError(error), /request is still saved in this chat/i);
});
