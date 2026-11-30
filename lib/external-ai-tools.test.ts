import test from 'node:test';
import assert from 'node:assert/strict';
import {
  executeExternalAiTool,
  getAlibabaEndpoint,
  getOpenAICompatibleTools,
  getProviderAvailability,
  mapChatModelForAlibaba,
  mapChatModelForOpenAI,
  selectPrimaryChatProvider,
  validateAlibabaArgs,
  validateOpenAIArgs,
} from './external-ai-tools';
import { createTestSitesDb } from './sites-store-server';
import type { GeneratedSiteSummary } from './types';

test('validateOpenAIArgs enforces task presence and allowlisted models', () => {
  assert.throws(() => validateOpenAIArgs({ task: '   ' }), /non-empty/);

  const valid = validateOpenAIArgs({
    task: 'Draft an invoice summary',
    model: 'gpt-4o',
    systemPrompt: 'Be brief',
  });
  assert.equal(valid.model, 'gpt-4o');
  assert.equal(valid.task, 'Draft an invoice summary');
  assert.equal(valid.systemPrompt, 'Be brief');

  // Unlisted model falls back safely to gpt-4o-mini
  const fallback = validateOpenAIArgs({
    task: 'Hello',
    model: 'arbitrary-model-injection',
  });
  assert.equal(fallback.model, 'gpt-4o-mini');
});

test('validateAlibabaArgs enforces allowlisted Qwen models and safe region endpoints', () => {
  const intl = validateAlibabaArgs({
    task: 'Translate product listing',
    model: 'qwen-max',
    region: 'intl',
  });
  assert.equal(intl.model, 'qwen-max');
  assert.equal(intl.region, 'intl');
  assert.equal(
    getAlibabaEndpoint(intl.region),
    'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions'
  );

  const cn = validateAlibabaArgs({
    task: 'Translate product listing',
    model: 'unknown-model',
    region: 'cn',
  });
  assert.equal(cn.model, 'qwen-plus');
  assert.equal(cn.region, 'cn');
  assert.equal(
    getAlibabaEndpoint(cn.region),
    'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
  );

  // Arbitrary region strings never produce arbitrary URLs (SSRF-safe)
  const badRegion = validateAlibabaArgs({
    task: 'Test',
    region: 'http://127.0.0.1:8080',
  });
  assert.equal(badRegion.region, 'intl');
});

test('getProviderAvailability detects placeholders as unconfigured and avoids exposing secrets', () => {
  const placeholderEnv = {
    GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
    OPENAI_API_KEY: 'MY_OPENAI_API_KEY',
    ALIBABA_CLOUD_API_KEY: '',
    ALIBABA_CLOUD_REGION: 'intl',
  } as unknown as NodeJS.ProcessEnv;

  const status = getProviderAvailability(placeholderEnv);
  assert.equal(status.geminiConfigured, false);
  assert.equal(status.openaiConfigured, false);
  assert.equal(status.alibabaCloudConfigured, false);
  assert.equal(status.alibabaRegion, 'intl');
});

test('selectPrimaryChatProvider falls back cleanly to OpenAI or Alibaba Cloud when GEMINI_API_KEY is hidden', () => {
  assert.equal(
    selectPrimaryChatProvider({
      availability: {
        geminiConfigured: false,
        openaiConfigured: true,
        alibabaCloudConfigured: false,
        alibabaRegion: 'intl',
      },
      userText: 'Explain RRA VAT',
    }),
    'openai'
  );

  assert.equal(
    selectPrimaryChatProvider({
      availability: {
        geminiConfigured: false,
        openaiConfigured: false,
        alibabaCloudConfigured: true,
        alibabaRegion: 'intl',
      },
      userText: 'Explain RRA VAT',
    }),
    'alibaba_cloud'
  );

  assert.equal(
    selectPrimaryChatProvider({
      availability: {
        geminiConfigured: false,
        openaiConfigured: true,
        alibabaCloudConfigured: true,
        alibabaRegion: 'intl',
      },
      userText: 'Use Qwen on Alibaba Cloud to summarize this',
    }),
    'alibaba_cloud'
  );

  assert.equal(
    selectPrimaryChatProvider({
      availability: {
        geminiConfigured: false,
        openaiConfigured: false,
        alibabaCloudConfigured: false,
        alibabaRegion: 'intl',
      },
    }),
    'none'
  );
});

test('model mappers and cross-provider tools behave cleanly without Gemini', () => {
  assert.equal(mapChatModelForOpenAI('gpt-4o-mini'), 'gpt-4o-mini');
  assert.equal(mapChatModelForOpenAI('o3-mini'), 'o3-mini');
  assert.equal(mapChatModelForOpenAI('gpt-4.5'), 'gpt-4o');

  assert.equal(mapChatModelForAlibaba('gpt-4o-mini'), 'qwen-turbo');
  assert.equal(mapChatModelForAlibaba('gpt-4o'), 'qwen-plus');
  assert.equal(mapChatModelForAlibaba('gpt-4.5'), 'qwen-max');

  const toolsForOpenAI = getOpenAICompatibleTools('openai', {
    geminiConfigured: false,
    openaiConfigured: true,
    alibabaCloudConfigured: true,
    alibabaRegion: 'intl',
  });
  assert.ok(toolsForOpenAI.some((t) => t.function.name === 'delegate_to_alibaba_cloud'));

  const toolsForAlibaba = getOpenAICompatibleTools('alibaba_cloud', {
    geminiConfigured: false,
    openaiConfigured: true,
    alibabaCloudConfigured: true,
    alibabaRegion: 'intl',
  });
  assert.ok(toolsForAlibaba.some((t) => t.function.name === 'delegate_to_openai'));
});

test('executeExternalAiTool returns unconfigured status gracefully when keys are missing', async () => {
  const emptyEnv = {} as NodeJS.ProcessEnv;
  const openAiRes = await executeExternalAiTool('delegate_to_openai', { task: 'Hi' }, { env: emptyEnv });
  assert.equal(openAiRes.ok, false);
  assert.equal(openAiRes.configured, false);
  assert.ok(openAiRes.error?.includes('OPENAI_API_KEY'));

  const alibabaRes = await executeExternalAiTool(
    'delegate_to_alibaba_cloud',
    { task: 'Hi' },
    { env: emptyEnv }
  );
  assert.equal(alibabaRes.ok, false);
  assert.equal(alibabaRes.configured, false);
  assert.ok(alibabaRes.error?.includes('ALIBABA_CLOUD_API_KEY'));
});

test('executeExternalAiTool calls OpenAI and Alibaba Cloud endpoints with proper Bearer auth', async () => {
  const calls: Array<{ url: string; auth: string; body: string }> = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const headers = (init?.headers || {}) as Record<string, string>;
    calls.push({
      url,
      auth: headers.Authorization || '',
      body: String(init?.body || ''),
    });
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: `Response from ${url}` } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const env = {
    OPENAI_API_KEY: 'sk-test-openai-key',
    ALIBABA_CLOUD_API_KEY: 'sk-test-alibaba-key',
    ALIBABA_CLOUD_REGION: 'intl',
  } as unknown as NodeJS.ProcessEnv;

  const openAiOut = await executeExternalAiTool(
    'delegate_to_openai',
    { task: 'Summarize RRA VAT rules', model: 'gpt-4o' },
    { env, fetchImpl: fakeFetch }
  );
  assert.equal(openAiOut.ok, true);
  assert.equal(openAiOut.model, 'gpt-4o');
  assert.ok(openAiOut.output?.includes('api.openai.com'));

  const alibabaOut = await executeExternalAiTool(
    'delegate_to_alibaba_cloud',
    { task: 'Explain Qwen usage', model: 'qwen-plus' },
    { env, fetchImpl: fakeFetch }
  );
  assert.equal(alibabaOut.ok, true);
  assert.equal(alibabaOut.model, 'qwen-plus');
  assert.ok(alibabaOut.output?.includes('dashscope-intl.aliyuncs.com'));

  assert.equal(calls[0].auth, 'Bearer sk-test-openai-key');
  assert.equal(calls[1].auth, 'Bearer sk-test-alibaba-key');
});

test('create_website_project requires ownerUserId and persists preview & editor links with dynamic origin', async () => {
  const db = createTestSitesDb();

  const missingOwner = await executeExternalAiTool(
    'create_website_project',
    {
      title: 'Kigali Bakery',
      html: '<main><h1>Fresh Bread</h1></main>',
    },
    { sitesDbOverride: db }
  );
  assert.equal(missingOwner.ok, false);
  assert.ok(missingOwner.error?.includes('subscriber session'));

  const created = await executeExternalAiTool(
    'create_website_project',
    {
      title: 'Kigali Bakery',
      description: 'Artisanal bakery landing page',
      html: '<main><h1>Fresh Bread</h1></main>',
      css: 'body { font-family: sans-serif; }',
      js: 'console.log("bakery ready");',
    },
    {
      ownerUserId: 'usr-kigali-1',
      requestOrigin: 'https://my-ai-domain.example.com',
      sitesDbOverride: db,
    }
  );
  assert.equal(created.ok, true);
  assert.equal(created.provider, 'system');

  const site = created.details?.site as GeneratedSiteSummary | undefined;
  assert.ok(site);
  assert.equal(site.title, 'Kigali Bakery');
  assert.match(site.previewPath, /^\/sites\/[a-z0-9_-]+\/preview$/);
  assert.match(site.editorPath, /^\/sites\/[a-z0-9_-]+\/editor$/);
  assert.equal(site.previewUrl, `https://my-ai-domain.example.com${site.previewPath}`);
  assert.equal(site.editorUrl, `https://my-ai-domain.example.com${site.editorPath}`);
});

test('run_openai_agents_session sends OpenAI-Beta: agents=v1 and structured agent config', async () => {
  const recorded: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    recorded.push({
      url: String(input),
      headers: (init?.headers || {}) as Record<string, string>,
      body: JSON.parse(String(init?.body || '{}')) as Record<string, unknown>,
    });
    return new Response(
      JSON.stringify({
        id: 'sess_agents_123',
        status: 'completed',
        output_text: 'Built modular portfolio structure.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const result = await executeExternalAiTool(
    'run_openai_agents_session',
    {
      task: 'Scaffold a multi-page website workspace',
      model: 'gpt-6-astra',
      enableWebSearch: true,
      enableMultiAgent: true,
    },
    {
      env: { OPENAI_API_KEY: 'sk-test-agents-key' } as unknown as NodeJS.ProcessEnv,
      fetchImpl: fakeFetch,
    }
  );

  assert.equal(result.ok, true);
  assert.equal(result.details?.sessionId, 'sess_agents_123');
  assert.equal(recorded[0].url, 'https://api.openai.com/v1/agents/sessions');
  assert.equal(recorded[0].headers['OpenAI-Beta'], 'agents=v1');
  assert.equal(recorded[0].headers.Authorization, 'Bearer sk-test-agents-key');

  const agentCfg = recorded[0].body.agent as {
    model: string;
    tools: Array<{ type: string }>;
    multi_agent?: { enabled: boolean; max_concurrent_subagents: number };
  };
  assert.equal(agentCfg.model, 'gpt-6-astra');
  assert.ok(agentCfg.tools.some((t) => t.type === 'programmatic_tool_calling'));
  assert.ok(agentCfg.tools.some((t) => t.type === 'web_search'));
  assert.deepEqual(agentCfg.multi_agent, { enabled: true, max_concurrent_subagents: 4 });
});

