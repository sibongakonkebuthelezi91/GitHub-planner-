import crypto from 'node:crypto';
import { Router } from 'express';
import { generateSprintsFromDocument } from '../agents/plannerAgent.js';
import {
  formatSprintDisplayRange,
  getRepositoryById,
  getSprintsData,
  replaceSprintsForRepository,
  toggleSprintTask,
} from '../data/store.js';
import type { SprintItem, SprintTask } from '../types.js';

const router = Router();

router.get('/', (req, res) => {
  const repositoryId =
    typeof req.query.repositoryId === 'string' ? req.query.repositoryId : undefined;
  res.json(getSprintsData(repositoryId));
});

router.post('/generate', async (req, res) => {
  const { repositoryId, documentId, startDate } = req.body ?? {};
  if (typeof repositoryId !== 'string' || !repositoryId.trim()) {
    res.status(400).json({ error: 'repositoryId is required.' });
    return;
  }

  const repoDetail = getRepositoryById(repositoryId.trim());
  if (!repoDetail) {
    res.status(404).json({ error: 'Repository not found.' });
    return;
  }

  const { repository, docs } = repoDetail;
  if (docs.length === 0) {
    res.status(400).json({
      error: 'No documentation is attached to this project. Add documentation before generating sprints.',
    });
    return;
  }

  let selectedDoc = docs[0];
  let documentTitle = selectedDoc.title;
  let documentContent = selectedDoc.content;

  if (typeof documentId === 'string' && documentId.trim()) {
    const found = docs.find((d) => d.id === documentId.trim());
    if (!found) {
      res.status(404).json({ error: 'Requested document not found on this repository.' });
      return;
    }
    selectedDoc = found;
    documentTitle = selectedDoc.title;
    documentContent = selectedDoc.content;
  } else if (docs.length > 1) {
    documentTitle = `${docs.length} attached documents`;
    documentContent = docs
      .map((doc) => `## ${doc.title}\n${doc.content}`)
      .join('\n\n');
  }

  try {
    const drafts = await generateSprintsFromDocument({
      repositoryName: `${repository.owner}/${repository.name}`,
      documentTitle,
      documentContent,
      startDate: typeof startDate === 'string' ? startDate : undefined,
    });

    const newSprints: SprintItem[] = drafts.map((draft, index) => {
      const tasks: SprintTask[] = draft.tasks.map((title) => ({
        id: `task-${crypto.randomUUID().slice(0, 8)}`,
        title,
        points: 5,
        completed: false,
      }));
      return {
        id: `sprint-${crypto.randomUUID().slice(0, 8)}`,
        name: draft.title,
        goal: draft.goal,
        startDate: draft.startDate,
        endDate: draft.endDate,
        displayRange: formatSprintDisplayRange(draft.startDate, draft.endDate),
        status: index === 0 ? 'active' : 'upcoming',
        totalPoints: tasks.length * 5,
        completedPoints: 0,
        openTasks: tasks.length,
        owner: 'Planner Agent',
        repositoryId: repository.id,
        repositoryName: repository.name,
        tasks,
      };
    });

    const saved = replaceSprintsForRepository(repository.id, newSprints);
    res.status(201).json({
      repositoryId: repository.id,
      sprints: saved,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate sprints.';
    const statusCode = message.includes('OPENAI_API_KEY') ? 503 : 502;
    res.status(statusCode).json({ error: message });
  }
});

router.patch('/:sprintId/tasks/:taskId', (req, res) => {
  const completed =
    typeof req.body?.completed === 'boolean' ? req.body.completed : undefined;
  const result = toggleSprintTask(req.params.sprintId, req.params.taskId, completed);
  if (!result) {
    res.status(404).json({ error: 'Sprint or task not found.' });
    return;
  }
  res.json(result);
});

export default router;
