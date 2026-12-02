import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { vehiclesController } from './vehicles.controller.js';
import {
  createVehicleSchema,
  updateVehicleSchema,
  assignDriverSchema,
  vehicleQuerySchema,
  createMaintenanceSchema,
  updateMaintenanceSchema,
  createFuelSchema,
  maintenanceParamsSchema,
  fuelParamsSchema,
} from './vehicles.schemas.js';

export const vehiclesRouter = Router();

vehiclesRouter.use(authenticate);

vehiclesRouter.get('/', requirePermission('vehicles:view'), validate({ query: vehicleQuerySchema }), vehiclesController.listVehicles);
vehiclesRouter.get('/summary', requirePermission('vehicles:view'), vehiclesController.getSummary);
vehiclesRouter.get('/:id', requirePermission('vehicles:view'), validate({ params: uuidParamSchema }), vehiclesController.getVehicle);
vehiclesRouter.post('/', requirePermission('vehicles:manage'), validate({ body: createVehicleSchema }), vehiclesController.createVehicle);
vehiclesRouter.patch('/:id', requirePermission('vehicles:manage'), validate({ params: uuidParamSchema, body: updateVehicleSchema }), vehiclesController.updateVehicle);
vehiclesRouter.post('/:id/assign-driver', requirePermission('vehicles:manage'), validate({ params: uuidParamSchema, body: assignDriverSchema }), vehiclesController.assignDriver);
vehiclesRouter.delete('/:id', requirePermission('vehicles:manage'), validate({ params: uuidParamSchema }), vehiclesController.deleteVehicle);

// Maintenance Records
vehiclesRouter.post('/:id/maintenance', requirePermission('vehicles:manage'), validate({ params: uuidParamSchema, body: createMaintenanceSchema }), vehiclesController.addMaintenance);
vehiclesRouter.patch('/:id/maintenance/:maintenanceId', requirePermission('vehicles:manage'), validate({ params: maintenanceParamsSchema, body: updateMaintenanceSchema }), vehiclesController.updateMaintenance);

// Fuel Records
vehiclesRouter.post('/:id/fuel', requirePermission('vehicles:manage'), validate({ params: uuidParamSchema, body: createFuelSchema }), vehiclesController.addFuel);
vehiclesRouter.delete('/:id/fuel/:fuelId', requirePermission('vehicles:manage'), validate({ params: fuelParamsSchema }), vehiclesController.deleteFuel);
