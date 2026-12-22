import { createOpenAI } from '@ai-sdk/openai';
import { Agent } from '@voltagent/core';
import { createPinoLogger } from '@voltagent/logger';
import { z } from 'zod';

export const plannerLogger = createPinoLogger({
  name: 'planner-agent',
  level: process.env.NODE_ENV === 'production' ? 'error' : 'info',
});

const DEFAULT_MODEL = 'gpt-4o-mini';

const PLANNER_INSTRUCTIONS = `You are an AI project-planning assistant for an engineering team.
Given a GitHub webhook event (repository, branch/ref, commits, or pull request/issue title and body), respond concisely in plain text with:
1. Summary: 1-2 sentences describing what changed.
2. Risk/Blocker: Any potential risk, regression, or blocker (or "None identified").
3. Suggested sprint tasks: 1-3 concrete, actionable follow-up tasks.
Keep the total response compact so it reads cleanly in a dashboard activity table.`;

function resolvePlannerModel() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }

  const baseURL = process.env.OPENAI_BASE_URL?.trim() || undefined;
  const modelId = process.env.AGENT_MODEL?.trim() || DEFAULT_MODEL;
  const provider = createOpenAI({ apiKey, baseURL });

  // Use Chat Completions so OpenAI and OpenAI-compatible routers (e.g. Hugging Face Router) all work seamlessly.
  return provider.chat(modelId);
}

export const plannerAgent = new Agent({
  name: 'planner-agent',
  purpose: 'Analyze incoming GitHub webhook events and suggest sprint planning tasks.',
  instructions: PLANNER_INSTRUCTIONS,
  model: () => resolvePlannerModel(),
  logger: plannerLogger,
});

export interface PlannerAgentRunResult {
  status: 'Succeeded' | 'Failed';
  summary: string;
  durationMs: number;
  tokensUsed?: string;
}

function truncateText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  const compact = value.replace(/\s+/g, ' ').trim();
  return compact.length > maxLength ? `${compact.slice(0, maxLength - 3)}...` : compact;
}

function extractRepo(payload: Record<string, unknown>): string {
  const repository = payload.repository as Record<string, unknown> | undefined;
  if (typeof repository?.full_name === 'string' && repository.full_name.trim()) {
    return repository.full_name;
  }
  if (typeof repository?.name === 'string' && repository.name.trim()) {
    return repository.name;
  }
  return 'unknown-repo';
}

export function extractEventBranch(event: string, payload: Record<string, unknown>): string {
  if (event === 'push' && typeof payload.ref === 'string') {
    return payload.ref.replace(/^refs\/heads\//, '') || 'main';
  }
  if (event === 'pull_request') {
    const pr = payload.pull_request as Record<string, unknown> | undefined;
    const head = pr?.head as Record<string, unknown> | undefined;
    if (typeof head?.ref === 'string' && head.ref.trim()) {
      return head.ref;
    }
  }
  const repository = payload.repository as Record<string, unknown> | undefined;
  if (typeof repository?.default_branch === 'string' && repository.default_branch.trim()) {
    return repository.default_branch;
  }
  return 'main';
}

function buildEventPrompt(event: string, payload: Record<string, unknown>): string {
  const repo = extractRepo(payload);
  const branch = extractEventBranch(event, payload);
  const lines: string[] = [
    `GitHub event: ${event}`,
    `Repository: ${repo}`,
    `Branch/Ref: ${branch}`,
  ];

  if (event === 'push') {
    const pusher = payload.pusher as Record<string, unknown> | undefined;
    if (typeof pusher?.name === 'string') {
      lines.push(`Pusher: ${pusher.name}`);
    }
    const commits = Array.isArray(payload.commits) ? payload.commits : [];
    lines.push(`Commit count: ${commits.length}`);
    for (const rawCommit of commits.slice(0, 10)) {
      const commit = rawCommit as Record<string, unknown>;
      const sha = typeof commit.id === 'string' ? commit.id.slice(0, 7) : 'unknown';
      const author = commit.author as Record<string, unknown> | undefined;
      const authorName = typeof author?.name === 'string' ? author.name : 'unknown';
      const message = truncateText(commit.message, 160) || '(no commit message)';
      lines.push(`- ${sha} (${authorName}): ${message}`);
    }
  } else if (event === 'pull_request') {
    const action = typeof payload.action === 'string' ? payload.action : 'updated';
    const pr = payload.pull_request as Record<string, unknown> | undefined;
    const number = typeof payload.number === 'number' ? payload.number : pr?.number;
    const base = pr?.base as Record<string, unknown> | undefined;
    const user = pr?.user as Record<string, unknown> | undefined;
    lines.push(`Action: ${action}`);
    if (typeof number === 'number') lines.push(`PR: #${number}`);
    if (typeof base?.ref === 'string') lines.push(`Base branch: ${base.ref}`);
    if (typeof user?.login === 'string') lines.push(`Author: ${user.login}`);
    if (typeof pr?.title === 'string') lines.push(`Title: ${truncateText(pr.title, 200)}`);
    const body = truncateText(pr?.body, 1500);
    if (body) lines.push(`Body: ${body}`);
  } else if (event === 'issues') {
    const action = typeof payload.action === 'string' ? payload.action : 'updated';
    const issue = payload.issue as Record<string, unknown> | undefined;
    const user = issue?.user as Record<string, unknown> | undefined;
    const labels = Array.isArray(issue?.labels)
      ? issue.labels
          .map((label) => (label as Record<string, unknown>)?.name)
          .filter((name): name is string => typeof name === 'string')
      : [];
    lines.push(`Action: ${action}`);
    if (typeof issue?.number === 'number') lines.push(`Issue: #${issue.number}`);
    if (typeof user?.login === 'string') lines.push(`Author: ${user.login}`);
    if (labels.length > 0) lines.push(`Labels: ${labels.join(', ')}`);
    if (typeof issue?.title === 'string') lines.push(`Title: ${truncateText(issue.title, 200)}`);
    const body = truncateText(issue?.body, 1500);
    if (body) lines.push(`Body: ${body}`);
  }

  return lines.join('\n');
}

function formatTokensUsed(totalTokens: unknown): string | undefined {
  if (typeof totalTokens !== 'number' || !Number.isFinite(totalTokens) || totalTokens <= 0) {
    return undefined;
  }
  if (totalTokens >= 1000) {
    return `${(totalTokens / 1000).toFixed(1)}k`;
  }
  return String(Math.round(totalTokens));
}

export async function runPlannerAgentForEvent(
  event: string,
  payload: Record<string, unknown>,
): Promise<PlannerAgentRunResult> {
  const startedAt = performance.now();
  const prompt = buildEventPrompt(event, payload);

  try {
    const result = await plannerAgent.generateText(prompt);
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    const summary = result.text?.trim() || 'Agent completed with an empty response.';
    const tokensUsed = formatTokensUsed(result.usage?.totalTokens);

    plannerLogger.info('planner-agent run succeeded', {
      event,
      repo: extractRepo(payload),
      durationMs,
      tokensUsed,
    });

    return {
      status: 'Succeeded',
      summary,
      durationMs,
      tokensUsed,
    };
  } catch (error) {
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    const message = error instanceof Error ? error.message : String(error);

    plannerLogger.error('planner-agent run failed', {
      event,
      repo: extractRepo(payload),
      durationMs,
      err: message,
    });

    return {
      status: 'Failed',
      summary: `Agent execution failed: ${message}`,
      durationMs,
    };
  }
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const generatedSprintSchema = z.object({
  title: z.string().min(1),
  goal: z.string().min(1),
  startDate: z.string().regex(ISO_DATE_REGEX),
  endDate: z.string().regex(ISO_DATE_REGEX),
  tasks: z.array(z.string().min(1)).min(1).max(8),
});

const generatedSprintsArraySchema = z.array(generatedSprintSchema).min(1).max(6);

export type GeneratedSprintDraft = z.infer<typeof generatedSprintSchema>;

export interface GenerateSprintsInput {
  repositoryName: string;
  documentTitle: string;
  documentContent: string;
  startDate?: string;
}

const SPRINT_GENERATOR_INSTRUCTIONS = `You are an expert engineering project planner.
Read the provided project documentation and break the work into 2 to 4 sequential 1-week sprints.
Return ONLY valid JSON (no markdown fences, no commentary) matching this exact array schema:
[
  {
    "title": "Sprint 1: Short Title",
    "goal": "One concise sentence describing the sprint outcome",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD",
    "tasks": ["Concrete task 1", "Concrete task 2", "Concrete task 3"]
  }
]
Each sprint should span 7 calendar days (endDate = startDate + 6 days), with sequential non-overlapping dates starting from the requested startDate.`;

export const sprintGeneratorAgent = new Agent({
  name: 'sprint-generator-agent',
  purpose: 'Turn attached repository documentation into structured weekly sprint plans.',
  instructions: SPRINT_GENERATOR_INSTRUCTIONS,
  model: () => resolvePlannerModel(),
  logger: plannerLogger,
});

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    return fenced[1].trim();
  }
  return trimmed;
}

function parseGeneratedSprintsJson(raw: string): GeneratedSprintDraft[] {
  const cleaned = stripJsonCodeFences(raw);
  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const startIdx = cleaned.indexOf('[');
    const endIdx = cleaned.lastIndexOf(']');
    if (startIdx !== -1 && endIdx > startIdx) {
      parsed = JSON.parse(cleaned.slice(startIdx, endIdx + 1));
    } else {
      throw new Error('Model response did not contain valid JSON.');
    }
  }

  const candidate = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { sprints?: unknown }).sprints)
      ? (parsed as { sprints: unknown[] }).sprints
      : null;

  if (!candidate) {
    throw new Error('Model response JSON must be an array of sprints.');
  }

  return generatedSprintsArraySchema.parse(candidate);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function generateSprintsFromDocument(
  input: GenerateSprintsInput,
): Promise<GeneratedSprintDraft[]> {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    throw new Error('OPENAI_API_KEY is not configured in backend/.env.');
  }

  const startDate =
    input.startDate && ISO_DATE_REGEX.test(input.startDate.trim())
      ? input.startDate.trim()
      : todayIsoDate();

  const truncatedDoc =
    input.documentContent.length > 6000
      ? `${input.documentContent.slice(0, 6000)}\n...(truncated)`
      : input.documentContent;

  const prompt = [
    `Repository: ${input.repositoryName}`,
    `Start date for Sprint 1: ${startDate}`,
    `Document title: ${input.documentTitle}`,
    '',
    'Document content:',
    truncatedDoc,
  ].join('\n');

  const result = await sprintGeneratorAgent.generateText(prompt);
  const rawText = result.text?.trim() ?? '';

  if (!rawText) {
    throw new Error('Model returned an empty response while generating sprints.');
  }

  const sprints = parseGeneratedSprintsJson(rawText);
  plannerLogger.info('Generated sprints from documentation', {
    repository: input.repositoryName,
    count: sprints.length,
    startDate,
  });

  return sprints;
}
