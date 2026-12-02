import { apiClient } from './apiClient';

export type VehicleType =
  | 'COMPACTOR_TRUCK'
  | 'TIPPER_TRUCK'
  | 'SKIP_LOADER'
  | 'ROLL_OFF_TRUCK'
  | 'VACUUM_TANKER'
  | 'PICKUP_VAN'
  | 'HAZMAT_TRUCK'
  | 'ELECTRIC_CART';

export type VehicleStatus =
  | 'AVAILABLE'
  | 'ASSIGNED'
  | 'IN_SERVICE'
  | 'UNDER_MAINTENANCE'
  | 'OUT_OF_SERVICE';

export type FuelType = 'DIESEL' | 'PETROL' | 'CNG' | 'ELECTRIC' | 'HYBRID';

export type MaintenanceType =
  | 'PREVENTIVE'
  | 'CORRECTIVE'
  | 'INSPECTION'
  | 'TIRE_SERVICE'
  | 'HYDRAULIC_REPAIR'
  | 'EMERGENCY';

export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface VehicleMaintenanceRecord {
  id: string;
  vehicleId: string;
  maintenanceType: MaintenanceType;
  status: MaintenanceStatus;
  description: string;
  serviceProvider?: string | null;
  costUsd: number;
  odometerKm?: number | null;
  scheduledDate: string;
  completedDate?: string | null;
  nextServiceDate?: string | null;
  notes?: string | null;
}

export interface VehicleFuelRecord {
  id: string;
  vehicleId: string;
  fuelDate: string;
  liters: number;
  costPerLiter: number;
  totalCost: number;
  odometerKm?: number | null;
  fuelStation?: string | null;
  receiptNumber?: string | null;
  notes?: string | null;
}

export interface Vehicle {
  id: string;
  organizationId: string;
  registrationNumber: string;
  fleetCode?: string | null;
  vehicleType: VehicleType;
  make: string;
  model: string;
  year?: number | null;
  capacityTonnes: number;
  fuelType: FuelType;
  odometerKm: number;
  status: VehicleStatus;
  assignedDriverName?: string | null;
  assignedTeamName?: string | null;
  insuranceExpiry?: string | null;
  inspectionExpiry?: string | null;
  notes?: string | null;
  maintenanceRecords: VehicleMaintenanceRecord[];
  fuelRecords: VehicleFuelRecord[];
  _count?: { maintenanceRecords: number; fuelRecords: number };
  createdAt: string;
  updatedAt: string;
}

export interface FleetSummary {
  totalVehicles: number;
  operationalCount: number;
  availabilityRatePercent: number;
  totalCapacityTonnes: number;
  byStatus: Record<VehicleStatus, number>;
  totalMaintenanceCostUsd: number;
  totalFuelLiters: number;
  totalFuelCostUsd: number;
}

export const vehicleService = {
  async getVehicles(query?: { search?: string; status?: string; vehicleType?: string }) {
    return apiClient.get<Vehicle[]>('/vehicles', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<FleetSummary>('/vehicles/summary');
  },

  async createVehicle(payload: {
    registrationNumber: string;
    fleetCode?: string;
    vehicleType: VehicleType;
    make: string;
    model: string;
    year?: number | null;
    capacityTonnes: number;
    fuelType: FuelType;
    odometerKm?: number;
    status?: VehicleStatus;
    notes?: string;
  }) {
    const res = await apiClient.post<Vehicle>('/vehicles', payload);
    return res.data;
  },

  async updateVehicle(id: string, payload: { status?: VehicleStatus; odometerKm?: number; notes?: string }) {
    const res = await apiClient.patch<Vehicle>(`/vehicles/${id}`, payload);
    return res.data;
  },

  async assignDriver(id: string, payload: { assignedDriverName: string | null; assignedTeamName?: string | null }) {
    const res = await apiClient.post<Vehicle>(`/vehicles/${id}/assign-driver`, payload);
    return res.data;
  },

  async deleteVehicle(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/vehicles/${id}`);
    return res.data;
  },

  async addMaintenance(
    vehicleId: string,
    payload: {
      maintenanceType: MaintenanceType;
      status: MaintenanceStatus;
      description: string;
      serviceProvider?: string;
      costUsd: number;
      odometerKm?: number | null;
      scheduledDate: string;
    }
  ) {
    const res = await apiClient.post<VehicleMaintenanceRecord>(`/vehicles/${vehicleId}/maintenance`, payload);
    return res.data;
  },

  async updateMaintenance(
    vehicleId: string,
    maintenanceId: string,
    payload: { status?: MaintenanceStatus; costUsd?: number; notes?: string }
  ) {
    const res = await apiClient.patch<VehicleMaintenanceRecord>(
      `/vehicles/${vehicleId}/maintenance/${maintenanceId}`,
      payload
    );
    return res.data;
  },

  async addFuel(
    vehicleId: string,
    payload: {
      liters: number;
      costPerLiter: number;
      odometerKm?: number | null;
      fuelStation?: string;
      receiptNumber?: string;
    }
  ) {
    const res = await apiClient.post<VehicleFuelRecord>(`/vehicles/${vehicleId}/fuel`, payload);
    return res.data;
  },

  async deleteFuel(vehicleId: string, fuelId: string) {
    const res = await apiClient.delete<{ message: string }>(`/vehicles/${vehicleId}/fuel/${fuelId}`);
    return res.data;
  },
};
