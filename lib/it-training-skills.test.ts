import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatSystemInstruction,
  CODING_AND_AGENTS_API_PROMPT,
  IT_TRAINING_SKILLS_PROMPT,
} from './it-training-skills';

test('IT_TRAINING_SKILLS_PROMPT includes all requested cyber cafe, computer, and mobile domains', () => {
  const requiredKeywords = [
    'RRA',
    'etax.rra.gov.rw',
    'Irembo',
    'irembo.gov.rw',
    'Gmail',
    'PDF',
    'Splitting',
    'Merging',
    'Chrome',
    'Ctrl+Shift+N',
    'Cyber Cafe',
    'Smartphone',
    'Android',
  ];

  for (const keyword of requiredKeywords) {
    assert.ok(
      IT_TRAINING_SKILLS_PROMPT.toLowerCase().includes(keyword.toLowerCase()),
      `Expected IT_TRAINING_SKILLS_PROMPT to include "${keyword}"`
    );
  }
});

test('buildChatSystemInstruction preserves user customizations alongside backend IT skills', () => {
  const prompt = buildChatSystemInstruction({
    gptSystemPrompt: 'Be extra concise.',
    projectInstructions: 'Focus on Kigali cyber cafe trainees.',
    customInstructions: {
      enabled: true,
      aboutUser: 'Trainee learning Windows 11',
      responseStyle: 'Use Kinyarwanda',
    },
    memories: ['Prefers keyboard shortcuts first'],
    deepResearch: true,
    canvasMode: true,
  });

  assert.ok(prompt.includes('IT & Cyber Cafe Training Specialist'));
  assert.ok(prompt.includes('Be extra concise.'));
  assert.ok(prompt.includes('Focus on Kigali cyber cafe trainees.'));
  assert.ok(prompt.includes('Trainee learning Windows 11'));
  assert.ok(prompt.includes('Use Kinyarwanda'));
  assert.ok(prompt.includes('Prefers keyboard shortcuts first'));
  assert.ok(prompt.includes('Deep Research Mode is enabled'));
  assert.ok(prompt.includes('Canvas Mode is enabled'));
});

test('buildChatSystemInstruction includes external OpenAI & Alibaba Cloud tool guidance', () => {
  const prompt = buildChatSystemInstruction({
    isAuthenticatedSubscriber: true,
    externalProviders: {
      openaiConfigured: true,
      alibabaCloudConfigured: false,
      alibabaRegion: 'intl',
    },
  });

  assert.ok(prompt.includes('delegate_to_openai'));
  assert.ok(prompt.includes('delegate_to_alibaba_cloud'));
  assert.ok(prompt.includes('check_external_provider_status'));
  assert.ok(prompt.includes('OpenAI API configured: true'));
  assert.ok(prompt.includes('Alibaba Cloud (DashScope) API configured: false'));
});

test('buildChatSystemInstruction blocks teaching and steps when unauthenticated', () => {
  const prompt = buildChatSystemInstruction({
    isAuthenticatedSubscriber: false,
  });

  assert.ok(prompt.includes('Pre-Subscription Casual Chat Policy'));
  assert.ok(prompt.includes('Do NOT teach, tutor, give step-by-step instructions'));
  assert.ok(!prompt.includes('IT & Cyber Cafe Training Specialist'));
  assert.ok(!prompt.includes('delegate_to_openai'));
  assert.ok(!prompt.includes('create_website_project'));
  assert.ok(!prompt.includes('OpenAI Agents API'));
});

test('CODING_AND_AGENTS_API_PROMPT equips authenticated subscribers with website links & Agents API mastery', () => {
  assert.ok(CODING_AND_AGENTS_API_PROMPT.includes('create_website_project'));
  assert.ok(CODING_AND_AGENTS_API_PROMPT.includes('OpenAI Agents API'));
  assert.ok(CODING_AND_AGENTS_API_PROMPT.includes('OpenAI-Beta: agents=v1'));
  assert.ok(CODING_AND_AGENTS_API_PROMPT.includes('programmatic_tool_calling'));

  const prompt = buildChatSystemInstruction({
    isAuthenticatedSubscriber: true,
  });
  assert.ok(prompt.includes('create_website_project'));
  assert.ok(prompt.includes('run_openai_agents_session'));
});

