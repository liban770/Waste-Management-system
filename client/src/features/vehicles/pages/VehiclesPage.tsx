import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  Truck,
  Plus,
  Search,
  Wrench,
  Fuel,
  UserCheck,
  Trash2,
  X,
  AlertCircle,
  Gauge,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  vehicleService,
  type Vehicle,
  type FleetSummary,
  type VehicleStatus,
  type VehicleType,
  type FuelType,
  type MaintenanceType,
  type MaintenanceStatus,
} from '@/services/vehicle.service';

const STATUS_META: Record<VehicleStatus, { label: string; className: string }> = {
  AVAILABLE: { label: 'Available', className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  ASSIGNED: { label: 'Assigned', className: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  IN_SERVICE: { label: 'In Service', className: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' },
  UNDER_MAINTENANCE: { label: 'Under Maintenance', className: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  OUT_OF_SERVICE: { label: 'Out of Service', className: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
};

const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  COMPACTOR_TRUCK: 'Compactor Truck',
  TIPPER_TRUCK: 'Tipper Truck',
  SKIP_LOADER: 'Skip Loader',
  ROLL_OFF_TRUCK: 'Roll-Off Truck',
  VACUUM_TANKER: 'Vacuum Tanker',
  PICKUP_VAN: 'Pickup Van',
  HAZMAT_TRUCK: 'Hazmat Truck',
  ELECTRIC_CART: 'Electric Cart',
};

export function VehiclesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('vehicles:manage');

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [summary, setSummary] = useState<FleetSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [assignVehicle, setAssignVehicle] = useState<Vehicle | null>(null);
  const [maintVehicle, setMaintVehicle] = useState<Vehicle | null>(null);
  const [fuelVehicle, setFuelVehicle] = useState<Vehicle | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Register Vehicle Form
  const [regNumber, setRegNumber] = useState('');
  const [fleetCode, setFleetCode] = useState('');
  const [vehType, setVehType] = useState<VehicleType>('COMPACTOR_TRUCK');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2024');
  const [capacity, setCapacity] = useState('12');
  const [fuelType, setFuelType] = useState<FuelType>('DIESEL');
  const [odometer, setOdometer] = useState('0');

  // Assign Driver Form
  const [driverName, setDriverName] = useState('');
  const [teamName, setTeamName] = useState('');

  // Maintenance Form
  const [maintType, setMaintType] = useState<MaintenanceType>('PREVENTIVE');
  const [maintStatus, setMaintStatus] = useState<MaintenanceStatus>('IN_PROGRESS');
  const [maintDesc, setMaintDesc] = useState('');
  const [maintProvider, setMaintProvider] = useState('');
  const [maintCost, setMaintCost] = useState('0');
  const [maintDate, setMaintDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Fuel Form
  const [fuelLiters, setFuelLiters] = useState('');
  const [fuelPrice, setFuelPrice] = useState('1.40');
  const [fuelOdo, setFuelOdo] = useState('');
  const [fuelStation, setFuelStation] = useState('');
  const [fuelReceipt, setFuelReceipt] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [vehRes, sumRes] = await Promise.all([
        vehicleService.getVehicles(),
        vehicleService.getSummary(),
      ]);
      const list = vehRes.data ?? [];
      setVehicles(list);
      setSummary(sumRes.data ?? null);

      setMaintVehicle((prev) => (prev ? list.find((v) => v.id === prev.id) ?? null : null));
      setFuelVehicle((prev) => (prev ? list.find((v) => v.id === prev.id) ?? null : null));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fleet inventory');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        v.registrationNumber.toLowerCase().includes(q) ||
        (v.fleetCode && v.fleetCode.toLowerCase().includes(q)) ||
        v.make.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        (v.assignedDriverName && v.assignedDriverName.toLowerCase().includes(q));

      const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [vehicles, search, statusFilter]);

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!regNumber.trim() || !make.trim() || !model.trim()) {
      setFormError('Registration number, make, and model are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await vehicleService.createVehicle({
        registrationNumber: regNumber.trim().toUpperCase(),
        fleetCode: fleetCode.trim().toUpperCase() || undefined,
        vehicleType: vehType,
        make: make.trim(),
        model: model.trim(),
        year: year ? parseInt(year, 10) : null,
        capacityTonnes: parseFloat(capacity) || 10,
        fuelType,
        odometerKm: parseFloat(odometer) || 0,
      });
      setIsRegisterOpen(false);
      setRegNumber('');
      setFleetCode('');
      setMake('');
      setModel('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to register vehicle');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignVehicle) return;
    try {
      setIsSubmitting(true);
      setFormError(null);
      await vehicleService.assignDriver(assignVehicle.id, {
        assignedDriverName: driverName.trim() || null,
        assignedTeamName: teamName.trim() || null,
      });
      setAssignVehicle(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to assign driver');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMaintenance = async (e: FormEvent) => {
    e.preventDefault();
    if (!maintVehicle || !maintDesc.trim()) return;
    try {
      setIsSubmitting(true);
      setFormError(null);
      await vehicleService.addMaintenance(maintVehicle.id, {
        maintenanceType: maintType,
        status: maintStatus,
        description: maintDesc.trim(),
        serviceProvider: maintProvider.trim() || undefined,
        costUsd: parseFloat(maintCost) || 0,
        scheduledDate: maintDate,
      });
      setMaintDesc('');
      setMaintProvider('');
      setMaintCost('0');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to log maintenance');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteMaintenance = async (vehicleId: string, maintenanceId: string) => {
    try {
      await vehicleService.updateMaintenance(vehicleId, maintenanceId, { status: 'COMPLETED' });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to complete maintenance');
    }
  };

  const handleAddFuel = async (e: FormEvent) => {
    e.preventDefault();
    if (!fuelVehicle) return;
    const liters = parseFloat(fuelLiters);
    const price = parseFloat(fuelPrice);
    if (!Number.isFinite(liters) || liters <= 0) {
      setFormError('Enter a positive fuel volume in liters.');
      return;
    }
    try {
      setIsSubmitting(true);
      setFormError(null);
      await vehicleService.addFuel(fuelVehicle.id, {
        liters,
        costPerLiter: Number.isFinite(price) ? price : 0,
        odometerKm: fuelOdo ? parseFloat(fuelOdo) : null,
        fuelStation: fuelStation.trim() || undefined,
        receiptNumber: fuelReceipt.trim() || undefined,
      });
      setFuelLiters('');
      setFuelOdo('');
      setFuelStation('');
      setFuelReceipt('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to log fuel');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteVehicle = async (v: Vehicle) => {
    if (!window.confirm(`Delete vehicle ${v.registrationNumber}?`)) return;
    try {
      await vehicleService.deleteVehicle(v.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete vehicle');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Truck className="h-7 w-7 text-emerald-400" />
            Vehicle & Fleet Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage fleet inventory, enforce vehicle availability guards, log preventive & corrective
            maintenance, and monitor fuel consumption.
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setFormError(null);
              setIsRegisterOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> Register Vehicle
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Fleet Readiness</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                `${summary?.availabilityRatePercent ?? 100}%`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.operationalCount ?? 0} of {summary?.totalVehicles ?? 0} vehicles operational
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Total Payload Capacity</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                `${(summary?.totalCapacityTonnes ?? 0).toLocaleString()} t`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {summary?.byStatus.AVAILABLE ?? 0} available • {summary?.byStatus.UNDER_MAINTENANCE ?? 0} in maintenance
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Maintenance Spend</CardDescription>
            <CardTitle className="text-2xl font-semibold text-amber-400">
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                `$${(summary?.totalMaintenanceCostUsd ?? 0).toLocaleString()}`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">Cumulative logged workshop costs</CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Fuel Consumed</CardDescription>
            <CardTitle className="text-2xl font-semibold text-sky-400">
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                `${(summary?.totalFuelLiters ?? 0).toLocaleString()} L`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            ${(summary?.totalFuelCostUsd ?? 0).toLocaleString()} total fuel spend
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by plate number, fleet code, make, model, or driver..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'AVAILABLE', 'ASSIGNED', 'IN_SERVICE', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE'] as const).map(
              (st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={statusFilter === st ? 'default' : 'outline'}
                  onClick={() => setStatusFilter(st)}
                  className={
                    statusFilter === st
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white h-7 text-xs'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800 h-7 text-xs'
                  }
                >
                  {st === 'ALL' ? 'All Statuses' : STATUS_META[st].label}
                </Button>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Vehicle List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : filteredVehicles.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800 py-12 text-center">
          <CardContent className="space-y-2">
            <Truck className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-medium text-white">No vehicles found</h3>
            <p className="text-sm text-slate-400">Register your waste collection fleet to track availability.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredVehicles.map((v) => {
            const unavailable = v.status === 'UNDER_MAINTENANCE' || v.status === 'OUT_OF_SERVICE';
            return (
              <Card key={v.id} className="bg-slate-900 border-slate-800 hover:border-slate-700">
                <CardContent className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm px-2.5 py-0.5 rounded bg-slate-800 text-white font-bold border border-slate-700">
                        {v.registrationNumber}
                      </span>
                      {v.fleetCode && (
                        <span className="font-mono text-xs text-slate-400">{v.fleetCode}</span>
                      )}
                      <h3 className="text-base font-semibold text-white">
                        {v.make} {v.model} {v.year ? `(${v.year})` : ''}
                      </h3>
                      <Badge className={STATUS_META[v.status].className}>
                        {STATUS_META[v.status].label}
                      </Badge>
                      <Badge variant="outline" className="border-slate-700 text-slate-300 text-[10px]">
                        {VEHICLE_TYPE_LABELS[v.vehicleType]}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span className="text-emerald-300 font-semibold">
                        Capacity: {v.capacityTonnes} t
                      </span>
                      <span>Fuel: {v.fuelType}</span>
                      <span className="flex items-center gap-1">
                        <Gauge className="h-3.5 w-3.5 text-slate-500" />
                        {v.odometerKm.toLocaleString()} km
                      </span>
                      {v.assignedDriverName ? (
                        <span className="text-sky-300 flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5" />
                          Driver: {v.assignedDriverName}
                          {v.assignedTeamName && ` (${v.assignedTeamName})`}
                        </span>
                      ) : unavailable ? (
                        <span className="text-amber-400 flex items-center gap-1">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Blocked from new assignments
                        </span>
                      ) : (
                        <span className="text-slate-500">Unassigned</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canManage && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={unavailable}
                        onClick={() => {
                          setAssignVehicle(v);
                          setDriverName(v.assignedDriverName ?? '');
                          setTeamName(v.assignedTeamName ?? '');
                          setFormError(null);
                        }}
                        className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs disabled:opacity-40"
                      >
                        <UserCheck className="h-3.5 w-3.5 mr-1 text-sky-400" />
                        {v.assignedDriverName ? 'Reassign Driver' : 'Assign Driver'}
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setMaintVehicle(v);
                        setFormError(null);
                      }}
                      className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                    >
                      <Wrench className="h-3.5 w-3.5 mr-1 text-amber-400" />
                      Maintenance ({v.maintenanceRecords.length})
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setFuelVehicle(v);
                        setFuelOdo(String(v.odometerKm));
                        setFormError(null);
                      }}
                      className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                    >
                      <Fuel className="h-3.5 w-3.5 mr-1 text-emerald-400" />
                      Fuel ({v.fuelRecords.length})
                    </Button>

                    {canManage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteVehicle(v)}
                        className="border-slate-700 text-red-400 hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* REGISTER VEHICLE MODAL */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Truck className="h-5 w-5 text-emerald-400" /> Register Fleet Vehicle
              </h2>
              <button onClick={() => setIsRegisterOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="vReg" className="text-slate-200">Registration Plate *</Label>
                  <Input
                    id="vReg"
                    required
                    placeholder="KDM 450P"
                    value={regNumber}
                    onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vCode" className="text-slate-200">Fleet Code</Label>
                  <Input
                    id="vCode"
                    placeholder="CF-COMP-05"
                    value={fleetCode}
                    onChange={(e) => setFleetCode(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="vMake" className="text-slate-200">Make *</Label>
                  <Input
                    id="vMake"
                    required
                    placeholder="Isuzu"
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vModel" className="text-slate-200">Model *</Label>
                  <Input
                    id="vModel"
                    required
                    placeholder="FVR Compactor"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vYear" className="text-slate-200">Year</Label>
                  <Input
                    id="vYear"
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="vType" className="text-slate-200">Vehicle Type</Label>
                  <select
                    id="vType"
                    value={vehType}
                    onChange={(e) => setVehType(e.target.value as VehicleType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((t) => (
                      <option key={t} value={t}>
                        {VEHICLE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vCap" className="text-slate-200">Capacity (t) *</Label>
                  <Input
                    id="vCap"
                    type="number"
                    step="any"
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vFuel" className="text-slate-200">Fuel Type</Label>
                  <select
                    id="vFuel"
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as FuelType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-2 text-xs"
                  >
                    <option value="DIESEL">Diesel</option>
                    <option value="PETROL">Petrol</option>
                    <option value="CNG">CNG</option>
                    <option value="ELECTRIC">Electric</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vOdo" className="text-slate-200">Initial Odometer (km)</Label>
                <Input
                  id="vOdo"
                  type="number"
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setIsRegisterOpen(false)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {isSubmitting ? 'Registering...' : 'Save Vehicle'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN DRIVER MODAL */}
      {assignVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Assign Driver ({assignVehicle.registrationNumber})</h2>
              <button onClick={() => setAssignVehicle(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="drvName" className="text-slate-200">Driver Name (leave blank to release)</Label>
                <Input
                  id="drvName"
                  placeholder="e.g. Grace Muthoni"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="drvTeam" className="text-slate-200">Assigned Team</Label>
                <Input
                  id="drvTeam"
                  placeholder="e.g. Commercial Crew Alpha"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button type="button" variant="outline" onClick={() => setAssignVehicle(null)} className="border-slate-700 text-slate-300">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-sky-600 hover:bg-sky-500 text-white">
                  {isSubmitting ? 'Saving...' : 'Save Assignment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MAINTENANCE MODAL */}
      {maintVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-amber-400" />
                  Maintenance Log: {maintVehicle.registrationNumber}
                </h2>
                <p className="text-xs text-slate-400">
                  {maintVehicle.make} {maintVehicle.model} • Status: {STATUS_META[maintVehicle.status].label}
                </p>
              </div>
              <button onClick={() => setMaintVehicle(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              {maintVehicle.maintenanceRecords.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No maintenance records logged.</p>
              ) : (
                maintVehicle.maintenanceRecords.map((m) => (
                  <div key={m.id} className="p-3 rounded bg-slate-950/60 border border-slate-800 flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-slate-800 text-slate-200 border-slate-700 text-[10px]">
                          {m.maintenanceType.replace('_', ' ')}
                        </Badge>
                        <Badge
                          className={
                            m.status === 'COMPLETED'
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]'
                              : 'bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px]'
                          }
                        >
                          {m.status}
                        </Badge>
                        <span className="text-xs font-mono text-amber-300">${m.costUsd.toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-white">{m.description}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(m.scheduledDate).toLocaleDateString()}
                        {m.serviceProvider && ` • ${m.serviceProvider}`}
                      </p>
                    </div>
                    {canManage && m.status !== 'COMPLETED' && (
                      <Button
                        size="sm"
                        onClick={() => handleCompleteMaintenance(maintVehicle.id, m.id)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs h-7"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Mark Done
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>

            {canManage && (
              <form onSubmit={handleAddMaintenance} className="space-y-3 pt-3 border-t border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Log New Service / Repair
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={maintType}
                    onChange={(e) => setMaintType(e.target.value as MaintenanceType)}
                    className="bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
                  >
                    <option value="PREVENTIVE">Preventive</option>
                    <option value="CORRECTIVE">Corrective</option>
                    <option value="HYDRAULIC_REPAIR">Hydraulic Repair</option>
                    <option value="TIRE_SERVICE">Tire Service</option>
                    <option value="INSPECTION">Inspection</option>
                    <option value="EMERGENCY">Emergency</option>
                  </select>
                  <select
                    value={maintStatus}
                    onChange={(e) => setMaintStatus(e.target.value as MaintenanceStatus)}
                    className="bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
                  >
                    <option value="IN_PROGRESS">In Progress (Locks Vehicle)</option>
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                  <Input
                    type="date"
                    value={maintDate}
                    onChange={(e) => setMaintDate(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <Input
                  required
                  placeholder="Maintenance work description *"
                  value={maintDesc}
                  onChange={(e) => setMaintDesc(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Workshop / Service provider"
                    value={maintProvider}
                    onChange={(e) => setMaintProvider(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                  <Input
                    type="number"
                    step="any"
                    placeholder="Cost (USD)"
                    value={maintCost}
                    onChange={(e) => setMaintCost(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={isSubmitting} className="bg-amber-600 hover:bg-amber-500 text-white text-xs">
                    Log Maintenance
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* FUEL MODAL */}
      {fuelVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Fuel className="h-5 w-5 text-emerald-400" />
                  Fuel Log: {fuelVehicle.registrationNumber}
                </h2>
                <p className="text-xs text-slate-400">
                  Odometer: {fuelVehicle.odometerKm.toLocaleString()} km • {fuelVehicle.fuelType}
                </p>
              </div>
              <button onClick={() => setFuelVehicle(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              {fuelVehicle.fuelRecords.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No fuel refills recorded.</p>
              ) : (
                fuelVehicle.fuelRecords.map((f) => (
                  <div key={f.id} className="p-3 rounded bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-white">
                        {f.liters} L @ ${f.costPerLiter}/L = <span className="text-emerald-400">${f.totalCost}</span>
                      </div>
                      <div className="text-slate-400">
                        {new Date(f.fuelDate).toLocaleDateString()}
                        {f.fuelStation && ` • ${f.fuelStation}`}
                        {f.odometerKm != null && ` • ${f.odometerKm.toLocaleString()} km`}
                      </div>
                    </div>
                    {f.receiptNumber && <span className="font-mono text-slate-500">{f.receiptNumber}</span>}
                  </div>
                ))
              )}
            </div>

            {canManage && (
              <form onSubmit={handleAddFuel} className="space-y-3 pt-3 border-t border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Record Fuel Refill
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    required
                    type="number"
                    step="any"
                    placeholder="Liters *"
                    value={fuelLiters}
                    onChange={(e) => setFuelLiters(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                  <Input
                    required
                    type="number"
                    step="any"
                    placeholder="Price / L *"
                    value={fuelPrice}
                    onChange={(e) => setFuelPrice(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                  <Input
                    type="number"
                    placeholder="Odometer km"
                    value={fuelOdo}
                    onChange={(e) => setFuelOdo(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Fuel station"
                    value={fuelStation}
                    onChange={(e) => setFuelStation(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                  <Input
                    placeholder="Receipt number"
                    value={fuelReceipt}
                    onChange={(e) => setFuelReceipt(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs">
                    Save Fuel Record
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
