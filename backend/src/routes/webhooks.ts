import crypto from 'node:crypto';
import { Router } from 'express';
import {
  extractEventBranch,
  plannerLogger,
  runPlannerAgentForEvent,
} from '../agents/plannerAgent.js';
import {
  createWebhookEndpoint,
  deleteWebhookEndpoint,
  getWebhooksData,
  recordAgentRun,
  recordWebhookDelivery,
  toggleAlertRule,
  toggleWebhookEndpoint,
} from '../data/store.js';

const router = Router();

const AGENT_TRIGGER_EVENTS = new Set(['push', 'pull_request', 'issues']);

function buildAgentWorkflowTitle(event: string, payload: Record<string, unknown>): string {
  if (event === 'push') {
    const commits = Array.isArray(payload.commits) ? payload.commits.length : 0;
    return `Analyze push (${commits} commit${commits === 1 ? '' : 's'})`;
  }
  if (event === 'pull_request') {
    const action = typeof payload.action === 'string' ? payload.action : 'updated';
    const pr = payload.pull_request as Record<string, unknown> | undefined;
    const number = typeof payload.number === 'number' ? payload.number : pr?.number;
    const suffix = typeof number === 'number' ? ` #${number}` : '';
    return `Analyze pull request${suffix} (${action})`;
  }
  if (event === 'issues') {
    const action = typeof payload.action === 'string' ? payload.action : 'updated';
    const issue = payload.issue as Record<string, unknown> | undefined;
    const number = typeof issue?.number === 'number' ? issue.number : undefined;
    const suffix = typeof number === 'number' ? ` #${number}` : '';
    return `Analyze issue${suffix} (${action})`;
  }
  return `Analyze ${event}`;
}

function triggerPlannerAgentAsync(
  event: string,
  deliveryId: string,
  repo: string,
  payload: Record<string, unknown>,
) {
  const workflow = buildAgentWorkflowTitle(event, payload);
  const branch = extractEventBranch(event, payload);
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    recordAgentRun({
      id: `run-${deliveryId.slice(0, 8)}`,
      agent: 'agent-runner',
      workflow,
      repo,
      branch,
      status: 'Partial',
      durationMs: 0,
      tokensUsed: '0',
      summary: 'Skipped AI analysis: OPENAI_API_KEY is not configured in backend/.env.',
    });
    return;
  }

  void runPlannerAgentForEvent(event, payload)
    .then((result) => {
      recordAgentRun({
        id: `run-${deliveryId.slice(0, 8)}`,
        agent: 'agent-runner',
        workflow,
        repo,
        branch,
        status: result.status,
        durationMs: result.durationMs,
        tokensUsed: result.tokensUsed ?? '0',
        summary: result.summary,
      });
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      plannerLogger.error('Unhandled agent trigger error', { event, deliveryId, err: message });
      recordAgentRun({
        id: `run-${deliveryId.slice(0, 8)}`,
        agent: 'agent-runner',
        workflow,
        repo,
        branch,
        status: 'Failed',
        durationMs: 0,
        tokensUsed: '0',
        summary: `Unexpected agent error: ${message}`,
      });
    });
}

function verifyGitHubSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const expected = Buffer.from(
    `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`,
    'utf8',
  );
  const provided = Buffer.from(signatureHeader, 'utf8');

  if (expected.length !== provided.length) {
    return false;
  }

  return crypto.timingSafeEqual(expected, provided);
}

function buildPayloadPreview(
  event: string,
  deliveryId: string,
  payload: Record<string, unknown>,
): string {
  const summary: Record<string, unknown> = { deliveryId };

  if (event === 'ping' && typeof payload.zen === 'string') {
    summary.zen = payload.zen;
  } else if (event === 'push') {
    if (typeof payload.ref === 'string') summary.ref = payload.ref;
    if (Array.isArray(payload.commits)) summary.commits = payload.commits.length;
  } else if (event === 'pull_request') {
    if (typeof payload.action === 'string') summary.action = payload.action;
    const pr = payload.pull_request as Record<string, unknown> | undefined;
    if (typeof payload.number === 'number') summary.pr = payload.number;
    else if (typeof pr?.number === 'number') summary.pr = pr.number;
  } else if (event === 'issues') {
    if (typeof payload.action === 'string') summary.action = payload.action;
    const issue = payload.issue as Record<string, unknown> | undefined;
    if (typeof issue?.number === 'number') summary.issue = issue.number;
  } else if (typeof payload.action === 'string') {
    summary.action = payload.action;
  }

  const serialized = JSON.stringify(summary);
  return serialized.length > 140 ? `${serialized.slice(0, 137)}...` : serialized;
}

function extractRepoName(payload: Record<string, unknown>): string {
  const repository = payload.repository as Record<string, unknown> | undefined;
  if (typeof repository?.full_name === 'string' && repository.full_name.trim()) {
    return repository.full_name;
  }
  if (typeof repository?.name === 'string' && repository.name.trim()) {
    return repository.name;
  }
  return 'github';
}

router.get('/', (req, res) => {
  const rawFilter = String(req.query.filter ?? 'all').toLowerCase();
  const filter =
    rawFilter === 'delivered' || rawFilter === 'failed' ? rawFilter : 'all';
  res.json(getWebhooksData(filter));
});

router.post('/github', (req, res) => {
  const startedAt = performance.now();
  const event = req.get('x-github-event')?.trim().toLowerCase() || 'unknown';
  const signature = req.get('x-hub-signature-256');
  const deliveryHeader = req.get('x-github-delivery')?.trim();
  const deliveryId = deliveryHeader || crypto.randomUUID();
  const secret = process.env.GITHUB_WEBHOOK_SECRET?.trim() ?? '';
  const eventName = `github.${event}`;
  const rawBody = Buffer.isBuffer(req.body) ? req.body : null;

  if (secret) {
    const isValid =
      rawBody !== null && verifyGitHubSignature(rawBody, signature, secret);

    if (!isValid) {
      recordWebhookDelivery({
        id: deliveryHeader,
        event: eventName,
        endpoint: '/api/webhooks/github',
        repo: 'github',
        status: 401,
        latency: performance.now() - startedAt,
        payloadPreview: JSON.stringify({
          deliveryId,
          error: 'Invalid webhook signature.',
        }),
      });
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }
  }

  let payload: Record<string, unknown> = {};
  if (rawBody && rawBody.length > 0) {
    try {
      const parsed: unknown = JSON.parse(rawBody.toString('utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        payload = parsed as Record<string, unknown>;
      }
    } catch {
      recordWebhookDelivery({
        id: deliveryHeader,
        event: eventName,
        endpoint: '/api/webhooks/github',
        repo: 'github',
        status: 400,
        latency: performance.now() - startedAt,
        payloadPreview: JSON.stringify({
          deliveryId,
          error: 'Invalid JSON payload.',
        }),
      });
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    payload = req.body as Record<string, unknown>;
  }

  const repo = extractRepoName(payload);

  recordWebhookDelivery({
    id: deliveryHeader,
    event: eventName,
    endpoint: '/api/webhooks/github',
    repo,
    status: 200,
    latency: performance.now() - startedAt,
    payloadPreview: buildPayloadPreview(event, deliveryId, payload),
  });

  if (event === 'ping') {
    res.json({ ok: true, event: 'ping', deliveryId });
    return;
  }

  res.json({ ok: true, event, deliveryId });

  if (AGENT_TRIGGER_EVENTS.has(event)) {
    triggerPlannerAgentAsync(event, deliveryId, repo, payload);
  }
});

router.post('/', (req, res) => {
  const { name, url, events } = req.body ?? {};
  if (typeof url !== 'string' || !url.trim()) {
    res.status(400).json({ error: 'Webhook URL is required.' });
    return;
  }

  const endpoint = createWebhookEndpoint({
    name: typeof name === 'string' && name.trim() ? name : 'Custom Webhook',
    url,
    events: Array.isArray(events)
      ? events.filter((item): item is string => typeof item === 'string')
      : ['push', 'pr.opened'],
  });

  res.status(201).json({
    endpoint,
    ...getWebhooksData('all'),
  });
});

router.patch('/rules/:id', (req, res) => {
  const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined;
  const rule = toggleAlertRule(req.params.id, enabled);
  if (!rule) {
    res.status(404).json({ error: 'Alert rule not found.' });
    return;
  }
  res.json({ rule });
});

router.patch('/:id', (req, res) => {
  const active = typeof req.body?.active === 'boolean' ? req.body.active : undefined;
  const endpoint = toggleWebhookEndpoint(req.params.id, active);
  if (!endpoint) {
    res.status(404).json({ error: 'Webhook endpoint not found.' });
    return;
  }
  res.json({ endpoint });
});

router.delete('/:id', (req, res) => {
  const removed = deleteWebhookEndpoint(req.params.id);
  if (!removed) {
    res.status(404).json({ error: 'Webhook endpoint not found.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
});

export default router;
