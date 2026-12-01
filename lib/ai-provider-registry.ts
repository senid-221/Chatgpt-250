export type CompatibleProviderId =
  | 'openrouter'
  | 'groq'
  | 'nvidia'
  | 'cerebras'
  | 'huggingface'
  | 'deepseek'
  | 'mistral'
  | 'together'
  | 'fireworks';

export interface CompatibleProviderConfig {
  id: CompatibleProviderId;
  name: string;
  apiKeyEnv: string;
  baseUrl: string;
  defaultModel: string;
  modelsUrl: string;
  freeTier: 'free' | 'limited-credit' | 'paid-or-trial';
  codingModel: string;
}

export const COMPATIBLE_PROVIDERS: CompatibleProviderConfig[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    apiKeyEnv: 'OPENROUTER_API_KEY',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openrouter/free',
    modelsUrl: 'https://openrouter.ai/api/v1/models',
    freeTier: 'free',
    codingModel: 'openrouter/free',
  },
  {
    id: 'groq',
    name: 'Groq',
    apiKeyEnv: 'GROQ_API_KEY',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b',
    modelsUrl: 'https://api.groq.com/openai/v1/models',
    freeTier: 'free',
    codingModel: 'openai/gpt-oss-120b',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    apiKeyEnv: 'NVIDIA_API_KEY',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'openai/gpt-oss-20b',
    modelsUrl: 'https://integrate.api.nvidia.com/v1/models',
    freeTier: 'free',
    codingModel: 'openai/gpt-oss-20b',
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    apiKeyEnv: 'CEREBRAS_API_KEY',
    baseUrl: 'https://api.cerebras.ai/v1',
    defaultModel: 'gpt-oss-120b',
    modelsUrl: 'https://api.cerebras.ai/v1/models',
    freeTier: 'limited-credit',
    codingModel: 'gpt-oss-120b',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face Inference Providers',
    apiKeyEnv: 'HUGGINGFACE_API_KEY',
    baseUrl: 'https://router.huggingface.co/v1',
    defaultModel: 'Qwen/Qwen3-Coder-Next',
    modelsUrl: 'https://router.huggingface.co/v1/models',
    freeTier: 'limited-credit',
    codingModel: 'Qwen/Qwen3-Coder-Next',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    baseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-chat',
    modelsUrl: 'https://api.deepseek.com/models',
    freeTier: 'paid-or-trial',
    codingModel: 'deepseek-chat',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    apiKeyEnv: 'MISTRAL_API_KEY',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'codestral-latest',
    modelsUrl: 'https://api.mistral.ai/v1/models',
    freeTier: 'paid-or-trial',
    codingModel: 'codestral-latest',
  },
  {
    id: 'together',
    name: 'Together AI',
    apiKeyEnv: 'TOGETHER_API_KEY',
    baseUrl: 'https://api.together.xyz/v1',
    defaultModel: 'Qwen/Qwen3-Coder-Next',
    modelsUrl: 'https://api.together.xyz/v1/models',
    freeTier: 'paid-or-trial',
    codingModel: 'Qwen/Qwen3-Coder-Next',
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    apiKeyEnv: 'FIREWORKS_API_KEY',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    defaultModel: 'accounts/fireworks/models/qwen3-coder-480b-a35b-instruct',
    modelsUrl: 'https://api.fireworks.ai/inference/v1/models',
    freeTier: 'paid-or-trial',
    codingModel: 'accounts/fireworks/models/qwen3-coder-480b-a35b-instruct',
  },
];

export function getCompatibleProviderConfig(id: CompatibleProviderId) {
  return COMPATIBLE_PROVIDERS.find((provider) => provider.id === id);
}

export function getCompatibleProviderKey(
  provider: CompatibleProviderConfig,
  env: NodeJS.ProcessEnv = process.env
): string {
  const value = (env[provider.apiKeyEnv] || '').trim();
  return value && !value.startsWith('YOUR_') ? value : '';
}

export function getConfiguredCompatibleProviders(
  env: NodeJS.ProcessEnv = process.env
): CompatibleProviderConfig[] {
  return COMPATIBLE_PROVIDERS.filter((provider) => Boolean(getCompatibleProviderKey(provider, env)));
}

export function getProviderModelOverride(
  provider: CompatibleProviderConfig,
  env: NodeJS.ProcessEnv = process.env
): string {
  const key = `${provider.id.toUpperCase()}_MODEL`;
  return (env[key] || '').trim() || provider.defaultModel;
}

export async function discoverCompatibleProviderModels(
  provider: CompatibleProviderConfig,
  env: NodeJS.ProcessEnv = process.env
): Promise<Array<{ id: string; name?: string }>> {
  const apiKey = getCompatibleProviderKey(provider, env);
  if (!apiKey) return [];

  try {
    const response = await fetch(provider.modelsUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as {
      data?: Array<{ id?: string; name?: string }>;
      models?: Array<{ id?: string; name?: string }>;
    };
    const items = payload.data ?? payload.models ?? [];
    return items
      .filter((item): item is { id: string; name?: string } => typeof item.id === 'string' && Boolean(item.id))
      .map((item) => ({ id: item.id, ...(item.name ? { name: item.name } : {}) }));
  } catch {
    return [];
  }
}
