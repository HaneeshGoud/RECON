import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { supplierSchema } from '../validators/supplier.validator.js';
import * as supplierController from '../controllers/supplier.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', supplierController.list);
router.post('/', validate(supplierSchema), supplierController.create);
router.get('/:id', supplierController.getOne);
router.patch('/:id', validate(supplierSchema), supplierController.update);
router.delete('/:id', supplierController.archive);

export default router;
