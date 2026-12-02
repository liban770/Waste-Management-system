import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { customersController } from './customers.controller.js';
import {
  createCustomerSchema,
  updateCustomerSchema,
  createAddressSchema,
  updateAddressSchema,
  customerQuerySchema,
  customerAddressParamsSchema,
} from './customers.schemas.js';

export const customersRouter = Router();

customersRouter.use(authenticate);

// Customers
customersRouter.get('/', requirePermission('customers:view'), validate({ query: customerQuerySchema }), customersController.listCustomers);
customersRouter.get('/:id', requirePermission('customers:view'), validate({ params: uuidParamSchema }), customersController.getCustomer);
customersRouter.post('/', requirePermission('customers:manage'), validate({ body: createCustomerSchema }), customersController.createCustomer);
customersRouter.patch('/:id', requirePermission('customers:manage'), validate({ params: uuidParamSchema, body: updateCustomerSchema }), customersController.updateCustomer);
customersRouter.delete('/:id', requirePermission('customers:manage'), validate({ params: uuidParamSchema }), customersController.deleteCustomer);

// Customer Addresses
customersRouter.post('/:id/addresses', requirePermission('customers:manage'), validate({ params: uuidParamSchema, body: createAddressSchema }), customersController.addAddress);
customersRouter.patch(
  '/:id/addresses/:addressId',
  requirePermission('customers:manage'),
  validate({ params: customerAddressParamsSchema, body: updateAddressSchema }),
  customersController.updateAddress
);
customersRouter.delete(
  '/:id/addresses/:addressId',
  requirePermission('customers:manage'),
  validate({ params: customerAddressParamsSchema }),
  customersController.deleteAddress
);
