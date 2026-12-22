import { Router } from 'express';
import {
  addRepository,
  getRepositoriesData,
  syncAllRepositories,
} from '../data/store.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(getRepositoriesData());
});

router.post('/', (req, res) => {
  const { url, hasDocs, defaultBranch } = req.body ?? {};
  if (typeof url !== 'string' || !url.trim()) {
    res.status(400).json({ error: 'A valid GitHub repository HTTP or SSH URL is required.' });
    return;
  }

  const repository = addRepository({
    url,
    hasDocs: Boolean(hasDocs),
    defaultBranch: typeof defaultBranch === 'string' ? defaultBranch : undefined,
  });

  res.status(201).json({
    repository,
    ...getRepositoriesData(),
  });
});

router.post('/sync', (_req, res) => {
  res.json(syncAllRepositories());
});

export default router;
