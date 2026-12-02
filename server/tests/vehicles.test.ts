import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

const createdVehicleIds: string[] = [];

beforeAll(async () => {
  const saRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });
  superAdminToken = saRes.body.data.accessToken;

  const maRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'municipal.admin@metrocity.gov', password: 'Admin@EcoTrack2026!' });
  municipalAdminToken = maRes.body.data.accessToken;

  const caRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'company.admin@cleanfuture.com', password: 'Admin@EcoTrack2026!' });
  companyAdminToken = caRes.body.data.accessToken;
});

afterAll(async () => {
  if (createdVehicleIds.length > 0) {
    await prisma.vehicle.deleteMany({ where: { id: { in: createdVehicleIds } } });
  }
  await prisma.$disconnect();
});

describe('Vehicle & Fleet Management API', () => {
  let vehicleId: string;
  let maintenanceId: string;
  let fuelId: string;

  describe('Authentication & Tenant Isolation', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/v1/vehicles');
      expect(res.status).toBe(401);
    });

    it('isolates fleet inventory per organization', async () => {
      const pvtRes = await request(app)
        .get('/api/v1/vehicles')
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(pvtRes.status).toBe(200);
      const pvtPlates = (pvtRes.body.data as Array<{ registrationNumber: string }>).map(
        (v) => v.registrationNumber
      );
      expect(pvtPlates).toContain('KDD 412T');
      expect(pvtPlates).not.toContain('GK-A 204M');

      const saRes = await request(app)
        .get('/api/v1/vehicles')
        .set('Authorization', `Bearer ${superAdminToken}`);
      const saPlates = (saRes.body.data as Array<{ registrationNumber: string }>).map(
        (v) => v.registrationNumber
      );
      expect(saPlates).toContain('KDD 412T');
      expect(saPlates).toContain('GK-A 204M');
    });

    it('returns fleet summary metrics including capacity, fuel, and maintenance costs', async () => {
      const res = await request(app)
        .get('/api/v1/vehicles/summary')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalVehicles).toBeGreaterThanOrEqual(2);
      expect(res.body.data.totalCapacityTonnes).toBeGreaterThan(0);
      expect(res.body.data.totalFuelLiters).toBeGreaterThan(0);
    });
  });

  describe('Vehicle Registration, Assignment & Availability Guards', () => {
    it('registers a new vehicle in AVAILABLE status', async () => {
      const res = await request(app)
        .post('/api/v1/vehicles')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          registrationNumber: 'KDN 770X',
          fleetCode: 'CF-ROLL-99',
          vehicleType: 'ROLL_OFF_TRUCK',
          make: 'Volvo',
          model: 'FMX 420 Roll-Off',
          year: 2025,
          capacityTonnes: 18.5,
          fuelType: 'DIESEL',
          odometerKm: 5200,
          status: 'AVAILABLE',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.registrationNumber).toBe('KDN 770X');
      expect(res.body.data.status).toBe('AVAILABLE');
      vehicleId = res.body.data.id;
      createdVehicleIds.push(vehicleId);
    });

    it('enforces tenant isolation: Municipal Admin cannot access Company vehicle (404)', async () => {
      const res = await request(app)
        .get(`/api/v1/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(res.status).toBe(404);
    });

    it('assigns a driver to an AVAILABLE vehicle and transitions it to ASSIGNED', async () => {
      const res = await request(app)
        .post(`/api/v1/vehicles/${vehicleId}/assign-driver`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          assignedDriverName: 'Grace Muthoni',
          assignedTeamName: 'Industrial Bulk Crew',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('ASSIGNED');
      expect(res.body.data.assignedDriverName).toBe('Grace Muthoni');
    });

    it('logs IN_PROGRESS maintenance -> automatically marks vehicle UNDER_MAINTENANCE and blocks assignments', async () => {
      const maintRes = await request(app)
        .post(`/api/v1/vehicles/${vehicleId}/maintenance`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          maintenanceType: 'HYDRAULIC_REPAIR',
          status: 'IN_PROGRESS',
          description: 'Replace roll-off hoist hydraulic hose',
          serviceProvider: 'Volvo Commercial Workshop',
          costUsd: 520,
          odometerKm: 5600,
          scheduledDate: '2026-12-02',
        });

      expect(maintRes.status).toBe(201);
      maintenanceId = maintRes.body.data.id;

      // Verify vehicle status automatically switched to UNDER_MAINTENANCE and odometer advanced
      const vehCheck = await request(app)
        .get(`/api/v1/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(vehCheck.body.data.status).toBe('UNDER_MAINTENANCE');
      expect(vehCheck.body.data.odometerKm).toBe(5600);

      // Verify driver assignment is strictly blocked with 409 Conflict!
      const assignAttempt = await request(app)
        .post(`/api/v1/vehicles/${vehicleId}/assign-driver`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ assignedDriverName: 'Blocked Driver' });
      expect(assignAttempt.status).toBe(409);
      expect(assignAttempt.body.error.message).toContain('UNDER_MAINTENANCE');
    });

    it('completing maintenance automatically returns vehicle to AVAILABLE status', async () => {
      const res = await request(app)
        .patch(`/api/v1/vehicles/${vehicleId}/maintenance/${maintenanceId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          status: 'COMPLETED',
          costUsd: 545,
          notes: 'Pressure tested and cleared for service',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('COMPLETED');
      expect(res.body.data.completedDate).toBeTruthy();

      const vehCheck = await request(app)
        .get(`/api/v1/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(vehCheck.body.data.status).toBe('AVAILABLE');
    });

    it('blocks assigning an UNDER_MAINTENANCE municipal vehicle to a municipal collection request', async () => {
      // Seeded GK-B 311M is UNDER_MAINTENANCE; COL-MUN-001 is SCHEDULED
      const colsRes = await request(app)
        .get('/api/v1/collections')
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      const scheduledCol = (colsRes.body.data.items as Array<{ id: string; requestNumber: string }>).find(
        (c) => c.requestNumber === 'COL-MUN-001'
      );
      expect(scheduledCol).toBeDefined();

      const assignRes = await request(app)
        .post(`/api/v1/collections/${scheduledCol!.id}/assign`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          assignedTeamName: 'CBD Squad',
          assignedVehiclePlate: 'GK-B 311M',
        });

      expect(assignRes.status).toBe(409);
      expect(assignRes.body.error.message).toContain('UNDER_MAINTENANCE');
    });
  });

  describe('Fuel Consumption Logging', () => {
    it('logs a fuel refill, computes totalCost, and advances odometer', async () => {
      const res = await request(app)
        .post(`/api/v1/vehicles/${vehicleId}/fuel`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          liters: 110,
          costPerLiter: 1.45,
          odometerKm: 5840,
          fuelStation: 'Rubis Mombasa Road',
          receiptNumber: 'RCP-770X-01',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.liters).toBe(110);
      expect(res.body.data.totalCost).toBe(159.5);
      fuelId = res.body.data.id;

      const vehCheck = await request(app)
        .get(`/api/v1/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(vehCheck.body.data.odometerKm).toBe(5840);
    });

    it('deletes fuel record and vehicle cleanly', async () => {
      const delFuel = await request(app)
        .delete(`/api/v1/vehicles/${vehicleId}/fuel/${fuelId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delFuel.status).toBe(200);

      const delVeh = await request(app)
        .delete(`/api/v1/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delVeh.status).toBe(200);
      createdVehicleIds.length = 0;
    });
  });
});
