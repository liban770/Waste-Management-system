import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import {
  Users,
  UserPlus,
  MapPin,
  Search,
  Trash2,
  Edit,
  Plus,
  AlertCircle,
  X,
  Phone,
  Mail,
  Building,
  Home,
  Factory,
  Landmark,
  CheckCircle2,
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
  customerService,
  type Customer,
  type CustomerAddress,
  type CustomerType,
  type CustomerStatus,
} from '@/services/customer.service';
import { geographyService, type ServiceArea } from '@/services/geography.service';

export function CustomersPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('customers:manage');

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [managingAddressesCustomer, setManagingAddressesCustomer] = useState<Customer | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Customer Form State
  const [custNumber, setCustNumber] = useState('');
  const [custName, setCustName] = useState('');
  const [custType, setCustType] = useState<CustomerType>('RESIDENTIAL');
  const [custStatus, setCustStatus] = useState<CustomerStatus>('ACTIVE');
  const [custContactPerson, setCustContactPerson] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custNotes, setCustNotes] = useState('');

  // Initial Address Form State (for register)
  const [includeAddress, setIncludeAddress] = useState(true);
  const [addrLabel, setAddrLabel] = useState('Primary Location');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrLine2, setAddrLine2] = useState('');
  const [addrServiceAreaId, setAddrServiceAreaId] = useState('');
  const [addrLat, setAddrLat] = useState('');
  const [addrLng, setAddrLng] = useState('');

  // Additional Address Form State (inside address modal)
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('Secondary Location');
  const [newAddrLine1, setNewAddrLine1] = useState('');
  const [newAddrLine2, setNewAddrLine2] = useState('');
  const [newAddrServiceAreaId, setNewAddrServiceAreaId] = useState('');
  const [newAddrLat, setNewAddrLat] = useState('');
  const [newAddrLng, setNewAddrLng] = useState('');
  const [newAddrIsPrimary, setNewAddrIsPrimary] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [custRes, areasRes] = await Promise.all([
        customerService.getCustomers(),
        geographyService.getServiceAreas(),
      ]);
      setCustomers(custRes.data?.items ?? []);
      setServiceAreas(areasRes.data ?? []);
      if (areasRes.data && areasRes.data.length > 0) {
        setAddrServiceAreaId(areasRes.data[0].id);
        setNewAddrServiceAreaId(areasRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchesSearch =
        search.trim() === '' ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.customerNumber.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.toLowerCase().includes(search.toLowerCase()) ||
        (c.email && c.email.toLowerCase().includes(search.toLowerCase())) ||
        (c.contactPerson && c.contactPerson.toLowerCase().includes(search.toLowerCase()));

      const matchesType = typeFilter === 'ALL' || c.type === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [customers, search, typeFilter, statusFilter]);

  // Metrics
  const metrics = useMemo(() => {
    const total = customers.length;
    const active = customers.filter((c) => c.status === 'ACTIVE').length;
    const residential = customers.filter((c) => c.type === 'RESIDENTIAL').length;
    const commercialOrIndustrial = customers.filter(
      (c) => c.type === 'COMMERCIAL' || c.type === 'INDUSTRIAL'
    ).length;
    return { total, active, residential, commercialOrIndustrial };
  }, [customers]);

  // Open Register Modal
  const handleOpenRegister = () => {
    setCustNumber(`CUST-${Date.now().toString().slice(-5)}`);
    setCustName('');
    setCustType('RESIDENTIAL');
    setCustStatus('ACTIVE');
    setCustContactPerson('');
    setCustPhone('');
    setCustEmail('');
    setCustNotes('');
    setIncludeAddress(true);
    setAddrLabel('Primary Location');
    setAddrLine1('');
    setAddrLine2('');
    setAddrLat('');
    setAddrLng('');
    setFormError(null);
    setIsRegisterModalOpen(true);
  };

  // Submit Register Customer
  const handleRegisterCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custNumber.trim() || !custPhone.trim()) {
      setFormError('Please fill in Customer Name, Customer Number, and Phone');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);

      const payload = {
        name: custName.trim(),
        customerNumber: custNumber.trim().toUpperCase(),
        type: custType,
        status: custStatus,
        contactPerson: custContactPerson.trim() || undefined,
        phone: custPhone.trim(),
        email: custEmail.trim() || undefined,
        notes: custNotes.trim() || undefined,
        address:
          includeAddress && addrLine1.trim()
            ? {
                label: addrLabel.trim() || 'Primary Location',
                addressLine1: addrLine1.trim(),
                addressLine2: addrLine2.trim() || undefined,
                serviceAreaId: addrServiceAreaId || undefined,
                latitude: addrLat ? parseFloat(addrLat) : undefined,
                longitude: addrLng ? parseFloat(addrLng) : undefined,
                isPrimary: true,
              }
            : undefined,
      };

      const newCustomer = await customerService.createCustomer(payload);
      setCustomers((prev) => [newCustomer, ...prev]);
      setIsRegisterModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to register customer');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setCustName(customer.name);
    setCustType(customer.type);
    setCustStatus(customer.status);
    setCustContactPerson(customer.contactPerson ?? '');
    setCustPhone(customer.phone);
    setCustEmail(customer.email ?? '');
    setCustNotes(customer.notes ?? '');
    setFormError(null);
  };

  // Submit Edit Customer
  const handleEditCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;

    try {
      setIsSubmitting(true);
      setFormError(null);

      const updated = await customerService.updateCustomer(editingCustomer.id, {
        name: custName.trim(),
        type: custType,
        status: custStatus,
        contactPerson: custContactPerson.trim() || null,
        phone: custPhone.trim(),
        email: custEmail.trim() || null,
        notes: custNotes.trim() || null,
      });

      setCustomers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setEditingCustomer(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update customer');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Customer
  const handleDeleteCustomer = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete customer "${name}"?`)) return;

    try {
      await customerService.deleteCustomer(id);
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (managingAddressesCustomer?.id === id) {
        setManagingAddressesCustomer(null);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete customer');
    }
  };

  // Open Address Management Modal
  const handleOpenAddresses = (customer: Customer) => {
    setManagingAddressesCustomer(customer);
    setIsAddingNewAddress(false);
    setNewAddrLabel('Secondary Location');
    setNewAddrLine1('');
    setNewAddrLine2('');
    setNewAddrLat('');
    setNewAddrLng('');
    setNewAddrIsPrimary(false);
    setFormError(null);
  };

  // Submit New Address for Customer
  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingAddressesCustomer || !newAddrLine1.trim()) {
      setFormError('Please enter Address Line 1');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);

      const newAddr = await customerService.addAddress(managingAddressesCustomer.id, {
        label: newAddrLabel.trim() || 'Additional Address',
        addressLine1: newAddrLine1.trim(),
        addressLine2: newAddrLine2.trim() || undefined,
        serviceAreaId: newAddrServiceAreaId || undefined,
        latitude: newAddrLat ? parseFloat(newAddrLat) : undefined,
        longitude: newAddrLng ? parseFloat(newAddrLng) : undefined,
        isPrimary: newAddrIsPrimary,
      });

      // Update customer state locally
      const updatedAddresses: CustomerAddress[] = newAddrIsPrimary
        ? managingAddressesCustomer.addresses.map((a) => ({ ...a, isPrimary: false })).concat(newAddr)
        : [...managingAddressesCustomer.addresses, newAddr];

      const updatedCustomer: Customer = {
        ...managingAddressesCustomer,
        addresses: updatedAddresses,
      };

      setManagingAddressesCustomer(updatedCustomer);
      setCustomers((prev) => prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c)));
      setIsAddingNewAddress(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add address');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Address
  const handleDeleteAddress = async (addressId: string) => {
    if (!managingAddressesCustomer) return;
    if (!window.confirm('Are you sure you want to delete this address?')) return;

    try {
      await customerService.deleteAddress(managingAddressesCustomer.id, addressId);
      const updatedAddresses = managingAddressesCustomer.addresses.filter((a) => a.id !== addressId);
      const updatedCustomer: Customer = {
        ...managingAddressesCustomer,
        addresses: updatedAddresses,
      };
      setManagingAddressesCustomer(updatedCustomer);
      setCustomers((prev) => prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c)));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete address');
    }
  };

  // Set Address as Primary
  const handleSetPrimaryAddress = async (addressId: string) => {
    if (!managingAddressesCustomer) return;

    try {
      await customerService.updateAddress(managingAddressesCustomer.id, addressId, { isPrimary: true });
      const updatedAddresses = managingAddressesCustomer.addresses.map((a) => ({
        ...a,
        isPrimary: a.id === addressId,
      }));
      const updatedCustomer: Customer = {
        ...managingAddressesCustomer,
        addresses: updatedAddresses,
      };
      setManagingAddressesCustomer(updatedCustomer);
      setCustomers((prev) => prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c)));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update address');
    }
  };

  // Helper for type badges
  const renderTypeBadge = (type: CustomerType) => {
    switch (type) {
      case 'RESIDENTIAL':
        return (
          <Badge className="bg-sky-500/10 text-sky-400 border-sky-500/20 flex items-center gap-1">
            <Home className="h-3 w-3" /> Residential
          </Badge>
        );
      case 'COMMERCIAL':
        return (
          <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/20 flex items-center gap-1">
            <Building className="h-3 w-3" /> Commercial
          </Badge>
        );
      case 'INDUSTRIAL':
        return (
          <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 flex items-center gap-1">
            <Factory className="h-3 w-3" /> Industrial
          </Badge>
        );
      case 'INSTITUTIONAL':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> Institutional
          </Badge>
        );
    }
  };

  // Helper for status badges
  const renderStatusBadge = (status: CustomerStatus) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
            Active
          </Badge>
        );
      case 'INACTIVE':
        return (
          <Badge className="bg-slate-500/15 text-slate-400 border-slate-500/30">
            Inactive
          </Badge>
        );
      case 'SUSPENDED':
        return (
          <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/30">
            Suspended
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Users className="h-7 w-7 text-emerald-400" />
            Customer Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage residential, commercial, industrial, and institutional waste collection customers,
            addresses, and service requirements.
          </p>
        </div>
        {canManage && (
          <Button
            onClick={handleOpenRegister}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 flex items-center gap-2"
          >
            <UserPlus className="h-4 w-4" />
            Register Customer
          </Button>
        )}
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Total Customers</CardDescription>
            <CardTitle className="text-2xl font-semibold text-white">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            Registered customer accounts
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Active Status</CardDescription>
            <CardTitle className="text-2xl font-semibold text-emerald-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.active}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            Eligible for scheduled collection
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Residential</CardDescription>
            <CardTitle className="text-2xl font-semibold text-sky-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.residential}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            Households & domestic units
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardDescription className="text-slate-400">Commercial & Industrial</CardDescription>
            <CardTitle className="text-2xl font-semibold text-purple-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : metrics.commercialOrIndustrial}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-400">
            Enterprises & bulk generators
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by customer name, ID, phone, email, contact..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400 mr-1">Type:</span>
              {(['ALL', 'RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'INSTITUTIONAL'] as const).map(
                (type) => (
                  <Button
                    key={type}
                    size="sm"
                    variant={typeFilter === type ? 'default' : 'outline'}
                    onClick={() => setTypeFilter(type)}
                    className={
                      typeFilter === type
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    }
                  >
                    {type === 'ALL' ? 'All Types' : type.charAt(0) + type.slice(1).toLowerCase()}
                  </Button>
                )
              )}

              <span className="text-xs font-medium text-slate-400 ml-2 mr-1">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Customers List / Table */}
      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : filteredCustomers.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800 py-12 text-center">
          <CardContent className="space-y-3">
            <Users className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-medium text-white">No customers found</h3>
            <p className="text-sm text-slate-400 max-w-sm mx-auto">
              {search || typeFilter !== 'ALL' || statusFilter !== 'ALL'
                ? 'Try adjusting your search query or type filters.'
                : 'Get started by registering your first customer profile.'}
            </p>
            {canManage && (
              <Button
                onClick={handleOpenRegister}
                variant="outline"
                className="mt-2 border-emerald-600 text-emerald-400 hover:bg-emerald-600/10"
              >
                <Plus className="h-4 w-4 mr-1" /> Register Customer
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredCustomers.map((customer) => {
            const primaryAddress = customer.addresses.find((a) => a.isPrimary) ?? customer.addresses[0];
            return (
              <Card
                key={customer.id}
                className="bg-slate-900 border-slate-800 hover:border-slate-700 transition-colors"
              >
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left: Customer Info */}
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                          {customer.customerNumber}
                        </span>
                        <h3 className="text-base font-semibold text-white">{customer.name}</h3>
                        {renderTypeBadge(customer.type)}
                        {renderStatusBadge(customer.status)}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
                        {customer.contactPerson && (
                          <span className="text-slate-300 font-medium">
                            Contact: {customer.contactPerson}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-500" />
                          {customer.phone}
                        </span>
                        {customer.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5 text-slate-500" />
                            {customer.email}
                          </span>
                        )}
                        {customer.organization && (
                          <span className="text-slate-500">
                            Org: {customer.organization.name}
                          </span>
                        )}
                      </div>

                      {/* Primary address display */}
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 pt-1">
                        <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        {primaryAddress ? (
                          <span>
                            <strong className="text-slate-300">{primaryAddress.label}:</strong>{' '}
                            {primaryAddress.addressLine1}
                            {primaryAddress.serviceArea && ` (${primaryAddress.serviceArea.name})`}
                          </span>
                        ) : (
                          <span className="italic text-slate-500">No collection address on file</span>
                        )}
                        <Badge
                          variant="outline"
                          className="ml-2 border-slate-700 text-slate-400 text-[10px]"
                        >
                          {customer.addresses.length} {customer.addresses.length === 1 ? 'address' : 'addresses'}
                        </Badge>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 self-start lg:self-center shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenAddresses(customer)}
                        className="border-slate-700 text-slate-300 hover:bg-slate-800 flex items-center gap-1.5"
                      >
                        <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                        Addresses ({customer.addresses.length})
                      </Button>

                      {canManage && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(customer)}
                            className="border-slate-700 text-slate-300 hover:bg-slate-800"
                          >
                            <Edit className="h-3.5 w-3.5 text-blue-400" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteCustomer(customer.id, customer.name)}
                            className="border-slate-700 text-red-400 hover:bg-red-950/30 hover:border-red-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ---------------- REGISTER CUSTOMER MODAL ---------------- */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-emerald-400" />
                Register New Customer
              </h2>
              <button
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleRegisterCustomer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="custName" className="text-slate-200">Customer Name *</Label>
                  <Input
                    id="custName"
                    required
                    placeholder="e.g. Apex Manufacturing or John Doe"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="custNumber" className="text-slate-200">Customer Number / Code *</Label>
                  <Input
                    id="custNumber"
                    required
                    placeholder="e.g. CUST-RES-001"
                    value={custNumber}
                    onChange={(e) => setCustNumber(e.target.value.toUpperCase())}
                    className="bg-slate-800 border-slate-700 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="custType" className="text-slate-200">Customer Type</Label>
                  <select
                    id="custType"
                    value={custType}
                    onChange={(e) => setCustType(e.target.value as CustomerType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="RESIDENTIAL">Residential</option>
                    <option value="COMMERCIAL">Commercial</option>
                    <option value="INDUSTRIAL">Industrial</option>
                    <option value="INSTITUTIONAL">Institutional</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="custStatus" className="text-slate-200">Account Status</Label>
                  <select
                    id="custStatus"
                    value={custStatus}
                    onChange={(e) => setCustStatus(e.target.value as CustomerStatus)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="custContact" className="text-slate-200">Contact Person</Label>
                  <Input
                    id="custContact"
                    placeholder="e.g. Facilities Manager"
                    value={custContactPerson}
                    onChange={(e) => setCustContactPerson(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="custPhone" className="text-slate-200">Phone Number *</Label>
                  <Input
                    id="custPhone"
                    required
                    placeholder="+254-700-000000"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="custEmail" className="text-slate-200">Email Address</Label>
                  <Input
                    id="custEmail"
                    type="email"
                    placeholder="customer@domain.com"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              {/* Initial Collection Address Section */}
              <div className="pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-emerald-400" />
                    Primary Collection Address
                  </h4>
                  <label className="text-xs text-slate-400 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAddress}
                      onChange={(e) => setIncludeAddress(e.target.checked)}
                      className="rounded border-slate-700"
                    />
                    Include initial address
                  </label>
                </div>

                {includeAddress && (
                  <div className="space-y-3 bg-slate-950/50 p-3 rounded-md border border-slate-800">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="addrLabel" className="text-xs text-slate-300">Address Label</Label>
                        <Input
                          id="addrLabel"
                          placeholder="e.g. Main Gate or Residence"
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="addrServiceArea" className="text-xs text-slate-300">Service Area</Label>
                        <select
                          id="addrServiceArea"
                          value={addrServiceAreaId}
                          onChange={(e) => setAddrServiceAreaId(e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
                        >
                          <option value="">No service area assigned</option>
                          {serviceAreas.map((sa) => (
                            <option key={sa.id} value={sa.id}>
                              {sa.name} ({sa.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="addrLine1" className="text-xs text-slate-300">Address Line 1 *</Label>
                      <Input
                        id="addrLine1"
                        required={includeAddress}
                        placeholder="Street name, building, floor or plot number"
                        value={addrLine1}
                        onChange={(e) => setAddrLine1(e.target.value)}
                        className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="addrLat" className="text-xs text-slate-300">Latitude (optional)</Label>
                        <Input
                          id="addrLat"
                          type="number"
                          step="any"
                          placeholder="-1.28333"
                          value={addrLat}
                          onChange={(e) => setAddrLat(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="addrLng" className="text-xs text-slate-300">Longitude (optional)</Label>
                        <Input
                          id="addrLng"
                          type="number"
                          step="any"
                          placeholder="36.81667"
                          value={addrLng}
                          onChange={(e) => setAddrLng(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {isSubmitting ? 'Registering...' : 'Complete Registration'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- EDIT CUSTOMER MODAL ---------------- */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit className="h-5 w-5 text-blue-400" />
                Edit Customer ({editingCustomer.customerNumber})
              </h2>
              <button
                onClick={() => setEditingCustomer(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-300">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleEditCustomer} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="editName" className="text-slate-200">Customer Name *</Label>
                <Input
                  id="editName"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="editType" className="text-slate-200">Type</Label>
                  <select
                    id="editType"
                    value={custType}
                    onChange={(e) => setCustType(e.target.value as CustomerType)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="RESIDENTIAL">Residential</option>
                    <option value="COMMERCIAL">Commercial</option>
                    <option value="INDUSTRIAL">Industrial</option>
                    <option value="INSTITUTIONAL">Institutional</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editStatus" className="text-slate-200">Status</Label>
                  <select
                    id="editStatus"
                    value={custStatus}
                    onChange={(e) => setCustStatus(e.target.value as CustomerStatus)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-9 px-3 text-sm"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editContact" className="text-slate-200">Contact Person</Label>
                <Input
                  id="editContact"
                  value={custContactPerson}
                  onChange={(e) => setCustContactPerson(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="editPhone" className="text-slate-200">Phone *</Label>
                  <Input
                    id="editPhone"
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editEmail" className="text-slate-200">Email</Label>
                  <Input
                    id="editEmail"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingCustomer(null)}
                  className="border-slate-700 text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-500 text-white"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- ADDRESSES MODAL ---------------- */}
      {managingAddressesCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-2xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-emerald-400" />
                  Collection Addresses: {managingAddressesCustomer.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  {managingAddressesCustomer.customerNumber} • {managingAddressesCustomer.addresses.length} registered locations
                </p>
              </div>
              <button
                onClick={() => setManagingAddressesCustomer(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* List of current addresses */}
            <div className="space-y-3">
              {managingAddressesCustomer.addresses.length === 0 ? (
                <div className="text-center py-6 text-slate-500 text-sm">
                  No collection locations registered for this customer yet.
                </div>
              ) : (
                managingAddressesCustomer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-3.5 rounded-md bg-slate-950/60 border border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-white">{addr.label}</span>
                        {addr.isPrimary && (
                          <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[10px] flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Primary Location
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-300">{addr.addressLine1}</p>
                      {addr.addressLine2 && (
                        <p className="text-xs text-slate-400">{addr.addressLine2}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                        {addr.serviceArea && (
                          <span>Area: {addr.serviceArea.name} ({addr.serviceArea.code})</span>
                        )}
                        {addr.latitude !== null && addr.latitude !== undefined && (
                          <span>GPS: {addr.latitude}, {addr.longitude}</span>
                        )}
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2 shrink-0">
                        {!addr.isPrimary && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleSetPrimaryAddress(addr.id)}
                            className="text-xs text-emerald-400 hover:bg-emerald-950/30 h-7 px-2"
                          >
                            Set Primary
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="text-red-400 hover:bg-red-950/30 h-7 w-7 p-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Add Address Form Toggle / Drawer */}
            {canManage && (
              <div className="pt-2 border-t border-slate-800">
                {!isAddingNewAddress ? (
                  <Button
                    onClick={() => setIsAddingNewAddress(true)}
                    variant="outline"
                    size="sm"
                    className="border-dashed border-slate-700 text-slate-300 hover:bg-slate-800 w-full flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4 text-emerald-400" /> Add Another Collection Location
                  </Button>
                ) : (
                  <form onSubmit={handleAddAddress} className="space-y-3 bg-slate-950/80 p-4 rounded-md border border-slate-800">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                      <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
                        Add New Collection Location
                      </h4>
                      <button
                        type="button"
                        onClick={() => setIsAddingNewAddress(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="newAddrLabel" className="text-xs text-slate-300">Location Label *</Label>
                        <Input
                          id="newAddrLabel"
                          required
                          placeholder="e.g. Loading Dock #2"
                          value={newAddrLabel}
                          onChange={(e) => setNewAddrLabel(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="newAddrServiceArea" className="text-xs text-slate-300">Service Area</Label>
                        <select
                          id="newAddrServiceArea"
                          value={newAddrServiceAreaId}
                          onChange={(e) => setNewAddrServiceAreaId(e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-md h-8 px-2 text-xs"
                        >
                          <option value="">No service area assigned</option>
                          {serviceAreas.map((sa) => (
                            <option key={sa.id} value={sa.id}>
                              {sa.name} ({sa.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="newAddrLine1" className="text-xs text-slate-300">Address Line 1 *</Label>
                      <Input
                        id="newAddrLine1"
                        required
                        placeholder="Street, building, gate, or premise"
                        value={newAddrLine1}
                        onChange={(e) => setNewAddrLine1(e.target.value)}
                        className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="newAddrLat" className="text-xs text-slate-300">Latitude (optional)</Label>
                        <Input
                          id="newAddrLat"
                          type="number"
                          step="any"
                          placeholder="-1.28333"
                          value={newAddrLat}
                          onChange={(e) => setNewAddrLat(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="newAddrLng" className="text-xs text-slate-300">Longitude (optional)</Label>
                        <Input
                          id="newAddrLng"
                          type="number"
                          step="any"
                          placeholder="36.81667"
                          value={newAddrLng}
                          onChange={(e) => setNewAddrLng(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-white h-8 text-xs"
                        />
                      </div>
                    </div>

                    <label className="text-xs text-slate-300 flex items-center gap-2 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={newAddrIsPrimary}
                        onChange={(e) => setNewAddrIsPrimary(e.target.checked)}
                        className="rounded border-slate-700"
                      />
                      Set as primary collection location
                    </label>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setIsAddingNewAddress(false)}
                        className="text-xs text-slate-400"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isSubmitting}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        {isSubmitting ? 'Adding...' : 'Add Address'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setManagingAddressesCustomer(null)}
                className="border-slate-700 text-slate-300"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
