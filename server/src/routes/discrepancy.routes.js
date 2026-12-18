import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { statusSchema, noteSchema } from '../validators/discrepancy.validator.js';
import * as discrepancyController from '../controllers/discrepancy.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', discrepancyController.list);
router.get('/:id', discrepancyController.getOne);
router.patch('/:id/status', validate(statusSchema), discrepancyController.updateStatus);
router.post('/:id/notes', validate(noteSchema), discrepancyController.addNote);

export default router;
