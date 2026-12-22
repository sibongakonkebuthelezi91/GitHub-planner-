export type HealthStatus = 'healthy' | 'degraded' | 'failed';
export type AgentRunStatus = 'completed' | 'running' | 'warning' | 'failed';
export type SprintStatus = 'active' | 'upcoming' | 'completed';
export type RepoProtocol = 'https' | 'ssh';
export type SourceStatus = 'indexed' | 'syncing' | 'needs_docs' | 'disconnected';
export type WebhookDeliveryStatus = 'delivered' | 'failed';
export type EnvScope = 'Global' | 'Project';

export type NavKey =
  | 'dashboard'
  | 'sprints'
  | 'repositories'
  | 'rag'
  | 'webhooks'
  | 'settings';

export interface KpiSummary {
  sprintName: string;
  sprintDay: number;
  sprintTotalDays: number;
  sprintDates: string;
  openTasks: number;
  completedTasks: number;
  tasksDeltaLabel: string;
  healthyContainers: number;
  totalContainers: number;
  degradedContainerNote: string;
  docsIndexed: number;
  docsDeltaLabel: string;
}

export interface BurndownPoint {
  day: string;
  dayNumber: number;
  ideal: number;
  actual: number | null;
}

export interface ContainerStatus {
  id: string;
  name: string;
  image: string;
  repo: string;
  status: HealthStatus;
  latencyP95Ms: number;
  uptime: string;
  cpuPct: number;
  memoryMb: number;
  memoryLimitMb: number;
  lastChecked: string;
  region: string;
  message?: string;
}

export interface AgentRun {
  id: string;
  agent: string;
  workflow: string;
  repo: string;
  branch: string;
  status: AgentRunStatus;
  duration: string;
  tokensUsed: string;
  timestamp: string;
  summary: string;
}

export interface DashboardResponse {
  greeting: string;
  kpis: KpiSummary;
  burndown: BurndownPoint[];
  containers: ContainerStatus[];
  agentRuns: AgentRun[];
  lastUpdated: string;
}

export interface SprintMilestone {
  id: string;
  label: string;
  date: string;
  displayDate: string;
  sprintId: string;
  lane: 0 | 1;
  description: string;
}

export interface SprintTask {
  id: string;
  title: string;
  points: number;
  completed: boolean;
}

export interface SprintItem {
  id: string;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  displayRange: string;
  status: SprintStatus;
  totalPoints: number;
  completedPoints: number;
  openTasks: number;
  owner: string;
  repositoryId: string;
  repositoryName: string;
  tasks: SprintTask[];
}

export interface SprintSummaryCard {
  id: string;
  label: string;
  value: string;
  detail: string;
  accent: 'indigo' | 'emerald' | 'amber';
}

export interface SprintsResponse {
  windowStart: string;
  windowEnd: string;
  todayDate: string;
  todayLabel: string;
  selectedRepositoryId?: string | null;
  projects?: Array<{ id: string; name: string }>;
  sprints: SprintItem[];
  milestones: SprintMilestone[];
  summaryCards: SprintSummaryCard[];
}

export interface GenerateSprintsResponse {
  repositoryId: string;
  sprints: SprintItem[];
}

export interface RepositoryDoc {
  id: string;
  title: string;
  content: string;
  addedAt: string;
}

export interface RepositoryItem {
  id: string;
  name: string;
  owner: string;
  url: string;
  protocol: RepoProtocol;
  defaultBranch: string;
  status: HealthStatus;
  hasDocs: boolean;
  docs?: RepositoryDoc[];
  openPrs: number;
  openIssues: number;
  containersCount: number;
  lastSynced: string;
  language: string;
}

export interface RepositoryDetailResponse {
  repository: RepositoryItem;
  docs: RepositoryDoc[];
  agentRuns: AgentRun[];
  deliveries: WebhookEventLog[];
}

export interface BranchStatus {
  id: string;
  repo: string;
  branch: string;
  author: string;
  ahead: number;
  behind: number;
  ciStatus: HealthStatus;
  updatedAt: string;
  prNumber?: number;
}

export interface RepositoriesResponse {
  repositories: RepositoryItem[];
  branches: BranchStatus[];
  containers: ContainerStatus[];
  lastGlobalSync: string;
}

export interface PipelineStage {
  key: 'SOURCES' | 'PARSED' | 'CHUNKED' | 'EMBEDDED' | 'INDEXED';
  label: string;
  count: number;
  conversionPct: number;
  avgLatency: string;
}

export interface DocumentSource {
  id: string;
  name: string;
  type: 'GitHub Repo' | 'Google Drive' | 'Notion' | 'OpenAPI Spec';
  location: string;
  chunks: number;
  docsCount: number;
  status: SourceStatus;
  lastIndexed: string;
  warning?: string;
  linkedRepoId?: string;
}

export interface VectorStoreHealth {
  indexName: string;
  dimensions: number;
  queryLatencyP95Ms: number;
  recallAt10Pct: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  shardsHealthy: number;
  shardsTotal: number;
  freshness: string;
  lastReindexedAt: string;
  status: HealthStatus;
}

export interface RagResponse {
  pipeline: PipelineStage[];
  sources: DocumentSource[];
  indexedSourcesCount: number;
  vectorStore: VectorStoreHealth;
  lastReindex: string;
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  channel: 'Slack' | 'Email' | 'PagerDuty' | 'In-app';
  threshold: string;
  enabled: boolean;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  events: string[];
  active: boolean;
  lastStatus: number | null;
  lastTriggered: string;
  secretHint: string;
}

export interface WebhookEventLog {
  id: string;
  event: string;
  endpoint: string;
  repo: string;
  status: WebhookDeliveryStatus;
  httpCode: number;
  latencyMs: number;
  timestamp: string;
  payloadPreview: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  description: string;
  connected: boolean;
  accountLabel: string;
  lastSynced: string;
  scopes: string[];
}

export interface WebhooksResponse {
  filter: 'all' | 'delivered' | 'failed';
  alertRules: AlertRule[];
  integrations: IntegrationItem[];
  endpoints: WebhookEndpoint[];
  events: WebhookEventLog[];
  counts: {
    all: number;
    delivered: number;
    failed: number;
  };
}

export interface NotificationPreference {
  id: string;
  event: string;
  description: string;
  email: boolean;
  slack: boolean;
  inApp: boolean;
}

export interface NotificationSettings {
  paused: boolean;
  preferences: NotificationPreference[];
}

export interface EnvVariable {
  id: string;
  key: string;
  value: string;
  scope: EnvScope;
  updatedAt: string;
  updatedBy: string;
}

export interface SettingsResponse {
  integrations: IntegrationItem[];
  webhookEndpoints: WebhookEndpoint[];
  notifications: NotificationSettings;
  envVars: EnvVariable[];
}
