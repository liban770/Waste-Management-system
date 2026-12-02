import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateCustomerInput,
  UpdateCustomerInput,
  CreateAddressInput,
  UpdateAddressInput,
  CustomerQuery,
} from './customers.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const customersService = {
  async listCustomers(query: CustomerQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.type) {
      where.type = query.type;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.serviceAreaId) {
      where.addresses = {
        some: { serviceAreaId: query.serviceAreaId },
      };
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { customerNumber: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { contactPerson: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          addresses: {
            include: {
              serviceArea: { select: { id: true, name: true, code: true } },
              neighborhood: { select: { id: true, name: true, code: true } },
            },
          },
          organization: {
            select: { id: true, name: true, type: true },
          },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    return {
      items: customers,
      pagination: {
        page,
        pageSize,
        totalItems: total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  },

  async getCustomerById(id: string, caller: AuthenticatedUser) {
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        addresses: {
          include: {
            serviceArea: { select: { id: true, name: true, code: true } },
            neighborhood: { select: { id: true, name: true, code: true } },
          },
        },
        organization: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (!caller.isSuperAdmin && customer.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    return customer;
  },

  async createCustomer(input: CreateCustomerInput, caller: AuthenticatedUser, context?: ClientContext) {
    if (!caller.isSuperAdmin && !caller.organizationId) {
      throw AppError.forbidden('Must belong to an organization to register customers');
    }

    const targetOrgId = caller.organizationId!;

    const existing = await prisma.customer.findUnique({
      where: {
        organizationId_customerNumber: {
          organizationId: targetOrgId,
          customerNumber: input.customerNumber,
        },
      },
    });

    if (existing) {
      throw AppError.conflict(`Customer with number ${input.customerNumber} already exists in your organization`);
    }

    const result = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.create({
        data: {
          organizationId: targetOrgId,
          customerNumber: input.customerNumber,
          name: input.name,
          type: input.type,
          status: input.status,
          contactPerson: input.contactPerson,
          email: input.email ? input.email.toLowerCase() : null,
          phone: input.phone,
          notes: input.notes,
        },
      });

      if (input.address) {
        await tx.customerAddress.create({
          data: {
            customerId: customer.id,
            label: input.address.label,
            addressLine1: input.address.addressLine1,
            addressLine2: input.address.addressLine2,
            neighborhoodId: input.address.neighborhoodId,
            serviceAreaId: input.address.serviceAreaId,
            latitude: input.address.latitude,
            longitude: input.address.longitude,
            isPrimary: input.address.isPrimary,
          },
        });
      }

      return tx.customer.findUniqueOrThrow({
        where: { id: customer.id },
        include: {
          addresses: {
            include: {
              serviceArea: { select: { id: true, name: true, code: true } },
              neighborhood: { select: { id: true, name: true, code: true } },
            },
          },
        },
      });
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'CUSTOMER_CREATED',
      entity: 'Customer',
      entityId: result.id,
      details: { name: result.name, number: result.customerNumber, type: result.type },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return result;
  },

  async updateCustomer(id: string, input: UpdateCustomerInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Customer not found');

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    const updated = await prisma.customer.update({
      where: { id },
      data: {
        name: input.name,
        type: input.type,
        status: input.status,
        contactPerson: input.contactPerson,
        email: input.email ? input.email.toLowerCase() : input.email,
        phone: input.phone,
        notes: input.notes,
      },
      include: {
        addresses: {
          include: {
            serviceArea: { select: { id: true, name: true, code: true } },
            neighborhood: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CUSTOMER_UPDATED',
      entity: 'Customer',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteCustomer(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Customer not found');

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    await prisma.customer.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'CUSTOMER_DELETED',
      entity: 'Customer',
      entityId: id,
      details: { name: existing.name, number: existing.customerNumber },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // -------------------------------------------------------------
  // Customer Addresses
  // -------------------------------------------------------------
  async addCustomerAddress(customerId: string, input: CreateAddressInput, caller: AuthenticatedUser, context?: ClientContext) {
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw AppError.notFound('Customer not found');

    if (!caller.isSuperAdmin && customer.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    if (input.isPrimary) {
      await prisma.customerAddress.updateMany({
        where: { customerId },
        data: { isPrimary: false },
      });
    }

    const address = await prisma.customerAddress.create({
      data: {
        customerId,
        label: input.label,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2,
        neighborhoodId: input.neighborhoodId,
        serviceAreaId: input.serviceAreaId,
        latitude: input.latitude,
        longitude: input.longitude,
        isPrimary: input.isPrimary,
      },
      include: {
        serviceArea: { select: { id: true, name: true, code: true } },
        neighborhood: { select: { id: true, name: true, code: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: customer.organizationId,
      action: 'CUSTOMER_ADDRESS_ADDED',
      entity: 'CustomerAddress',
      entityId: address.id,
      details: { label: address.label, addressLine1: address.addressLine1 },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return address;
  },

  async updateCustomerAddress(
    customerId: string,
    addressId: string,
    input: UpdateAddressInput,
    caller: AuthenticatedUser,
    context?: ClientContext
  ) {
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw AppError.notFound('Customer not found');

    if (!caller.isSuperAdmin && customer.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    const address = await prisma.customerAddress.findFirst({
      where: { id: addressId, customerId },
    });
    if (!address) throw AppError.notFound('Address not found for this customer');

    if (input.isPrimary) {
      await prisma.customerAddress.updateMany({
        where: { customerId, id: { not: addressId } },
        data: { isPrimary: false },
      });
    }

    const updated = await prisma.customerAddress.update({
      where: { id: addressId },
      data: input,
      include: {
        serviceArea: { select: { id: true, name: true, code: true } },
        neighborhood: { select: { id: true, name: true, code: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: customer.organizationId,
      action: 'CUSTOMER_ADDRESS_UPDATED',
      entity: 'CustomerAddress',
      entityId: addressId,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteCustomerAddress(customerId: string, addressId: string, caller: AuthenticatedUser, context?: ClientContext) {
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw AppError.notFound('Customer not found');

    if (!caller.isSuperAdmin && customer.organizationId !== caller.organizationId) {
      throw AppError.notFound('Customer not found');
    }

    const address = await prisma.customerAddress.findFirst({
      where: { id: addressId, customerId },
    });
    if (!address) throw AppError.notFound('Address not found for this customer');

    await prisma.customerAddress.delete({ where: { id: addressId } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: customer.organizationId,
      action: 'CUSTOMER_ADDRESS_DELETED',
      entity: 'CustomerAddress',
      entityId: addressId,
      details: { label: address.label },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },
};
