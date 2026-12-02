import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { customersService } from './customers.service.js';
import type {
  CreateCustomerInput,
  UpdateCustomerInput,
  CreateAddressInput,
  UpdateAddressInput,
  CustomerQuery,
} from './customers.schemas.js';

export const customersController = {
  async listCustomers(req: Request, res: Response) {
    const query = (res.locals.validated?.query as CustomerQuery) ?? {};
    const result = await customersService.listCustomers(query, req.user!);
    return sendSuccess(res, result);
  },

  async getCustomer(req: Request, res: Response) {
    const id = req.params.id as string;
    const customer = await customersService.getCustomerById(id, req.user!);
    return sendSuccess(res, customer);
  },

  async createCustomer(req: Request, res: Response) {
    const input = req.body as CreateCustomerInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const customer = await customersService.createCustomer(input, req.user!, context);
    return sendCreated(res, customer);
  },

  async updateCustomer(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateCustomerInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const customer = await customersService.updateCustomer(id, input, req.user!, context);
    return sendSuccess(res, customer);
  },

  async deleteCustomer(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await customersService.deleteCustomer(id, req.user!, context);
    return sendSuccess(res, { message: 'Customer deleted successfully' });
  },

  async addAddress(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CreateAddressInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const address = await customersService.addCustomerAddress(id, input, req.user!, context);
    return sendCreated(res, address);
  },

  async updateAddress(req: Request, res: Response) {
    const id = req.params.id as string;
    const addressId = req.params.addressId as string;
    const input = req.body as UpdateAddressInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const address = await customersService.updateCustomerAddress(id, addressId, input, req.user!, context);
    return sendSuccess(res, address);
  },

  async deleteAddress(req: Request, res: Response) {
    const id = req.params.id as string;
    const addressId = req.params.addressId as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await customersService.deleteCustomerAddress(id, addressId, req.user!, context);
    return sendSuccess(res, { message: 'Address deleted successfully' });
  },
};
