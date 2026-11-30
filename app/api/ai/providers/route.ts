import { NextResponse } from 'next/server';
import {
  COMPATIBLE_PROVIDERS,
  discoverCompatibleProviderModels,
  getCompatibleProviderKey,
  getProviderModelOverride,
} from '@/lib/ai-provider-registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const providers = await Promise.all(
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
  );

  return NextResponse.json(
    {
      providers,
      freeCodingProviders: providers.filter((provider) => provider.freeTier === 'free'),
      generatedAt: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}
