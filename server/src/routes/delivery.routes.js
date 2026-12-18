import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { deliverySchema } from '../validators/delivery.validator.js';
import * as deliveryController from '../controllers/delivery.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', deliveryController.list);
router.post('/', validate(deliverySchema), deliveryController.create);
router.get('/:id', deliveryController.getOne);
router.patch('/:id', validate(deliverySchema), deliveryController.update);

export default router;
