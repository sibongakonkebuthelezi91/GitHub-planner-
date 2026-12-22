import { Router } from 'express';
import {
  addDocumentToRepository,
  addRepository,
  getRepositoriesData,
  getRepositoryById,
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

router.get('/:id', (req, res) => {
  const detail = getRepositoryById(req.params.id);
  if (!detail) {
    res.status(404).json({ error: 'Repository not found.' });
    return;
  }
  res.json(detail);
});

router.post('/:id/docs', (req, res) => {
  const { title, content } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Document title is required.' });
    return;
  }
  if (typeof content !== 'string' || !content.trim()) {
    res.status(400).json({ error: 'Document content is required.' });
    return;
  }

  const result = addDocumentToRepository(req.params.id, { title, content });
  if (!result) {
    res.status(404).json({ error: 'Repository not found.' });
    return;
  }

  res.status(201).json(result);
});

export default router;
