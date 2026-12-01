# Hoziana

Hoziana is an AI workspace for conversations, research, writing, coding, voice interactions, and AI-assisted website creation.

## Product capabilities

- Streaming AI conversations with configurable model providers.
- Conversation history, search, projects, and custom assistants.
- File and image attachments, web search, reasoning, and canvas editing.
- Voice transcription and text-to-speech.
- Subscriber authentication and protected account management.
- AI-generated website projects with editing and preview experiences.

## Integrations

Hoziana supports Google Gemini, OpenAI, Alibaba Cloud DashScope, and OpenAI-compatible providers including OpenRouter, Groq, NVIDIA NIM, Cerebras, Hugging Face Inference Providers, DeepSeek, Mistral, Together AI, and Fireworks AI. Provider model catalogs are discovered from provider APIs at runtime. AITMPL provides backend skill and agent discovery to enrich relevant assistant responses.

### AI provider environment variables

Configure provider API keys as private server-side environment variables in Vercel. Never expose provider keys with a `NEXT_PUBLIC_` prefix.

| Provider | Environment variable | Default coding model | Free access |
| --- | --- | --- | --- |
| Google Gemini | `GEMINI_API_KEY` | `gemini-4-hydrogen` | Free tier on eligible models |
| OpenRouter | `OPENROUTER_API_KEY` | `openrouter/free` | Free router and free model variants; strict rate limits |
| Groq | `GROQ_API_KEY` | `openai/gpt-oss-120b` | Free plan with model-specific limits |
| NVIDIA NIM | `NVIDIA_API_KEY` | `openai/gpt-oss-20b` | Select models have free hosted endpoints |
| OpenAI | `OPENAI_API_KEY` | `gpt-4o` | Paid / trial |
| Alibaba Cloud | `ALIBABA_CLOUD_API_KEY` | `qwen-max` | Account and model dependent |
| Cerebras | `CEREBRAS_API_KEY` | `gpt-oss-120b` | Promotional credits may be limited and expire |
| Hugging Face | `HUGGINGFACE_API_KEY` | `Qwen/Qwen3-Coder-Next` | Small monthly free credit |
| DeepSeek | `DEEPSEEK_API_KEY` | `deepseek-chat` | Paid / trial |
| Mistral | `MISTRAL_API_KEY` | `codestral-latest` | Paid / trial |
| Together AI | `TOGETHER_API_KEY` | `Qwen/Qwen3-Coder-Next` | Paid / trial |
| Fireworks AI | `FIREWORKS_API_KEY` | `accounts/fireworks/models/qwen3-coder-480b-a35b-instruct` | Paid / trial |

Optional model overrides use the matching `<PROVIDER>_MODEL` variable, for example `GROQ_MODEL` or `NVIDIA_MODEL`. The model picker reads the live model catalog from `GET /api/ai/providers`.

The chat backend retries transient 408/409/425/429/5xx and network errors, then tries the next configured provider when the active provider fails. Provider fallback is best-effort: model capabilities, tool calling support, account access, and free-tier quotas differ by provider. Newly added paid/trial providers are not used automatically as fallbacks unless their matching `<PROVIDER>_ALLOW_PAID_FALLBACK=true` flag is explicitly enabled. Free plans are rate-limited and are not guaranteed unlimited production capacity.

## Database

The current application storage adapters still use SQLite. A repeatable Neon PostgreSQL schema migration is included as the first step of the database migration.

Set `DATABASE_URL` in a private server environment, install dependencies, and run:

```bash
npm install
npm run db:migrate
```

The migration creates the Hoziana tables and verifies their presence. It does not copy existing SQLite records or switch application routes to PostgreSQL yet.

## Technology

Next.js, React, TypeScript, Tailwind CSS, and Node.js.
