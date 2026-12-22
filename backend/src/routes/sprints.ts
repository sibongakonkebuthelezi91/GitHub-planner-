import { Router } from 'express';
import { getSprintsData } from '../data/store.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(getSprintsData());
});

export default router;
