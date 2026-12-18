import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as activityController from '../controllers/activity.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', activityController.list);

export default router;
