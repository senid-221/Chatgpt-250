import { NextResponse } from 'next/server';
import {
  COMPATIBLE_PROVIDERS,
  discoverCompatibleProviderModels,
  getCompatibleProviderKey,
  getProviderModelOverride,
} from '@/lib/ai-provider-registry';
import {
  getAlibabaApiKey,
  getAlibabaEndpoint,
  getOpenAIApiKey,
  getProviderAvailability,
} from '@/lib/external-ai-tools';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function fetchModelList(url: string, apiKey: string) {
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as {
      data?: Array<{ id?: string; name?: string; supportedGenerationMethods?: string[] }>;
      models?: Array<{ id?: string; name?: string; supportedGenerationMethods?: string[] }>;
    };
    const entries = payload.data ?? payload.models ?? [];
    return entries
      .filter((item) => typeof item.id === 'string' && Boolean(item.id))
      .filter((item) => !item.supportedGenerationMethods || item.supportedGenerationMethods.includes('generateContent'))
      .map((item) => ({ id: item.id as string, ...(item.name ? { name: item.name } : {}) }));
  } catch {
    return [];
  }
}

export async function GET() {
  const availability = getProviderAvailability();
  const [compatibleProviders, openAiModels, alibabaModels, geminiModels] = await Promise.all([
    Promise.all(
      COMPATIBLE_PROVIDERS.map(async (provider) => {
        const configured = Boolean(getCompatibleProviderKey(provider));
        const models = configured ? await discoverCompatibleProviderModels(provider) : [];
        return {
          id: provider.id,
          name: provider.name,
          configured,
          freeTier: provider.freeTier,
          defaultModel: getProviderModelOverride(provider),
          codingModel: provider.codingModel,
          models,
          modelDiscovery: configured && models.length > 0 ? 'live' : configured ? 'unavailable' : 'not_configured',
        };
      })
    ),
    getOpenAIApiKey()
      ? fetchModelList('https://api.openai.com/v1/models', getOpenAIApiKey())
      : Promise.resolve([]),
    getAlibabaApiKey()
      ? fetchModelList(getAlibabaEndpoint(availability.alibabaRegion).replace('/chat/completions', '/models'), getAlibabaApiKey())
      : Promise.resolve([]),
    availability.geminiConfigured
      ? (async () => {
          try {
            const key = (process.env.GEMINI_API_KEY || '').trim();
            const response = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
              { signal: AbortSignal.timeout(8000), cache: 'no-store' }
            );
            if (!response.ok) return [];
            const payload = (await response.json()) as {
              models?: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }>;
            };
            return (payload.models || [])
              .filter((model) => model.name && model.supportedGenerationMethods?.includes('generateContent'))
              .map((model) => ({
                id: (model.name || '').replace(/^models\//, ''),
                ...(model.displayName ? { name: model.displayName } : {}),
              }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([]),
  ]);

  const legacyProviders = [
    {
      id: 'gemini',
      name: 'Google Gemini',
      configured: availability.geminiConfigured,
      freeTier: 'free',
      defaultModel: 'gemini-3.1-flash-lite',
      codingModel: 'gemini-4-hydrogen',
      models: geminiModels,
      modelDiscovery: availability.geminiConfigured && geminiModels.length ? 'live' : availability.geminiConfigured ? 'unavailable' : 'not_configured',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      configured: availability.openaiConfigured,
      freeTier: 'paid-or-trial',
      defaultModel: 'gpt-4o-mini',
      codingModel: 'gpt-4o',
      models: openAiModels,
      modelDiscovery: availability.openaiConfigured && openAiModels.length ? 'live' : availability.openaiConfigured ? 'unavailable' : 'not_configured',
    },
    {
      id: 'alibaba_cloud',
      name: 'Alibaba Cloud Qwen',
      configured: availability.alibabaCloudConfigured,
      freeTier: 'paid-or-trial',
      defaultModel: 'qwen-plus',
      codingModel: 'qwen-max',
      models: alibabaModels,
      modelDiscovery: availability.alibabaCloudConfigured && alibabaModels.length ? 'live' : availability.alibabaCloudConfigured ? 'unavailable' : 'not_configured',
    },
  ];

  const providers = [...legacyProviders, ...compatibleProviders];
  return NextResponse.json(
    {
      providers,
      freeCodingProviders: providers.filter((provider) => provider.freeTier === 'free'),
      generatedAt: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
