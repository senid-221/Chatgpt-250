import { Attachment, DeveloperPaymentInfo, DeveloperPaymentStatus } from './types';

export type { DeveloperPaymentInfo, DeveloperPaymentStatus };

const DEFAULT_WHATSAPP_DIGITS = '250780000000';
const DEFAULT_DEVELOPER_NAME = 'AI Developer';

const GREETING_OR_SMALLTALK_CLAUSE_PATTERNS: RegExp[] = [
  /^(hi|hello|hey|yo|sup|howdy|greetings|good\s+(morning|afternoon|evening|night)|nice\s+to\s+meet\s+you)(\s+(there|friend|ai|chatgpt|everyone|team|my\s+friend))?$/i,
  /^(muraho(\s+neza)?|mwaramutse(\s+neza)?|mwiriwe(\s+neza)?|amakuru(\s+(yawe|yanyu|y['’]uyu\s+munsi|y['’]akazi|y['’]iminsi))?|bite(\s+se)?|umeze\s+ute|mumeze\s+mute|yego|oya|murakoze(\s+cyane)?|urakoze(\s+cyane)?|mwakoze(\s+cyane)?|ndashimira|ndabashimiye|ni\s+byiza(\s+cyane)?|nta\s+kibazo|sa\s*wa|nishimiye\s+kukumenya|ndumva\s+neza|ubu\s+ndumva\s+neza)$/i,
  /^(bonjour|salut|bonsoir|coucou|merci(\s+beaucoup)?|ça\s+va|comment\s+(vas[- ]tu|allez[- ]vous(\s+aujourd['’]hui)?)|enchanté)$/i,
  /^(thanks|thank\s+you(\s+so\s+much|\s+very\s+much)?|thx|ty|ok|okay|cool|nice|great|awesome|got\s+it|understood|noted|sure|alright|bye|goodbye|see\s+you|haha|lol|have\s+a\s+(good|great|nice)\s+day)$/i,
  /^(how\s+are\s+you(\s+doing(\s+today)?)?|how['’]?s\s+it\s+going|what['’]?s\s+up)$/i,
  /^(ndi\s+[a-z]{2,30}|my\s+name\s+is\s+[a-z]{2,30}|i['’]?m\s+[a-z]{2,30}|je\s+m['’]appelle\s+[a-z]{2,30})$/i,
];

const CAPABILITY_OR_SERVICE_INQUIRY_PATTERNS: RegExp[] = [
  /^(who\s+are\s+you|what\s+is\s+your\s+name|what\s+are\s+you|tell\s+me\s+about\s+yourself)$/i,
  /^(what\s+(do|can|does)\s+(you|this(\s+(ai|assistant|bot|app))?)\s+(do(\s+for\s+me)?|offer|provide|teach|help(\s+me)?\s+with|support|cover)|what\s+are\s+your\s+(services|features|capabilities|skills)|what\s+(services|tasks|things|help|topics)\s+do\s+you\s+(offer|provide|do|cover|support)|how\s+can\s+you\s+help(\s+me)?|what\s+can\s+you\s+help(\s+me)?\s+with|tell\s+me\s+(about\s+your\s+(services|capabilities|features)|what\s+(services|things|help)\s+you\s+(offer|provide|do)|what\s+you\s+(do|can\s+do|offer|provide))|do\s+you\s+(offer|provide|support|help\s+with)\s+.+)(\s+.*)?$/i,
  /^(uri\s+nde|witwa\s+nde|uri\s+iki|mbwira\s+uwo\s+uri\s+we)$/i,
  /^((ese\s+)?(ukora|ukorera|mukora|umara|wigisha|ufasha|mufasha|utabara|ushobora|wabasha)\s+(ib)?iki|(ese\s+)?(ushobora|wabasha|mushobora)\s+gukora\s+(ib)?iki|(ese\s+)?(utanga|mutanga)\s+(izihe\s+)?(serivisi|service|ubufasha)|ni\s+(izihe|ibiki)\s+(serivisi|service)\s+(utanga|mutanga)|(serivisi|service)\s+(utanga|mutanga)\s+ni\s+izihe|(ese\s+)?(ufasha|mufasha|utabara)\s+(mu\s+)?b?iki|(ese\s+)?iyi\s+ai\s+ikora\s+(ib)?iki|icyo\s+(iyi\s+ai|ukora)\s+ikora\s+ni\s+iki)(\s+.*)?$/i,
  /^((ndashaka|nshaka|ndi\s+gushaka)\s+kumenya\s+)?(mbwira|nyereka|sobanura|nsobanurira)\s+(ibyo\s+(ukora|mukora)|ibyo\s+(ushobora|wabasha)\s+gukora|uko\s+ukora|icyo\s+(ukora|iyi\s+ai\s+ikora)|(izihe\s+)?(serivisi|service)\s+(utanga|mutanga)|ubufasha\s+utanga)(\s+.*)?$/i,
  /^(nshaka|ndashaka|ndi\s+gushaka)\s+kumenya\s+(ibyo\s+(ukora|mukora)|icyo\s+(ukora|iyi\s+ai\s+ikora)|(serivisi|service)\s+(utanga|mutanga))(\s+.*)?$/i,
  /^(ese\s+(mutanga|utanga)\s+(serivisi|service)\s+z[ai]\s+.+|ese\s+(mufasha|ufasha)\s+(ku|muri|mu)\s+.+|ese\s+(ukora|mukora)\s+ibijyanye\s+n[ai]\s+.+)$/i,
  /^(que\s+fais[- ]tu|que\s+peux[- ]tu\s+faire|quels?\s+services?\s+(proposes[- ]tu|proposez[- ]vous|offrez[- ]vous)|comment\s+peux[- ]tu\s+m['’]aider|qui\s+es[- ]tu)(\s+.*)?$/i,
];

const KINYARWANDA_ACTION_TASK_PATTERN =
  /\b(kora|gukora|dukore|nkore|nkorera|nkorerera|nkorere|wankorera|wankoreye|dukorere|mukorere|unkorere|unkorera|ubaka|kubaka|nyubakira|wubake|tubake|nyereka|nyereke|wanyereka|wanyeretse|twereke|mwereke|unyereke|mfasha|wamfashije|wamfasha|dufashe|mumfashe|umfashe|nkeneye\s+ubufasha|ndashaka\s+ubufasha|wambwiye\s+uko|mbwira\s+uko|mbwira\s+uburyo|mbwira\s+ibya|nsobanurira|sobanura|nyigisha|kunyigisha|wanyigisha|tunyigishe|kwiga|wampaye|mpa|mpereza|mpera|nyoherereza|oherereza|andika|wandike|wandikiye|nyandikira|tegurira|ntegurira|tegura|hindura|mpindurira|hindurira|mfungurira|fungura|iyandikishe|andikisha|garura|huza|gabanya|kata|deklarasiyo|uburyo\s+bwo)\b/i;

const HOW_TO_REQUEST_PATTERN =
  /\b(how\s+(do|can|to|should)\s+i|how\s+to|uko\s+(bakora|nakora|wakora|bakoresha|nakoresha|wakoresha|basaba|nasaba|wasaba|bafungura|nafungura|bahindura|nahindura|bahuza|bagabanya|bakata|bamenya|bandika|nandika|bikora|byakorwa|yatangira|natangira)|step\s+by\s+step|steps\s+to|comment\s+(faire|créer|installer|configurer|déclarer|fusionner))\b/i;

const ENGLISH_FRENCH_ACTION_TASK_PATTERN =
  /\b(help\s+me|show\s+me|give\s+me|send\s+me|make\s+me|build\s+me|write\s+me|tell\s+me\s+how|explain\s+how|teach\s+me|guide\s+me|walk\s+me\s+through|can\s+you|could\s+you|would\s+you|please\s+(help|show|give|send|write|create|make|build|explain|split|merge|edit|fix|check|convert|generate|summarize|translate|analyze)|write|create|build|make|generate|draft|compose|code|program|script|debug|fix|refactor|design|draw|summarize|translate|analyze|calculate|solve|convert|merge|split|separate|edit|fill|compress|export|compare|plan|research|audit|format|setup|set\s+up|install|configure|declare|register|reset|recover|upload|download|render|explain|teach|aide[- ]moi|montre[- ]moi|donne[- ]moi|fais[- ]moi|écris[- ]moi)\b/i;

const ARTIFACT_OR_DOMAIN_REQUEST_PATTERN =
  /\b(ifoto|amafoto|photo|image|picture|file|amafishi|dosiye|document|pdf|spreadsheet|excel|word|powerpoint|cv|resume|ibaruwa|template|example|sample|tutorial|steps|guide|declaration|imisoro|umusoro|rra|etax|e-tax|irembo|gmail|email|chrome|mudasobwa|telefone|smartphone|android|iphone|website|webpage|landing\s+page|portfolio|app|code|script|sql|python|javascript|typescript|react|html|css|openai|alibaba|qwen|agents\s+api)\b/i;

const LEADING_GREETING_STRIP_PATTERN =
  /^(?:(?:hi|hello|hey|yo|bonjour|salut|bonsoir|muraho(?:\s+neza)?|mwaramutse(?:\s+neza)?|mwiriwe(?:\s+neza)?|amakuru(?:\s+(?:yawe|yanyu))?(?:\s+y['’](?:uyu\s+munsi|akazi|iminsi))?|umeze\s+ute|mumeze\s+mute|bite(?:\s+se)?|ni\s+byiza(?:\s+cyane)?|murakoze(?:\s+cyane)?|urakoze(?:\s+cyane)?|how\s+are\s+you(?:\s+doing)?|nice\s+to\s+meet\s+you)\b[\s,!:.-]*)+/i;

function isCasualOrInquiryClause(rawClause: string): boolean {
  const cleaned = rawClause
    .trim()
    .replace(/[?!.,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return true;

  const withoutGreeting = cleaned
    .replace(LEADING_GREETING_STRIP_PATTERN, '')
    .replace(/[?!.,;:]+$/g, '')
    .trim();
  if (!withoutGreeting) return true;

  for (const pattern of GREETING_OR_SMALLTALK_CLAUSE_PATTERNS) {
    if (pattern.test(cleaned) || pattern.test(withoutGreeting)) {
      return true;
    }
  }

  const hasExplicitExecutionIntent =
    HOW_TO_REQUEST_PATTERN.test(withoutGreeting) ||
    /\b(nkorera|nkorerera|nkorere|wankorera|wankoreye|dukorere|mukorere|wamfashije|mfasha\s+gukora|wambwiye\s+uko|wampaye|mpa|mpereza|nyoherereza|kunyigisha|nyigisha|wanyigisha|andika|wandike|tegura|tegurira|hindura|huza|gabanya|kata|write|create|build|generate|split|merge)\b/i.test(
      withoutGreeting
    );

  if (!hasExplicitExecutionIntent) {
    for (const pattern of CAPABILITY_OR_SERVICE_INQUIRY_PATTERNS) {
      if (pattern.test(cleaned) || pattern.test(withoutGreeting)) {
        return true;
      }
    }
  }

  return false;
}

export interface TaskClassificationInput {
  text: string;
  attachments?: Attachment[];
  webSearch?: boolean;
  deepResearch?: boolean;
  canvasMode?: boolean;
  reasonMode?: boolean;
}

export function classifyUserMessageAsTask(input: TaskClassificationInput): boolean {
  const trimmed = (input.text || '').trim();

  if (input.attachments && input.attachments.length > 0) {
    return true;
  }

  if (input.canvasMode || input.deepResearch || input.webSearch) {
    return true;
  }

  if (!trimmed) {
    return false;
  }

  // Split multi-sentence inputs (e.g. "Muraho! Ukora iki? Utanga izihe serivisi?")
  // on sentence delimiters while preserving comma-separated lists inside a single question.
  const clauses = trimmed
    .split(/[?!.;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (clauses.length > 0 && clauses.every((clause) => isCasualOrInquiryClause(clause))) {
    return false;
  }

  // Check clause-by-clause for explicit actionable tasks (ignoring pure casual/inquiry clauses).
  const actionableClauses = clauses.filter((clause) => !isCasualOrInquiryClause(clause));
  const targetText = actionableClauses.join(' ').trim();
  if (!targetText) {
    return false;
  }

  if (
    KINYARWANDA_ACTION_TASK_PATTERN.test(targetText) ||
    HOW_TO_REQUEST_PATTERN.test(targetText) ||
    ENGLISH_FRENCH_ACTION_TASK_PATTERN.test(targetText)
  ) {
    return true;
  }

  // Requests explicitly asking for a file, photo, PDF, document, or concrete work artifact
  if (
    ARTIFACT_OR_DOMAIN_REQUEST_PATTERN.test(targetText) &&
    !/^(ese\s+)?(hari|ufite|mufite|ukoresha|mukoresha)\b/i.test(targetText)
  ) {
    return true;
  }

  if (input.reasonMode && targetText.split(/\s+/).length >= 3) {
    return true;
  }

  return false;
}

export function normalizeWhatsAppDigits(raw: string | undefined): string {
  const digits = (raw || '').replace(/[^\d]/g, '');
  if (digits.length >= 8 && digits.length <= 15) {
    return digits;
  }
  return DEFAULT_WHATSAPP_DIGITS;
}

export function buildSafeWhatsAppUrl(params: {
  rawNumber?: string;
  rawUrlOverride?: string;
  message: string;
}): string {
  const encodedText = encodeURIComponent(params.message.slice(0, 400));

  if (params.rawUrlOverride) {
    try {
      const parsed = new URL(params.rawUrlOverride.trim());
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'wa.me' || parsed.hostname === 'api.whatsapp.com')
      ) {
        parsed.searchParams.set('text', params.message.slice(0, 400));
        return parsed.toString();
      }
    } catch {
      // Fall back to normalized digits URL below
    }
  }

  const digits = normalizeWhatsAppDigits(params.rawNumber);
  return `https://wa.me/${digits}?text=${encodedText}`;
}

export function detectUserLanguage(text: string): 'rw' | 'fr' | 'en' {
  const lower = (text || '').toLowerCase();
  if (
    /\b(ndashaka|muraho|mwaramutse|mwiriwe|amakuru|mfasha|wamfasha|wamfashije|nyigisha|andika|kora|gukora|ukora|dukore|nkorera|nkorerera|nyereka|wambwiye|wampaye|ifoto|serivisi|imisoro|umusoro|mudasobwa|irembo|nyamuneka|ishyura|rwanda|cyane|kandi|uko\s+bakora|uko\s+nakora|ibaruwa|konti)\b/i.test(
      lower
    )
  ) {
    return 'rw';
  }
  if (/\b(bonjour|merci|comment|je\s+veux|pouvez|aider|écrire|créer)\b/i.test(lower)) {
    return 'fr';
  }
  return 'en';
}

export const ANNUAL_PRICE_FRW = 50000;
export const ANNUAL_PRICE_LABEL_EN = '50,000 FRW / annually';
export const ANNUAL_PRICE_LABEL_RW = '50,000 FRW / ku mwaka';
export const ANNUAL_PRICE_LABEL_FR = '50 000 FRW / an';

export function buildPreTaskAssistantMessage(params: {
  userText: string;
  env?: NodeJS.ProcessEnv;
}): string {
  const env = params.env ?? process.env;
  const developerName = (env.DEVELOPER_NAME || '').trim() || DEFAULT_DEVELOPER_NAME;
  const lang = detectUserLanguage(params.userText);

  if (lang === 'rw') {
    return `Kugira ngo AI igukorere ibikorwa (tasks), usabwa kubanza kugura uburyo bwo kuyikoresha umwaka wose (**50,000 FRW / ku mwaka**). Andika **Email** yawe hasi maze ukande **Ishyura 50,000 FRW kuri WhatsApp** ubwire Developer (**${developerName}**) aguhe **User ID** na **Password**, cyangwa ukande **Injira na User ID** niba usanzwe ufite konti.`;
  }

  if (lang === 'fr') {
    return `Pour exécuter des tâches avec l'IA, un abonnement annuel de **50 000 FRW / an** est requis. Saisissez votre **e-mail** ci-dessous et cliquez sur **Payer 50 000 FRW via WhatsApp** pour recevoir votre **User ID** et votre **mot de passe** auprès de **${developerName}**, ou connectez-vous si vous avez déjà un compte.`;
  }

  return `To run AI tasks, an annual subscription of **50,000 FRW / annually** is required first. Enter your **email** below and click **Pay 50,000 FRW via WhatsApp** to message **${developerName}** and receive your **User ID** and **Password**, or click **Sign in with User ID** if you already have credentials.`;
}

export function buildDeveloperPaymentPrompt(params: {
  userText: string;
  userEmail?: string;
  stage?: DeveloperPaymentStatus;
  env?: NodeJS.ProcessEnv;
}): DeveloperPaymentInfo {
  const env = params.env ?? process.env;
  const developerName = (env.DEVELOPER_NAME || '').trim() || DEFAULT_DEVELOPER_NAME;
  const customNote = (env.DEVELOPER_PAYMENT_NOTE || '').trim();
  const lang = detectUserLanguage(params.userText);
  const status: DeveloperPaymentStatus = params.stage || 'subscription_required';
  const emailPart = params.userEmail?.trim() ? ` Email: ${params.userEmail.trim()}.` : '';

  const taskPreview = (params.userText || '').trim().replace(/\s+/g, ' ').slice(0, 120);

  if (lang === 'rw') {
    const prefilledMsg = `Muraho ${developerName}, ndashaka kwishyura ifatabuguzi ry'umwaka (50,000 FRW / annually) kugira ngo mpabwe User ID na Password byo gukoresha AI.${emailPart} Igikorwa nshaka gukora: "${taskPreview || 'Task'}".`;
    return {
      required: true,
      status,
      developerName,
      priceLabel: ANNUAL_PRICE_LABEL_RW,
      title:
        status === 'paid'
          ? `Konti y'umwaka irafunguye · ${developerName}`
          : `Ifatabuguzi ry'umwaka (${ANNUAL_PRICE_LABEL_RW})`,
      description:
        status === 'paid'
          ? 'Ufite uburenganzira busesuye bwo gukoresha AI mu bikorwa byose.'
          : customNote ||
            'Shyiramo Email yawe wohereze ubutumwa kuri WhatsApp wishyure 50,000 FRW ku mwaka uhabwe User ID na Password, cyangwa winjire niba usanzwe ubifite.',
      buttonLabel: 'Ishyura 50,000 FRW kuri WhatsApp',
      loginButtonLabel: 'Injira na User ID & Password',
      whatsappOpenedHint:
        'WhatsApp ifunguye. Numara kwishyura 50,000 FRW no guhabwa User ID na Password na Admin, kanda "Injira na User ID & Password".',
      paidLabel: `Ifatabuguzi ryemejwe · ${ANNUAL_PRICE_LABEL_RW}`,
      whatsappUrl: buildSafeWhatsAppUrl({
        rawNumber: env.DEVELOPER_WHATSAPP_NUMBER,
        rawUrlOverride: env.DEVELOPER_WHATSAPP_URL,
        message: prefilledMsg,
      }),
      taskSummary: taskPreview,
    };
  }

  if (lang === 'fr') {
    const prefilledMsg = `Bonjour ${developerName}, je souhaite payer l'abonnement annuel (50 000 FRW / an) pour obtenir mon User ID et mot de passe.${emailPart} Tâche souhaitée : "${taskPreview || 'Tâche'}".`;
    return {
      required: true,
      status,
      developerName,
      priceLabel: ANNUAL_PRICE_LABEL_FR,
      title:
        status === 'paid'
          ? `Abonnement annuel actif · ${developerName}`
          : `Abonnement annuel (${ANNUAL_PRICE_LABEL_FR})`,
      description:
        status === 'paid'
          ? 'Votre compte est actif avec accès complet aux tâches IA.'
          : customNote ||
            "Entrez votre e-mail et payez 50 000 FRW/an via WhatsApp pour recevoir votre User ID et mot de passe, ou connectez-vous si vous en avez déjà un.",
      buttonLabel: 'Payer 50 000 FRW via WhatsApp',
      loginButtonLabel: 'Se connecter (User ID)',
      whatsappOpenedHint:
        'WhatsApp ouvert. Après paiement de 50 000 FRW et réception de vos identifiants, connectez-vous ci-dessous.',
      paidLabel: `Abonnement actif · ${ANNUAL_PRICE_LABEL_FR}`,
      whatsappUrl: buildSafeWhatsAppUrl({
        rawNumber: env.DEVELOPER_WHATSAPP_NUMBER,
        rawUrlOverride: env.DEVELOPER_WHATSAPP_URL,
        message: prefilledMsg,
      }),
      taskSummary: taskPreview,
    };
  }

  const prefilledMsg = `Hello ${developerName}, I would like to pay the annual AI subscription (50,000 FRW / annually) to receive my User ID and Password.${emailPart} Task requested: "${taskPreview || 'Task'}".`;
  return {
    required: true,
    status,
    developerName,
    priceLabel: ANNUAL_PRICE_LABEL_EN,
    title:
      status === 'paid'
        ? `Annual access active · ${developerName}`
        : `Annual AI Access · ${ANNUAL_PRICE_LABEL_EN}`,
    description:
      status === 'paid'
        ? 'Your annual subscription is active with full AI task access.'
        : customNote ||
          'Enter your email and pay 50,000 FRW / annually via WhatsApp to receive your User ID & Password from the developer, or sign in if you already have credentials.',
    buttonLabel: 'Pay 50,000 FRW via WhatsApp',
    loginButtonLabel: 'Sign in with User ID & Password',
    whatsappOpenedHint:
      'WhatsApp opened. Once you pay 50,000 FRW and receive your User ID & Password, sign in below.',
    paidLabel: `Annual access active · ${ANNUAL_PRICE_LABEL_EN}`,
    whatsappUrl: buildSafeWhatsAppUrl({
      rawNumber: env.DEVELOPER_WHATSAPP_NUMBER,
      rawUrlOverride: env.DEVELOPER_WHATSAPP_URL,
      message: prefilledMsg,
    }),
    taskSummary: taskPreview,
  };
}
