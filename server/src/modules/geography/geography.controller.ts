import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { geographyService } from './geography.service.js';
import type {
  CreateCityInput,
  CreateDistrictInput,
  CreateNeighborhoodInput,
  CreateServiceAreaInput,
  UpdateServiceAreaInput,
  CreateLocationInput,
  UpdateLocationInput,
  ServiceAreaQuery,
  LocationQuery,
} from './geography.schemas.js';

export const geographyController = {
  // Cities, Districts, Neighborhoods
  async listCities(_req: Request, res: Response) {
    const cities = await geographyService.listCities();
    return sendSuccess(res, cities);
  },

  async createCity(req: Request, res: Response) {
    const input = req.body as CreateCityInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const city = await geographyService.createCity(input, req.user!, context);
    return sendCreated(res, city);
  },

  async createDistrict(req: Request, res: Response) {
    const input = req.body as CreateDistrictInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const district = await geographyService.createDistrict(input, req.user!, context);
    return sendCreated(res, district);
  },

  async createNeighborhood(req: Request, res: Response) {
    const input = req.body as CreateNeighborhoodInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const neighborhood = await geographyService.createNeighborhood(input, req.user!, context);
    return sendCreated(res, neighborhood);
  },

  // Service Areas
  async listServiceAreas(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ServiceAreaQuery) ?? {};
    const areas = await geographyService.listServiceAreas(query, req.user!);
    return sendSuccess(res, areas);
  },

  async getServiceArea(req: Request, res: Response) {
    const id = req.params.id as string;
    const area = await geographyService.getServiceAreaById(id, req.user!);
    return sendSuccess(res, area);
  },

  async createServiceArea(req: Request, res: Response) {
    const input = req.body as CreateServiceAreaInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const area = await geographyService.createServiceArea(input, req.user!, context);
    return sendCreated(res, area);
  },

  async updateServiceArea(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateServiceAreaInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const area = await geographyService.updateServiceArea(id, input, req.user!, context);
    return sendSuccess(res, area);
  },

  async deleteServiceArea(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await geographyService.deleteServiceArea(id, req.user!, context);
    return sendSuccess(res, { message: 'Service area deleted successfully' });
  },

  // Collection Locations
  async listLocations(req: Request, res: Response) {
    const query = (res.locals.validated?.query as LocationQuery) ?? {};
    const locations = await geographyService.listLocations(query, req.user!);
    return sendSuccess(res, locations);
  },

  async getLocation(req: Request, res: Response) {
    const id = req.params.id as string;
    const location = await geographyService.getLocationById(id, req.user!);
    return sendSuccess(res, location);
  },

  async createLocation(req: Request, res: Response) {
    const input = req.body as CreateLocationInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const location = await geographyService.createLocation(input, req.user!, context);
    return sendCreated(res, location);
  },

  async updateLocation(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateLocationInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const location = await geographyService.updateLocation(id, input, req.user!, context);
    return sendSuccess(res, location);
  },

  async deleteLocation(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await geographyService.deleteLocation(id, req.user!, context);
    return sendSuccess(res, { message: 'Collection location deleted successfully' });
  },
};
