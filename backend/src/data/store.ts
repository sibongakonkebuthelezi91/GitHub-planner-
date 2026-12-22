import crypto from 'node:crypto';
import type {
  AgentRun,
  AgentRunStatus,
  AppDatabase,
  EnvScope,
  EnvVariable,
  PipelineStage,
  RepoProtocol,
  RepositoryDoc,
  RepositoryItem,
  SprintItem,
  SprintSummaryCard,
  WebhookEndpoint,
  WebhookEventLog,
} from '../types.js';

/**
 * In-memory state store shaped like future Drizzle ORM repository queries.
 * Swap these functions with PostgreSQL + Drizzle calls without changing route handlers.
 */
const state: AppDatabase = {
  meta: {
    lastGlobalSync: '2026-12-20T14:12:00Z',
    lastRagReindex: '2026-12-20T13:48:00Z',
    docsIndexed: 1284,
    openTasks: 48,
    completedTasks: 36,
  },
  burndown: [
    { day: 'Day 1', dayNumber: 1, ideal: 84, actual: 84 },
    { day: 'Day 2', dayNumber: 2, ideal: 75, actual: 79 },
    { day: 'Day 3', dayNumber: 3, ideal: 66, actual: 71 },
    { day: 'Day 4', dayNumber: 4, ideal: 57, actual: 64 },
    { day: 'Day 5', dayNumber: 5, ideal: 48, actual: 56 },
    { day: 'Day 6', dayNumber: 6, ideal: 39, actual: 48 },
    { day: 'Day 7', dayNumber: 7, ideal: 30, actual: null },
    { day: 'Day 8', dayNumber: 8, ideal: 20, actual: null },
    { day: 'Day 9', dayNumber: 9, ideal: 10, actual: null },
    { day: 'Day 10', dayNumber: 10, ideal: 0, actual: null },
  ],
  containers: [
    {
      id: 'ctr-api-gw',
      name: 'planner-api',
      image: 'ghcr.io/sibongakonke/planner-api:2.4.1',
      repo: 'planner-core',
      status: 'healthy',
      latencyP95Ms: 42,
      uptime: '99.98%',
      cpuPct: 24,
      memoryMb: 412,
      memoryLimitMb: 1024,
      lastChecked: '14s ago',
      region: 'eu-west-1',
    },
    {
      id: 'ctr-web-app',
      name: 'planner-web',
      image: 'ghcr.io/sibongakonke/planner-web:2.4.1',
      repo: 'planner-web',
      status: 'healthy',
      latencyP95Ms: 28,
      uptime: '99.99%',
      cpuPct: 16,
      memoryMb: 248,
      memoryLimitMb: 512,
      lastChecked: '14s ago',
      region: 'eu-west-1',
    },
    {
      id: 'ctr-agent-orch',
      name: 'sprint-agent',
      image: 'ghcr.io/sibongakonke/sprint-agent:1.9.0',
      repo: 'agent-runtime',
      status: 'healthy',
      latencyP95Ms: 118,
      uptime: '99.94%',
      cpuPct: 41,
      memoryMb: 864,
      memoryLimitMb: 2048,
      lastChecked: '18s ago',
      region: 'eu-west-1',
    },
    {
      id: 'ctr-vec-worker',
      name: 'vector-worker',
      image: 'ghcr.io/sibongakonke/vector-worker:3.1.2',
      repo: 'rag-pipeline',
      status: 'degraded',
      latencyP95Ms: 340,
      uptime: '98.42%',
      cpuPct: 86,
      memoryMb: 1840,
      memoryLimitMb: 2048,
      lastChecked: '9s ago',
      region: 'eu-west-1',
      message: 'Elevated embedding queue depth (142 pending chunks)',
    },
    {
      id: 'ctr-gh-sync',
      name: 'github-sync',
      image: 'ghcr.io/sibongakonke/github-sync:1.5.4',
      repo: 'planner-core',
      status: 'healthy',
      latencyP95Ms: 64,
      uptime: '99.96%',
      cpuPct: 19,
      memoryMb: 310,
      memoryLimitMb: 1024,
      lastChecked: '12s ago',
      region: 'eu-west-1',
    },
    {
      id: 'ctr-pg-vector',
      name: 'pgvector-db',
      image: 'pgvector/pgvector:pg17',
      repo: 'infra-manifests',
      status: 'healthy',
      latencyP95Ms: 19,
      uptime: '99.99%',
      cpuPct: 33,
      memoryMb: 2980,
      memoryLimitMb: 4096,
      lastChecked: '11s ago',
      region: 'eu-west-1',
    },
    {
      id: 'ctr-redis',
      name: 'queue-redis',
      image: 'redis:7.4-alpine',
      repo: 'infra-manifests',
      status: 'healthy',
      latencyP95Ms: 6,
      uptime: '100.0%',
      cpuPct: 9,
      memoryMb: 186,
      memoryLimitMb: 512,
      lastChecked: '10s ago',
      region: 'eu-west-1',
    },
    {
      id: 'ctr-webhook-disp',
      name: 'webhook-relay',
      image: 'ghcr.io/sibongakonke/webhook-relay:1.2.8',
      repo: 'planner-core',
      status: 'healthy',
      latencyP95Ms: 53,
      uptime: '99.91%',
      cpuPct: 14,
      memoryMb: 214,
      memoryLimitMb: 512,
      lastChecked: '15s ago',
      region: 'eu-west-1',
    },
  ],
  agentRuns: [
    {
      id: 'run-9482',
      agent: 'Sprint Planner',
      workflow: 'Rebalance Sprint 14 blockers',
      repo: 'planner-core',
      branch: 'feat/sprint-velocity',
      status: 'completed',
      duration: '12.4s',
      tokensUsed: '18.2k',
      timestamp: '6m ago',
      summary: 'Reprioritized 4 stale PR tasks and updated burndown forecast.',
    },
    {
      id: 'run-9481',
      agent: 'Doc Indexer',
      workflow: 'Incremental Markdown sync',
      repo: 'rag-pipeline',
      branch: 'main',
      status: 'warning',
      duration: '44.8s',
      tokensUsed: '61.5k',
      timestamp: '22m ago',
      summary: 'Indexed 38 chunks; vector-worker spiked to 340 ms p95.',
    },
    {
      id: 'run-9480',
      agent: 'PR Reviewer',
      workflow: 'Schema drift & migration check',
      repo: 'planner-web',
      branch: 'fix/timeline-axis',
      status: 'completed',
      duration: '8.1s',
      tokensUsed: '9.4k',
      timestamp: '49m ago',
      summary: 'Verified TypeScript types and zero breaking API contracts.',
    },
    {
      id: 'run-9479',
      agent: 'Triage Bot',
      workflow: 'Label & assign new issues',
      repo: 'agent-runtime',
      branch: 'main',
      status: 'running',
      duration: '3.2s',
      tokensUsed: '4.1k',
      timestamp: 'Just now',
      summary: 'Classifying 3 incoming webhook payloads against Sprint 15 scope.',
    },
    {
      id: 'run-9478',
      agent: 'Release Notes',
      workflow: 'Draft v2.4.1 changelog',
      repo: 'planner-core',
      branch: 'release/2.4.1',
      status: 'completed',
      duration: '15.9s',
      tokensUsed: '22.8k',
      timestamp: '2h ago',
      summary: 'Generated summary across 14 merged pull requests.',
    },
    {
      id: 'run-9477',
      agent: 'Doc Indexer',
      workflow: 'Google Drive OAuth pull',
      repo: 'docs-hub',
      branch: 'main',
      status: 'failed',
      duration: '2.0s',
      tokensUsed: '0',
      timestamp: '3h ago',
      summary: 'Token expired (401 invalid_grant). Reconnect required in RAG docs.',
    },
  ],
  sprints: [
    {
      id: 'sprint-14',
      name: 'Sprint 14',
      goal: 'Stabilize vector ingestion queue & finalize dashboard telemetry',
      startDate: '2026-12-14',
      endDate: '2026-12-27',
      displayRange: '14 Dec – 27 Dec',
      status: 'active',
      totalPoints: 84,
      completedPoints: 36,
      openTasks: 48,
      owner: 'Sibongakonke B.',
      repositoryId: 'repo-core',
      repositoryName: 'planner-core',
      tasks: [
        { id: 'task-14-1', title: 'Cap vector worker queue batch size & add backpressure', points: 13, completed: true },
        { id: 'task-14-2', title: 'Expose p95 latency metrics on /api/dashboard', points: 13, completed: true },
        { id: 'task-14-3', title: 'Verify GitHub webhook HMAC-SHA256 signature flow', points: 10, completed: true },
        { id: 'task-14-4', title: 'Add retry backoff for degraded rag-pipeline embeds', points: 20, completed: false },
        { id: 'task-14-5', title: 'Wire VoltAgent run summaries into repository drawer', points: 15, completed: false },
        { id: 'task-14-6', title: 'Finalize sprint burndown telemetry snapshot job', points: 13, completed: false },
      ],
    },
    {
      id: 'sprint-15',
      name: 'Sprint 15',
      goal: 'Multi-repo webhook rules, retry queues, and beta cut prep',
      startDate: '2026-12-28',
      endDate: '2027-01-10',
      displayRange: '28 Dec – 10 Jan',
      status: 'upcoming',
      totalPoints: 76,
      completedPoints: 8,
      openTasks: 29,
      owner: 'Thabo M.',
      repositoryId: 'repo-core',
      repositoryName: 'planner-core',
      tasks: [
        { id: 'task-15-1', title: 'Draft multi-repo alert routing specification', points: 8, completed: true },
        { id: 'task-15-2', title: 'Implement dead-letter retry queue for failed webhooks', points: 21, completed: false },
        { id: 'task-15-3', title: 'Add per-repo webhook secret verification overrides', points: 17, completed: false },
        { id: 'task-15-4', title: 'Tag private beta release candidates and changelog', points: 15, completed: false },
        { id: 'task-15-5', title: 'Run end-to-end webhook replay smoke tests', points: 15, completed: false },
      ],
    },
    {
      id: 'sprint-16',
      name: 'Sprint 16',
      goal: 'Design freeze polish, mobile drawer UX, and recall tuning',
      startDate: '2027-01-11',
      endDate: '2027-01-24',
      displayRange: '11 Jan – 24 Jan',
      status: 'upcoming',
      totalPoints: 72,
      completedPoints: 0,
      openTasks: 24,
      owner: 'Naledi K.',
      repositoryId: 'repo-web',
      repositoryName: 'planner-web',
      tasks: [
        { id: 'task-16-1', title: 'Polish responsive drawer gestures on mobile viewports', points: 18, completed: false },
        { id: 'task-16-2', title: 'Lock obsidian design tokens and contrast audit', points: 18, completed: false },
        { id: 'task-16-3', title: 'Improve keyboard navigation across calendar views', points: 16, completed: false },
        { id: 'task-16-4', title: 'Benchmark RAG recall@10 query filtering UI', points: 20, completed: false },
      ],
    },
    {
      id: 'sprint-17',
      name: 'Sprint 17',
      goal: 'Beta submission, load testing, and SOC2 audit logging',
      startDate: '2027-01-25',
      endDate: '2027-02-07',
      displayRange: '25 Jan – 7 Feb',
      status: 'upcoming',
      totalPoints: 68,
      completedPoints: 0,
      openTasks: 19,
      owner: 'Sibongakonke B.',
      repositoryId: 'repo-rag',
      repositoryName: 'rag-pipeline',
      tasks: [
        { id: 'task-17-1', title: 'Load test concurrent embedding workers at 5x peak', points: 20, completed: false },
        { id: 'task-17-2', title: 'Add structured audit logs for document ingestion', points: 16, completed: false },
        { id: 'task-17-3', title: 'Automate Google Drive OAuth refresh alert checks', points: 16, completed: false },
        { id: 'task-17-4', title: 'Package beta partner evaluation checklist', points: 16, completed: false },
      ],
    },
    {
      id: 'sprint-18',
      name: 'Sprint 18',
      goal: 'Launch readiness, release runbooks, and GA rollout',
      startDate: '2027-02-08',
      endDate: '2027-02-14',
      displayRange: '8 Feb – 14 Feb',
      status: 'upcoming',
      totalPoints: 40,
      completedPoints: 0,
      openTasks: 11,
      owner: 'Sibongakonke B.',
      repositoryId: 'repo-infra',
      repositoryName: 'infra-manifests',
      tasks: [
        { id: 'task-18-1', title: 'Write zero-downtime pgvector migration runbook', points: 14, completed: false },
        { id: 'task-18-2', title: 'Validate staging-to-prod Terraform plan diff', points: 14, completed: false },
        { id: 'task-18-3', title: 'Publish GA rollout notes and on-call escalation guide', points: 12, completed: false },
      ],
    },
  ],
  milestones: [
    {
      id: 'ms-beta-cut',
      label: 'Beta cut',
      date: '2027-01-09',
      displayDate: '9 Jan',
      sprintId: 'sprint-15',
      lane: 0,
      description: 'Code freeze for private beta testers and container tagging.',
    },
    {
      id: 'ms-design-freeze',
      label: 'Design freeze',
      date: '2027-01-22',
      displayDate: '22 Jan',
      sprintId: 'sprint-16',
      lane: 1,
      description: 'Lock dark-mode design tokens, responsive views, and accessibility.',
    },
    {
      id: 'ms-beta-submit',
      label: 'Beta submit',
      date: '2027-01-29',
      displayDate: '29 Jan',
      sprintId: 'sprint-17',
      lane: 0,
      description: 'Submit release candidate for external partner evaluation.',
    },
    {
      id: 'ms-launch',
      label: 'Launch',
      date: '2027-02-12',
      displayDate: '12 Feb',
      sprintId: 'sprint-18',
      lane: 1,
      description: 'Public GA launch of Planner v2.5 with RAG v3 indexing.',
    },
  ],
  repositories: [
    {
      id: 'repo-core',
      name: 'planner-core',
      owner: 'sibongakonke',
      url: 'https://github.com/sibongakonke/planner-core.git',
      protocol: 'https',
      defaultBranch: 'main',
      status: 'healthy',
      hasDocs: true,
      openPrs: 6,
      openIssues: 19,
      containersCount: 3,
      lastSynced: '4m ago',
      language: 'TypeScript',
    },
    {
      id: 'repo-web',
      name: 'planner-web',
      owner: 'sibongakonke',
      url: 'https://github.com/sibongakonke/planner-web.git',
      protocol: 'https',
      defaultBranch: 'main',
      status: 'healthy',
      hasDocs: true,
      openPrs: 4,
      openIssues: 12,
      containersCount: 1,
      lastSynced: '4m ago',
      language: 'TypeScript',
    },
    {
      id: 'repo-rag',
      name: 'rag-pipeline',
      owner: 'sibongakonke',
      url: 'git@github.com:sibongakonke/rag-pipeline.git',
      protocol: 'ssh',
      defaultBranch: 'main',
      status: 'degraded',
      hasDocs: true,
      openPrs: 3,
      openIssues: 8,
      containersCount: 1,
      lastSynced: '7m ago',
      language: 'Python',
    },
    {
      id: 'repo-agent',
      name: 'agent-runtime',
      owner: 'sibongakonke',
      url: 'git@github.com:sibongakonke/agent-runtime.git',
      protocol: 'ssh',
      defaultBranch: 'main',
      status: 'healthy',
      hasDocs: false,
      openPrs: 2,
      openIssues: 6,
      containersCount: 1,
      lastSynced: '11m ago',
      language: 'TypeScript',
    },
    {
      id: 'repo-infra',
      name: 'infra-manifests',
      owner: 'sibongakonke',
      url: 'https://github.com/sibongakonke/infra-manifests.git',
      protocol: 'https',
      defaultBranch: 'main',
      status: 'healthy',
      hasDocs: true,
      openPrs: 1,
      openIssues: 3,
      containersCount: 2,
      lastSynced: '18m ago',
      language: 'HCL',
    },
  ],
  branches: [
    {
      id: 'br-1',
      repo: 'planner-core',
      branch: 'feat/sprint-velocity',
      author: 'Sibongakonke B.',
      ahead: 7,
      behind: 1,
      ciStatus: 'healthy',
      updatedAt: '12m ago',
      prNumber: 412,
    },
    {
      id: 'br-2',
      repo: 'rag-pipeline',
      branch: 'perf/batch-embeddings',
      author: 'Naledi K.',
      ahead: 11,
      behind: 4,
      ciStatus: 'degraded',
      updatedAt: '28m ago',
      prNumber: 187,
    },
    {
      id: 'br-3',
      repo: 'planner-web',
      branch: 'fix/timeline-axis',
      author: 'Thabo M.',
      ahead: 4,
      behind: 0,
      ciStatus: 'healthy',
      updatedAt: '44m ago',
      prNumber: 309,
    },
    {
      id: 'br-4',
      repo: 'agent-runtime',
      branch: 'chore/prompt-evals',
      author: 'Sibongakonke B.',
      ahead: 3,
      behind: 6,
      ciStatus: 'healthy',
      updatedAt: '1h ago',
      prNumber: 94,
    },
    {
      id: 'br-5',
      repo: 'infra-manifests',
      branch: 'feat/pgvector-hnsw',
      author: 'Kabelo D.',
      ahead: 5,
      behind: 2,
      ciStatus: 'healthy',
      updatedAt: '2h ago',
      prNumber: 62,
    },
  ],
  documentSources: [
    {
      id: 'src-core',
      name: 'planner-core / docs',
      type: 'GitHub Repo',
      location: 'sibongakonke/planner-core/docs',
      chunks: 4820,
      docsCount: 412,
      status: 'indexed',
      lastIndexed: '18m ago',
      linkedRepoId: 'repo-core',
    },
    {
      id: 'src-web',
      name: 'planner-web / docs',
      type: 'GitHub Repo',
      location: 'sibongakonke/planner-web/docs',
      chunks: 2140,
      docsCount: 238,
      status: 'indexed',
      lastIndexed: '24m ago',
      linkedRepoId: 'repo-web',
    },
    {
      id: 'src-rag',
      name: 'rag-pipeline / guides',
      type: 'GitHub Repo',
      location: 'sibongakonke/rag-pipeline/guides',
      chunks: 3095,
      docsCount: 284,
      status: 'indexed',
      lastIndexed: '22m ago',
      linkedRepoId: 'repo-rag',
    },
    {
      id: 'src-agent',
      name: 'agent-runtime',
      type: 'GitHub Repo',
      location: 'sibongakonke/agent-runtime',
      chunks: 0,
      docsCount: 0,
      status: 'needs_docs',
      lastIndexed: 'Never',
      warning: 'Missing /docs directory in linked repository',
      linkedRepoId: 'repo-agent',
    },
    {
      id: 'src-gdrive',
      name: 'Product Specs & RFCs',
      type: 'Google Drive',
      location: 'drive://Planner-Team/RFCs-2026',
      chunks: 1612,
      docsCount: 186,
      status: 'disconnected',
      lastIndexed: '3h ago',
      warning: 'OAuth refresh token expired — reconnect required',
    },
    {
      id: 'src-notion',
      name: 'Engineering Handbook',
      type: 'Notion',
      location: 'notion://workspace/eng-handbook',
      chunks: 1120,
      docsCount: 118,
      status: 'indexed',
      lastIndexed: '1h ago',
    },
    {
      id: 'src-openapi',
      name: 'Planner REST OpenAPI 3.1',
      type: 'OpenAPI Spec',
      location: 'https://api.planner.dev/openapi.json',
      chunks: 418,
      docsCount: 46,
      status: 'indexed',
      lastIndexed: '40m ago',
    },
  ],
  vectorStore: {
    indexName: 'planner-docs-v3',
    dimensions: 1536,
    queryLatencyP95Ms: 46,
    recallAt10Pct: 94.8,
    memoryUsedGb: 11.4,
    memoryTotalGb: 16.0,
    shardsHealthy: 4,
    shardsTotal: 4,
    freshness: '18m ago',
    lastReindexedAt: '2026-12-20T13:48:00Z',
    status: 'healthy',
  },
  alertRules: [
    {
      id: 'rule-latency',
      name: 'Container latency p95 spike',
      description: 'Notify when any container exceeds 250 ms p95 for 3 consecutive minutes.',
      channel: 'Slack',
      threshold: '> 250 ms p95',
      enabled: true,
    },
    {
      id: 'rule-webhook-fail',
      name: 'Webhook delivery failure',
      description: 'Trigger alert after 2 failed HTTP deliveries or 5xx responses.',
      channel: 'Email',
      threshold: '>= 2 failures',
      enabled: true,
    },
    {
      id: 'rule-rag-drift',
      name: 'RAG recall degradation',
      description: 'Warn when Recall@10 drops below 92% after an index rebuild.',
      channel: 'In-app',
      threshold: '< 92% Recall@10',
      enabled: true,
    },
    {
      id: 'rule-docs-missing',
      name: 'Repository missing documentation',
      description: 'Flag connected repositories that lack a /docs folder or README spec.',
      channel: 'In-app',
      threshold: 'hasDocs = false',
      enabled: true,
    },
    {
      id: 'rule-sprint-slip',
      name: 'Sprint burndown variance',
      description: 'Escalate when actual remaining points drift > 15% above ideal line.',
      channel: 'PagerDuty',
      threshold: '> 15% drift',
      enabled: false,
    },
  ],
  webhookEndpoints: [
    {
      id: 'wh-1',
      name: 'Production Slack Relay',
      url: 'https://hooks.slack.com/services/T04PLNR/B09ENG/ops-alerts',
      events: ['container.degraded', 'sprint.blocked', 'agent.failed'],
      active: true,
      lastStatus: 200,
      lastTriggered: '6m ago',
      secretHint: 'whsec_...9f2a',
    },
    {
      id: 'wh-2',
      name: 'Linear Issue Sync',
      url: 'https://api.linear.app/webhooks/planner-sync-v2',
      events: ['issue.created', 'issue.updated', 'pr.merged'],
      active: true,
      lastStatus: 200,
      lastTriggered: '14m ago',
      secretHint: 'whsec_...41c8',
    },
    {
      id: 'wh-3',
      name: 'Legacy Analytics Ingest',
      url: 'https://ingest.old-metrics.internal/v1/github',
      events: ['push', 'deployment.completed'],
      active: true,
      lastStatus: 502,
      lastTriggered: '31m ago',
      secretHint: 'whsec_...7b0d',
    },
    {
      id: 'wh-4',
      name: 'Staging Deployment Audit',
      url: 'https://audit.staging.planner.dev/hooks/events',
      events: ['deployment.started', 'deployment.completed'],
      active: false,
      lastStatus: 202,
      lastTriggered: '1d ago',
      secretHint: 'whsec_...22e1',
    },
  ],
  webhookEvents: [
    {
      id: 'evt-1084',
      event: 'container.degraded',
      endpoint: 'Production Slack Relay',
      repo: 'rag-pipeline',
      status: 'delivered',
      httpCode: 200,
      latencyMs: 112,
      timestamp: '6m ago',
      payloadPreview: '{"container":"vector-worker","p95_ms":340}',
    },
    {
      id: 'evt-1083',
      event: 'pr.merged',
      endpoint: 'Linear Issue Sync',
      repo: 'planner-core',
      status: 'delivered',
      httpCode: 200,
      latencyMs: 88,
      timestamp: '14m ago',
      payloadPreview: '{"pr":411,"branch":"feat/webhook-filters"}',
    },
    {
      id: 'evt-1082',
      event: 'deployment.completed',
      endpoint: 'Legacy Analytics Ingest',
      repo: 'planner-web',
      status: 'failed',
      httpCode: 502,
      latencyMs: 2410,
      timestamp: '31m ago',
      payloadPreview: '{"error":"Bad Gateway from upstream host"}',
    },
    {
      id: 'evt-1081',
      event: 'rag.source.auth_expired',
      endpoint: 'Production Slack Relay',
      repo: 'docs-hub',
      status: 'delivered',
      httpCode: 200,
      latencyMs: 97,
      timestamp: '48m ago',
      payloadPreview: '{"source":"Google Drive","code":"invalid_grant"}',
    },
    {
      id: 'evt-1080',
      event: 'push',
      endpoint: 'Legacy Analytics Ingest',
      repo: 'agent-runtime',
      status: 'failed',
      httpCode: 504,
      latencyMs: 5002,
      timestamp: '1h ago',
      payloadPreview: '{"error":"Gateway timeout waiting for response"}',
    },
    {
      id: 'evt-1079',
      event: 'issue.updated',
      endpoint: 'Linear Issue Sync',
      repo: 'planner-core',
      status: 'delivered',
      httpCode: 201,
      latencyMs: 74,
      timestamp: '1h ago',
      payloadPreview: '{"issue":"PLN-284","state":"In Progress"}',
    },
    {
      id: 'evt-1078',
      event: 'agent.failed',
      endpoint: 'Production Slack Relay',
      repo: 'rag-pipeline',
      status: 'failed',
      httpCode: 429,
      latencyMs: 145,
      timestamp: '2h ago',
      payloadPreview: '{"error":"Rate limit exceeded — retry queued"}',
    },
    {
      id: 'evt-1077',
      event: 'pr.opened',
      endpoint: 'Linear Issue Sync',
      repo: 'planner-web',
      status: 'delivered',
      httpCode: 200,
      latencyMs: 63,
      timestamp: '3h ago',
      payloadPreview: '{"pr":309,"branch":"fix/timeline-axis"}',
    },
  ],
  integrations: [
    {
      id: 'int-github',
      name: 'GitHub',
      category: 'Source control',
      description: 'Sync repositories, branches, pull requests, and commit webhooks.',
      connected: true,
      accountLabel: 'github.com/sibongakonke',
      lastSynced: '4m ago',
      scopes: ['repo', 'read:org', 'write:repo_hook'],
    },
    {
      id: 'int-slack',
      name: 'Slack',
      category: 'Notifications',
      description: 'Post sprint digests, container alerts, and agent summaries to channels.',
      connected: true,
      accountLabel: '#planner-ops',
      lastSynced: '6m ago',
      scopes: ['chat:write', 'channels:read'],
    },
    {
      id: 'int-linear',
      name: 'Linear',
      category: 'Issue tracking',
      description: 'Bi-directional sync between sprint tasks, epics, and PR status.',
      connected: true,
      accountLabel: 'Planner Workspace',
      lastSynced: '14m ago',
      scopes: ['read', 'write', 'issues:create'],
    },
    {
      id: 'int-vercel',
      name: 'Vercel',
      category: 'Deployments',
      description: 'Stream preview URLs and build status directly into sprint reviews.',
      connected: false,
      accountLabel: 'Not connected',
      lastSynced: 'Never',
      scopes: ['deployments:read', 'projects:read'],
    },
  ],
  notifications: {
    paused: false,
    preferences: [
      {
        id: 'notif-sprint',
        event: 'Sprint digests & velocity',
        description: 'Daily burndown snapshot at 09:00 SAST and sprint close summary.',
        email: true,
        slack: true,
        inApp: true,
      },
      {
        id: 'notif-containers',
        event: 'Container health & latency',
        description: 'Immediate alerts when services transition to degraded or failed.',
        email: true,
        slack: true,
        inApp: true,
      },
      {
        id: 'notif-rag',
        event: 'RAG indexing & doc drift',
        description: 'Alerts for OAuth expiry, missing repo docs, or failed chunk embeds.',
        email: false,
        slack: true,
        inApp: true,
      },
      {
        id: 'notif-webhooks',
        event: 'Webhook delivery failures',
        description: 'Repeated 4xx/5xx responses across active outbound endpoints.',
        email: true,
        slack: false,
        inApp: true,
      },
      {
        id: 'notif-agents',
        event: 'Autonomous agent runs',
        description: 'Completion notices for scheduled triage, review, and release runs.',
        email: false,
        slack: false,
        inApp: true,
      },
    ],
  },
  envVars: [
    {
      id: 'env-1',
      key: 'OPENAI_API_KEY',
      value: 'sk-proj-9f8e7d6c5b4a3210plannerLIVE4829',
      scope: 'Global',
      updatedAt: '2d ago',
      updatedBy: 'Sibongakonke B.',
    },
    {
      id: 'env-2',
      key: 'GITHUB_WEBHOOK_SECRET',
      value: 'whsec_plnr_71a9b3c5d2e8f406a1b2c3d4',
      scope: 'Global',
      updatedAt: '5d ago',
      updatedBy: 'Sibongakonke B.',
    },
    {
      id: 'env-3',
      key: 'PGVECTOR_DATABASE_URL',
      value: 'postgres://planner:s3cr3tPass!@pgvector-db:5432/planner',
      scope: 'Project',
      updatedAt: '1w ago',
      updatedBy: 'Kabelo D.',
    },
    {
      id: 'env-4',
      key: 'SLACK_BOT_TOKEN',
      value: process.env.SLACK_BOT_TOKEN as string,
      scope: 'Global',
      updatedAt: '12d ago',
      updatedBy: 'Thabo M.',
    },
    {
      id: 'env-5',
      key: 'EMBEDDING_MODEL_ID',
      value: 'text-embedding-3-small',
      scope: 'Project',
      updatedAt: '2w ago',
      updatedBy: 'Naledi K.',
    },
  ],
};

function parseRepoUrl(rawUrl: string): { owner: string; name: string; protocol: RepoProtocol } {
  const trimmed = rawUrl.trim();
  const isSsh = trimmed.startsWith('git@') || trimmed.startsWith('ssh://');
  const protocol: RepoProtocol = isSsh ? 'ssh' : 'https';

  const sshMatch = trimmed.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?$/i);
  if (sshMatch) {
    return {
      owner: sshMatch[1],
      name: sshMatch[2],
      protocol,
    };
  }

  const fallbackName =
    trimmed
      .replace(/\.git$/i, '')
      .split(/[/:]/)
      .filter(Boolean)
      .pop() || 'new-repository';

  return {
    owner: 'sibongakonke',
    name: fallbackName,
    protocol,
  };
}

export interface RecordAgentRunInput {
  id?: string;
  agent?: string;
  workflow: string;
  repo?: string;
  branch?: string;
  status: 'Succeeded' | 'Partial' | 'Failed';
  durationMs: number;
  tokensUsed?: string;
  time?: string;
  summary: string;
}

const AGENT_STATUS_MAP: Record<RecordAgentRunInput['status'], AgentRunStatus> = {
  Succeeded: 'completed',
  Partial: 'warning',
  Failed: 'failed',
};

function formatDurationMs(durationMs: number): string {
  const safeMs = Math.max(0, Math.round(durationMs));
  if (safeMs < 1000) {
    return `${safeMs}ms`;
  }
  return `${(safeMs / 1000).toFixed(1)}s`;
}

export function recordAgentRun(input: RecordAgentRunInput): AgentRun {
  const entry: AgentRun = {
    id: input.id?.trim() || `run-${crypto.randomUUID().slice(0, 8)}`,
    agent: input.agent?.trim() || 'agent-runner',
    workflow: input.workflow,
    repo: input.repo?.trim() || 'github',
    branch: input.branch?.trim() || 'main',
    status: AGENT_STATUS_MAP[input.status],
    duration: formatDurationMs(input.durationMs),
    tokensUsed: input.tokensUsed ?? '0',
    timestamp: input.time ?? formatTimeHHMMSS(),
    summary: input.summary,
  };

  state.agentRuns.unshift(entry);
  return entry;
}

export function getDashboardData() {
  const healthyContainers = state.containers.filter((c) => c.status === 'healthy').length;
  const degradedList = state.containers.filter((c) => c.status !== 'healthy');

  return {
    greeting: 'Good afternoon, Sibongakonke',
    kpis: {
      sprintName: 'Sprint 14',
      sprintDay: 6,
      sprintTotalDays: 10,
      sprintDates: '14 Dec – 27 Dec 2026',
      openTasks: state.meta.openTasks,
      completedTasks: state.meta.completedTasks,
      tasksDeltaLabel: '-8 completed since yesterday',
      healthyContainers,
      totalContainers: state.containers.length,
      degradedContainerNote:
        degradedList.length > 0
          ? `${degradedList[0].name} ${degradedList[0].status} (${degradedList[0].latencyP95Ms} ms p95)`
          : 'All services nominal',
      docsIndexed: state.meta.docsIndexed,
      docsDeltaLabel: '+142 chunks this week',
    },
    burndown: state.burndown,
    containers: state.containers,
    agentRuns: state.agentRuns,
    lastUpdated: state.meta.lastGlobalSync,
  };
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatShortIsoDate(iso: string): string {
  const [, month, day] = iso.split('-').map(Number);
  if (!month || !day || month < 1 || month > 12) return iso;
  return `${day} ${SHORT_MONTHS[month - 1]}`;
}

export function formatSprintDisplayRange(startDate: string, endDate: string): string {
  return `${formatShortIsoDate(startDate)} – ${formatShortIsoDate(endDate)}`;
}

export function getSprints(repositoryId?: string): SprintItem[] {
  const trimmed = repositoryId?.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') {
    return state.sprints;
  }
  return state.sprints.filter((sprint) => sprint.repositoryId === trimmed);
}

export function replaceSprintsForRepository(
  repositoryId: string,
  newSprints: SprintItem[],
): SprintItem[] {
  const remaining = state.sprints.filter((sprint) => sprint.repositoryId !== repositoryId);
  state.sprints = [...remaining, ...newSprints].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  return newSprints;
}

export function addSprints(newSprints: SprintItem[]): SprintItem[] {
  state.sprints = [...state.sprints, ...newSprints].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  return newSprints;
}

export function toggleSprintTask(
  sprintId: string,
  taskId: string,
  completed?: boolean,
): { sprint: SprintItem; task: SprintItem['tasks'][number] } | null {
  const sprint = state.sprints.find((s) => s.id === sprintId);
  if (!sprint) return null;

  const task = sprint.tasks.find((t) => t.id === taskId);
  if (!task) return null;

  task.completed = typeof completed === 'boolean' ? completed : !task.completed;

  const totalPoints = sprint.tasks.reduce((sum, t) => sum + t.points, 0);
  const completedPoints = sprint.tasks
    .filter((t) => t.completed)
    .reduce((sum, t) => sum + t.points, 0);
  const openTasks = sprint.tasks.filter((t) => !t.completed).length;

  sprint.totalPoints = totalPoints;
  sprint.completedPoints = completedPoints;
  sprint.openTasks = openTasks;

  if (sprint.tasks.length > 0 && openTasks === 0) {
    sprint.status = 'completed';
  } else if (sprint.status === 'completed' && openTasks > 0) {
    sprint.status = 'active';
  }

  return { sprint, task };
}

export function getSprintsData(repositoryId?: string) {
  const trimmedRepoId =
    repositoryId?.trim() && repositoryId.trim().toLowerCase() !== 'all'
      ? repositoryId.trim()
      : undefined;

  const sprints = getSprints(trimmedRepoId);
  const sprintIds = new Set(sprints.map((s) => s.id));
  const milestones = trimmedRepoId
    ? state.milestones.filter((ms) => sprintIds.has(ms.sprintId))
    : state.milestones;

  const totalOpenTasks = sprints.reduce((acc, s) => acc + s.openTasks, 0);
  const totalPoints = sprints.reduce((acc, s) => acc + s.totalPoints, 0);
  const completedPoints = sprints.reduce((acc, s) => acc + s.completedPoints, 0);
  const completionPct = Math.round((completedPoints / Math.max(totalPoints, 1)) * 100);
  const activeSprint = sprints.find((s) => s.status === 'active') ?? sprints[0];
  const nextMilestone = milestones[0];

  const projectsMap = new Map<string, string>();
  for (const s of state.sprints) {
    projectsMap.set(s.repositoryId, s.repositoryName);
  }
  const projects = Array.from(projectsMap.entries()).map(([id, name]) => ({ id, name }));

  const defaultStart = '2026-12-14';
  const defaultEnd = '2027-02-14';
  const allStarts = sprints.map((s) => s.startDate);
  const allEnds = sprints.map((s) => s.endDate);
  const windowStart =
    sprints.length === 0
      ? defaultStart
      : trimmedRepoId
        ? [...allStarts].sort()[0]
        : [defaultStart, ...allStarts].sort()[0];
  const windowEnd =
    sprints.length === 0
      ? defaultEnd
      : trimmedRepoId
        ? [...allEnds].sort()[allEnds.length - 1]
        : [defaultEnd, ...allEnds].sort().at(-1) ?? defaultEnd;

  const summaryCards: SprintSummaryCard[] = [
    {
      id: 'sum-active',
      label: 'Active sprint velocity',
      value: activeSprint
        ? `${activeSprint.completedPoints} / ${activeSprint.totalPoints} pts`
        : '0 / 0 pts',
      detail: activeSprint
        ? `${activeSprint.name} (${activeSprint.repositoryName}) · ${activeSprint.openTasks} open tasks`
        : 'No sprints scheduled for this filter yet',
      accent: 'indigo',
    },
    {
      id: 'sum-roadmap',
      label: 'Roadmap completion',
      value: `${completionPct}%`,
      detail: `${completedPoints} of ${totalPoints} story points across ${sprints.length} ${sprints.length === 1 ? 'sprint' : 'sprints'}`,
      accent: 'emerald',
    },
    {
      id: 'sum-milestone',
      label: 'Next milestone',
      value: nextMilestone ? `${nextMilestone.label} · ${nextMilestone.displayDate}` : 'No milestones',
      detail: `${totalOpenTasks} open tasks scheduled in current view`,
      accent: 'amber',
    },
  ];

  return {
    windowStart,
    windowEnd,
    todayDate: '2026-12-20',
    todayLabel: 'Today · 20 Dec',
    selectedRepositoryId: trimmedRepoId ?? null,
    projects,
    sprints,
    milestones,
    summaryCards,
  };
}

function matchesRepository(entryRepo: string, repo: RepositoryItem): boolean {
  const normalized = entryRepo.trim().toLowerCase();
  const shortName = repo.name.trim().toLowerCase();
  const fullName = `${repo.owner}/${repo.name}`.trim().toLowerCase();
  return normalized === shortName || normalized === fullName;
}

export function getRepositoriesData() {
  return {
    repositories: state.repositories,
    branches: state.branches,
    containers: state.containers,
    lastGlobalSync: state.meta.lastGlobalSync,
  };
}

export function getRepositoryById(id: string) {
  const repository = state.repositories.find((r) => r.id === id);
  if (!repository) return null;

  const docs = repository.docs ?? [];
  const agentRuns = state.agentRuns.filter((run) => matchesRepository(run.repo, repository));
  const deliveries = state.webhookEvents.filter((evt) => matchesRepository(evt.repo, repository));

  return {
    repository,
    docs,
    agentRuns,
    deliveries,
  };
}

export function addDocumentToRepository(
  repoId: string,
  input: { title: string; content: string },
): { repository: RepositoryItem; doc: RepositoryDoc } | null {
  const repository = state.repositories.find((r) => r.id === repoId);
  if (!repository) return null;

  const doc: RepositoryDoc = {
    id: `doc-${crypto.randomUUID().slice(0, 8)}`,
    title: input.title.trim(),
    content: input.content.trim(),
    addedAt: new Date().toISOString(),
  };

  if (!repository.docs) {
    repository.docs = [];
  }
  repository.docs.unshift(doc);
  repository.hasDocs = true;
  if (repository.status === 'degraded') {
    repository.status = 'healthy';
  }
  repository.lastSynced = 'Just now';

  const estimatedChunks = Math.max(1, Math.ceil(doc.content.length / 400));
  const existingSource = state.documentSources.find((src) => src.linkedRepoId === repository.id);

  if (existingSource) {
    existingSource.name = existingSource.name.includes('/')
      ? existingSource.name
      : `${repository.name} / docs`;
    existingSource.location = existingSource.location.endsWith('/docs')
      ? existingSource.location
      : `${repository.owner}/${repository.name}/docs`;
    existingSource.docsCount += 1;
    existingSource.chunks += estimatedChunks;
    existingSource.status = 'indexed';
    existingSource.warning = undefined;
    existingSource.lastIndexed = 'Just now';
  } else {
    state.documentSources.unshift({
      id: `src-${crypto.randomUUID().slice(0, 8)}`,
      name: `${repository.name} / docs`,
      type: 'GitHub Repo',
      location: `${repository.owner}/${repository.name}/docs`,
      chunks: estimatedChunks,
      docsCount: 1,
      status: 'indexed',
      lastIndexed: 'Just now',
      linkedRepoId: repository.id,
    });
  }

  state.meta.docsIndexed += 1;

  return { repository, doc };
}

export function addRepository(input: { url: string; hasDocs: boolean; defaultBranch?: string }): RepositoryItem {
  const { owner, name, protocol } = parseRepoUrl(input.url);
  const id = `repo-${crypto.randomUUID().slice(0, 8)}`;

  const repo: RepositoryItem = {
    id,
    name,
    owner,
    url: input.url.trim(),
    protocol,
    defaultBranch: input.defaultBranch?.trim() || 'main',
    status: input.hasDocs ? 'healthy' : 'degraded',
    hasDocs: input.hasDocs,
    openPrs: 0,
    openIssues: 0,
    containersCount: 1,
    lastSynced: 'Just now',
    language: 'TypeScript',
  };

  state.repositories.unshift(repo);
  state.branches.unshift({
    id: `br-${crypto.randomUUID().slice(0, 8)}`,
    repo: name,
    branch: repo.defaultBranch,
    author: 'Sibongakonke B.',
    ahead: 0,
    behind: 0,
    ciStatus: 'healthy',
    updatedAt: 'Just now',
  });

  state.documentSources.unshift({
    id: `src-${crypto.randomUUID().slice(0, 8)}`,
    name: input.hasDocs ? `${name} / docs` : name,
    type: 'GitHub Repo',
    location: input.hasDocs ? `${owner}/${name}/docs` : `${owner}/${name}`,
    chunks: input.hasDocs ? 184 : 0,
    docsCount: input.hasDocs ? 24 : 0,
    status: input.hasDocs ? 'indexed' : 'needs_docs',
    lastIndexed: input.hasDocs ? 'Just now' : 'Never',
    warning: input.hasDocs ? undefined : 'Missing /docs directory in linked repository',
    linkedRepoId: id,
  });

  if (input.hasDocs) {
    state.meta.docsIndexed += 24;
  }

  return repo;
}

export function syncAllRepositories() {
  const now = new Date().toISOString();
  state.meta.lastGlobalSync = now;
  state.repositories = state.repositories.map((repo) => ({
    ...repo,
    lastSynced: 'Just now',
  }));
  state.branches = state.branches.map((br) => ({
    ...br,
    updatedAt: 'Just now',
  }));
  state.containers = state.containers.map((c) => ({
    ...c,
    lastChecked: 'Just now',
  }));
  return getRepositoriesData();
}

export function getRagData() {
  const indexedSources = state.documentSources.filter((s) => s.status === 'indexed');
  const totalChunks = state.documentSources.reduce((acc, s) => acc + s.chunks, 0);
  const totalDocs = state.documentSources.reduce((acc, s) => acc + s.docsCount, 0);
  const parsedCount = Math.round(totalDocs * 0.985);
  const embeddedCount = Math.round(totalChunks * 0.992);

  const pipeline: PipelineStage[] = [
    {
      key: 'SOURCES',
      label: 'Sources',
      count: state.documentSources.length,
      conversionPct: 100,
      avgLatency: '—',
    },
    {
      key: 'PARSED',
      label: 'Parsed',
      count: parsedCount,
      conversionPct: 98.5,
      avgLatency: '142 ms',
    },
    {
      key: 'CHUNKED',
      label: 'Chunked',
      count: totalChunks,
      conversionPct: 100,
      avgLatency: '68 ms',
    },
    {
      key: 'EMBEDDED',
      label: 'Embedded',
      count: embeddedCount,
      conversionPct: 99.2,
      avgLatency: '340 ms',
    },
    {
      key: 'INDEXED',
      label: 'Indexed',
      count: state.meta.docsIndexed,
      conversionPct: 100,
      avgLatency: '46 ms',
    },
  ];

  return {
    pipeline,
    sources: state.documentSources,
    indexedSourcesCount: indexedSources.length,
    vectorStore: state.vectorStore,
    lastReindex: state.meta.lastRagReindex,
  };
}

export function reindexAllSources() {
  const now = new Date().toISOString();
  state.meta.lastRagReindex = now;
  let addedDocs = 0;

  state.documentSources = state.documentSources.map((src) => {
    if (src.status === 'indexed') {
      addedDocs += 3;
      return {
        ...src,
        docsCount: src.docsCount + 3,
        chunks: src.chunks + 28,
        lastIndexed: 'Just now',
      };
    }
    return src;
  });

  state.meta.docsIndexed += addedDocs;
  state.vectorStore = {
    ...state.vectorStore,
    freshness: 'Just now',
    lastReindexedAt: now,
    queryLatencyP95Ms: Math.max(38, state.vectorStore.queryLatencyP95Ms - 2),
    recallAt10Pct: Math.min(96.4, Number((state.vectorStore.recallAt10Pct + 0.1).toFixed(1))),
  };

  return getRagData();
}

export function reconnectDocumentSource(id: string) {
  const source = state.documentSources.find((s) => s.id === id);
  if (!source) return null;

  source.status = 'indexed';
  source.warning = undefined;
  source.lastIndexed = 'Just now';
  if (source.docsCount === 0) {
    source.docsCount = 18;
    source.chunks = 142;
    state.meta.docsIndexed += 18;
  }

  return source;
}

export interface RecordWebhookDeliveryInput {
  id?: string;
  event: string;
  endpoint?: string;
  repo?: string;
  status: number;
  latency: number;
  time?: string;
  payloadPreview?: string;
}

function formatTimeHHMMSS(date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

export function recordWebhookDelivery(input: RecordWebhookDeliveryInput): WebhookEventLog {
  const httpCode = input.status;
  const deliveryStatus: WebhookEventLog['status'] =
    httpCode >= 200 && httpCode < 400 ? 'delivered' : 'failed';

  const entry: WebhookEventLog = {
    id: input.id?.trim() || `evt-${crypto.randomUUID().slice(0, 8)}`,
    event: input.event,
    endpoint: input.endpoint ?? '/api/webhooks/github',
    repo: input.repo ?? 'github',
    status: deliveryStatus,
    httpCode,
    latencyMs: Math.max(0, Math.round(input.latency)),
    timestamp: input.time ?? formatTimeHHMMSS(),
    payloadPreview: input.payloadPreview ?? '{}',
  };

  state.webhookEvents.unshift(entry);
  return entry;
}

export function getWebhooksData(filter: 'all' | 'delivered' | 'failed' = 'all') {
  const filteredEvents =
    filter === 'all'
      ? state.webhookEvents
      : state.webhookEvents.filter((evt) => evt.status === filter);

  return {
    filter,
    alertRules: state.alertRules,
    integrations: state.integrations,
    endpoints: state.webhookEndpoints,
    events: filteredEvents,
    counts: {
      all: state.webhookEvents.length,
      delivered: state.webhookEvents.filter((e) => e.status === 'delivered').length,
      failed: state.webhookEvents.filter((e) => e.status === 'failed').length,
    },
  };
}

export function createWebhookEndpoint(input: {
  name: string;
  url: string;
  events: string[];
}): WebhookEndpoint {
  const endpoint: WebhookEndpoint = {
    id: `wh-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    url: input.url.trim(),
    events: input.events.length > 0 ? input.events : ['push', 'pr.opened'],
    active: true,
    lastStatus: 200,
    lastTriggered: 'Never',
    secretHint: `whsec_...${crypto.randomBytes(2).toString('hex')}`,
  };
  state.webhookEndpoints.unshift(endpoint);

  const eventEntry: WebhookEventLog = {
    id: `evt-${Math.floor(1100 + Math.random() * 899)}`,
    event: 'endpoint.verified',
    endpoint: endpoint.name,
    repo: 'planner-core',
    status: 'delivered',
    httpCode: 200,
    latencyMs: 84,
    timestamp: 'Just now',
    payloadPreview: `{"url":"${endpoint.url}","verified":true}`,
  };
  state.webhookEvents.unshift(eventEntry);

  return endpoint;
}

export function toggleWebhookEndpoint(id: string, active?: boolean) {
  const endpoint = state.webhookEndpoints.find((w) => w.id === id);
  if (!endpoint) return null;
  endpoint.active = typeof active === 'boolean' ? active : !endpoint.active;
  return endpoint;
}

export function deleteWebhookEndpoint(id: string) {
  const index = state.webhookEndpoints.findIndex((w) => w.id === id);
  if (index === -1) return false;
  state.webhookEndpoints.splice(index, 1);
  return true;
}

export function toggleAlertRule(id: string, enabled?: boolean) {
  const rule = state.alertRules.find((r) => r.id === id);
  if (!rule) return null;
  rule.enabled = typeof enabled === 'boolean' ? enabled : !rule.enabled;
  return rule;
}

export function getSettingsData() {
  return {
    integrations: state.integrations,
    webhookEndpoints: state.webhookEndpoints,
    notifications: state.notifications,
    envVars: state.envVars,
  };
}

export function toggleIntegration(id: string, connected?: boolean) {
  const item = state.integrations.find((i) => i.id === id);
  if (!item) return null;
  const nextState = typeof connected === 'boolean' ? connected : !item.connected;
  item.connected = nextState;
  item.lastSynced = nextState ? 'Just now' : 'Paused';
  if (nextState && item.accountLabel === 'Not connected') {
    item.accountLabel = `planner-${item.name.toLowerCase()}`;
  }
  return item;
}

export function updateNotifications(payload: {
  paused?: boolean;
  preferenceId?: string;
  channel?: 'email' | 'slack' | 'inApp';
  value?: boolean;
}) {
  if (typeof payload.paused === 'boolean') {
    state.notifications.paused = payload.paused;
  }

  if (payload.preferenceId && payload.channel) {
    const pref = state.notifications.preferences.find((p) => p.id === payload.preferenceId);
    if (pref) {
      pref[payload.channel] =
        typeof payload.value === 'boolean' ? payload.value : !pref[payload.channel];
    }
  }

  return state.notifications;
}

export function addEnvVariable(input: {
  key: string;
  value: string;
  scope: EnvScope;
}): EnvVariable {
  const variable: EnvVariable = {
    id: `env-${crypto.randomUUID().slice(0, 8)}`,
    key: input.key.trim().toUpperCase().replace(/\s+/g, '_'),
    value: input.value,
    scope: input.scope === 'Project' ? 'Project' : 'Global',
    updatedAt: 'Just now',
    updatedBy: 'Sibongakonke B.',
  };
  state.envVars.unshift(variable);
  return variable;
}

export function deleteEnvVariable(id: string) {
  const index = state.envVars.findIndex((v) => v.id === id);
  if (index === -1) return false;
  state.envVars.splice(index, 1);
  return true;
}
