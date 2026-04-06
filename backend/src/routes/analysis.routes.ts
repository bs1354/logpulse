import { Router } from 'express';
import {
  getAnalysis,
  getAnomaliesOnly,
  postSimulate,
} from '../controllers/analysis.controller';

const router = Router();

router.get('/', getAnalysis);
router.get('/anomalies', getAnomaliesOnly);
router.post('/simulate', postSimulate);

export default router;
