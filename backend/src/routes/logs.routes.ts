import { Router } from 'express';
import {
  deleteAllLogs,
  getLogs,
  getStats,
  postLog,
  postLogBatch,
  validateBatchBody,
} from '../controllers/logs.controller';
import { validateLogBody } from '../middleware/validate-log.middleware';

const router = Router();

router.post('/', validateLogBody, postLog);
router.post('/batch', validateBatchBody, postLogBatch);
router.get('/', getLogs);
router.get('/stats', getStats);
router.delete('/', deleteAllLogs);

export default router;
