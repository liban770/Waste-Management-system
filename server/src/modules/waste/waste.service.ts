import { prisma } from '../../config/database.js';
import { AppError } from '../../common/errors/AppError.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuthenticatedUser } from '../../common/middleware/authenticate.js';
import type {
  CreateWasteCategoryInput,
  UpdateWasteCategoryInput,
  WasteCategoryQuery,
  CreateWasteTypeInput,
  UpdateWasteTypeInput,
  WasteTypeQuery,
  CreateWasteRecordInput,
  UpdateWasteRecordInput,
  WasteRecordQuery,
  WasteReportQuery,
} from './waste.schemas.js';

export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export function normalizeToKg(quantity: number, unit: 'KG' | 'TONNE'): number {
  const kg = unit === 'TONNE' ? quantity * 1000 : quantity;
  return Number(kg.toFixed(4));
}

function parseDateValue(value: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw AppError.badRequest('Invalid date value provided');
  }
  return date;
}

export const wasteService = {
  // ---------------------------------------------------------------
  // Waste Categories
  // ---------------------------------------------------------------
  async listCategories(query: WasteCategoryQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.OR = [{ organizationId: null }, { organizationId: caller.organizationId }];
    }

    if (query.isHazardous !== undefined) {
      where.isHazardous = query.isHazardous;
    }

    if (query.isRecyclable !== undefined) {
      where.isRecyclable = query.isRecyclable;
    }

    if (query.search) {
      const searchCond = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchCond }];
        delete where.OR;
      } else {
        where.OR = searchCond;
      }
    }

    const categories = await prisma.wasteCategory.findMany({
      where,
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: {
        wasteTypes: {
          where: !caller.isSuperAdmin
            ? { OR: [{ organizationId: null }, { organizationId: caller.organizationId }] }
            : undefined,
          orderBy: { name: 'asc' },
        },
        _count: {
          select: {
            wasteTypes: true,
            wasteRecords: caller.isSuperAdmin
              ? true
              : { where: { organizationId: caller.organizationId ?? undefined } },
          },
        },
      },
    });

    return categories;
  },

  async createCategory(input: CreateWasteCategoryInput, caller: AuthenticatedUser, context?: ClientContext) {
    if (!caller.isSuperAdmin && !caller.organizationId) {
      throw AppError.forbidden('Must belong to an organization to create waste categories');
    }

    const isSystem = caller.isSuperAdmin && !caller.organizationId;
    const targetOrgId = isSystem ? null : caller.organizationId;

    // Prevent collision with existing system category or organization's own category
    const existing = await prisma.wasteCategory.findFirst({
      where: {
        code: input.code,
        OR: targetOrgId ? [{ organizationId: null }, { organizationId: targetOrgId }] : [{ organizationId: null }],
      },
    });

    if (existing) {
      throw AppError.conflict(`Waste category with code ${input.code} already exists`);
    }

    const category = await prisma.wasteCategory.create({
      data: {
        name: input.name,
        code: input.code,
        description: input.description,
        colorHex: input.colorHex,
        isHazardous: input.isHazardous,
        isRecyclable: input.isRecyclable,
        isSystem,
        organizationId: targetOrgId,
      },
      include: {
        wasteTypes: true,
        _count: { select: { wasteTypes: true, wasteRecords: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'WASTE_CATEGORY_CREATED',
      entity: 'WasteCategory',
      entityId: category.id,
      details: { name: category.name, code: category.code, isHazardous: category.isHazardous },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return category;
  },

  async updateCategory(id: string, input: UpdateWasteCategoryInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.wasteCategory.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Waste category not found');

    if (existing.isSystem && !caller.isSuperAdmin) {
      throw AppError.forbidden('System waste categories cannot be modified by organization administrators');
    }

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste category not found');
    }

    const updated = await prisma.wasteCategory.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        colorHex: input.colorHex,
        isHazardous: input.isHazardous,
        isRecyclable: input.isRecyclable,
      },
      include: {
        wasteTypes: true,
        _count: { select: { wasteTypes: true, wasteRecords: true } },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'WASTE_CATEGORY_UPDATED',
      entity: 'WasteCategory',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteCategory(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.wasteCategory.findUnique({
      where: { id },
      include: { _count: { select: { wasteRecords: true } } },
    });
    if (!existing) throw AppError.notFound('Waste category not found');

    if (existing.isSystem && !caller.isSuperAdmin) {
      throw AppError.forbidden('System waste categories cannot be deleted');
    }

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste category not found');
    }

    if (existing._count.wasteRecords > 0) {
      throw AppError.conflict('Cannot delete waste category that has existing waste records');
    }

    await prisma.wasteCategory.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'WASTE_CATEGORY_DELETED',
      entity: 'WasteCategory',
      entityId: id,
      details: { name: existing.name, code: existing.code },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Waste Types
  // ---------------------------------------------------------------
  async listWasteTypes(query: WasteTypeQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.OR = [{ organizationId: null }, { organizationId: caller.organizationId }];
    }

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.hazardLevel) {
      where.hazardLevel = query.hazardLevel;
    }

    if (query.search) {
      const searchCond = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchCond }];
        delete where.OR;
      } else {
        where.OR = searchCond;
      }
    }

    return prisma.wasteType.findMany({
      where,
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: {
        category: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
      },
    });
  },

  async createWasteType(input: CreateWasteTypeInput, caller: AuthenticatedUser, context?: ClientContext) {
    if (!caller.isSuperAdmin && !caller.organizationId) {
      throw AppError.forbidden('Must belong to an organization to create waste types');
    }

    const category = await prisma.wasteCategory.findUnique({ where: { id: input.categoryId } });
    if (!category) throw AppError.notFound('Waste category not found');

    if (!caller.isSuperAdmin && category.organizationId !== null && category.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste category not found');
    }

    const isSystem = caller.isSuperAdmin && !caller.organizationId;
    const targetOrgId = isSystem ? null : caller.organizationId;

    const existing = await prisma.wasteType.findUnique({
      where: {
        categoryId_code: {
          categoryId: input.categoryId,
          code: input.code,
        },
      },
    });

    if (existing) {
      throw AppError.conflict(`Waste type with code ${input.code} already exists in this category`);
    }

    const wasteType = await prisma.wasteType.create({
      data: {
        categoryId: input.categoryId,
        name: input.name,
        code: input.code,
        description: input.description,
        hazardLevel: input.hazardLevel,
        handlingInstructions: input.handlingInstructions,
        defaultUnit: input.defaultUnit,
        isSystem,
        organizationId: targetOrgId,
      },
      include: {
        category: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'WASTE_TYPE_CREATED',
      entity: 'WasteType',
      entityId: wasteType.id,
      details: { name: wasteType.name, code: wasteType.code, hazardLevel: wasteType.hazardLevel },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return wasteType;
  },

  async updateWasteType(id: string, input: UpdateWasteTypeInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.wasteType.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Waste type not found');

    if (existing.isSystem && !caller.isSuperAdmin) {
      throw AppError.forbidden('System waste types cannot be modified by organization administrators');
    }

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste type not found');
    }

    const updated = await prisma.wasteType.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        hazardLevel: input.hazardLevel,
        handlingInstructions: input.handlingInstructions,
        defaultUnit: input.defaultUnit,
      },
      include: {
        category: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'WASTE_TYPE_UPDATED',
      entity: 'WasteType',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteWasteType(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.wasteType.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Waste type not found');

    if (existing.isSystem && !caller.isSuperAdmin) {
      throw AppError.forbidden('System waste types cannot be deleted');
    }

    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste type not found');
    }

    await prisma.wasteType.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'WASTE_TYPE_DELETED',
      entity: 'WasteType',
      entityId: id,
      details: { name: existing.name, code: existing.code },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Waste Records & Disposal Tracking
  // ---------------------------------------------------------------
  async listWasteRecords(query: WasteRecordQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.wasteCategoryId) where.wasteCategoryId = query.wasteCategoryId;
    if (query.wasteTypeId) where.wasteTypeId = query.wasteTypeId;
    if (query.disposalMethod) where.disposalMethod = query.disposalMethod;
    if (query.serviceAreaId) where.serviceAreaId = query.serviceAreaId;
    if (query.collectionLocationId) where.collectionLocationId = query.collectionLocationId;

    if (query.startDate || query.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (query.startDate) dateFilter.gte = parseDateValue(query.startDate);
      if (query.endDate) dateFilter.lte = parseDateValue(query.endDate);
      where.collectionDate = dateFilter;
    }

    if (query.search) {
      where.OR = [
        { recordNumber: { contains: query.search, mode: 'insensitive' } },
        { locationName: { contains: query.search, mode: 'insensitive' } },
        { disposalFacility: { contains: query.search, mode: 'insensitive' } },
        { notes: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [items, totalItems] = await Promise.all([
      prisma.wasteRecord.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { collectionDate: 'desc' },
        include: {
          wasteCategory: {
            select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
          },
          wasteType: {
            select: { id: true, name: true, code: true, hazardLevel: true },
          },
          collectionLocation: {
            select: { id: true, name: true, code: true, address: true },
          },
          serviceArea: {
            select: { id: true, name: true, code: true },
          },
          recordedBy: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          organization: {
            select: { id: true, name: true, type: true },
          },
        },
      }),
      prisma.wasteRecord.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
      },
    };
  },

  async getWasteRecordById(id: string, caller: AuthenticatedUser) {
    const record = await prisma.wasteRecord.findUnique({
      where: { id },
      include: {
        wasteCategory: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
        wasteType: {
          select: { id: true, name: true, code: true, hazardLevel: true, handlingInstructions: true },
        },
        collectionLocation: {
          select: { id: true, name: true, code: true, address: true },
        },
        serviceArea: {
          select: { id: true, name: true, code: true },
        },
        recordedBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        organization: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    if (!record) throw AppError.notFound('Waste record not found');
    if (!caller.isSuperAdmin && record.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste record not found');
    }

    return record;
  },

  async createWasteRecord(input: CreateWasteRecordInput, caller: AuthenticatedUser, context?: ClientContext) {
    const targetOrgId = caller.isSuperAdmin
      ? input.organizationId ?? caller.organizationId
      : caller.organizationId;

    if (!targetOrgId) {
      throw AppError.badRequest('An organizationId is required to record waste');
    }

    // Verify category exists and is accessible
    const category = await prisma.wasteCategory.findUnique({ where: { id: input.wasteCategoryId } });
    if (!category || (category.organizationId !== null && category.organizationId !== targetOrgId)) {
      throw AppError.notFound('Waste category not found');
    }

    // Verify optional wasteType
    if (input.wasteTypeId) {
      const wasteType = await prisma.wasteType.findUnique({ where: { id: input.wasteTypeId } });
      if (!wasteType || (wasteType.organizationId !== null && wasteType.organizationId !== targetOrgId)) {
        throw AppError.notFound('Waste type not found');
      }
      if (wasteType.categoryId !== input.wasteCategoryId) {
        throw AppError.badRequest('Selected waste type does not belong to the chosen waste category');
      }
    }

    // Verify optional collectionLocation
    let resolvedLocationName = input.locationName;
    let resolvedServiceAreaId = input.serviceAreaId ?? null;

    if (input.collectionLocationId) {
      const location = await prisma.collectionLocation.findUnique({ where: { id: input.collectionLocationId } });
      if (!location || location.organizationId !== targetOrgId) {
        throw AppError.notFound('Collection location not found');
      }
      if (!resolvedLocationName) resolvedLocationName = location.name;
      if (!resolvedServiceAreaId) resolvedServiceAreaId = location.serviceAreaId;
    }

    // Verify optional serviceArea
    if (resolvedServiceAreaId) {
      const area = await prisma.serviceArea.findUnique({ where: { id: resolvedServiceAreaId } });
      if (!area || area.organizationId !== targetOrgId) {
        throw AppError.notFound('Service area not found');
      }
    }

    const recordNumber =
      input.recordNumber ?? `WR-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const duplicate = await prisma.wasteRecord.findUnique({
      where: { organizationId_recordNumber: { organizationId: targetOrgId, recordNumber } },
    });
    if (duplicate) {
      throw AppError.conflict(`Waste record number ${recordNumber} already exists`);
    }

    const quantityKg = normalizeToKg(input.quantity, input.unit);
    const collectionDate = parseDateValue(input.collectionDate);
    const disposedAt = input.disposedAt
      ? parseDateValue(input.disposedAt)
      : input.disposalMethod !== 'PENDING'
        ? new Date()
        : null;

    const record = await prisma.wasteRecord.create({
      data: {
        organizationId: targetOrgId,
        wasteCategoryId: input.wasteCategoryId,
        wasteTypeId: input.wasteTypeId ?? null,
        collectionLocationId: input.collectionLocationId ?? null,
        serviceAreaId: resolvedServiceAreaId,
        recordedById: caller.id,
        recordNumber,
        quantity: input.quantity,
        unit: input.unit,
        quantityKg,
        collectionDate,
        locationName: resolvedLocationName,
        disposalMethod: input.disposalMethod,
        disposalFacility: input.disposalFacility,
        disposedAt,
        disposalNotes: input.disposalNotes,
        notes: input.notes,
      },
      include: {
        wasteCategory: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
        wasteType: {
          select: { id: true, name: true, code: true, hazardLevel: true },
        },
        collectionLocation: {
          select: { id: true, name: true, code: true, address: true },
        },
        serviceArea: {
          select: { id: true, name: true, code: true },
        },
        recordedBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: targetOrgId,
      action: 'WASTE_RECORD_CREATED',
      entity: 'WasteRecord',
      entityId: record.id,
      details: {
        recordNumber: record.recordNumber,
        quantity: record.quantity,
        unit: record.unit,
        quantityKg: record.quantityKg,
        disposalMethod: record.disposalMethod,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return record;
  },

  async updateWasteRecord(id: string, input: UpdateWasteRecordInput, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.wasteRecord.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Waste record not found');
    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste record not found');
    }

    const nextQuantity = input.quantity ?? existing.quantity;
    const nextUnit = input.unit ?? existing.unit;
    const nextQuantityKg = normalizeToKg(nextQuantity, nextUnit);

    const nextDisposalMethod = input.disposalMethod ?? existing.disposalMethod;
    let nextDisposedAt = existing.disposedAt;
    if (input.disposedAt !== undefined) {
      nextDisposedAt = input.disposedAt ? parseDateValue(input.disposedAt) : null;
    } else if (existing.disposalMethod === 'PENDING' && nextDisposalMethod !== 'PENDING' && !nextDisposedAt) {
      nextDisposedAt = new Date();
    } else if (nextDisposalMethod === 'PENDING') {
      nextDisposedAt = null;
    }

    const updated = await prisma.wasteRecord.update({
      where: { id },
      data: {
        wasteCategoryId: input.wasteCategoryId,
        wasteTypeId: input.wasteTypeId,
        collectionLocationId: input.collectionLocationId,
        serviceAreaId: input.serviceAreaId,
        quantity: nextQuantity,
        unit: nextUnit,
        quantityKg: nextQuantityKg,
        collectionDate: input.collectionDate ? parseDateValue(input.collectionDate) : undefined,
        locationName: input.locationName,
        disposalMethod: nextDisposalMethod,
        disposalFacility: input.disposalFacility,
        disposedAt: nextDisposedAt,
        disposalNotes: input.disposalNotes,
        notes: input.notes,
      },
      include: {
        wasteCategory: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
        wasteType: {
          select: { id: true, name: true, code: true, hazardLevel: true },
        },
        collectionLocation: {
          select: { id: true, name: true, code: true, address: true },
        },
        serviceArea: {
          select: { id: true, name: true, code: true },
        },
        recordedBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'WASTE_RECORD_UPDATED',
      entity: 'WasteRecord',
      entityId: id,
      details: input,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return updated;
  },

  async deleteWasteRecord(id: string, caller: AuthenticatedUser, context?: ClientContext) {
    const existing = await prisma.wasteRecord.findUnique({ where: { id } });
    if (!existing) throw AppError.notFound('Waste record not found');
    if (!caller.isSuperAdmin && existing.organizationId !== caller.organizationId) {
      throw AppError.notFound('Waste record not found');
    }

    await prisma.wasteRecord.delete({ where: { id } });

    await auditLogService.record({
      userId: caller.id,
      organizationId: existing.organizationId,
      action: 'WASTE_RECORD_DELETED',
      entity: 'WasteRecord',
      entityId: id,
      details: { recordNumber: existing.recordNumber, quantityKg: existing.quantityKg },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
  },

  // ---------------------------------------------------------------
  // Waste Reports & Analytics Summary
  // ---------------------------------------------------------------
  async getWasteReportSummary(query: WasteReportQuery, caller: AuthenticatedUser) {
    const where: Record<string, unknown> = {};

    if (!caller.isSuperAdmin) {
      where.organizationId = caller.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.startDate || query.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (query.startDate) dateFilter.gte = parseDateValue(query.startDate);
      if (query.endDate) dateFilter.lte = parseDateValue(query.endDate);
      where.collectionDate = dateFilter;
    }

    const records = await prisma.wasteRecord.findMany({
      where,
      include: {
        wasteCategory: {
          select: { id: true, name: true, code: true, colorHex: true, isHazardous: true, isRecyclable: true },
        },
        serviceArea: {
          select: { id: true, name: true, code: true },
        },
        collectionLocation: {
          select: { id: true, name: true, code: true },
        },
      },
    });

    let totalQuantityKg = 0;
    let recyclableKg = 0;
    let divertedKg = 0;
    let hazardousKg = 0;
    let hazardousCount = 0;
    let pendingDisposalCount = 0;
    let disposedCount = 0;

    const categoryAgg = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        categoryCode: string;
        colorHex: string;
        isHazardous: boolean;
        isRecyclable: boolean;
        recordCount: number;
        totalKg: number;
      }
    >();

    const disposalAgg = new Map<string, { method: string; recordCount: number; totalKg: number }>();
    const locationAgg = new Map<
      string,
      { locationName: string; serviceAreaName: string | null; recordCount: number; totalKg: number }
    >();

    for (const r of records) {
      totalQuantityKg += r.quantityKg;
      if (r.wasteCategory.isRecyclable) {
        recyclableKg += r.quantityKg;
      }
      if (r.disposalMethod === 'RECYCLING' || r.disposalMethod === 'COMPOSTING' || r.disposalMethod === 'ENERGY_RECOVERY') {
        divertedKg += r.quantityKg;
      }
      if (r.wasteCategory.isHazardous) {
        hazardousKg += r.quantityKg;
        hazardousCount += 1;
      }
      if (r.disposalMethod === 'PENDING') {
        pendingDisposalCount += 1;
      } else {
        disposedCount += 1;
      }

      // By category
      const cEntry = categoryAgg.get(r.wasteCategoryId) ?? {
        categoryId: r.wasteCategory.id,
        categoryName: r.wasteCategory.name,
        categoryCode: r.wasteCategory.code,
        colorHex: r.wasteCategory.colorHex,
        isHazardous: r.wasteCategory.isHazardous,
        isRecyclable: r.wasteCategory.isRecyclable,
        recordCount: 0,
        totalKg: 0,
      };
      cEntry.recordCount += 1;
      cEntry.totalKg += r.quantityKg;
      categoryAgg.set(r.wasteCategoryId, cEntry);

      // By disposal method
      const dEntry = disposalAgg.get(r.disposalMethod) ?? {
        method: r.disposalMethod,
        recordCount: 0,
        totalKg: 0,
      };
      dEntry.recordCount += 1;
      dEntry.totalKg += r.quantityKg;
      disposalAgg.set(r.disposalMethod, dEntry);

      // By location
      const locLabel = r.collectionLocation?.name ?? r.locationName ?? 'Unspecified Location';
      const areaLabel = r.serviceArea?.name ?? null;
      const locKey = `${locLabel}::${areaLabel ?? ''}`;
      const lEntry = locationAgg.get(locKey) ?? {
        locationName: locLabel,
        serviceAreaName: areaLabel,
        recordCount: 0,
        totalKg: 0,
      };
      lEntry.recordCount += 1;
      lEntry.totalKg += r.quantityKg;
      locationAgg.set(locKey, lEntry);
    }

    const byCategory = Array.from(categoryAgg.values())
      .map((item) => ({
        ...item,
        totalKg: Number(item.totalKg.toFixed(2)),
        totalTonnes: Number((item.totalKg / 1000).toFixed(3)),
        percentage: totalQuantityKg > 0 ? Number(((item.totalKg / totalQuantityKg) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.totalKg - a.totalKg);

    const byDisposalMethod = Array.from(disposalAgg.values())
      .map((item) => ({
        ...item,
        totalKg: Number(item.totalKg.toFixed(2)),
        totalTonnes: Number((item.totalKg / 1000).toFixed(3)),
        percentage: totalQuantityKg > 0 ? Number(((item.totalKg / totalQuantityKg) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.totalKg - a.totalKg);

    const byLocation = Array.from(locationAgg.values())
      .map((item) => ({
        ...item,
        totalKg: Number(item.totalKg.toFixed(2)),
        totalTonnes: Number((item.totalKg / 1000).toFixed(3)),
      }))
      .sort((a, b) => b.totalKg - a.totalKg);

    return {
      totals: {
        totalRecords: records.length,
        totalQuantityKg: Number(totalQuantityKg.toFixed(2)),
        totalQuantityTonnes: Number((totalQuantityKg / 1000).toFixed(3)),
        recyclableKg: Number(recyclableKg.toFixed(2)),
        divertedKg: Number(divertedKg.toFixed(2)),
        diversionRatePercent: totalQuantityKg > 0 ? Number(((divertedKg / totalQuantityKg) * 100).toFixed(1)) : 0,
        hazardousKg: Number(hazardousKg.toFixed(2)),
        hazardousCount,
        pendingDisposalCount,
        disposedCount,
      },
      byCategory,
      byDisposalMethod,
      byLocation,
    };
  },
};
