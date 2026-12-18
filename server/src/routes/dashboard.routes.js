import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as dashboardController from '../controllers/dashboard.controller.js';

const router = Router();
router.use(authenticate);

router.get('/overview', dashboardController.overview);
router.get('/recent-activity', dashboardController.recentActivity);

export default router;
