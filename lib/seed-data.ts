import { AppSettings, Conversation, CustomGPT, CustomInstructions, MemoryItem, Project } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  showFollowUpSuggestions: true,
  showCodeLineNumbers: false,
  memoryEnabled: true,
  voice: 'Kore',
  userName: '',
  userEmail: '',
  plan: 'Free',
};

export const DEFAULT_CUSTOM_INSTRUCTIONS: CustomInstructions = {
  aboutUser: '',
  responseStyle: '',
  enabled: true,
};

export const DEFAULT_MEMORIES: MemoryItem[] = [];

export const BUILTIN_GPTS: CustomGPT[] = [
  {
    id: 'gpt_code_copilot',
    name: 'Code Copilot',
    tagline: 'Senior systems engineer & pair programmer',
    description:
      'Reviews architecture, writes idiomatic TypeScript/Python/Rust, debugs edge cases, and opens live implementations in Canvas.',
    category: 'Programming',
    author: 'Hoziana',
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
    author: 'Hoziana',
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
    author: 'Hoziana',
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
    author: 'Hoziana',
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
    author: 'Hoziana',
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
    author: 'Hoziana',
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

export const SEED_PROJECTS: Project[] = [];

export function createSeedConversations(): Conversation[] {
  return [];
}
