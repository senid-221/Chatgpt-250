import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPATIBLE_PROVIDERS,
  getCompatibleProviderKey,
  getProviderModelOverride,
} from './ai-provider-registry';

test('registers the free coding API providers requested for Hoziana', () => {
  const ids = COMPATIBLE_PROVIDERS.map((provider) => provider.id);
  assert.ok(ids.includes('openrouter'));
  assert.ok(ids.includes('groq'));
  assert.ok(ids.includes('nvidia'));
});

test('marks limited-credit and paid providers separately from free plans', () => {
  const openrouter = COMPATIBLE_PROVIDERS.find((provider) => provider.id === 'openrouter');
  const groq = COMPATIBLE_PROVIDERS.find((provider) => provider.id === 'groq');
  const nvidia = COMPATIBLE_PROVIDERS.find((provider) => provider.id === 'nvidia');
  const cerebras = COMPATIBLE_PROVIDERS.find((provider) => provider.id === 'cerebras');
  assert.equal(openrouter?.freeTier, 'free');
  assert.equal(groq?.freeTier, 'free');
  assert.equal(nvidia?.freeTier, 'free');
  assert.equal(cerebras?.freeTier, 'limited-credit');
});

test('reads API keys from server environment and ignores placeholders', () => {
  const groq = COMPATIBLE_PROVIDERS.find((provider) => provider.id === 'groq')!;
  assert.equal(getCompatibleProviderKey(groq, { GROQ_API_KEY: 'YOUR_GROQ_KEY' } as unknown as NodeJS.ProcessEnv), '');
  assert.equal(getCompatibleProviderKey(groq, { GROQ_API_KEY: 'secret-key' } as unknown as NodeJS.ProcessEnv), 'secret-key');
});

test('supports per-provider model overrides', () => {
  const nvidia = COMPATIBLE_PROVIDERS.find((provider) => provider.id === 'nvidia')!;
  assert.equal(
    getProviderModelOverride(nvidia, { NVIDIA_MODEL: 'qwen/qwen3-coder' } as unknown as NodeJS.ProcessEnv),
    'qwen/qwen3-coder'
  );
});
