import { Router } from 'express';
import {
  addEnvVariable,
  deleteEnvVariable,
  getSettingsData,
  toggleIntegration,
  updateNotifications,
} from '../data/store.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(getSettingsData());
});

router.patch('/integrations/:id', (req, res) => {
  const connected = typeof req.body?.connected === 'boolean' ? req.body.connected : undefined;
  const integration = toggleIntegration(req.params.id, connected);
  if (!integration) {
    res.status(404).json({ error: 'Integration not found.' });
    return;
  }
  res.json({ integration });
});

router.patch('/notifications', (req, res) => {
  const { paused, preferenceId, channel, value } = req.body ?? {};
  const validChannel =
    channel === 'email' || channel === 'slack' || channel === 'inApp' ? channel : undefined;

  const notifications = updateNotifications({
    paused: typeof paused === 'boolean' ? paused : undefined,
    preferenceId: typeof preferenceId === 'string' ? preferenceId : undefined,
    channel: validChannel,
    value: typeof value === 'boolean' ? value : undefined,
  });

  res.json({ notifications });
});

router.post('/env', (req, res) => {
  const { key, value, scope } = req.body ?? {};
  if (typeof key !== 'string' || !key.trim()) {
    res.status(400).json({ error: 'Environment variable key is required.' });
    return;
  }
  if (typeof value !== 'string' || !value.length) {
    res.status(400).json({ error: 'Environment variable value is required.' });
    return;
  }

  const variable = addEnvVariable({
    key,
    value,
    scope: scope === 'Project' ? 'Project' : 'Global',
  });

  res.status(201).json({ variable });
});

router.delete('/env/:id', (req, res) => {
  const removed = deleteEnvVariable(req.params.id);
  if (!removed) {
    res.status(404).json({ error: 'Environment variable not found.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
});

export default router;
