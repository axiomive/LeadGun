// API JSON shapes (dates arrive as ISO strings).
export type Lead = {
  id: string;
  externalId: string | null;
  name: string | null;
  username: string | null;
  profileUrl: string | null;
  platform: string;
  company: string | null;
  title: string | null;
  jobTitle: string | null;
  postContent: string | null;
  postUrl: string;
  postedAt: string | null;
  discoveredAt: string | null;
  leadScore: number | null;
  status: string;
  isSaved: boolean;
  isArchived: boolean;
  intentType: string | null;
  grade: string | null;
  heuristicScore: number | null;
  capabilities: string[];
  budget: string | null;
  reasoning: string | null;
  source: string | null;
  query: string | null;
  upvotes: number | null;
  comments: number | null;
  clientLocation: string | null;
  skills: string[];
  proposals: string | null;
  jobType: string | null;
  experienceLevel: string | null;
  duration: string | null;
  isWarm: boolean;
  classifiedBy: string | null;
  ageMs: number | null;
  ageDays: number | null;
  ageLabel: string | null;
  isFresh: boolean | null;
  isHealthy: boolean | null;
  freshness: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LeadActivity = {
  id: string;
  leadId: string;
  activityType: string;
  description: string | null;
  createdAt: string;
};

export type Outreach = {
  id: string;
  leadId: string;
  platform: string;
  messageContent: string;
  direction: string;
  status: string;
  sentAt: string | null;
  repliedAt: string | null;
  createdAt: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  createdAt: string;
};

export type Metrics = {
  total: number;
  today: number;
  week: number;
  uncontacted: number;
  saved: number;
  replied: number;
  interested: number;
  outreachCount: number;
};

type StatsActivity = LeadActivity & {
  lead?: Pick<Lead, "platform" | "username" | "title"> | null;
};

export type Stats = {
  metrics: Metrics;
  byPlatform: Array<{ platform: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
  latest: Lead[];
  activity: StatsActivity[];
};

export type LeadDetail = Lead & {
  activities: LeadActivity[];
  outreach: Outreach[];
};

export type ConversationSummary = {
  id: string;
  title: string | null;
  createdAt?: string;
  updatedAt: string;
};

export type ConversationDetail = ConversationSummary & {
  messages: Array<Pick<ChatMessage, "role" | "content">>;
};

export type ScrapeJobSummary = {
  id: string;
  status: string;
  sources?: string[];
  keywords: string[];
  leadIds: string[];
  createdAt?: string;
  updatedAt?: string;
};

export type ScrapeJobDetail = ScrapeJobSummary & {
  leads: Lead[];
};

export type LeadPatch = Partial<Pick<Lead, "status" | "isSaved" | "isArchived">> & {
  notes?: string;
};

export type ScraperSetting = {
  id: string;
  label: string;
  description: string;
  icon: string;
  enabled: boolean;
};
