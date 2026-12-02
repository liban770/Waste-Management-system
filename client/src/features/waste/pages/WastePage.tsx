import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  Recycle,
  Scale,
  AlertTriangle,
  Plus,
  Search,
  Trash2,
  X,
  AlertCircle,
  Truck,
  BarChart3,
  Layers,
  ClipboardList,
  MapPin,
  Calendar,
  CheckCircle2,
  Clock,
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
  wasteService,
  type WasteCategory,
  type WasteType,
  type WasteRecord,
  type WasteReportSummary,
  type MassUnit,
  type HazardLevel,
  type DisposalMethod,
} from '@/services/waste.service';
import { geographyService, type CollectionLocation } from '@/services/geography.service';

const DISPOSAL_LABELS: Record<DisposalMethod, string> = {
  PENDING: 'Pending Disposal',
  LANDFILL: 'Sanitary Landfill',
  RECYCLING: 'Recycling',
  COMPOSTING: 'Composting',
  INCINERATION: 'Incineration',
  SPECIAL_TREATMENT: 'Special Treatment',
  ENERGY_RECOVERY: 'Energy Recovery',
};

const HAZARD_STYLES: Record<HazardLevel, string> = {
  NON_HAZARDOUS: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  LOW: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  MODERATE: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  HIGH: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  CRITICAL: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

function formatMass(quantity: number, unit: MassUnit, quantityKg: number): string {
  if (unit === 'TONNE') {
    return `${quantity.toLocaleString()} t (${quantityKg.toLocaleString()} kg)`;
  }
  return quantityKg >= 1000
    ? `${quantity.toLocaleString()} kg (${(quantityKg / 1000).toFixed(2)} t)`
    : `${quantity.toLocaleString()} kg`;
}

export function WastePage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('waste:manage');

  const [activeTab, setActiveTab] = useState<'records' | 'categories' | 'reports'>('records');

  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [wasteTypes, setWasteTypes] = useState<WasteType[]>([]);
  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [report, setReport] = useState<WasteReportSummary | null>(null);
  const [locations, setLocations] = useState<CollectionLocation[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [disposalFilter, setDisposalFilter] = useState<string>('ALL');

  // Modals
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);
  const [disposalRecord, setDisposalRecord] = useState<WasteRecord | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Record Waste Form State
  const [recNumber, setRecNumber] = useState('');
  const [recCategoryId, setRecCategoryId] = useState('');
  const [recTypeId, setRecTypeId] = useState('');
  const [recQuantity, setRecQuantity] = useState('');
  const [recUnit, setRecUnit] = useState<MassUnit>('KG');
  const [recDate, setRecDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recLocationId, setRecLocationId] = useState('');
  const [recLocationName, setRecLocationName] = useState('');
  const [recDisposalMethod, setRecDisposalMethod] = useState<DisposalMethod>('PENDING');
  const [recDisposalFacility, setRecDisposalFacility] = useState('');
  const [recNotes, setRecNotes] = useState('');

  // Disposal Update Form State
  const [editDisposalMethod, setEditDisposalMethod] = useState<DisposalMethod>('RECYCLING');
  const [editDisposalFacility, setEditDisposalFacility] = useState('');
  const [editDisposalNotes, setEditDisposalNotes] = useState('');

  // Create Category Form State
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catColorHex, setCatColorHex] = useState('#10b981');
  const [catIsRecyclable, setCatIsRecyclable] = useState(true);
  const [catIsHazardous, setCatIsHazardous] = useState(false);

  // Create Waste Type Form State
  const [wtCategoryId, setWtCategoryId] = useState('');
  const [wtName, setWtName] = useState('');
  const [wtCode, setWtCode] = useState('');
  const [wtHazardLevel, setWtHazardLevel] = useState<HazardLevel>('NON_HAZARDOUS');
  const [wtDefaultUnit, setWtDefaultUnit] = useState<MassUnit>('KG');
  const [wtHandling, setWtHandling] = useState('');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [catsRes, typesRes, recsRes, reportRes] = await Promise.all([
        wasteService.getCategories(),
        wasteService.getWasteTypes(),
        wasteService.getWasteRecords({ pageSize: 100 }),
        wasteService.getReportSummary(),
      ]);

      const fetchedCats = catsRes.data ?? [];
      setCategories(fetchedCats);
      setWasteTypes(typesRes.data ?? []);
      setRecords(recsRes.data?.items ?? []);
      setReport(reportRes.data ?? null);

      if (fetchedCats.length > 0) {
        setRecCategoryId((prev) => prev || fetchedCats[0].id);
        setWtCategoryId((prev) => prev || fetchedCats[0].id);
      }

      // Locations are optional enrichment; ignore permission error if user lacks geography:view
      try {
        const locsRes = await geographyService.getLocations();
        setLocations(locsRes.data ?? []);
      } catch {
        setLocations([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load waste management data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        rec.recordNumber.toLowerCase().includes(q) ||
        rec.wasteCategory.name.toLowerCase().includes(q) ||
        (rec.wasteType && rec.wasteType.name.toLowerCase().includes(q)) ||
        (rec.locationName && rec.locationName.toLowerCase().includes(q)) ||
        (rec.disposalFacility && rec.disposalFacility.toLowerCase().includes(q));

      const matchesCat = categoryFilter === 'ALL' || rec.wasteCategoryId === categoryFilter;
      const matchesDisposal = disposalFilter === 'ALL' || rec.disposalMethod === disposalFilter;

      return matchesSearch && matchesCat && matchesDisposal;
    });
  }, [records, search, categoryFilter, disposalFilter]);

  const typesForSelectedCategory = useMemo(() => {
    return wasteTypes.filter((t) => t.categoryId === recCategoryId);
  }, [wasteTypes, recCategoryId]);

  const convertedPreview = useMemo(() => {
    const val = parseFloat(recQuantity);
    if (!Number.isFinite(val) || val <= 0) return null;
    if (recUnit === 'TONNE') {
      return `= ${(val * 1000).toLocaleString()} kg`;
    }
    return `= ${(val / 1000).toFixed(3)} tonnes`;
  }, [recQuantity, recUnit]);

  // Open Record Waste Modal
  const handleOpenRecordModal = () => {
    setRecNumber(`WR-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`);
    setRecQuantity('');
    setRecUnit('KG');
    setRecTypeId('');
    setRecDate(new Date().toISOString().slice(0, 10));
    setRecLocationId('');
    setRecLocationName('');
    setRecDisposalMethod('PENDING');
    setRecDisposalFacility('');
    setRecNotes('');
    setFormError(null);
    setIsRecordModalOpen(true);
  };

  // Submit New Waste Record
  const handleCreateRecord = async (e: FormEvent) => {
    e.preventDefault();
    const numericQty = parseFloat(recQuantity);
    if (!recCategoryId || !Number.isFinite(numericQty) || numericQty <= 0) {
      setFormError('Please select a category and enter a positive waste quantity.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);

      await wasteService.createWasteRecord({
        recordNumber: recNumber.trim() || undefined,
        wasteCategoryId: recCategoryId,
        wasteTypeId: recTypeId || null,
        collectionLocationId: recLocationId || null,
        quantity: numericQty,
        unit: recUnit,
        collectionDate: recDate,
        locationName: recLocationName.trim() || undefined,
        disposalMethod: recDisposalMethod,
        disposalFacility: recDisposalFacility.trim() || undefined,
        notes: recNotes.trim() || undefined,
      });

      setIsRecordModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to record waste quantity');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Disposal Update Modal
  const handleOpenDisposalModal = (rec: WasteRecord) => {
    setDisposalRecord(rec);
    setEditDisposalMethod(rec.disposalMethod === 'PENDING' ? 'RECYCLING' : rec.disposalMethod);
    setEditDisposalFacility(rec.disposalFacility ?? '');
    setEditDisposalNotes(rec.disposalNotes ?? '');
    setFormError(null);
  };

  // Submit Disposal Update
  const handleUpdateDisposal = async (e: FormEvent) => {
    e.preventDefault();
    if (!disposalRecord) return;

    try {
      setIsSubmitting(true);
      setFormError(null);

      await wasteService.updateWasteRecord(disposalRecord.id, {
        disposalMethod: editDisposalMethod,
        disposalFacility: editDisposalFacility.trim() || null,
        disposalNotes: editDisposalNotes.trim() || null,
      });

      setDisposalRecord(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update disposal details');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Waste Record
  const handleDeleteRecord = async (id: string, recordNumber: string) => {
    if (!window.confirm(`Delete waste record ${recordNumber}?`)) return;
    try {
      await wasteService.deleteWasteRecord(id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete waste record');
    }
  };

  // Create Waste Category
  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catCode.trim()) {
      setFormError('Category name and code are required');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await wasteService.createCategory({
        name: catName.trim(),
        code: catCode.trim().toUpperCase(),
        description: catDescription.trim() || undefined,
        colorHex: catColorHex,
        isRecyclable: catIsRecyclable,
        isHazardous: catIsHazardous,
      });
      setCatName('');
      setCatCode('');
      setCatDescription('');
      setIsCategoryModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create waste category');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Custom Category
  const handleDeleteCategory = async (id: string, name: string) => {
    if (!window.confirm(`Delete custom category "${name}"?`)) return;
    try {
      await wasteService.deleteCategory(id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete category');
    }
  };

  // Create Waste Type
  const handleCreateWasteType = async (e: FormEvent) => {
    e.preventDefault();
    if (!wtCategoryId || !wtName.trim() || !wtCode.trim()) {
      setFormError('Category, waste type name, and code are required');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);
      await wasteService.createWasteType({
        categoryId: wtCategoryId,
        name: wtName.trim(),
        code: wtCode.trim().toUpperCase(),
        hazardLevel: wtHazardLevel,
        defaultUnit: wtDefaultUnit,
        handlingInstructions: wtHandling.trim() || undefined,
      });
      setWtName('');
      setWtCode('');
      setWtHandling('');
      setIsTypeModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create waste type');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Custom Waste Type
  const handleDeleteWasteType = async (id: string, name: string) => {
    if (!window.confirm(`Delete custom waste type "${name}"?`)) return;
    try {
      await wasteService.deleteWasteType(id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete waste type');
    }
  };

  const renderDisposalBadge = (method: DisposalMethod) => {
    if (method === 'PENDING') {
      return (
        <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 flex items-center gap-1">
          <Clock className="h-3 w-3" /> Pending Disposal
        </Badge>
      );
    }
    if (method === 'RECYCLING' || method === 'COMPOSTING' || method === 'ENERGY_RECOVERY') {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" /> {DISPOSAL_LABELS[method]}
        </Badge>
      );
    }
    if (method === 'SPECIAL_TREATMENT' || method === 'INCINERATION') {
      return (
        <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/30 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> {DISPOSAL_LABELS[method]}
        </Badge>
      );
    }
    return (
      <Badge className="bg-slate-500/20 text-slate-300 border-slate-600 flex items-center gap-1">
        <Truck className="h-3 w-3" /> {DISPOSAL_LABELS[method]}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Recycle className="h-7 w-7 text-emerald-400" />
            Waste Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Classify waste streams, record collected quantities in kilograms or tonnes, track
            disposal facilities, and analyze diversion performance.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFormError(null);
                setIsCategoryModalOpen(true);
              }}
              className="border-slate-700 text-slate-200 hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 mr-1" /> Add Category
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFormError(null);
                setIsTypeModalOpen(true);
              }}
              className="border-slate-700 text-slate-200 hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 mr-1" /> Add Waste Type
            </Button>
            <Button
              onClick={handleOpenRecordModal}
              className="bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5"
            >
              <Scale className="h-4 w-4" /> Record Waste
            </Button>
          </div>
        )}
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Total Waste Collected</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                `${(report?.totals.totalQuantityTonnes ?? 0).toLocaleString()} t`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {(report?.totals.totalQuantityKg ?? 0).toLocaleString()} kg across{' '}
            {report?.totals.totalRecords ?? 0} records
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Landfill Diversion Rate</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                `${report?.totals.diversionRatePercent ?? 0}%`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {(report?.totals.divertedKg ?? 0).toLocaleString()} kg recycled / composted
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Hazardous Waste</CardDescription>
            <CardTitle className="text-2xl font-semibold text-rose-400">
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                `${(report?.totals.hazardousKg ?? 0).toLocaleString()} kg`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {report?.totals.hazardousCount ?? 0} regulated hazardous records
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Pending Disposal</CardDescription>
            <CardTitle className="text-2xl font-semibold text-amber-400">
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                report?.totals.pendingDisposalCount ?? 0
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            {report?.totals.disposedCount ?? 0} completed disposal logs
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <Button
          variant={activeTab === 'records' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('records')}
          className={
            activeTab === 'records'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          <ClipboardList className="h-4 w-4 mr-2" />
          Waste Records ({records.length})
        </Button>
        <Button
          variant={activeTab === 'categories' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('categories')}
          className={
            activeTab === 'categories'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          <Layers className="h-4 w-4 mr-2" />
          Categories & Types ({categories.length})
        </Button>
        <Button
          variant={activeTab === 'reports' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('reports')}
          className={
            activeTab === 'reports'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }
        >
          <BarChart3 className="h-4 w-4 mr-2" />
          Waste Reports
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ---------------- TAB 1: WASTE RECORDS ---------------- */}
      {activeTab === 'records' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search by record ID, category, location, or disposal facility..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by Category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-xs"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Disposal Method"
                  value={disposalFilter}
                  onChange={(e) => setDisposalFilter(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-xs"
                >
                  <option value="ALL">All Disposal Methods</option>
                  {(Object.keys(DISPOSAL_LABELS) as DisposalMethod[]).map((method) => (
                    <option key={method} value={method}>
                      {DISPOSAL_LABELS[method]}
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-md" />
              ))}
            </div>
          ) : filteredRecords.length === 0 ? (
            <Card className="bg-slate-900 border-slate-800 py-12 text-center">
              <CardContent className="space-y-3">
                <Scale className="h-12 w-12 text-slate-600 mx-auto" />
                <h3 className="text-lg font-medium text-white">No waste records found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  {search || categoryFilter !== 'ALL' || disposalFilter !== 'ALL'
                    ? 'Try clearing or adjusting your active filters.'
                    : 'Record your first waste collection load to track volumes and disposal.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredRecords.map((rec) => (
                <Card
                  key={rec.id}
                  className="bg-slate-900 border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <CardContent className="p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold border border-slate-700">
                            {rec.recordNumber}
                          </span>
                          <Badge
                            className="border text-xs"
                            style={{
                              backgroundColor: `${rec.wasteCategory.colorHex}20`,
                              color: rec.wasteCategory.colorHex,
                              borderColor: `${rec.wasteCategory.colorHex}45`,
                            }}
                          >
                            {rec.wasteCategory.name}
                          </Badge>
                          {rec.wasteType && (
                            <span className="text-sm font-medium text-white">
                              {rec.wasteType.name}
                            </span>
                          )}
                          {renderDisposalBadge(rec.disposalMethod)}
                          {rec.wasteCategory.isHazardous && (
                            <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/40 text-[10px]">
                              Hazardous
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                          <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                            <Scale className="h-3.5 w-3.5" />
                            {formatMass(rec.quantity, rec.unit, rec.quantityKg)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-500" />
                            {new Date(rec.collectionDate).toLocaleDateString()}
                          </span>
                          {(rec.collectionLocation?.name || rec.locationName) && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-500" />
                              {rec.collectionLocation?.name ?? rec.locationName}
                              {rec.serviceArea && ` (${rec.serviceArea.name})`}
                            </span>
                          )}
                          {rec.disposalFacility && (
                            <span className="flex items-center gap-1 text-slate-300">
                              <Truck className="h-3.5 w-3.5 text-slate-500" />
                              Facility: {rec.disposalFacility}
                            </span>
                          )}
                        </div>

                        {rec.notes && (
                          <p className="text-xs text-slate-500 italic">{rec.notes}</p>
                        )}
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenDisposalModal(rec)}
                            className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                          >
                            <Truck className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                            {rec.disposalMethod === 'PENDING' ? 'Log Disposal' : 'Edit Disposal'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteRecord(rec.id, rec.recordNumber)}
                            className="border-slate-700 text-red-400 hover:bg-red-950/30 hover:border-red-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 2: CATEGORIES & CLASSIFICATION ---------------- */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <Card key={cat.id} className="bg-slate-900 border-slate-800 flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.colorHex }}
                    />
                    <CardTitle className="text-base text-white">{cat.name}</CardTitle>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className="text-[10px] font-mono border-slate-700 text-slate-400"
                    >
                      {cat.code}
                    </Badge>
                    {!cat.isSystem && canManage && (
                      <button
                        aria-label={`Delete ${cat.name}`}
                        onClick={() => handleDeleteCategory(cat.id, cat.name)}
                        className="text-slate-500 hover:text-red-400 p-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  <Badge className="bg-slate-800 text-slate-300 border-slate-700 text-[10px]">
                    {cat.isSystem ? 'System Standard' : 'Custom'}
                  </Badge>
                  {cat.isRecyclable && (
                    <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-[10px]">
                      Recyclable
                    </Badge>
                  )}
                  {cat.isHazardous && (
                    <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/30 text-[10px]">
                      Hazardous
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 flex-1 flex flex-col justify-between">
                <p className="text-xs text-slate-400">{cat.description || 'No description provided.'}</p>

                {/* Nested Waste Types */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Classified Types ({cat.wasteTypes?.length ?? 0})
                  </div>
                  {cat.wasteTypes && cat.wasteTypes.length > 0 ? (
                    <div className="space-y-1.5">
                      {cat.wasteTypes.map((wt) => (
                        <div
                          key={wt.id}
                          className="p-2 rounded bg-slate-950/60 border border-slate-800/80 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-200">{wt.name}</span>
                            <div className="flex items-center gap-1">
                              <Badge className={`text-[10px] ${HAZARD_STYLES[wt.hazardLevel]}`}>
                                {wt.hazardLevel.replace('_', ' ')}
                              </Badge>
                              {!wt.isSystem && canManage && (
                                <button
                                  aria-label={`Delete type ${wt.name}`}
                                  onClick={() => handleDeleteWasteType(wt.id, wt.name)}
                                  className="text-slate-500 hover:text-red-400"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          {wt.handlingInstructions && (
                            <p className="text-[11px] text-slate-500">{wt.handlingInstructions}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-slate-600">No specific sub-types registered.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ---------------- TAB 3: WASTE REPORTS ---------------- */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Breakdown by Category */}
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-white">Waste Volume by Category</CardTitle>
              <CardDescription className="text-slate-400">
                Normalized mass distribution across waste streams
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!report || report.byCategory.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No data recorded yet.</p>
              ) : (
                report.byCategory.map((item) => (
                  <div key={item.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200 flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        {item.categoryName} ({item.recordCount})
                      </span>
                      <span className="font-mono text-slate-300">
                        {item.totalTonnes} t ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, item.percentage)}%`,
                          backgroundColor: item.colorHex,
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Breakdown by Disposal Method */}
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-base text-white">Disposal & Recovery Breakdown</CardTitle>
              <CardDescription className="text-slate-400">
                Volume tracked by end-of-life disposal method
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!report || report.byDisposalMethod.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No disposal records yet.</p>
              ) : (
                report.byDisposalMethod.map((item) => (
                  <div key={item.method} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        {DISPOSAL_LABELS[item.method]} ({item.recordCount})
                      </span>
                      <span className="font-mono text-slate-300">
                        {item.totalKg.toLocaleString()} kg ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Breakdown by Location */}
          <Card className="bg-slate-900 border-slate-800 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base text-white">Waste Tracked by Location</CardTitle>
              <CardDescription className="text-slate-400">
                Cumulative collected quantities per collection station or site
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!report || report.byLocation.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No location data yet.</p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {report.byLocation.map((loc) => (
                    <div
                      key={`${loc.locationName}-${loc.serviceAreaName ?? ''}`}
                      className="py-3 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-white">{loc.locationName}</p>
                        {loc.serviceAreaName && (
                          <p className="text-xs text-slate-400">Service Area: {loc.serviceAreaName}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-semibold text-emerald-400">
                          {loc.totalTonnes} tonnes
                        </p>
                        <p className="text-xs text-slate-500">
                          {loc.totalKg.toLocaleString()} kg • {loc.recordCount}{' '}
                          {loc.recordCount === 1 ? 'record' : 'records'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ---------------- RECORD WASTE MODAL ---------------- */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Scale className="h-5 w-5 text-emerald-400" />
                Record Collected Waste Quantity
              </h2>
              <button onClick={() => setIsRecordModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreateRecord} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recNumber" className="text-slate-200">Record Number</Label>
                  <Input
                    id="recNumber"
                    value={recNumber}
                    onChange={(e) => setRecNumber(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recDate" className="text-slate-200">Collection Date *</Label>
                  <Input
                    id="recDate"
                    type="date"
                    required
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recCategory" className="text-slate-200">Waste Category *</Label>
                  <select
                    id="recCategory"
                    required
                    value={recCategoryId}
                    onChange={(e) => {
                      setRecCategoryId(e.target.value);
                      setRecTypeId('');
                    }}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recType" className="text-slate-200">Waste Type (Optional)</Label>
                  <select
                    id="recType"
                    value={recTypeId}
                    onChange={(e) => setRecTypeId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="">General / Unspecified</option>
                    {typesForSelectedCategory.map((wt) => (
                      <option key={wt.id} value={wt.id}>
                        {wt.name} ({wt.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recQuantity" className="text-slate-200">Quantity *</Label>
                  <Input
                    id="recQuantity"
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    placeholder="e.g. 450 or 2.5"
                    value={recQuantity}
                    onChange={(e) => setRecQuantity(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                  {convertedPreview && (
                    <p className="text-[11px] text-emerald-400 font-mono">{convertedPreview}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recUnit" className="text-slate-200">Measurement Unit *</Label>
                  <select
                    id="recUnit"
                    value={recUnit}
                    onChange={(e) => setRecUnit(e.target.value as MassUnit)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="KG">Kilograms (KG)</option>
                    <option value="TONNE">Tonnes (TONNE)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recLocationId" className="text-slate-200">Registered Location</Label>
                  <select
                    id="recLocationId"
                    value={recLocationId}
                    onChange={(e) => setRecLocationId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="">Manual location entry</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recLocationName" className="text-slate-200">Location Description</Label>
                  <Input
                    id="recLocationName"
                    placeholder="e.g. Central Market Bay 2"
                    value={recLocationName}
                    onChange={(e) => setRecLocationName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recDisposal" className="text-slate-200">Disposal Method</Label>
                  <select
                    id="recDisposal"
                    value={recDisposalMethod}
                    onChange={(e) => setRecDisposalMethod(e.target.value as DisposalMethod)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    {(Object.keys(DISPOSAL_LABELS) as DisposalMethod[]).map((method) => (
                      <option key={method} value={method}>
                        {DISPOSAL_LABELS[method]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recFacility" className="text-slate-200">Disposal Facility</Label>
                  <Input
                    id="recFacility"
                    placeholder="e.g. Metro Composting Plant"
                    value={recDisposalFacility}
                    onChange={(e) => setRecDisposalFacility(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="recNotes" className="text-slate-200">Notes</Label>
                <Input
                  id="recNotes"
                  placeholder="Optional inspection or load condition notes"
                  value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsRecordModalOpen(false)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {isSubmitting ? 'Saving...' : 'Save Waste Record'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- UPDATE DISPOSAL MODAL ---------------- */}
      {disposalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Truck className="h-5 w-5 text-emerald-400" />
                Disposal Tracking ({disposalRecord.recordNumber})
              </h2>
              <button onClick={() => setDisposalRecord(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateDisposal} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="editDispMethod" className="text-slate-200">Disposal Method</Label>
                <select
                  id="editDispMethod"
                  value={editDisposalMethod}
                  onChange={(e) => setEditDisposalMethod(e.target.value as DisposalMethod)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                >
                  {(Object.keys(DISPOSAL_LABELS) as DisposalMethod[]).map((method) => (
                    <option key={method} value={method}>
                      {DISPOSAL_LABELS[method]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editDispFacility" className="text-slate-200">Disposal / Recovery Facility</Label>
                <Input
                  id="editDispFacility"
                  placeholder="e.g. Dandora Sanitary Landfill or GreenCycle MRF"
                  value={editDisposalFacility}
                  onChange={(e) => setEditDisposalFacility(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editDispNotes" className="text-slate-200">Disposal Notes / Manifest Ref</Label>
                <Input
                  id="editDispNotes"
                  placeholder="Weighbridge ticket or certification reference"
                  value={editDisposalNotes}
                  onChange={(e) => setEditDisposalNotes(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDisposalRecord(null)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {isSubmitting ? 'Updating...' : 'Save Disposal Info'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- CREATE CATEGORY MODAL ---------------- */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Create Waste Category</h2>
              <button onClick={() => setIsCategoryModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="catName" className="text-slate-200">Category Name *</Label>
                <Input
                  id="catName"
                  required
                  placeholder="e.g. Agricultural Biomass"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="catCode" className="text-slate-200">Category Code *</Label>
                  <Input
                    id="catCode"
                    required
                    placeholder="e.g. BIOMASS"
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="catColor" className="text-slate-200">Color Tag</Label>
                  <Input
                    id="catColor"
                    type="color"
                    value={catColorHex}
                    onChange={(e) => setCatColorHex(e.target.value)}
                    className="bg-slate-800 border-slate-700 h-9 p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="catDesc" className="text-slate-200">Description</Label>
                <Input
                  id="catDesc"
                  placeholder="Scope of materials included in this category"
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="text-xs text-slate-300 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catIsRecyclable}
                    onChange={(e) => setCatIsRecyclable(e.target.checked)}
                    className="rounded border-slate-700"
                  />
                  Recyclable Stream
                </label>
                <label className="text-xs text-slate-300 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catIsHazardous}
                    onChange={(e) => setCatIsHazardous(e.target.checked)}
                    className="rounded border-slate-700"
                  />
                  Hazardous Material
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {isSubmitting ? 'Creating...' : 'Create Category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- CREATE WASTE TYPE MODAL ---------------- */}
      {isTypeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Create Waste Type</h2>
              <button onClick={() => setIsTypeModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreateWasteType} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="wtCategory" className="text-slate-200">Parent Category *</Label>
                <select
                  id="wtCategory"
                  required
                  value={wtCategoryId}
                  onChange={(e) => setWtCategoryId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wtName" className="text-slate-200">Type Name *</Label>
                  <Input
                    id="wtName"
                    required
                    placeholder="e.g. HDPE Drums"
                    value={wtName}
                    onChange={(e) => setWtName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wtCode" className="text-slate-200">Type Code *</Label>
                  <Input
                    id="wtCode"
                    required
                    placeholder="e.g. PLS-HDPE"
                    value={wtCode}
                    onChange={(e) => setWtCode(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wtHazard" className="text-slate-200">Hazard Level</Label>
                  <select
                    id="wtHazard"
                    value={wtHazardLevel}
                    onChange={(e) => setWtHazardLevel(e.target.value as HazardLevel)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="NON_HAZARDOUS">Non-Hazardous</option>
                    <option value="LOW">Low</option>
                    <option value="MODERATE">Moderate</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wtUnit" className="text-slate-200">Default Unit</Label>
                  <select
                    id="wtUnit"
                    value={wtDefaultUnit}
                    onChange={(e) => setWtDefaultUnit(e.target.value as MassUnit)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="KG">Kilograms (KG)</option>
                    <option value="TONNE">Tonnes (TONNE)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wtHandling" className="text-slate-200">Handling Instructions</Label>
                <Input
                  id="wtHandling"
                  placeholder="Required PPE, container type, or transport rules"
                  value={wtHandling}
                  onChange={(e) => setWtHandling(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsTypeModalOpen(false)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {isSubmitting ? 'Creating...' : 'Create Waste Type'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
