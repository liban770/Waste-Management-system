import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { complaintsController } from './complaints.controller.js';
import {
  createComplaintSchema,
  updateComplaintSchema,
  assignComplaintSchema,
  transitionComplaintStatusSchema,
  addComplaintCommentSchema,
  complaintQuerySchema,
} from './complaints.schemas.js';

export const complaintsRouter = Router();

complaintsRouter.use(authenticate);

complaintsRouter.get('/', requirePermission('complaints:view'), validate({ query: complaintQuerySchema }), complaintsController.listComplaints);
complaintsRouter.get('/summary', requirePermission('complaints:view'), complaintsController.getSummary);
complaintsRouter.get('/:id', requirePermission('complaints:view'), validate({ params: uuidParamSchema }), complaintsController.getComplaint);
complaintsRouter.post('/', requirePermission('complaints:create'), validate({ body: createComplaintSchema }), complaintsController.createComplaint);
complaintsRouter.patch('/:id', requirePermission('complaints:manage'), validate({ params: uuidParamSchema, body: updateComplaintSchema }), complaintsController.updateComplaint);
complaintsRouter.post('/:id/assign', requirePermission('complaints:manage'), validate({ params: uuidParamSchema, body: assignComplaintSchema }), complaintsController.assignComplaint);
complaintsRouter.post('/:id/status', requirePermission('complaints:manage'), validate({ params: uuidParamSchema, body: transitionComplaintStatusSchema }), complaintsController.transitionStatus);
complaintsRouter.post('/:id/comments', requirePermission('complaints:view'), validate({ params: uuidParamSchema, body: addComplaintCommentSchema }), complaintsController.addComment);
complaintsRouter.delete('/:id', requirePermission('complaints:manage'), validate({ params: uuidParamSchema }), complaintsController.deleteComplaint);
