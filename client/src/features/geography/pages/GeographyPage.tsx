import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  MapPin,
  Map,
  Plus,
  Search,
  Trash2,
  X,
  Compass,
  AlertCircle,
  Building,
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
  geographyService,
  type City,
  type ServiceArea,
  type CollectionLocation,
  type LocationType,
} from '@/services/geography.service';

export function GeographyPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('geography:manage');

  const [activeTab, setActiveTab] = useState<'service-areas' | 'locations' | 'hierarchy'>('service-areas');

  const [cities, setCities] = useState<City[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [locations, setLocations] = useState<CollectionLocation[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  // Modals state
  const [isServiceAreaModalOpen, setIsServiceAreaModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Service Area Form state
  const [saName, setSaName] = useState('');
  const [saCode, setSaCode] = useState('');
  const [saNeighborhoodId, setSaNeighborhoodId] = useState('');

  // Location Form state
  const [locName, setLocName] = useState('');
  const [locCode, setLocCode] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locLat, setLocLat] = useState('-1.28333');
  const [locLng, setLocLng] = useState('36.81667');
  const [locType, setLocType] = useState<LocationType>('RESIDENTIAL_BIN');
  const [locServiceAreaId, setLocServiceAreaId] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [citiesRes, areasRes, locsRes] = await Promise.all([
        geographyService.getCities(),
        geographyService.getServiceAreas(),
        geographyService.getLocations(),
      ]);
      setCities(citiesRes.data ?? []);
      setServiceAreas(areasRes.data ?? []);
      setLocations(locsRes.data ?? []);

      if (areasRes.data && areasRes.data.length > 0 && !locServiceAreaId) {
        setLocServiceAreaId(areasRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load geographic data');
    } finally {
      setIsLoading(false);
    }
  }, [locServiceAreaId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Flattened neighborhoods for select dropdown
  const allNeighborhoods = useMemo(() => {
    const list: Array<{ id: string; name: string; districtName: string; cityName: string }> = [];
    for (const city of cities) {
      for (const dist of city.districts ?? []) {
        for (const nh of dist.neighborhoods ?? []) {
          list.push({
            id: nh.id,
            name: nh.name,
            districtName: dist.name,
            cityName: city.name,
          });
        }
      }
    }
    return list;
  }, [cities]);

  // Filters
  const filteredServiceAreas = useMemo(() => {
    return serviceAreas.filter((sa) => {
      const matchesSearch =
        sa.name.toLowerCase().includes(search.toLowerCase()) ||
        sa.code.toLowerCase().includes(search.toLowerCase());
      return matchesSearch;
    });
  }, [serviceAreas, search]);

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      const matchesSearch =
        loc.name.toLowerCase().includes(search.toLowerCase()) ||
        loc.code.toLowerCase().includes(search.toLowerCase()) ||
        loc.address.toLowerCase().includes(search.toLowerCase());
      const matchesType = typeFilter === 'ALL' || loc.locationType === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [locations, search, typeFilter]);

  // Form Submissions
  const handleCreateServiceArea = async (e: FormEvent) => {
    e.preventDefault();
    if (!saName.trim() || !saCode.trim()) {
      setFormError('Service area name and code are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await geographyService.createServiceArea({
        name: saName.trim(),
        code: saCode.trim().toUpperCase(),
        neighborhoodId: saNeighborhoodId || undefined,
        status: 'ACTIVE',
      });
      setIsServiceAreaModalOpen(false);
      setSaName('');
      setSaCode('');
      setSaNeighborhoodId('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create service area');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!locName.trim() || !locCode.trim() || !locAddress.trim() || !locServiceAreaId) {
      setFormError('Name, code, address, and service area are required.');
      return;
    }

    const lat = parseFloat(locLat);
    const lng = parseFloat(locLng);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setFormError('Please enter valid numeric latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await geographyService.createLocation({
        name: locName.trim(),
        code: locCode.trim().toUpperCase(),
        address: locAddress.trim(),
        latitude: lat,
        longitude: lng,
        locationType: locType,
        serviceAreaId: locServiceAreaId,
        status: 'ACTIVE',
      });
      setIsLocationModalOpen(false);
      setLocName('');
      setLocCode('');
      setLocAddress('');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create collection location');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteServiceArea = async (sa: ServiceArea) => {
    if (!confirm(`Delete service area "${sa.name}" (${sa.code}) and all its location references?`)) return;
    try {
      await geographyService.deleteServiceArea(sa.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete service area');
    }
  };

  const handleDeleteLocation = async (loc: CollectionLocation) => {
    if (!confirm(`Delete collection point "${loc.name}" (${loc.code})?`)) return;
    try {
      await geographyService.deleteLocation(loc.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete location');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Map className="size-6 text-primary" />
            Geographic & Location Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Cities, districts, neighborhoods, operational service zones, and GPS-tagged waste collection stations.
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setFormError(null);
                setIsServiceAreaModalOpen(true);
              }}
              size="sm"
            >
              <Plus className="mr-1.5 size-4" />
              Add Service Area
            </Button>
            <Button
              onClick={() => {
                setFormError(null);
                setIsLocationModalOpen(true);
              }}
              size="sm"
            >
              <Plus className="mr-1.5 size-4" />
              Add Collection Point
            </Button>
          </div>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Error loading geographic data</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 border-b pb-3">
        <Button
          variant={activeTab === 'service-areas' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('service-areas')}
        >
          Service Areas ({serviceAreas.length})
        </Button>
        <Button
          variant={activeTab === 'locations' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('locations')}
        >
          Collection Points ({locations.length})
        </Button>
        <Button
          variant={activeTab === 'hierarchy' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('hierarchy')}
        >
          Hierarchy Explorer ({cities.length} Cities)
        </Button>
      </div>

      {/* TAB 1: Service Areas */}
      {activeTab === 'service-areas' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search service areas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-xs"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardHeader className="space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredServiceAreas.length === 0 ? (
            <Card className="py-12 text-center">
              <CardContent className="space-y-3">
                <MapPin className="mx-auto size-10 text-muted-foreground/60" />
                <p className="text-base font-semibold">No service areas found</p>
                <p className="text-xs text-muted-foreground">
                  Create a service area to define collection jurisdiction and assign stops.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredServiceAreas.map((sa) => (
                <Card key={sa.id} className="flex flex-col justify-between hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base font-semibold">{sa.name}</CardTitle>
                        <p className="text-xs font-mono text-muted-foreground mt-0.5">{sa.code}</p>
                      </div>
                      <Badge variant={sa.status === 'ACTIVE' ? 'default' : 'secondary'} className="text-[10px]">
                        {sa.status}
                      </Badge>
                    </div>
                    <CardDescription className="text-xs mt-1">
                      {sa.neighborhood ? (
                        <span>
                          {sa.neighborhood.name}
                          {sa.neighborhood.district ? ` · ${sa.neighborhood.district.name}` : ''}
                        </span>
                      ) : (
                        'General Organization Service Zone'
                      )}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="pt-0 space-y-3">
                    <div className="flex items-center justify-between text-xs rounded-md bg-muted/40 p-2">
                      <span className="text-muted-foreground">Collection Points:</span>
                      <span className="font-semibold text-foreground">{sa._count?.collectionLocations ?? 0}</span>
                    </div>

                    {canManage && (
                      <div className="flex justify-end pt-1 border-t">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteServiceArea(sa)}
                        >
                          <Trash2 className="size-3.5 mr-1" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Collection Points */}
      {activeTab === 'locations' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search collection locations by name or address..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto">
              <Button
                variant={typeFilter === 'ALL' ? 'default' : 'outline'}
                size="sm"
                className="text-xs"
                onClick={() => setTypeFilter('ALL')}
              >
                All
              </Button>
              <Button
                variant={typeFilter === 'RESIDENTIAL_BIN' ? 'default' : 'outline'}
                size="sm"
                className="text-xs"
                onClick={() => setTypeFilter('RESIDENTIAL_BIN')}
              >
                Residential
              </Button>
              <Button
                variant={typeFilter === 'COMMERCIAL_BIN' ? 'default' : 'outline'}
                size="sm"
                className="text-xs"
                onClick={() => setTypeFilter('COMMERCIAL_BIN')}
              >
                Commercial
              </Button>
              <Button
                variant={typeFilter === 'PUBLIC_DUMPSTER' ? 'default' : 'outline'}
                size="sm"
                className="text-xs"
                onClick={() => setTypeFilter('PUBLIC_DUMPSTER')}
              >
                Public Dumpster
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredLocations.length === 0 ? (
            <Card className="py-12 text-center">
              <CardContent className="space-y-3">
                <Compass className="mx-auto size-10 text-muted-foreground/60" />
                <p className="text-base font-semibold">No collection points found</p>
                <p className="text-xs text-muted-foreground">
                  Register collection bins, dumpsters, and recycling points with GPS coordinates.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLocations.map((loc) => (
                <Card key={loc.id} className="flex flex-col justify-between hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm font-semibold">{loc.name}</CardTitle>
                        <p className="text-[11px] font-mono text-muted-foreground">{loc.code}</p>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {loc.locationType.replace('_', ' ')}
                      </Badge>
                    </div>
                    <CardDescription className="text-xs mt-1 line-clamp-1">{loc.address}</CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="flex items-center justify-between text-xs rounded bg-muted/40 p-2 font-mono text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3 text-emerald-600" />
                        {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                      </span>
                      <a
                        href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline text-[11px]"
                      >
                        View map ↗
                      </a>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
                      <span>Area: <strong className="text-foreground">{loc.serviceArea?.name || 'Assigned'}</strong></span>
                      {canManage && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteLocation(loc)}
                          aria-label="Delete location"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Hierarchy Explorer */}
      {activeTab === 'hierarchy' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Building className="size-4 text-primary" />
                Administrative Geographic Hierarchy
              </CardTitle>
              <CardDescription className="text-xs">
                City → District → Neighborhood spatial structure.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cities.length === 0 ? (
                <p className="text-xs text-muted-foreground">No geographic hierarchy established yet.</p>
              ) : (
                <div className="space-y-6">
                  {cities.map((city) => (
                    <div key={city.id} className="rounded-lg border p-4 space-y-3 bg-muted/10">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold text-foreground text-sm flex items-center gap-1.5">
                            <Building className="size-4 text-primary" />
                            {city.name}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            Code: <span className="font-mono">{city.code}</span> · {city.state ? `${city.state}, ` : ''}{city.country}
                          </p>
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          {city.districts?.length ?? 0} Districts
                        </Badge>
                      </div>

                      {/* Districts in City */}
                      <div className="grid gap-3 sm:grid-cols-2 pl-4 border-l-2 border-primary/20">
                        {city.districts?.map((dist) => (
                          <div key={dist.id} className="rounded-md border p-3 bg-background space-y-2">
                            <div className="flex justify-between items-start">
                              <div>
                                <h4 className="font-semibold text-xs text-foreground">{dist.name}</h4>
                                <p className="text-[10px] font-mono text-muted-foreground">{dist.code}</p>
                              </div>
                              <Badge variant="outline" className="text-[10px]">
                                {dist.neighborhoods?.length ?? 0} Neighborhoods
                              </Badge>
                            </div>

                            {/* Neighborhoods in District */}
                            <div className="space-y-1 pt-1">
                              {dist.neighborhoods?.map((nh) => (
                                <div
                                  key={nh.id}
                                  className="text-xs flex items-center justify-between bg-muted/40 px-2 py-1 rounded"
                                >
                                  <span>{nh.name}</span>
                                  <span className="font-mono text-[10px] text-muted-foreground">{nh.code}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Service Area Modal */}
      {isServiceAreaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <form
            onSubmit={handleCreateServiceArea}
            className="relative w-full max-w-lg flex flex-col rounded-xl border bg-background shadow-xl"
          >
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Plus className="size-4 text-primary" />
                Create Service Area
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsServiceAreaModalOpen(false)}
                aria-label="Close"
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="p-6 space-y-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Form Error</AlertTitle>
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="sa-name">Service Area Name *</Label>
                <Input
                  id="sa-name"
                  placeholder="e.g. Central Commercial Sanitation Sector"
                  value={saName}
                  onChange={(e) => setSaName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sa-code">Unique Area Code *</Label>
                <Input
                  id="sa-code"
                  placeholder="e.g. SA-CBD-02"
                  value={saCode}
                  onChange={(e) => setSaCode(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sa-nh">Associated Neighborhood</Label>
                <select
                  id="sa-nh"
                  value={saNeighborhoodId}
                  onChange={(e) => setSaNeighborhoodId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">No specific neighborhood (City-wide zone)</option>
                  {allNeighborhoods.map((nh) => (
                    <option key={nh.id} value={nh.id}>
                      {nh.cityName} · {nh.districtName} · {nh.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t px-6 py-3">
              <Button type="button" variant="outline" onClick={() => setIsServiceAreaModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create Service Area'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Create Location Modal */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <form
            onSubmit={handleCreateLocation}
            className="relative w-full max-w-xl flex flex-col rounded-xl border bg-background shadow-xl"
          >
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Plus className="size-4 text-primary" />
                Register Collection Point
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsLocationModalOpen(false)}
                aria-label="Close"
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="p-6 space-y-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Form Error</AlertTitle>
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="loc-name">Location Name *</Label>
                  <Input
                    id="loc-name"
                    placeholder="e.g. City Market Central Bin"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="loc-code">Location Code *</Label>
                  <Input
                    id="loc-code"
                    placeholder="e.g. LOC-MKT-01"
                    value={locCode}
                    onChange={(e) => setLocCode(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="loc-addr">Physical Address *</Label>
                <Input
                  id="loc-addr"
                  placeholder="Street name, landmark, building..."
                  value={locAddress}
                  onChange={(e) => setLocAddress(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="loc-lat">Latitude (GPS) *</Label>
                  <Input
                    id="loc-lat"
                    type="number"
                    step="any"
                    placeholder="-1.28333"
                    value={locLat}
                    onChange={(e) => setLocLat(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="loc-lng">Longitude (GPS) *</Label>
                  <Input
                    id="loc-lng"
                    type="number"
                    step="any"
                    placeholder="36.81667"
                    value={locLng}
                    onChange={(e) => setLocLng(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="loc-type">Location Type</Label>
                  <select
                    id="loc-type"
                    value={locType}
                    onChange={(e) => setLocType(e.target.value as LocationType)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="RESIDENTIAL_BIN">Residential Bin</option>
                    <option value="COMMERCIAL_BIN">Commercial Bin</option>
                    <option value="PUBLIC_DUMPSTER">Public Dumpster</option>
                    <option value="RECYCLING_POINT">Recycling Drop-off Point</option>
                    <option value="TRANSFER_STATION">Transfer Station</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="loc-sa">Assigned Service Area *</Label>
                  <select
                    id="loc-sa"
                    value={locServiceAreaId}
                    onChange={(e) => setLocServiceAreaId(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    required
                  >
                    {serviceAreas.map((sa) => (
                      <option key={sa.id} value={sa.id}>
                        {sa.name} ({sa.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t px-6 py-3">
              <Button type="button" variant="outline" onClick={() => setIsLocationModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Registering...' : 'Register Location'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
