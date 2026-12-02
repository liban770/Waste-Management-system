import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { assignmentsController } from './assignments.controller.js';
import {
  createAssignmentSchema,
  updateAssignmentSchema,
  assignmentActionNotesSchema,
  assignmentQuerySchema,
} from './assignments.schemas.js';

export const assignmentsRouter = Router();

assignmentsRouter.use(authenticate);

assignmentsRouter.get('/', requirePermission('assignments:view'), validate({ query: assignmentQuerySchema }), assignmentsController.listAssignments);
assignmentsRouter.get('/summary', requirePermission('assignments:view'), assignmentsController.getSummary);
assignmentsRouter.get('/:id', requirePermission('assignments:view'), validate({ params: uuidParamSchema }), assignmentsController.getAssignment);
assignmentsRouter.post('/', requirePermission('assignments:manage'), validate({ body: createAssignmentSchema }), assignmentsController.createAssignment);
assignmentsRouter.patch('/:id', requirePermission('assignments:manage'), validate({ params: uuidParamSchema, body: updateAssignmentSchema }), assignmentsController.updateAssignment);
assignmentsRouter.delete('/:id', requirePermission('assignments:manage'), validate({ params: uuidParamSchema }), assignmentsController.deleteAssignment);

// Dispatch Workflow Transitions
assignmentsRouter.post('/:id/dispatch', requirePermission('assignments:manage'), validate({ params: uuidParamSchema, body: assignmentActionNotesSchema }), assignmentsController.dispatchAssignment);
assignmentsRouter.post('/:id/start', requirePermission('assignments:manage'), validate({ params: uuidParamSchema, body: assignmentActionNotesSchema }), assignmentsController.startAssignment);
assignmentsRouter.post('/:id/complete', requirePermission('assignments:manage'), validate({ params: uuidParamSchema, body: assignmentActionNotesSchema }), assignmentsController.completeAssignment);
assignmentsRouter.post('/:id/cancel', requirePermission('assignments:manage'), validate({ params: uuidParamSchema, body: assignmentActionNotesSchema }), assignmentsController.cancelAssignment);
