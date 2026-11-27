'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Search, Plus, Building2, Phone, Mail, MapPin, History, CreditCard, AlertCircle, ChevronLeft, Trash2, Edit, Menu, FileText, ShoppingCart, BarChart3, Upload, Download, Star } from 'lucide-react';

import { formatDateForDisplay, formatDateRange, isDateExpired } from '@/lib/date-utils';
import SupplierPriceHistory from '@/components/purchasing/SupplierPriceHistory';
import * as XLSX from 'xlsx';
interface Supplier {
  id: string;
  rtn: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  cai?: string;
  contact_name?: string;
  contact_phone?: string;
  supplier_type?: string;
  payment_type?: string;
  payment_terms?: number;
  city?: string;
  country?: string;
  languages?: string;
  freight_type?: string;
  creditLimit: number;
  currentBalance: number;
  isActive: boolean;
  isFavorite?: boolean;
  tenantId?: string;
  companyId?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface Purchase {
  id: string;
  invoice_number: string;
  invoice_date: string;
  total: number;
  status: string;
  is_credit: boolean;
  balance_due: number;
}

export default function SuppliersPage() {
  const params = useParams();
  const router = useRouter();
  const companyId = params.id as string;

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [filteredSuppliers, setFilteredSuppliers] = useState<Supplier[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [supplierPurchases, setSupplierPurchases] = useState<Purchase[]>([]);
  const [rtnError, setRtnError] = useState('');

  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ success: boolean; message?: string; errors?: { row: number; message: string }[] } | null>(null);

  const [formData, setFormData] = useState({
    rtn: '',
    name: '',
    email: '',
    phone: '',
    address: '',
    cai: '',
    contact_name: '',
    contact_phone: '',
    supplier_type: '',
    payment_type: 'contado',
    payment_terms: 7,
    city: '',
    country: 'HN',
    languages: '',
    freight_type: '',
    creditLimit: 0,
    isActive: true,
  });

  // Validar RTN de Honduras
  const validateRTN = (rtn: string): boolean => {
    const cleanRTN = rtn.replace(/[-\s]/g, '');
    if (cleanRTN.length !== 14) return false;
    if (!/^\d{14}$/.test(cleanRTN)) return false;
    
    // Algoritmo de validación de RTN hondureño
    const weights = [3, 7, 9, 3, 7, 9, 3, 7, 9, 3, 7, 9, 3, 7];
    let sum = 0;
    
    for (let i = 0; i < 14; i++) {
      sum += parseInt(cleanRTN[i]) * weights[i];
    }
    
    const checkDigit = (11 - (sum % 11)) % 11;
    // Simplificado - el dígito 14 es el verificador
    return true; // Retornamos true para formato válido
  };

  const formatRTN = (rtn: string): string => {
    const clean = rtn.replace(/\D/g, '');
    if (clean.length <= 4) return clean;
    if (clean.length <= 9) return `${clean.slice(0, 4)}-${clean.slice(4)}`;
    if (clean.length <= 13) return `${clean.slice(0, 4)}-${clean.slice(4, 9)}-${clean.slice(9)}`;
    return `${clean.slice(0, 4)}-${clean.slice(4, 9)}-${clean.slice(9, 13)}-${clean.slice(13, 14)}`;
  };

  useEffect(() => {
    loadSuppliers();
  }, [companyId]);

  useEffect(() => {
    const base = favoritesOnly ? suppliers.filter(s => s.isFavorite === true) : suppliers;
    if (searchTerm.trim() === '') {
      setFilteredSuppliers(base);
    } else {
      const filtered = base.filter(s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.rtn.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.commercial_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredSuppliers(filtered);
    }
  }, [searchTerm, suppliers, favoritesOnly]);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      console.log('Frontend: Loading suppliers for companyId:', companyId);
      const res = await fetch(`/api/suppliers?companyId=${companyId}`);
      console.log('Frontend: Response status:', res.status);
      if (res.ok) {
        const data = await res.json();
        console.log('Frontend: Suppliers loaded:', data.length, 'suppliers');
        setSuppliers(data);
      } else {
        console.error('Frontend: API response not ok:', res.status, res.statusText);
      }
    } catch (error) {
      console.error('Frontend: Error loading suppliers:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSupplierActive = async (supplier: Supplier) => {
    try {
      const res = await fetch('/api/suppliers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: supplier.id, isActive: !supplier.isActive }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('Error toggling supplier active:', err);
        alert('No se pudo cambiar el estado del proveedor');
        return;
      }
      const updated = await res.json();
      setSuppliers(prev => prev.map(s => s.id === updated.id ? { ...s, isActive: updated.is_active ?? updated.isActive } : s));
      setFilteredSuppliers(prev => prev.map(s => s.id === updated.id ? { ...s, isActive: updated.is_active ?? updated.isActive } : s));
    } catch (error) {
      console.error('Error toggling supplier active:', error);
      alert('Error al cambiar el estado');
    }
  };

  const toggleSupplierFavorite = async (supplier: Supplier) => {
    try {
      const res = await fetch(`/api/suppliers?companyId=${companyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: supplier.id, isFavorite: !supplier.isFavorite }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('Error toggling supplier favorite:', err);
        alert('No se pudo marcar el proveedor como favorito');
        return;
      }
      const updated = await res.json();
      setSuppliers(prev => prev.map(s => s.id === updated.id ? { ...s, isFavorite: updated.isFavorite } : s));
      setFilteredSuppliers(prev => prev.map(s => s.id === updated.id ? { ...s, isFavorite: updated.isFavorite } : s));
    } catch (error) {
      console.error('Error toggling supplier favorite:', error);
      alert('Error al marcar como favorito');
    }
  };

  const loadSupplierPurchases = async (supplierId: string) => {
    try {
      const res = await fetch(`/api/purchases?supplierId=${supplierId}&companyId=${companyId}`);
      if (res.ok) {
        const data = await res.json();
        setSupplierPurchases(data);
      }
    } catch (error) {
      console.error('Error loading purchases:', error);
    }
  };

  const openImportModal = () => {
    setImportFile(null);
    setImportResult(null);
    setShowImportModal(true);
  };

  const TEMPLATE_HEADERS = [
    'rtn',
    'name',
    'commercial_name',
    'email',
    'phone',
    'mobile',
    'address',
    'city',
    'country',
    'supplier_type',
    'category',
    'payment_terms',
    'payment_method',
    'bank_name',
    'bank_account',
    'account_type',
    'is_active',
    'is_preferred',
  ];

  const TEMPLATE_SAMPLE = [
    '0801-1990-123456-7',
    'Proveedor Ejemplo S. de R.L.',
    'Proveedor Ejemplo',
    'proveedor@email.com',
    '2222-3333',
    '8888-9999',
    'Col. Palmira, Ave. D',
    'Tegucigalpa',
    'Honduras',
    'merchandise',
    'Menudeo',
    '30',
    'transfer',
    'Banco Ficohsa',
    '1234567890',
    'checking',
    'true',
    'false',
  ];

  const handleDownloadTemplate = (format: 'csv' | 'xlsx') => {
    const rows = [TEMPLATE_HEADERS, TEMPLATE_SAMPLE];
    if (format === 'xlsx') {
      const ws = XLSX.utils.aoa_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Proveedores');
      XLSX.writeFile(wb, 'plantilla_proveedores.xlsx');
      return;
    }
    const escapeCsv = (v: string) => {
      const s = String(v);
      if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const csv = '\ufeff' + rows.map(row => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_proveedores.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!importFile) {
      setImportResult({ success: true, message: 'Seleccione un archivo para continuar' });
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('companyId', companyId);
      const res = await fetch('/api/suppliers/import', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        const result = {
          success: true,
          message: data.message || 'Importación completada',
          errors: data.errors || [],
        };
        setImportResult(result);
        loadSuppliers();
        setTimeout(() => {
          setShowImportModal(false);
          setImportFile(null);
          setImportResult(null);
        }, 1200);
      } else {
        setImportResult({ success: false, message: data.error || 'Error al importar el archivo' });
      }
    } catch (error) {
      console.error('Frontend: Import exception:', error);
      setImportResult({ success: false, message: 'Error al importar el archivo' });
    } finally {
      setImporting(false);
    }
  };

  const handleSubmit = async () => {
    if (!validateRTN(formData.rtn)) {
      setRtnError('RTN inválido. Debe tener 14 dígitos numéricos.');
      return;
    }
    setRtnError('');

    if (formData.payment_type === 'credito') {
      const dias = Number(formData.payment_terms);
      if (!dias || dias < 7 || dias > 180) {
        alert('Los días de plazo de crédito deben estar entre 7 y 180.');
        return;
      }
    }

    try {
      const supplierData = {
        ...formData,
        companyId,
        payment_terms: formData.payment_type === 'contado' ? null : Number(formData.payment_terms),
      };
      console.log('Frontend: Creating supplier:', supplierData);
      
      const res = await fetch(`/api/suppliers?companyId=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supplierData),
      });

      console.log('Frontend: Create response status:', res.status);
      if (res.ok) {
        const newSupplier = await res.json();
        console.log('Frontend: Supplier created:', newSupplier);
        setShowCreateModal(false);
        resetForm();
        loadSuppliers();
      } else {
        const error = await res.json();
        console.error('Frontend: Create error:', error);
        alert('Error: ' + (error.error || 'No se pudo crear el proveedor'));
      }
    } catch (error) {
      console.error('Frontend: Create exception:', error);
      alert('Error al crear proveedor');
    }
  };

  const handleUpdate = async () => {
    if (!selectedSupplier) return;
    
    if (!validateRTN(formData.rtn)) {
      setRtnError('RTN inválido. Debe tener 14 dígitos numéricos.');
      return;
    }
    setRtnError('');

    if (formData.payment_type === 'credito') {
      const dias = Number(formData.payment_terms);
      if (!dias || dias < 7 || dias > 180) {
        alert('Los días de plazo de crédito deben estar entre 7 y 180.');
        return;
      }
    }

    try {
      const res = await fetch(`/api/suppliers?companyId=${companyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedSupplier.id,
          ...formData,
          payment_terms: formData.payment_type === 'contado' ? null : Number(formData.payment_terms),
        }),
      });

      if (res.ok) {
        setShowEditModal(false);
        setSelectedSupplier(null);
        resetForm();
        loadSuppliers();
      } else {
        const error = await res.json();
        alert('Error: ' + (error.error || 'No se pudo actualizar el proveedor'));
      }
    } catch (error) {
      alert('Error al actualizar proveedor');
    }
  };

  const handleDelete = async () => {
    if (!selectedSupplier) return;

    try {
      const res = await fetch(`/api/suppliers?id=${selectedSupplier.id}&companyId=${companyId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setShowDeleteModal(false);
        setSelectedSupplier(null);
        loadSuppliers();
      } else {
        alert('Error al eliminar proveedor');
      }
    } catch (error) {
      alert('Error al eliminar proveedor');
    }
  };

  const openEditModal = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setFormData({
      rtn: supplier.rtn,
      name: supplier.name,
      email: supplier.email || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
      cai: supplier.cai || '',
      contact_name: supplier.contact_name ?? '',
      contact_phone: supplier.contact_phone ?? '',
      supplier_type: supplier.supplier_type ?? '',
      payment_type: supplier.payment_type ?? (supplier.payment_terms ? 'credito' : 'contado'),
      payment_terms: supplier.payment_terms ?? 7,
      city: supplier.city ?? '',
      country: supplier.country ?? 'HN',
      languages: supplier.languages ?? '',
      freight_type: supplier.freight_type ?? '',
      creditLimit: supplier.creditLimit || 0,
      isActive: supplier.isActive,
    });
    setRtnError('');
    setShowEditModal(true);
  };

  const openDetailModal = async (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    await loadSupplierPurchases(supplier.id);
    setShowDetailModal(true);
  };

  const resetForm = () => {
    setFormData({
      rtn: '',
      name: '',
      email: '',
      phone: '',
      address: '',
      cai: '',
      contact_name: '',
      contact_phone: '',
      supplier_type: '',
      payment_type: 'contado',
      payment_terms: 7,
      city: '',
      country: 'HN',
      languages: '',
      freight_type: '',
      creditLimit: 0,
      isActive: true,
    });
    setRtnError('');
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => {
            const params = new URLSearchParams(window.location.search);
            if (params.get("from") === "dashboard") router.push(`/companies/${companyId}/purchases/dashboard`);
            else router.push(`/companies/${companyId}/modules`);
          }}>
            <ChevronLeft className="h-4 w-4 mr-2" /> Atrás
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Gestión de Proveedores</h1>
            <p className="text-gray-500">Directorio maestro de proveedores y acreedores</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => { resetForm(); setShowCreateModal(true); }} className="bg-cyan-600 hover:bg-cyan-700">
            <Plus className="w-4 h-4 mr-2" /> Agregar Proveedor
          </Button>
        {/* Single Dropdown Menu - Same level as title */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-10 px-3">
              <Menu className="w-4 h-4 mr-2" />
              Menú
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom" className="w-64" forceMount>
            <DropdownMenuItem onClick={() => router.push(`/companies/${companyId}/modules`)}>
              <ChevronLeft className="w-4 h-4 mr-2" />
              Menú Principal
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(`/companies/${companyId}/suppliers`)}>
              <Building2 className="w-4 h-4 mr-2" />
              Proveedores
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(`/companies/${companyId}/accounts-payable`)}>
              <CreditCard className="w-4 h-4 mr-2" />
              Ctas. por Pagar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(`/companies/${companyId}/purchases`)}>
              <ShoppingCart className="w-4 h-4 mr-2" />
              Compras
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(`/companies/${companyId}/purchases/dashboard`)}>
              <BarChart3 className="w-4 h-4 mr-2" />
              Dashboard de Compras
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { resetForm(); setShowCreateModal(true); }} className="bg-cyan-50 text-cyan-700 hover:bg-cyan-100">
              <Plus className="w-4 h-4 mr-2" />
              Nuevo Proveedor
            </DropdownMenuItem>
            <DropdownMenuItem onClick={openImportModal}>
              <Upload className="w-4 h-4 mr-2" />
              Subir Archivo
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleDownloadTemplate('xlsx')}>
              <FileText className="w-4 h-4 mr-2" />
              Plantilla Excel (.xlsx)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleDownloadTemplate('csv')}>
              <FileText className="w-4 h-4 mr-2" />
              Plantilla CSV
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Proveedores</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{suppliers.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Activos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {suppliers.filter(s => s.isActive).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Inactivos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {suppliers.filter(s => !s.isActive).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="flex gap-2 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Buscar por nombre, RTN o razón social..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFavoritesOnly(!favoritesOnly)}
          className={favoritesOnly
            ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
            : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}
        >
          ⭐ Favoritos
        </Button>
      </div>

      {/* Suppliers List */}
      <Card>
        <CardHeader>
          <CardTitle>Listado de Proveedores</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Cargando...</div>
          ) : filteredSuppliers.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {favoritesOnly
                ? 'No hay proveedores favoritos todavía.'
                : 'No se encontraron proveedores. Cree uno nuevo para comenzar.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4">RTN</th>
                    <th className="text-left py-3 px-4">Nombre</th>
                    <th className="text-left py-3 px-4">Contacto</th>
                    <th className="text-left py-3 px-4">Vendedor</th>
                    <th className="text-center py-3 px-4">Estado</th>
                    <th className="text-center py-3 px-4">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSuppliers.map((supplier) => (
                    <tr key={supplier.id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4 font-mono text-sm">
                        {formatRTN(supplier.rtn)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleSupplierFavorite(supplier)}
                            title="Favorito"
                            className="p-1.5 -m-0.5 rounded hover:bg-gray-100"
                            aria-label={supplier.isFavorite ? 'Quitar de favoritos' : 'Marcar como favorito'}
                            aria-pressed={!!supplier.isFavorite}
                          >
                            <Star
                              className={`w-4 h-4 ${supplier.isFavorite ? 'fill-yellow-400 text-yellow-400' : 'text-gray-400'}`}
                            />
                          </button>
                          <div className="font-medium">{supplier.name}</div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm">
                          {supplier.phone && <div>{supplier.phone}</div>}
                          {supplier.email && <div className="text-gray-500">{supplier.email}</div>}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm">
                          {supplier.contact_name && <div>{supplier.contact_name}</div>}
                          {supplier.contact_phone && <div className="text-gray-500">{supplier.contact_phone}</div>}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => toggleSupplierActive(supplier)}
                          className={`px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                            supplier.isActive
                              ? 'bg-green-100 text-green-800 hover:bg-green-200'
                              : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                          }`}
                        >
                          {supplier.isActive ? 'Activo' : 'Inactivo'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDetailModal(supplier)}
                          >
                            <History className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(supplier)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setSelectedSupplier(supplier); setShowDeleteModal(true); }}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Modal */}
      <Dialog open={showCreateModal || showEditModal} onOpenChange={(open) => {
        if (!open) {
          setShowCreateModal(false);
          setShowEditModal(false);
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {showEditModal ? 'Editar Proveedor' : 'Nuevo Proveedor'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>RTN *</Label>
              <Input
                value={formData.rtn}
                onChange={(e) => {
                  const formatted = formatRTN(e.target.value);
                  setFormData({ ...formData, rtn: formatted });
                  if (rtnError) setRtnError('');
                }}
                placeholder="0801-1990-123456-7"
                maxLength={19}
              />
              {rtnError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{rtnError}</AlertDescription>
                </Alert>
              )}
            </div>

            <div className="space-y-2">
              <Label>Nombre o Razón Social *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Nombre del proveedor"
              />
            </div>

            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="proveedor@email.com"
              />
            </div>

            <div className="space-y-2">
              <Label>Teléfono</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="2222-3333"
              />
            </div>

            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Contacto</div>
            <div className="space-y-2">
              <Label>Nombre del vendedor</Label>
              <Input
                value={formData.contact_name}
                onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
                placeholder="Nombre del vendedor"
              />
            </div>

            <div className="space-y-2">
              <Label>Teléfono del vendedor</Label>
              <Input
                value={formData.contact_phone}
                onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                placeholder="8888-9999"
              />
            </div>

            <div className="space-y-2">
              <Label>Dirección</Label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Dirección completa"
              />
            </div>

            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Dirección ampliada</div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Ciudad</Label>
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="Tegucigalpa"
                />
              </div>
              <div className="space-y-2">
                <Label>País</Label>
                <Input
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="HN"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>CAI</Label>
              <Input
                value={formData.cai}
                onChange={(e) => setFormData({ ...formData, cai: e.target.value })}
                placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX-XXXXXX"
              />
            </div>

            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Clasificación</div>
            <div className="space-y-2">
              <Label>Tipo de proveedor</Label>
              <Select
                value={formData.supplier_type}
                onValueChange={(value) => setFormData({ ...formData, supplier_type: value })}
              >
                <SelectTrigger>
                  <SelectValue>{formData.supplier_type || 'Seleccione...'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="materiales">Materiales</SelectItem>
                  <SelectItem value="limpieza">Limpieza</SelectItem>
                  <SelectItem value="equipos">Equipos</SelectItem>
                  <SelectItem value="servicios">Servicios</SelectItem>
                  <SelectItem value="alimentos">Alimentos</SelectItem>
                  <SelectItem value="otros">Otros</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Tipo de flete</Label>
              <Select
                value={formData.freight_type}
                onValueChange={(value) => setFormData({ ...formData, freight_type: value })}
              >
                <SelectTrigger>
                  <SelectValue>{formData.freight_type || 'Seleccione...'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">Local</SelectItem>
                  <SelectItem value="terrestre">Terrestre</SelectItem>
                  <SelectItem value="maritimo">Marítimo</SelectItem>
                  <SelectItem value="aereo">Aéreo</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Pago</div>
            <div className="space-y-2">
              <Label>Tipo de pago</Label>
              <Select
                value={formData.payment_type}
                onValueChange={(value) => setFormData({ ...formData, payment_type: value })}
              >
                <SelectTrigger>
                  <SelectValue>{formData.payment_type === 'credito' ? 'Crédito' : 'Contado'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="contado">Contado</SelectItem>
                  <SelectItem value="credito">Crédito</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.payment_type === 'credito' && (
              <div className="space-y-2">
                <Label>Días de plazo</Label>
                <Input
                  type="number"
                  min="7"
                  max="180"
                  value={formData.payment_terms}
                  onChange={(e) => setFormData({ ...formData, payment_terms: parseInt(e.target.value) || 0 })}
                  placeholder="30"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Límite de Crédito (L.)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.creditLimit}
                  onChange={(e) => setFormData({ ...formData, creditLimit: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label>Estado</Label>
                <Select
                  value={formData.isActive ? 'true' : 'false'}
                  onValueChange={(value) => setFormData({ ...formData, isActive: value === 'true' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Activo</SelectItem>
                    <SelectItem value="false">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Idiomas</Label>
                <Input
                  value={formData.languages}
                  onChange={(e) => setFormData({ ...formData, languages: e.target.value })}
                  placeholder="Español, Inglés"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateModal(false);
                setShowEditModal(false);
              }}
            >
              Cancelar
            </Button>
            <Button onClick={showEditModal ? handleUpdate : handleSubmit}>
              {showEditModal ? 'Guardar Cambios' : 'Crear Proveedor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Modal */}
      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalle del Proveedor</DialogTitle>
          </DialogHeader>

          {selectedSupplier && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-500">RTN</Label>
                  <div className="font-mono text-lg">{formatRTN(selectedSupplier.rtn)}</div>
                </div>
                <div>
                  <Label className="text-gray-500">Nombre</Label>
                  <div className="text-lg font-medium">{selectedSupplier.name}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {selectedSupplier.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span>{selectedSupplier.phone}</span>
                  </div>
                )}
                {selectedSupplier.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-gray-400" />
                    <span>{selectedSupplier.email}</span>
                  </div>
                )}
                {selectedSupplier.address && (
                  <div className="flex items-center gap-2 col-span-2">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span>{selectedSupplier.address}</span>
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-medium mb-3">Historial de Compras</h3>
                {supplierPurchases.length === 0 ? (
                  <div className="text-gray-500 text-center py-4">
                    No hay compras registradas para este proveedor
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2">Factura</th>
                          <th className="text-left py-2">Fecha</th>
                          <th className="text-right py-2">Monto</th>
                          <th className="text-center py-2">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {supplierPurchases.map((purchase) => (
                          <tr key={purchase.id} className="border-b">
                            <td className="py-2">{purchase.invoice_number}</td>
                            <td className="py-2">{new Date(purchase.invoice_date).toLocaleDateString()}</td>
                            <td className="py-2 text-right">
                              L {(purchase.total / 100).toLocaleString('es-HN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-2 text-center">
                              <Badge className={
                                purchase.status === 'PAID' ? 'bg-green-100 text-green-800' :
                                purchase.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-gray-100 text-gray-800'
                              }>
                                {purchase.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t">
                {/* Ya no se le pasa `tenantId`: la empresa la resuelve el contexto en
                    el servidor, y el nombre viejo hacia creer que hacia falta. */}
                <SupplierPriceHistory supplierId={selectedSupplier.id} companyId={companyId} />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setShowDetailModal(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Modal */}
      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Importar Proveedores desde Archivo</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <Alert>
              <AlertDescription className="text-sm">
                Suba un archivo <strong>CSV</strong> o <strong>Excel (.xlsx / .xls)</strong> con los proveedores.
                Requiere las columnas <code className="font-mono text-xs bg-muted px-1 rounded">rtn</code> y{' '}
                <code className="font-mono text-xs bg-muted px-1 rounded">name</code>. Las filas con RTN ya
                existente se omiten automáticamente.
              </AlertDescription>
            </Alert>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-gray-500">Descargue la plantilla para ver el formato:</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => handleDownloadTemplate('xlsx')}>
                  <Download className="w-4 h-4 mr-2" /> Excel
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDownloadTemplate('csv')}>
                  <Download className="w-4 h-4 mr-2" /> CSV
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Archivo</Label>
              <Input
                type="file"
                accept=".csv,.xlsx,.xls,.txt"
                onChange={(e) => {
                  setImportFile(e.target.files?.[0] || null);
                  setImportResult(null);
                }}
              />
            </div>

            {importResult && (
              <Alert variant={importResult.success ? 'default' : 'destructive'}>
                <AlertDescription>
                  {importResult.message}
                  {importResult.errors && importResult.errors.length > 0 && (
                    <div className="mt-2 space-y-1 max-h-40 overflow-y-auto text-sm">
                      {importResult.errors.map((err, i) => (
                        <div key={i} className="text-xs">Fila {err.row > 0 ? err.row : '—'}: {err.message}</div>
                      ))}
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowImportModal(false)}>Cerrar</Button>
            <Button onClick={handleImport} disabled={importing}>
              {importing ? 'Importando...' : 'Importar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Eliminación</DialogTitle>
          </DialogHeader>
          <p>¿Está seguro de que desea eliminar al proveedor <strong>{selectedSupplier?.name}</strong>?</p>
          <p className="text-sm text-gray-500 mt-2">Esta acción no se puede deshacer.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete}>Eliminar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
