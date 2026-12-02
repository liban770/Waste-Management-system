import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { vehiclesService } from './vehicles.service.js';
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  AssignDriverInput,
  VehicleQuery,
  CreateMaintenanceInput,
  UpdateMaintenanceInput,
  CreateFuelInput,
} from './vehicles.schemas.js';

export const vehiclesController = {
  async listVehicles(req: Request, res: Response) {
    const query = (res.locals.validated?.query as VehicleQuery) ?? {};
    const vehicles = await vehiclesService.listVehicles(query, req.user!);
    return sendSuccess(res, vehicles);
  },

  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await vehiclesService.getFleetSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async getVehicle(req: Request, res: Response) {
    const id = req.params.id as string;
    const vehicle = await vehiclesService.getVehicleById(id, req.user!);
    return sendSuccess(res, vehicle);
  },

  async createVehicle(req: Request, res: Response) {
    const input = req.body as CreateVehicleInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await vehiclesService.createVehicle(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateVehicle(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateVehicleInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await vehiclesService.updateVehicle(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async assignDriver(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as AssignDriverInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await vehiclesService.assignDriver(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteVehicle(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await vehiclesService.deleteVehicle(id, req.user!, context);
    return sendSuccess(res, { message: 'Vehicle deleted successfully' });
  },

  async addMaintenance(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CreateMaintenanceInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const record = await vehiclesService.addMaintenanceRecord(id, input, req.user!, context);
    return sendCreated(res, record);
  },

  async updateMaintenance(req: Request, res: Response) {
    const id = req.params.id as string;
    const maintenanceId = req.params.maintenanceId as string;
    const input = req.body as UpdateMaintenanceInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const record = await vehiclesService.updateMaintenanceRecord(id, maintenanceId, input, req.user!, context);
    return sendSuccess(res, record);
  },

  async addFuel(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CreateFuelInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const record = await vehiclesService.addFuelRecord(id, input, req.user!, context);
    return sendCreated(res, record);
  },

  async deleteFuel(req: Request, res: Response) {
    const id = req.params.id as string;
    const fuelId = req.params.fuelId as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await vehiclesService.deleteFuelRecord(id, fuelId, req.user!, context);
    return sendSuccess(res, { message: 'Fuel record deleted successfully' });
  },
};
