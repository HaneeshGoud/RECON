import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as reconciliationController from '../controllers/reconciliation.controller.js';

const router = Router();
router.use(authenticate);

router.post('/run', reconciliationController.runAll);
router.post('/:purchaseOrderId/run', reconciliationController.runForPurchaseOrder);

export default router;
