# ChatGPT — AI Workspace

A Next.js application for a conversational AI workspace, with streaming AI responses, chat history, projects, custom GPT-style assistants, voice features, and an AI-powered website builder.

> This repository contains an application named **ChatGPT** in its UI metadata. It is an independent project; it is not presented as an official OpenAI product.

## Features

- Conversational workspace with streamed AI responses.
- Gemini-powered AI features through the server-side Google GenAI SDK.
- Optional provider integrations for OpenAI and Alibaba Cloud DashScope.
- Chat workspace components for messages, search, projects, library, sharing, and settings.
- Voice-related UI and API routes for transcription and text-to-speech.
- Admin dashboard for subscriber and access-request management.
- Subscriber login and session APIs.
- AI website generation workflow with site preview and editor routes.
- SQLite-backed storage for subscribers, access requests, and generated websites.

Feature availability depends on the required API keys and runtime configuration.

## Technology stack

- Next.js 15 (App Router)
- React 19 and TypeScript
- Tailwind CSS 4
- Google GenAI SDK
- Node.js built-in `node:sqlite` database API
- Bun lockfile (`bun.lock`)

## Requirements

- Node.js **22.13 or newer** (the application uses the built-in `node:sqlite` API).
- Bun (recommended because the repository includes `bun.lock`), or a compatible npm installation.
- API credentials for the AI providers you intend to use.

## Getting started

1. Clone the repository:

   ```bash
   git clone https://github.com/senid-221/Chatgpt-250.git
   cd Chatgpt-250
   ```

2. Install dependencies:

   ```bash
   bun install
   ```

   Alternatively, use `npm install`.

3. Create your local environment file:

   ```bash
   cp .env.example .env.local
   ```

4. Edit `.env.local` and set the secrets and configuration needed for your deployment. At minimum, configure `GEMINI_API_KEY` for Gemini-powered requests.

5. Start the development server:

   ```bash
   bun run dev
   ```

   Or with npm:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Environment variables

The repository includes an `.env.example` file. The main settings are:

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For Gemini features | Server-side Gemini API credential. |
| `OPENAI_API_KEY` | Optional | Enables configured OpenAI provider functionality. |
| `ALIBABA_CLOUD_API_KEY` | Optional | Enables configured Alibaba Cloud DashScope / Qwen functionality. |
| `ALIBABA_CLOUD_REGION` | Optional | DashScope region, such as `intl` or `cn`. |
| `ADMIN_PASSCODE` | Production admin setup | Admin dashboard passcode. Configure a strong secret before deployment. |
| `AUTH_SESSION_SECRET` | Recommended | Stable secret used to sign authentication sessions. |
| `PAYMENT_GATE_SECRET` | Optional fallback | Fallback secret used by the session-signing implementation when `AUTH_SESSION_SECRET` is not set. |
| `AUTH_DB_PATH` | Optional | Overrides the SQLite database file path. |
| `APP_URL` | Deployment | Public base URL of the deployed application. |
| `DEVELOPER_WHATSAPP_NUMBER` | Optional | WhatsApp contact shown in the developer payment card. |
| `DEVELOPER_NAME` | Optional | Display name shown in the developer payment card. |
| `DEVELOPER_PAYMENT_NOTE` | Optional | Additional note shown in the developer payment card. |

Never commit `.env.local`, real API keys, database files, or production credentials. Use your hosting provider's secret/environment-variable manager.

## Database and persistent storage

The current implementation uses Node's built-in SQLite API. By default, the authentication and generated-site stores use:

```text
.data/app-subscribers.db
```

The same SQLite file contains subscriber/admin credentials, access requests, and generated website records. You can change the location with `AUTH_DB_PATH`.

**Important for production:** deploy this application on a runtime that supports Node.js `node:sqlite` and provides a persistent writable disk/volume mounted at the database location. Do not rely on an ephemeral container filesystem or a serverless instance's temporary local storage for subscriber accounts or generated sites. Instances that serve the same application must share a supported persistent database strategy; a local SQLite file is not a multi-instance shared database.

Back up the database securely and restrict access to the volume. Do not place the database file in a public/static directory.

## Main routes

| Route | Purpose |
| --- | --- |
| `/` | Main AI workspace |
| `/admin` | Admin subscriber management |
| `/api/auth/login` | Subscriber login API |
| `/api/auth/session` | Current subscriber session API |
| `/api/admin/auth` | Admin authentication API |
| `/api/admin/users` | Admin subscriber management API |
| `/api/access-requests` | Access-request API |
| `/sites/[siteId]/editor` | Generated website editor |
| `/sites/[siteId]/preview` | Generated website preview |

Additional API endpoints are located under `app/api/`.

## Available scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start the local development server |
| `bun run build` | Build the production application |
| `bun run start` | Start the production Next.js server |
| `bun run lint` | Run ESLint |
| `bun run clean` | Run the configured Next.js clean command |

Use `npm run <script>` instead if you installed dependencies with npm.

## Authentication and admin setup

- Configure a strong `ADMIN_PASSCODE` before exposing the admin route in production.
- Configure a stable, high-entropy `AUTH_SESSION_SECRET`; changing it invalidates sessions signed with the previous secret.
- Subscriber passwords are stored as password hashes, not as plaintext.
- Keep the database volume private and backed up.
- Test admin login, subscriber creation, subscriber login, expiry handling, and session persistence in the actual deployment environment.

Do not share admin passcodes, user passwords, session tokens, or API keys in issues or support requests.

## Tests and quality checks

The repository includes tests for authentication storage, chat utilities, developer payment handling, external AI tools, IT training skills, generated-site storage, and task-history storage.

Run the project checks before deployment:

```bash
bun run lint
bun run build
```

Run the test files with your chosen test runner/configuration if one is added to the project; the current `package.json` does not define a test script.

## Deployment checklist

- [ ] Use a supported Node.js runtime (22.13+).
- [ ] Install dependencies and confirm the production build succeeds.
- [ ] Configure required provider keys as hosting secrets.
- [ ] Set a strong `ADMIN_PASSCODE` and stable `AUTH_SESSION_SECRET`.
- [ ] Set `APP_URL` to the public application URL.
- [ ] Mount persistent writable storage and set `AUTH_DB_PATH` if needed.
- [ ] Confirm the SQLite database survives restarts and deployments.
- [ ] Verify admin-created subscriber accounts can log in after a restart.
- [ ] Confirm logs and error responses do not expose secrets or passwords.
- [ ] Back up the database and test restoration.

## Project structure

```text
app/
  admin/                 Admin dashboard route
  api/                   Server API routes
  sites/[siteId]/        Website editor and preview routes
  globals.css            Global styles
  layout.tsx             Root application layout
  page.tsx               Main application route
components/              Workspace, admin, chat, voice, and site UI
hooks/                   React hooks
lib/                     Server stores, AI integrations, utilities, and tests
types/                   TypeScript declarations
.env.example             Environment variable template
package.json             Dependencies and scripts
bun.lock                 Bun dependency lockfile
```

## License

No license file is included in this repository. Unless a license is added, do not assume that the source code is available for unrestricted reuse, redistribution, or modification.
