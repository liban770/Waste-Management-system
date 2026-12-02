import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { rolesController } from './roles.controller.js';
import { createRoleSchema, updateRoleSchema, roleQuerySchema } from './roles.schemas.js';

export const rolesRouter = Router();

rolesRouter.use(authenticate);

rolesRouter.get('/permissions', requirePermission('roles:view'), rolesController.listPermissions);

rolesRouter.get('/', requirePermission('roles:view'), validate({ query: roleQuerySchema }), rolesController.listRoles);
rolesRouter.get('/:id', requirePermission('roles:view'), validate({ params: uuidParamSchema }), rolesController.getRole);

rolesRouter.post('/', requirePermission('roles:manage'), validate({ body: createRoleSchema }), rolesController.createRole);
rolesRouter.patch('/:id', requirePermission('roles:manage'), validate({ params: uuidParamSchema, body: updateRoleSchema }), rolesController.updateRole);
rolesRouter.delete('/:id', requirePermission('roles:manage'), validate({ params: uuidParamSchema }), rolesController.deleteRole);
