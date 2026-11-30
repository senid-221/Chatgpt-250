import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeveloperPaymentPrompt,
  buildPreTaskAssistantMessage,
  buildSafeWhatsAppUrl,
  classifyUserMessageAsTask,
} from './developer-payment';

test('classifyUserMessageAsTask keeps greetings, small talk, and capability/service inquiries free', () => {
  const casualAndInquiryMessages = [
    'Muraho',
    'Muraho neza, amakuru yawe y’uyu munsi?',
    'Amakuru yawe?',
    'Mwaramutse, umeze ute?',
    'Hello!',
    'Hello my friend, how are you doing today?',
    'How are you doing?',
    'Murakoze cyane ku makuru meza',
    'Thank you',
    'Okay cool',
    'Who are you?',
    'Uri nde?',
    'Ukora iki?',
    'Ushobora gukora iki?',
    'Wabasha gukora iki mu kazi kawe?',
    'Utanga izihe serivisi?',
    'Ni izihe service utanga?',
    'Serivisi mutanga ni izihe mu Rwanda?',
    'Mbwira ibyo ukora na serivisi utanga.',
    'Ese mutanga serivisi za RRA, Irembo na PDF?',
    'What do you do? What services do you offer?',
    'Hi, what can you help me with?',
    'Tell me what services you provide',
    'Muraho! Ukora iki? Utanga izihe serivisi?',
    'Bonjour',
  ];

  for (const text of casualAndInquiryMessages) {
    assert.equal(
      classifyUserMessageAsTask({ text }),
      false,
      `Expected casual/inquiry message "${text}" NOT to be classified as a task`
    );
  }
});

test('classifyUserMessageAsTask triggers immediately for explicit actionable tasks', () => {
  const taskMessages = [
    'Nkorera declaration ya RRA',
    'Nkorerera CV yo gusaba akazi',
    'Kora declaration ya RRA',
    'Ndashaka gukora Gmail account',
    'Sobanura ibya Irembo',
    'Wabasha kunyigisha uko bakora RRA?',
    'Nyereka uko bakora Gmail account nshya',
    'Wamfashije guhuza PDF ebyiri?',
    'Wambwiye uko bakoresha Chrome Incognito?',
    'Wampaye ifoto y’umujyi wa Kigali?',
    'Wampaye file ya Excel irimo imibare?',
    'Muraho, mfasha gukora declaration ya RRA VAT',
    'Andika ibaruwa isaba akazi',
    'How do I split a PDF in Chrome?',
    'Write a TypeScript debounce function',
    'Nyigisha uko bakora Gmail account nshya',
    'Can you summarize the history of Kigali in 5 bullet points?',
  ];

  for (const text of taskMessages) {
    assert.equal(
      classifyUserMessageAsTask({ text }),
      true,
      `Expected task message "${text}" to be classified as a task`
    );
  }

  assert.equal(
    classifyUserMessageAsTask({
      text: 'Check this',
      attachments: [
        {
          id: 'att_1',
          name: 'tax.pdf',
          mimeType: 'application/pdf',
          size: 1024,
          kind: 'file',
        },
      ],
    }),
    true
  );
});

test('buildSafeWhatsAppUrl strictly enforces https://wa.me or https://api.whatsapp.com', () => {
  const cleanUrl = buildSafeWhatsAppUrl({
    rawNumber: '+250 788 123 456',
    message: 'Pay developer',
  });
  assert.ok(cleanUrl.startsWith('https://wa.me/250788123456?text='));

  const blockedEvilUrl = buildSafeWhatsAppUrl({
    rawNumber: '250788123456',
    rawUrlOverride: 'javascript:alert(1)',
    message: 'Pay developer',
  });
  assert.ok(blockedEvilUrl.startsWith('https://wa.me/250788123456?text='));

  const blockedPhishingDomain = buildSafeWhatsAppUrl({
    rawNumber: '250788123456',
    rawUrlOverride: 'https://evil.example.com/steal',
    message: 'Pay developer',
  });
  assert.ok(blockedPhishingDomain.startsWith('https://wa.me/250788123456?text='));
});

test('buildDeveloperPaymentPrompt requires 50,000 FRW annual subscription and User ID login before task execution', () => {
  const rwBefore = buildDeveloperPaymentPrompt({
    userText: 'Mfasha gukora declaration ya RRA',
    userEmail: 'client@example.com',
    stage: 'subscription_required',
    env: { DEVELOPER_NAME: 'Vincent', DEVELOPER_WHATSAPP_NUMBER: '+250788111222' } as unknown as NodeJS.ProcessEnv,
  });
  assert.equal(rwBefore.required, true);
  assert.equal(rwBefore.status, 'subscription_required');
  assert.equal(rwBefore.priceLabel, '50,000 FRW / ku mwaka');
  assert.equal(rwBefore.buttonLabel, 'Ishyura 50,000 FRW kuri WhatsApp');
  assert.equal(rwBefore.loginButtonLabel, 'Injira na User ID & Password');
  assert.ok(rwBefore.whatsappUrl.startsWith('https://wa.me/250788111222?text='));
  assert.ok(decodeURIComponent(rwBefore.whatsappUrl).includes('client@example.com'));

  const enBefore = buildDeveloperPaymentPrompt({
    userText: 'Write a Python script to merge PDFs',
    stage: 'subscription_required',
    env: { DEVELOPER_NAME: 'Vincent', DEVELOPER_WHATSAPP_NUMBER: '250788111222' } as unknown as NodeJS.ProcessEnv,
  });
  assert.equal(enBefore.status, 'subscription_required');
  assert.equal(enBefore.title, 'Annual AI Access · 50,000 FRW / annually');
  assert.equal(enBefore.buttonLabel, 'Pay 50,000 FRW via WhatsApp');
  assert.equal(enBefore.loginButtonLabel, 'Sign in with User ID & Password');

  const enPaid = buildDeveloperPaymentPrompt({
    userText: 'Write a Python script to merge PDFs',
    stage: 'paid',
    env: { DEVELOPER_NAME: 'Vincent', DEVELOPER_WHATSAPP_NUMBER: '250788111222' } as unknown as NodeJS.ProcessEnv,
  });
  assert.equal(enPaid.status, 'paid');
  assert.equal(enPaid.title, 'Annual access active · Vincent');

  const rwNotice = buildPreTaskAssistantMessage({
    userText: 'Mfasha gukora declaration ya RRA',
    env: { DEVELOPER_NAME: 'Vincent' } as unknown as NodeJS.ProcessEnv,
  });
  assert.ok(rwNotice.includes('50,000 FRW'));
  assert.ok(rwNotice.includes('User ID'));
  assert.ok(rwNotice.includes('Vincent'));
});
