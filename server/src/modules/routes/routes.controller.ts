import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { routesService } from './routes.service.js';
import type {
  CreateRouteInput,
  UpdateRouteInput,
  RouteQuery,
  RouteStopInput,
  UpdateRouteStopInput,
  CreateRouteRunInput,
  UpdateRouteRunInput,
} from './routes.schemas.js';

export const routesController = {
  async listRoutes(req: Request, res: Response) {
    const query = (res.locals.validated?.query as RouteQuery) ?? {};
    const routes = await routesService.listRoutes(query, req.user!);
    return sendSuccess(res, routes);
  },

  async getRoute(req: Request, res: Response) {
    const id = req.params.id as string;
    const route = await routesService.getRouteById(id, req.user!);
    return sendSuccess(res, route);
  },

  async createRoute(req: Request, res: Response) {
    const input = req.body as CreateRouteInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await routesService.createRoute(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateRoute(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateRouteInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await routesService.updateRoute(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteRoute(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await routesService.deleteRoute(id, req.user!, context);
    return sendSuccess(res, { message: 'Collection route deleted successfully' });
  },

  async addStop(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as RouteStopInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const stop = await routesService.addStop(id, input, req.user!, context);
    return sendCreated(res, stop);
  },

  async updateStop(req: Request, res: Response) {
    const id = req.params.id as string;
    const stopId = req.params.stopId as string;
    const input = req.body as UpdateRouteStopInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const stop = await routesService.updateStop(id, stopId, input, req.user!, context);
    return sendSuccess(res, stop);
  },

  async deleteStop(req: Request, res: Response) {
    const id = req.params.id as string;
    const stopId = req.params.stopId as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await routesService.deleteStop(id, stopId, req.user!, context);
    return sendSuccess(res, { message: 'Route stop deleted successfully' });
  },

  async startRun(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CreateRouteRunInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const run = await routesService.startRouteRun(id, input, req.user!, context);
    return sendCreated(res, run);
  },

  async updateRun(req: Request, res: Response) {
    const id = req.params.id as string;
    const runId = req.params.runId as string;
    const input = req.body as UpdateRouteRunInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const run = await routesService.updateRouteRun(id, runId, input, req.user!, context);
    return sendSuccess(res, run);
  },
};
