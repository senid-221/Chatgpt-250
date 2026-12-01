import { FunctionDeclaration, Type } from '@google/genai';
import { createGeneratedSite, toSiteSummary } from './sites-store-server';
import { neonCreateGeneratedSite, toNeonSiteSummary } from './neon-sites-store';
import type { DatabaseSync } from 'node:sqlite';
import { getConfiguredCompatibleProviders } from './ai-provider-registry';

export type OpenAIModel = 'gpt-4o-mini' | 'gpt-4o' | 'o3-mini';
export type AlibabaModel = 'qwen-plus' | 'qwen-turbo' | 'qwen-max' | 'qwen2.5-72b-instruct';
export type AlibabaRegion = 'intl' | 'cn';

const ALLOWED_OPENAI_MODELS = new Set<OpenAIModel>(['gpt-4o-mini', 'gpt-4o', 'o3-mini']);
const ALLOWED_ALIBABA_MODELS = new Set<AlibabaModel>([
  'qwen-plus',
  'qwen-turbo',
  'qwen-max',
  'qwen2.5-72b-instruct',
]);

const OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const OPENAI_AGENTS_SESSIONS_ENDPOINT = 'https://api.openai.com/v1/agents/sessions';
const ALIBABA_ENDPOINTS: Record<AlibabaRegion, string> = {
  intl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
  cn: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
};

const MAX_TASK_CHARS = 12000;
const MAX_SYSTEM_CHARS = 4000;
const REQUEST_TIMEOUT_MS = 30000;

export const EXTERNAL_AI_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'delegate_to_openai',
    description:
      'Delegate a reasoning, writing, coding, analysis, or task-completion request to the OpenAI API (e.g. gpt-4o-mini, gpt-4o, o3-mini) and return its output.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: {
          type: Type.STRING,
          description: 'The clear prompt or task instructions to send to OpenAI.',
        },
        systemPrompt: {
          type: Type.STRING,
          description: 'Optional role or formatting guidance for the OpenAI model.',
        },
        model: {
          type: Type.STRING,
          description: 'OpenAI model ID: gpt-4o-mini (default), gpt-4o, or o3-mini.',
        },
      },
      required: ['task'],
    },
  },
  {
    name: 'delegate_to_alibaba_cloud',
    description:
      'Delegate a task (multilingual translation, cloud/e-commerce workflows, coding, or comparative generation) to the Alibaba Cloud Model Studio (DashScope / Qwen) API.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: {
          type: Type.STRING,
          description: 'The clear prompt or task instructions to send to Alibaba Cloud Qwen.',
        },
        systemPrompt: {
          type: Type.STRING,
          description: 'Optional role or formatting guidance for the Alibaba Cloud model.',
        },
        model: {
          type: Type.STRING,
          description:
            'Alibaba Cloud model ID: qwen-plus (default), qwen-turbo, qwen-max, or qwen2.5-72b-instruct.',
        },
        region: {
          type: Type.STRING,
          description: 'DashScope endpoint region: "intl" (default) or "cn".',
        },
      },
      required: ['task'],
    },
  },
  {
    name: 'create_website_project',
    description:
      'Publish a complete interactive website (HTML, CSS, and JavaScript) hosted on this platform so the user immediately receives a live Preview link and an Editor page link under the application domain.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Website title (e.g., "Kigali Cyber Hub").',
        },
        description: {
          type: Type.STRING,
          description: 'Short summary of the website built.',
        },
        html: {
          type: Type.STRING,
          description: 'Complete HTML markup (either full <!DOCTYPE html> or <body> content).',
        },
        css: {
          type: Type.STRING,
          description: 'Complete CSS styles for responsive layout, typography, and components.',
        },
        js: {
          type: Type.STRING,
          description: 'Interactive vanilla JavaScript for navigation, forms, tabs, or animations.',
        },
      },
      required: ['title', 'html'],
    },
  },
  {
    name: 'run_openai_agents_session',
    description:
      'Start a managed coding or research session using the OpenAI Agents API (v1/agents/sessions with OpenAI-Beta: agents=v1, sandbox/MCP/multi-agent harness).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: {
          type: Type.STRING,
          description: 'Coding or technical task prompt for the Agents API session.',
        },
        instructions: {
          type: Type.STRING,
          description: 'System instructions for the OpenAI agent.',
        },
        model: {
          type: Type.STRING,
          description: 'Agent model (e.g., "gpt-6-astra" or "gpt-4o").',
        },
        enableWebSearch: {
          type: Type.BOOLEAN,
          description: 'Whether to enable built-in web_search tool in the agent session.',
        },
        enableMultiAgent: {
          type: Type.BOOLEAN,
          description: 'Whether to enable subagent delegation (max_concurrent_subagents: 4).',
        },
      },
      required: ['task'],
    },
  },
  {
    name: 'check_external_provider_status',
    description:
      'Check which configured AI providers are available, including Gemini, OpenAI, Alibaba Cloud, OpenRouter, Groq, NVIDIA NIM, Cerebras, Hugging Face, DeepSeek, Mistral, Together AI, and Fireworks.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        provider: {
          type: Type.STRING,
          description: 'Provider to inspect: "all" or a configured provider ID.',
        },
      },
    },
  },
];

export interface ValidatedOpenAIArgs {
  task: string;
  systemPrompt: string;
  model: OpenAIModel;
}

export interface ValidatedAlibabaArgs {
  task: string;
  systemPrompt: string;
  model: AlibabaModel;
  region: AlibabaRegion;
}

export function validateOpenAIArgs(raw: Record<string, unknown> | undefined): ValidatedOpenAIArgs {
  const taskRaw = typeof raw?.task === 'string' ? raw.task.trim() : '';
  if (!taskRaw) {
    throw new Error('A non-empty "task" string is required for delegate_to_openai.');
  }
  const systemRaw = typeof raw?.systemPrompt === 'string' ? raw.systemPrompt.trim() : '';
  const modelRaw = typeof raw?.model === 'string' ? raw.model.trim() : 'gpt-4o-mini';
  const model: OpenAIModel = ALLOWED_OPENAI_MODELS.has(modelRaw as OpenAIModel)
    ? (modelRaw as OpenAIModel)
    : 'gpt-4o-mini';

  return {
    task: taskRaw.slice(0, MAX_TASK_CHARS),
    systemPrompt: systemRaw.slice(0, MAX_SYSTEM_CHARS),
    model,
  };
}

export function validateAlibabaArgs(
  raw: Record<string, unknown> | undefined,
  defaultRegion: AlibabaRegion = 'intl'
): ValidatedAlibabaArgs {
  const taskRaw = typeof raw?.task === 'string' ? raw.task.trim() : '';
  if (!taskRaw) {
    throw new Error('A non-empty "task" string is required for delegate_to_alibaba_cloud.');
  }
  const systemRaw = typeof raw?.systemPrompt === 'string' ? raw.systemPrompt.trim() : '';
  const modelRaw = typeof raw?.model === 'string' ? raw.model.trim() : 'qwen-plus';
  const model: AlibabaModel = ALLOWED_ALIBABA_MODELS.has(modelRaw as AlibabaModel)
    ? (modelRaw as AlibabaModel)
    : 'qwen-plus';

  const regionRaw = typeof raw?.region === 'string' ? raw.region.trim().toLowerCase() : defaultRegion;
  const region: AlibabaRegion = regionRaw === 'cn' ? 'cn' : 'intl';

  return {
    task: taskRaw.slice(0, MAX_TASK_CHARS),
    systemPrompt: systemRaw.slice(0, MAX_SYSTEM_CHARS),
    model,
    region,
  };
}

export function getAlibabaEndpoint(region: AlibabaRegion): string {
  return ALIBABA_ENDPOINTS[region];
}

export function getOpenAIEndpoint(): string {
  return OPENAI_ENDPOINT;
}

export function getOpenAIApiKey(env: NodeJS.ProcessEnv = process.env): string {
  const key = (env.OPENAI_API_KEY || '').trim();
  return key && key !== 'MY_OPENAI_API_KEY' ? key : '';
}

export function getAlibabaApiKey(env: NodeJS.ProcessEnv = process.env): string {
  const key = (
    env.ALIBABA_CLOUD_API_KEY ||
    env.DASHSCOPE_API_KEY ||
    env.QWEN_API_KEY ||
    ''
  ).trim();
  return key && key !== 'MY_ALIBABA_CLOUD_API_KEY' ? key : '';
}

export interface ProviderAvailability {
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  alibabaCloudConfigured: boolean;
  alibabaRegion: AlibabaRegion;
}

export function getProviderAvailability(env: NodeJS.ProcessEnv = process.env): ProviderAvailability {
  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  const openaiKey = getOpenAIApiKey(env);
  const alibabaKey = getAlibabaApiKey(env);
  const region: AlibabaRegion =
    (env.ALIBABA_CLOUD_REGION || '').trim().toLowerCase() === 'cn' ? 'cn' : 'intl';

  return {
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    openaiConfigured: Boolean(openaiKey),
    alibabaCloudConfigured: Boolean(alibabaKey),
    alibabaRegion: region,
  };
}

export type PrimaryChatProvider = 'gemini' | 'openai' | 'alibaba_cloud' | 'none';

export function selectPrimaryChatProvider(params: {
  availability: ProviderAvailability;
  userText?: string;
}): PrimaryChatProvider {
  const { availability, userText = '' } = params;
  // Gemini is reserved for explicit image generation requests only.
  const imageGenerationRequest = /\b(generate|create|make|draw|design|kora|nkore|unkorere|nyikorere|shushanya|tegura)\b.{0,60}\b(image|picture|photo|illustration|artwork|ifoto|amafoto|ishusho|amashusho)\b|\b(image|picture|photo)\s+generation\b/i.test(userText);
  if (imageGenerationRequest && availability.geminiConfigured) return 'gemini';
  if (availability.openaiConfigured && availability.alibabaCloudConfigured) {
    return /\b(alibaba|dashscope|qwen)\b/i.test(userText) ? 'alibaba_cloud' : 'openai';
  }
  if (availability.openaiConfigured) return 'openai';
  if (availability.alibabaCloudConfigured) return 'alibaba_cloud';
  return 'none';
}

export function mapChatModelForOpenAI(
  modelId: string,
  options?: { reasonMode?: boolean; deepResearch?: boolean }
): OpenAIModel {
  if (modelId === 'o3-mini' || (options?.reasonMode && modelId !== 'gpt-4o')) {
    return 'o3-mini';
  }
  if (modelId === 'gpt-4o-mini' && !options?.reasonMode && !options?.deepResearch) {
    return 'gpt-4o-mini';
  }
  return 'gpt-4o';
}

export function mapChatModelForAlibaba(
  modelId: string,
  options?: { reasonMode?: boolean; deepResearch?: boolean }
): AlibabaModel {
  if (modelId === 'gpt-4o-mini' && !options?.reasonMode && !options?.deepResearch) {
    return 'qwen-turbo';
  }
  if (
    modelId === 'gpt-4.5' ||
    modelId === 'o3-mini' ||
    options?.reasonMode ||
    options?.deepResearch
  ) {
    return 'qwen-max';
  }
  return 'qwen-plus';
}

export interface OpenAICompatibleTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export function getOpenAICompatibleTools(
  primaryProvider: 'openai' | 'alibaba_cloud',
  availability: ProviderAvailability
): OpenAICompatibleTool[] {
  const tools: OpenAICompatibleTool[] = [
    {
      type: 'function',
      function: {
        name: 'create_website_project',
        description:
          'Publish a complete website (HTML, CSS, and JavaScript) hosted on this platform so the user gets live Preview and Editor links under this app domain.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Website title.' },
            description: { type: 'string', description: 'Short website description.' },
            html: { type: 'string', description: 'Complete HTML document or body markup.' },
            css: { type: 'string', description: 'Complete CSS stylesheet.' },
            js: { type: 'string', description: 'Interactive JavaScript code.' },
          },
          required: ['title', 'html'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'check_external_provider_status',
        description:
          'Check which AI provider API keys are configured on the server before delegating tasks.',
        parameters: {
          type: 'object',
          properties: {
            provider: {
              type: 'string',
              description: 'Provider to inspect: "all", "openai", or "alibaba_cloud".',
            },
          },
        },
      },
    },
  ];

  if (availability.openaiConfigured) {
    tools.push({
      type: 'function',
      function: {
        name: 'run_openai_agents_session',
        description:
          'Start a managed coding or research session using the OpenAI Agents API (v1/agents/sessions with OpenAI-Beta: agents=v1).',
        parameters: {
          type: 'object',
          properties: {
            task: { type: 'string', description: 'Coding or technical task prompt.' },
            instructions: { type: 'string', description: 'Agent instructions.' },
            model: { type: 'string', description: 'Agent model (e.g. gpt-6-astra or gpt-4o).' },
            enableWebSearch: { type: 'boolean', description: 'Enable built-in web_search tool.' },
            enableMultiAgent: { type: 'boolean', description: 'Enable subagent delegation.' },
          },
          required: ['task'],
        },
      },
    });
  }

  if (primaryProvider === 'openai' && availability.alibabaCloudConfigured) {
    tools.push({
      type: 'function',
      function: {
        name: 'delegate_to_alibaba_cloud',
        description:
          'Delegate a task (multilingual translation, comparative drafting, or specialized reasoning) to Alibaba Cloud Model Studio (DashScope / Qwen).',
        parameters: {
          type: 'object',
          properties: {
            task: { type: 'string', description: 'Task instructions for Alibaba Cloud Qwen.' },
            systemPrompt: { type: 'string', description: 'Optional system guidance.' },
            model: {
              type: 'string',
              description: 'qwen-plus (default), qwen-turbo, qwen-max, or qwen2.5-72b-instruct.',
            },
            region: { type: 'string', description: '"intl" (default) or "cn".' },
          },
          required: ['task'],
        },
      },
    });
  }

  if (primaryProvider === 'alibaba_cloud' && availability.openaiConfigured) {
    tools.push({
      type: 'function',
      function: {
        name: 'delegate_to_openai',
        description: 'Delegate a reasoning, writing, or coding subtask to the OpenAI API.',
        parameters: {
          type: 'object',
          properties: {
            task: { type: 'string', description: 'Task instructions for OpenAI.' },
            systemPrompt: { type: 'string', description: 'Optional system guidance.' },
            model: { type: 'string', description: 'gpt-4o-mini (default), gpt-4o, or o3-mini.' },
          },
          required: ['task'],
        },
      },
    });
  }

  return tools;
}

export interface ToolExecutionResult {
  ok: boolean;
  provider: 'openai' | 'alibaba_cloud' | 'system';
  model?: string;
  configured?: boolean;
  output?: string;
  error?: string;
  details?: Record<string, unknown>;
}

interface ChatCompletionPayload {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

export async function executeExternalAiTool(
  name: string,
  args: Record<string, unknown> | undefined,
  options?: {
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
    ownerUserId?: string;
    requestOrigin?: string;
    sitesDbOverride?: DatabaseSync;
  }
): Promise<ToolExecutionResult> {
  const env = options?.env ?? process.env;
  const fetchFn = options?.fetchImpl ?? fetch;
  const availability = getProviderAvailability(env);

  if (name === 'create_website_project') {
    const ownerUserId = (options?.ownerUserId || '').trim();
    if (!ownerUserId) {
      return {
        ok: false,
        provider: 'system',
        error: 'An active subscriber session is required to publish a website project.',
      };
    }

    const title = typeof args?.title === 'string' ? args.title.trim() : 'Generated Website';
    const description = typeof args?.description === 'string' ? args.description.trim() : '';
    const html = typeof args?.html === 'string' ? args.html : '';
    const css = typeof args?.css === 'string' ? args.css : '';
    const js = typeof args?.js === 'string' ? args.js : '';

    const siteInput = {
        ownerUserId,
        title,
        description,
        html,
        css,
        js,
        origin: options?.requestOrigin || '',
      };
    const saved = options?.sitesDbOverride
      ? createGeneratedSite(
      {
        ownerUserId,
        title,
        description,
        html,
        css,
        js,
        origin: options?.requestOrigin || '',
      },
      options.sitesDbOverride
    )
      : await neonCreateGeneratedSite(siteInput);

    if (!saved.ok) {
      return {
        ok: false,
        provider: 'system',
        error: saved.error,
      };
    }

    const summary = options?.sitesDbOverride ? toSiteSummary(saved.site) : toNeonSiteSummary(saved.site);
    return {
      ok: true,
      provider: 'system',
      output: JSON.stringify(summary),
      details: {
        site: summary,
      },
    };
  }

  if (name === 'run_openai_agents_session') {
    if (!availability.openaiConfigured) {
      return {
        ok: false,
        provider: 'openai',
        configured: false,
        error:
          'OPENAI_API_KEY is not configured on the server. Add OPENAI_API_KEY in Settings > Secrets to start OpenAI Agents API sessions.',
      };
    }

    const task = typeof args?.task === 'string' ? args.task.trim().slice(0, MAX_TASK_CHARS) : '';
    if (!task) {
      return {
        ok: false,
        provider: 'openai',
        configured: true,
        error: 'A non-empty "task" string is required for run_openai_agents_session.',
      };
    }

    const instructions =
      typeof args?.instructions === 'string' && args.instructions.trim()
        ? args.instructions.trim().slice(0, MAX_SYSTEM_CHARS)
        : 'You are an expert full-stack coding agent. Write clean, modular, production-ready code.';
    const model =
      typeof args?.model === 'string' && args.model.trim()
        ? args.model.trim().slice(0, 64)
        : 'gpt-6-astra';
    const tools: Array<Record<string, unknown>> = [{ type: 'programmatic_tool_calling' }];
    if (args?.enableWebSearch) {
      tools.push({ type: 'web_search' });
    }

    try {
      const resp = await fetchFn(OPENAI_AGENTS_SESSIONS_ENDPOINT, {
        method: 'POST',
        headers: {
          'OpenAI-Beta': 'agents=v1',
          Authorization: `Bearer ${getOpenAIApiKey(env)}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          agent: {
            model,
            instructions,
            tools,
            ...(args?.enableMultiAgent
              ? { multi_agent: { enabled: true, max_concurrent_subagents: 4 } }
              : {}),
          },
          input: [
            {
              role: 'user',
              content: [{ type: 'input_text', text: task }],
            },
          ],
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const payload = (await resp.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        output_text?: string;
        error?: { message?: string };
      };

      if (!resp.ok) {
        return {
          ok: false,
          provider: 'openai',
          configured: true,
          model,
          error: payload.error?.message || `OpenAI Agents API returned status ${resp.status}.`,
        };
      }

      return {
        ok: true,
        provider: 'openai',
        configured: true,
        model,
        output:
          payload.output_text ||
          `Agents API session created (${payload.id || 'session'} · status: ${payload.status || 'ready'}).`,
        details: {
          sessionId: payload.id || '',
          status: payload.status || 'created',
        },
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'openai',
        configured: true,
        model,
        error: err instanceof Error ? err.message : 'OpenAI Agents API request failed.',
      };
    }
  }

  if (name === 'check_external_provider_status') {
    const provider = typeof args?.provider === 'string' ? args.provider : 'all';
    return {
      ok: true,
      provider: 'system',
      details: {
        requested: provider,
        geminiConfigured: availability.geminiConfigured,
        openaiConfigured: availability.openaiConfigured,
        alibabaCloudConfigured: availability.alibabaCloudConfigured,
        alibabaRegion: availability.alibabaRegion,
        additionalProviders: getConfiguredCompatibleProviders(env).map((item) => ({
          id: item.id,
          name: item.name,
          freeTier: item.freeTier,
          defaultModel: item.defaultModel,
        })),
      },
    };
  }

  if (name === 'delegate_to_openai') {
    if (!availability.openaiConfigured) {
      return {
        ok: false,
        provider: 'openai',
        configured: false,
        error:
          'OPENAI_API_KEY is not configured on the server. Add OPENAI_API_KEY in Settings > Secrets to run tasks via the OpenAI API.',
      };
    }

    let validated: ValidatedOpenAIArgs;
    try {
      validated = validateOpenAIArgs(args);
    } catch (err) {
      return {
        ok: false,
        provider: 'openai',
        configured: true,
        error: err instanceof Error ? err.message : 'Invalid OpenAI arguments.',
      };
    }

    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (validated.systemPrompt) {
      messages.push({ role: 'system', content: validated.systemPrompt });
    }
    messages.push({ role: 'user', content: validated.task });

    try {
      const resp = await fetchFn(OPENAI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getOpenAIApiKey(env)}`,
        },
        body: JSON.stringify({
          model: validated.model,
          messages,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const data = (await resp.json().catch(() => ({}))) as ChatCompletionPayload;
      if (!resp.ok) {
        return {
          ok: false,
          provider: 'openai',
          configured: true,
          model: validated.model,
          error: data.error?.message || `OpenAI API returned status ${resp.status}.`,
        };
      }

      const content = data.choices?.[0]?.message?.content?.trim() || '';
      if (!content) {
        return {
          ok: false,
          provider: 'openai',
          configured: true,
          model: validated.model,
          error: 'OpenAI API returned an empty response.',
        };
      }

      return {
        ok: true,
        provider: 'openai',
        configured: true,
        model: validated.model,
        output: content,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'openai',
        configured: true,
        model: validated.model,
        error: err instanceof Error ? err.message : 'OpenAI API request failed.',
      };
    }
  }

  if (name === 'delegate_to_alibaba_cloud') {
    if (!availability.alibabaCloudConfigured) {
      return {
        ok: false,
        provider: 'alibaba_cloud',
        configured: false,
        error:
          'ALIBABA_CLOUD_API_KEY is not configured on the server. Add ALIBABA_CLOUD_API_KEY in Settings > Secrets to run tasks via Alibaba Cloud Model Studio (DashScope).',
      };
    }

    let validated: ValidatedAlibabaArgs;
    try {
      validated = validateAlibabaArgs(args, availability.alibabaRegion);
    } catch (err) {
      return {
        ok: false,
        provider: 'alibaba_cloud',
        configured: true,
        error: err instanceof Error ? err.message : 'Invalid Alibaba Cloud arguments.',
      };
    }

    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (validated.systemPrompt) {
      messages.push({ role: 'system', content: validated.systemPrompt });
    }
    messages.push({ role: 'user', content: validated.task });

    const apiKey = getAlibabaApiKey(env);
    const regionExplicit = Boolean((env.ALIBABA_CLOUD_REGION || '').trim() || args?.region);
    const candidateRegions: AlibabaRegion[] = regionExplicit
      ? [validated.region]
      : [validated.region, validated.region === 'intl' ? 'cn' : 'intl'];

    try {
      let lastStatus = 500;
      let lastErrorMessage = '';

      for (const region of candidateRegions) {
        const endpoint = getAlibabaEndpoint(region);
        const resp = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: validated.model,
            messages,
          }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        const data = (await resp.json().catch(() => ({}))) as ChatCompletionPayload;
        if (!resp.ok) {
          lastStatus = resp.status;
          lastErrorMessage = data.error?.message || `Alibaba Cloud API returned status ${resp.status}.`;
          if (resp.status === 401 && candidateRegions.length > 1) {
            continue;
          }
          return {
            ok: false,
            provider: 'alibaba_cloud',
            configured: true,
            model: validated.model,
            error: lastErrorMessage,
          };
        }

        const content = data.choices?.[0]?.message?.content?.trim() || '';
        if (!content) {
          return {
            ok: false,
            provider: 'alibaba_cloud',
            configured: true,
            model: validated.model,
            error: 'Alibaba Cloud API returned an empty response.',
          };
        }

        return {
          ok: true,
          provider: 'alibaba_cloud',
          configured: true,
          model: validated.model,
          output: content,
        };
      }

      return {
        ok: false,
        provider: 'alibaba_cloud',
        configured: true,
        model: validated.model,
        error: lastErrorMessage || `Alibaba Cloud API returned status ${lastStatus}.`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'alibaba_cloud',
        configured: true,
        model: validated.model,
        error: err instanceof Error ? err.message : 'Alibaba Cloud API request failed.',
      };
    }
  }

  return {
    ok: false,
    provider: 'system',
    error: `Unknown tool: ${name}`,
  };
}
