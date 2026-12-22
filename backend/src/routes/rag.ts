import { Router } from 'express';
import {
  getRagData,
  reconnectDocumentSource,
  reindexAllSources,
} from '../data/store.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(getRagData());
});

router.post('/reindex', (_req, res) => {
  res.json(reindexAllSources());
});

router.post('/sources/:id/reconnect', (req, res) => {
  const updated = reconnectDocumentSource(req.params.id);
  if (!updated) {
    res.status(404).json({ error: 'Document source not found.' });
    return;
  }
  res.json({
    source: updated,
    ...getRagData(),
  });
});

export default router;
