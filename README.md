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

Hoziana supports Google Gemini as well as optional OpenAI and Alibaba Cloud DashScope providers. AITMPL provides backend skill and agent discovery to enrich relevant assistant responses.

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
