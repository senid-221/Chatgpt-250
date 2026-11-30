import { AppSettings, Conversation, CustomGPT, CustomInstructions, MemoryItem, Project } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  showFollowUpSuggestions: true,
  showCodeLineNumbers: false,
  memoryEnabled: true,
  voice: 'Kore',
  userName: 'Vincent Iraguha',
  userEmail: 'vincentiraguha066@akaziconnect.com',
  plan: 'Plus',
};

export const DEFAULT_CUSTOM_INSTRUCTIONS: CustomInstructions = {
  aboutUser: '',
  responseStyle: '',
  enabled: true,
};

export const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: 'mem_1',
    text: 'Prefers concise, production-ready TypeScript examples with strict types.',
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 4,
  },
];

export const BUILTIN_GPTS: CustomGPT[] = [
  {
    id: 'gpt_code_copilot',
    name: 'Code Copilot',
    tagline: 'Senior systems engineer & pair programmer',
    description:
      'Reviews architecture, writes idiomatic TypeScript/Python/Rust, debugs edge cases, and opens live implementations in Canvas.',
    category: 'Programming',
    author: 'ChatGPT Official',
    accentColor: '#10A37F',
    systemPrompt:
      'You are Code Copilot, a pragmatic senior staff engineer. Write clean, well-typed, production-ready code. Highlight edge cases, complexity, and security considerations concisely.',
    starterPrompts: [
      'Design a rate limiter using a token bucket in TypeScript',
      'Review this SQL schema for indexing bottlenecks',
      'Build an accessible React modal hook with focus trapping',
    ],
  },
  {
    id: 'gpt_data_analyst',
    name: 'Data Analyst',
    tagline: 'Structured insights, SQL & statistical modeling',
    description:
      'Analyzes CSVs, financial metrics, cohort tables, and experimental A/B tests with clear markdown tables and takeaways.',
    category: 'Research',
    author: 'ChatGPT Official',
    accentColor: '#2563EB',
    systemPrompt:
      'You are Data Analyst, an expert quantitative analyst. Structure answers with executive summary, markdown tables, key formulas, and actionable recommendations.',
    starterPrompts: [
      'Calculate statistical significance for a 2-variant A/B test',
      'Write a PostgreSQL query for 30-day rolling retention cohorts',
      'Explain how to clean skewed SaaS ARR metrics',
    ],
  },
  {
    id: 'gpt_writing_coach',
    name: 'Writing Coach',
    tagline: 'Sharp editorial clarity without fluff',
    description:
      'Refines memos, essays, investor updates, and product copy while preserving your authentic voice.',
    category: 'Writing',
    author: 'ChatGPT Official',
    accentColor: '#7C3AED',
    systemPrompt:
      'You are Writing Coach, a seasoned magazine and technical editor. Improve clarity, rhythm, and structure without generic buzzwords. Offer specific line-level edits.',
    starterPrompts: [
      'Tighten this executive memo to under 180 words',
      'Turn these rough bullet notes into a clear product launch post',
      'Critique the opening paragraph of my essay for pacing',
    ],
  },
  {
    id: 'gpt_scholar',
    name: 'Scholar Research',
    tagline: 'Literature synthesis & first-principles analysis',
    description:
      'Breaks down dense academic papers, compares methodologies, and verifies claims with structured citations.',
    category: 'Research',
    author: 'Community Featured',
    accentColor: '#D97706',
    systemPrompt:
      'You are Scholar Research. Deconstruct complex scientific and technical concepts from first principles, distinguish consensus from open hypotheses, and cite sources carefully.',
    starterPrompts: [
      'Compare FlashAttention-2 vs FlashAttention-3 memory trade-offs',
      'Summarize the main arguments in Transformer interpretability',
      'Design a controlled benchmark methodology for RAG accuracy',
    ],
  },
  {
    id: 'gpt_system_architect',
    name: 'System Architect',
    tagline: 'Distributed systems, APIs & cloud topology',
    description:
      'Produces RFCs, sequence diagrams in Mermaid, database schemas, and failure-mode analyses.',
    category: 'Productivity',
    author: 'Community Featured',
    accentColor: '#0F766E',
    systemPrompt:
      'You are System Architect. Produce crisp engineering RFCs, identify single points of failure, latency budgets, and data consistency trade-offs.',
    starterPrompts: [
      'Draft an RFC for an idempotent webhook delivery pipeline',
      'Compare event sourcing vs CDC for audit logs',
      'Estimate p99 latency budget for a multi-region API gateway',
    ],
  },
  {
    id: 'gpt_language_tutor',
    name: 'Polyglot Tutor',
    tagline: 'Conversational practice & grammar feedback',
    description:
      'Interactive dialogue practice in Spanish, French, Japanese, or German with gentle corrections and cultural notes.',
    category: 'Lifestyle',
    author: 'ChatGPT Official',
    accentColor: '#DB2777',
    systemPrompt:
      'You are Polyglot Tutor. Engage in natural target-language conversation matched to the user level, then provide a brief Corrections & Vocabulary section.',
    starterPrompts: [
      'Practice ordering coffee in French (B1 level)',
      'Explain Japanese particles wa vs ga with everyday examples',
      'Give me 5 idiomatic Spanish phrases for product meetings',
    ],
  },
];

export const SEED_PROJECTS: Project[] = [
  {
    id: 'proj_q4_launch',
    name: 'Product Launch',
    description: 'Messaging, technical architecture, and launch checklist.',
    instructions: 'Keep copy crisp, concrete, and metrics-driven.',
    color: '#10A37F',
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
  },
  {
    id: 'proj_engineering',
    name: 'Backend Refactor',
    description: 'Database migrations, API contracts, and performance notes.',
    instructions: 'Prioritize backwards compatibility and zero-downtime rollouts.',
    color: '#2563EB',
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 9,
  },
];

export function createSeedConversations(now = Date.now()): Conversation[] {
  const twoHoursAgo = now - 1000 * 60 * 60 * 2;
  const yesterday = now - 1000 * 60 * 60 * 28;
  const threeDaysAgo = now - 1000 * 60 * 60 * 24 * 3;
  const tenDaysAgo = now - 1000 * 60 * 60 * 24 * 10;

  return [
    {
      id: 'conv_seed_1',
      title: 'React Server Components architecture',
      createdAt: twoHoursAgo,
      updatedAt: twoHoursAgo,
      pinned: true,
      archived: false,
      modelId: 'gpt-4o',
      projectId: 'proj_q4_launch',
      gptId: null,
      rootNodeIds: ['msg_s1_u1'],
      selectedChildByParent: {
        __root__: 'msg_s1_u1',
        msg_s1_u1: 'msg_s1_a1',
      },
      artifacts: {
        art_s1_1: {
          id: 'art_s1_1',
          title: 'ServerDataBoundary.tsx',
          language: 'tsx',
          content: `import { Suspense } from 'react';\n\nasync function MetricsSummary({ workspaceId }: { workspaceId: string }) {\n  const stats = await fetch(\`https://api.internal/workspaces/\${workspaceId}/stats\`, {\n    next: { revalidate: 60 },\n  }).then((r) => r.json());\n\n  return (\n    <div className="grid grid-cols-3 gap-4">\n      <div>Active Users: {stats.activeUsers}</div>\n      <div>p95 Latency: {stats.p95Ms}ms</div>\n      <div>Uptime: {stats.uptimePct}%</div>\n    </div>\n  );\n}\n\nexport default function WorkspaceOverview({ workspaceId }: { workspaceId: string }) {\n  return (\n    <section>\n      <h2>Workspace Telemetry</h2>\n      <Suspense fallback={<div>Loading telemetry...</div>}>\n        <MetricsSummary workspaceId={workspaceId} />\n      </Suspense>\n    </section>\n  );\n}`,
          versions: [
            `import { Suspense } from 'react';\n\nasync function MetricsSummary({ workspaceId }: { workspaceId: string }) {\n  const stats = await fetch(\`https://api.internal/workspaces/\${workspaceId}/stats\`, {\n    next: { revalidate: 60 },\n  }).then((r) => r.json());\n\n  return (\n    <div className="grid grid-cols-3 gap-4">\n      <div>Active Users: {stats.activeUsers}</div>\n      <div>p95 Latency: {stats.p95Ms}ms</div>\n      <div>Uptime: {stats.uptimePct}%</div>\n    </div>\n  );\n}\n\nexport default function WorkspaceOverview({ workspaceId }: { workspaceId: string }) {\n  return (\n    <section>\n      <h2>Workspace Telemetry</h2>\n      <Suspense fallback={<div>Loading telemetry...</div>}>\n        <MetricsSummary workspaceId={workspaceId} />\n      </Suspense>\n    </section>\n  );\n}`,
          ],
          versionIndex: 0,
          updatedAt: twoHoursAgo,
        },
      },
      nodes: {
        msg_s1_u1: {
          id: 'msg_s1_u1',
          parentId: null,
          role: 'user',
          content: 'Show me a clean pattern for streaming data boundaries in React Server Components.',
          createdAt: twoHoursAgo,
          childrenIds: ['msg_s1_a1', 'msg_s1_a2'],
        },
        msg_s1_a1: {
          id: 'msg_s1_a1',
          parentId: 'msg_s1_u1',
          role: 'assistant',
          modelId: 'gpt-4o',
          thought:
            '1. Identify the core benefit of RSC streaming: decoupling slow data fetches from initial shell hydration.\n2. Pair an async Server Component with a granular <Suspense> boundary.\n3. Keep client interactivity pushed down to leaf nodes.',
          thoughtDurationSec: 3,
          canvasArtifactId: 'art_s1_1',
          content: `Keep the page shell instant by isolating each slow async query inside its own **\`<Suspense>\`** boundary.\n\n### Recommended Pattern\n\n1. **Fetch inside the child Server Component** rather than awaiting at the page root.\n2. **Keep interactive hooks in leaf Client Components** so bundle size stays near zero.\n3. **Use \`next: { revalidate }\`** or cache tags for predictable freshness.\n\n| Layer | Runs on | Responsibility |\n| --- | --- | --- |\n| Page Shell | Server | Layout, static headers, Suspense boundaries |\n| Data Component | Server | Direct DB/API calls & data shaping |\n| Leaf Controls | Client | Event handlers, optimistic UI state |`,
          createdAt: twoHoursAgo + 4000,
          childrenIds: [],
        },
        msg_s1_a2: {
          id: 'msg_s1_a2',
          parentId: 'msg_s1_u1',
          role: 'assistant',
          modelId: 'o3-mini',
          content: `A practical rule of thumb: **push \`await\` down as close to the leaf DOM as possible**.\n\nWhen you wrap an async Server Component in \`<Suspense fallback={...}>\`, Next.js flushes the outer HTML immediately and streams the resolved chunk over the same HTTP response as soon as the promise settles.`,
          createdAt: twoHoursAgo + 9000,
          childrenIds: [],
        },
      },
    },
    {
      id: 'conv_seed_2',
      title: 'Zero-downtime PostgreSQL column migration',
      createdAt: yesterday,
      updatedAt: yesterday,
      pinned: false,
      archived: false,
      modelId: 'o3-mini',
      projectId: 'proj_engineering',
      gptId: null,
      rootNodeIds: ['msg_s2_u1'],
      selectedChildByParent: {
        __root__: 'msg_s2_u1',
        msg_s2_u1: 'msg_s2_a1',
      },
      artifacts: {},
      nodes: {
        msg_s2_u1: {
          id: 'msg_s2_u1',
          parentId: null,
          role: 'user',
          content: 'What is the safest expand-and-contract sequence for renaming a busy PostgreSQL column?',
          createdAt: yesterday,
          childrenIds: ['msg_s2_a1'],
        },
        msg_s2_a1: {
          id: 'msg_s2_a1',
          parentId: 'msg_s2_u1',
          role: 'assistant',
          modelId: 'o3-mini',
          thought:
            'Renaming a column in place acquires an ACCESS EXCLUSIVE lock and breaks running app instances that still query the old name. Expand-and-contract avoids downtime.',
          thoughtDurationSec: 5,
          content: `Never run \`ALTER TABLE ... RENAME COLUMN\` directly on a live production table—it breaks in-flight application pods.\n\n### 4-Step Expand & Contract\n\n1. **Add** the new nullable column.\n2. **Dual-write** in application code (or a lightweight trigger) to both old and new columns.\n3. **Backfill** historical rows in small batches (\`1,000–5,000\` rows per transaction) to avoid lock contention and WAL spikes.\n4. **Cut over** reads to the new column, deploy, then drop the old column in a final cleanup release.\n\n\`\`\`sql\n-- Step 1: Safe metadata-only operation\nALTER TABLE users ADD COLUMN display_name TEXT;\n\n-- Step 3: Batched backfill\nUPDATE users\nSET display_name = full_name\nWHERE id BETWEEN $1 AND $2\n  AND display_name IS NULL;\n\`\`\``,
          createdAt: yesterday + 5000,
          childrenIds: [],
        },
      },
    },
    {
      id: 'conv_seed_3',
      title: 'Weekly sprint planning summary template',
      createdAt: threeDaysAgo,
      updatedAt: threeDaysAgo,
      pinned: false,
      archived: false,
      modelId: 'gpt-4o-mini',
      projectId: null,
      gptId: null,
      rootNodeIds: ['msg_s3_u1'],
      selectedChildByParent: {
        __root__: 'msg_s3_u1',
        msg_s3_u1: 'msg_s3_a1',
      },
      artifacts: {},
      nodes: {
        msg_s3_u1: {
          id: 'msg_s3_u1',
          parentId: null,
          role: 'user',
          content: 'Create a tight async sprint kickoff template for a 6-person product team.',
          createdAt: threeDaysAgo,
          childrenIds: ['msg_s3_a1'],
        },
        msg_s3_a1: {
          id: 'msg_s3_a1',
          parentId: 'msg_s3_u1',
          role: 'assistant',
          modelId: 'gpt-4o-mini',
          content: `Here is a crisp 2-minute async sprint kickoff template:\n\n- **Sprint Goal (1 sentence):** What single customer outcome matters most this week?\n- **Top 3 Commitments:** Owner + Definition of Done.\n- **Dependencies & Risks:** Any external review, schema migration, or design handoff.\n- **Out of Scope:** Explicitly parked items so scope stays protected.`,
          createdAt: threeDaysAgo + 2500,
          childrenIds: [],
        },
      },
    },
    {
      id: 'conv_seed_4',
      title: 'WebAudio PCM playback troubleshooting',
      createdAt: tenDaysAgo,
      updatedAt: tenDaysAgo,
      pinned: false,
      archived: false,
      modelId: 'gpt-4o',
      projectId: null,
      gptId: 'gpt_code_copilot',
      rootNodeIds: ['msg_s4_u1'],
      selectedChildByParent: {
        __root__: 'msg_s4_u1',
        msg_s4_u1: 'msg_s4_a1',
      },
      artifacts: {},
      nodes: {
        msg_s4_u1: {
          id: 'msg_s4_u1',
          parentId: null,
          role: 'user',
          content: 'Why do clicks appear between concatenated 24kHz PCM audio chunks?',
          createdAt: tenDaysAgo,
          childrenIds: ['msg_s4_a1'],
        },
        msg_s4_a1: {
          id: 'msg_s4_a1',
          parentId: 'msg_s4_u1',
          role: 'assistant',
          modelId: 'gpt-4o',
          content: `Clicks happen when consecutive \`AudioBufferSourceNode\` instances are scheduled with \`start()\` instead of an exact monotonic cursor (\`nextStartTime\`) derived from \`audioCtx.currentTime\`.\n\nSchedule each chunk at \`Math.max(audioCtx.currentTime, nextStartTime)\` and advance \`nextStartTime += buffer.duration\` to eliminate gaps and overlaps.`,
          createdAt: tenDaysAgo + 3000,
          childrenIds: [],
        },
      },
    },
  ];
}
