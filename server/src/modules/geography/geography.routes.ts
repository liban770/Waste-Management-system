import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { geographyController } from './geography.controller.js';
import {
  createCitySchema,
  createDistrictSchema,
  createNeighborhoodSchema,
  createServiceAreaSchema,
  updateServiceAreaSchema,
  createLocationSchema,
  updateLocationSchema,
  serviceAreaQuerySchema,
  locationQuerySchema,
} from './geography.schemas.js';

export const geographyRouter = Router();

geographyRouter.use(authenticate);

// Cities, Districts, Neighborhoods
geographyRouter.get('/cities', requirePermission('geography:view'), geographyController.listCities);
geographyRouter.post('/cities', requirePermission('geography:manage'), validate({ body: createCitySchema }), geographyController.createCity);
geographyRouter.post('/districts', requirePermission('geography:manage'), validate({ body: createDistrictSchema }), geographyController.createDistrict);
geographyRouter.post('/neighborhoods', requirePermission('geography:manage'), validate({ body: createNeighborhoodSchema }), geographyController.createNeighborhood);

// Service Areas
geographyRouter.get('/service-areas', requirePermission('geography:view'), validate({ query: serviceAreaQuerySchema }), geographyController.listServiceAreas);
geographyRouter.get('/service-areas/:id', requirePermission('geography:view'), validate({ params: uuidParamSchema }), geographyController.getServiceArea);
geographyRouter.post('/service-areas', requirePermission('geography:manage'), validate({ body: createServiceAreaSchema }), geographyController.createServiceArea);
geographyRouter.patch('/service-areas/:id', requirePermission('geography:manage'), validate({ params: uuidParamSchema, body: updateServiceAreaSchema }), geographyController.updateServiceArea);
geographyRouter.delete('/service-areas/:id', requirePermission('geography:manage'), validate({ params: uuidParamSchema }), geographyController.deleteServiceArea);

// Collection Locations
geographyRouter.get('/locations', requirePermission('geography:view'), validate({ query: locationQuerySchema }), geographyController.listLocations);
geographyRouter.get('/locations/:id', requirePermission('geography:view'), validate({ params: uuidParamSchema }), geographyController.getLocation);
geographyRouter.post('/locations', requirePermission('geography:manage'), validate({ body: createLocationSchema }), geographyController.createLocation);
geographyRouter.patch('/locations/:id', requirePermission('geography:manage'), validate({ params: uuidParamSchema, body: updateLocationSchema }), geographyController.updateLocation);
geographyRouter.delete('/locations/:id', requirePermission('geography:manage'), validate({ params: uuidParamSchema }), geographyController.deleteLocation);
