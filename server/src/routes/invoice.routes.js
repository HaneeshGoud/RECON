import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { invoiceSchema } from '../validators/invoice.validator.js';
import * as invoiceController from '../controllers/invoice.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', invoiceController.list);
router.post('/', validate(invoiceSchema), invoiceController.create);
router.get('/:id', invoiceController.getOne);
router.patch('/:id', validate(invoiceSchema), invoiceController.update);

export default router;
