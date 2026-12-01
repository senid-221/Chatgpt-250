export type ThemePreference = 'system' | 'light' | 'dark';

export type ModelId = 'gpt-4o' | 'o3-mini' | 'gpt-4.5' | 'gpt-4o-mini';

export interface ChatModelOption {
  id: ModelId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  supportsReasoning: boolean;
  supportsSearch: boolean;
  supportsVision: boolean;
  badge?: string;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'text' | 'file';
  dataUrl?: string; // base64 data URL for images or binary
  textContent?: string; // decoded text for code/txt/md/csv/json
}

export interface GroundingSource {
  title: string;
  url: string;
  domain: string;
}

export interface CanvasArtifact {
  id: string;
  title: string;
  language: string; // e.g., 'markdown', 'tsx', 'typescript', 'html', 'python', 'javascript'
  content: string;
  versions: string[];
  versionIndex: number;
  updatedAt: number;
}

export type DeveloperPaymentStatus = 'subscription_required' | 'payment_required' | 'paid';

export interface DeveloperPaymentInfo {
  required: true;
  status?: DeveloperPaymentStatus;
  developerName: string;
  title: string;
  description: string;
  priceLabel?: string;
  buttonLabel: string;
  loginButtonLabel?: string;
  whatsappOpenedHint?: string;
  paidLabel?: string;
  whatsappUrl: string;
  taskSummary: string;
}

export interface AuthenticatedSubscriber {
  userId: string;
  email: string;
  fullName: string;
  planLabel: string;
  amountFrw: number;
  status: 'active' | 'revoked';
  createdAt: number;
  expiresAt: number;
  lastLoginAt: number | null;
}

export interface GeneratedSiteSummary {
  siteId: string;
  title: string;
  description: string;
  previewPath: string;
  editorPath: string;
  previewUrl?: string;
  editorUrl?: string;
  updatedAt: number;
}

export interface WorkspaceFile {
  path: string;
  content: string;
}

export interface WorkspaceHistoryEntry {
  id: string;
  label: string;
  createdAt: number;
  title: string;
  files: WorkspaceFile[];
}

export interface GeneratedSite extends GeneratedSiteSummary {
  ownerUserId: string;
  html: string;
  css: string;
  js: string;
  files?: WorkspaceFile[];
  history?: WorkspaceHistoryEntry[];
  createdAt: number;
}

export interface MessageNode {
  id: string;
  parentId: string | null;
  role: 'user' | 'assistant';
  content: string;
  thought?: string;
  thoughtDurationSec?: number;
  attachments?: Attachment[];
  sources?: GroundingSource[];
  developerPayment?: DeveloperPaymentInfo;
  generatedSites?: GeneratedSiteSummary[];
  canvasArtifactId?: string;
  modelId?: ModelId;
  feedback?: 'up' | 'down' | null;
  isError?: boolean;
  createdAt: number;
  childrenIds: string[];
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  archived: boolean;
  isTemporary?: boolean;
  modelId: ModelId;
  projectId?: string | null;
  gptId?: string | null;
  rootNodeIds: string[]; // top-level user message node IDs
  nodes: Record<string, MessageNode>;
  selectedChildByParent: Record<string, string>; // key '__root__' for rootNodeIds, otherwise parent node id
  artifacts: Record<string, CanvasArtifact>;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  instructions: string;
  color: string;
  createdAt: number;
}

export interface CustomGPT {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: 'Productivity' | 'Programming' | 'Writing' | 'Research' | 'Lifestyle' | 'Custom';
  author: string;
  systemPrompt: string;
  starterPrompts: string[];
  accentColor: string;
  isUserCreated?: boolean;
}

export interface CustomInstructions {
  aboutUser: string;
  responseStyle: string;
  enabled: boolean;
}

export interface MemoryItem {
  id: string;
  text: string;
  createdAt: number;
}

export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface AppSettings {
  theme: ThemePreference;
  showFollowUpSuggestions: boolean;
  showCodeLineNumbers: boolean;
  memoryEnabled: boolean;
  voice: VoiceName;
  userName: string;
  userEmail: string;
  plan: 'Plus' | 'Free';
}

export interface DateGroup {
  label: string;
  items: Conversation[];
}

export interface SearchResult {
  conversationId: string;
  title: string;
  snippet: string;
  updatedAt: number;
  matchInTitle: boolean;
}

export interface SiblingInfo {
  index: number; // 1-based
  total: number;
  siblingIds: string[];
}
