import { Router } from 'express';
import {
  createWebhookEndpoint,
  deleteWebhookEndpoint,
  getWebhooksData,
  toggleAlertRule,
  toggleWebhookEndpoint,
} from '../data/store.js';

const router = Router();

router.get('/', (req, res) => {
  const rawFilter = String(req.query.filter ?? 'all').toLowerCase();
  const filter =
    rawFilter === 'delivered' || rawFilter === 'failed' ? rawFilter : 'all';
  res.json(getWebhooksData(filter));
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
