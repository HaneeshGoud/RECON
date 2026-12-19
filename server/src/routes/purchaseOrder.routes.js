import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { purchaseOrderSchema, purchaseOrderStatusSchema } from '../validators/purchaseOrder.validator.js';
import * as purchaseOrderController from '../controllers/purchaseOrder.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', purchaseOrderController.list);
router.post('/', validate(purchaseOrderSchema), purchaseOrderController.create);
router.get('/:id/related', purchaseOrderController.getRelated);
router.get('/:id', purchaseOrderController.getOne);
router.patch('/:id/status', validate(purchaseOrderStatusSchema), purchaseOrderController.updateStatus);
router.patch('/:id', validate(purchaseOrderSchema), purchaseOrderController.update);

export default router;
