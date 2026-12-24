'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { 
  FileText, 
  Download, 
  Mail, 
  MessageCircle,
  Search, 
  Filter,
  Trash2,
  Plus,
  MoreVertical,
  Pencil,
  CheckCircle,
  Clock,
  XCircle,
  ClipboardCheck,
  Eye,
  History,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RowActionsMenu } from '@/components/ui/row-actions-menu';
import CotizacionPDF, { type CotizacionPdfData } from '@/lib/pdf-template.client';
import type { CotizacionTemplateSettings } from '@/lib/cotizacion-template';
import { useI18n } from '@/components/providers/i18n-provider';
import { buildWhatsAppWebUrl } from '@/lib/whatsapp-link';
import { ErpPageHero } from '@/components/dashboard/erp-page-chrome';
import { DataViewToggle } from '@/components/dashboard/data-view-toggle';
import { MobilePdfFallback, useIsMobileViewport } from '@/components/pdf/mobile-pdf-fallback';
import { useDataViewMode } from '@/hooks/use-data-view-mode';

function parseLitografiaMetaFromObservaciones(
  raw: unknown,
): { costoProduccion: number; precioVenta: number } | null {
  if (typeof raw !== 'string') return null;
  const idx = raw.indexOf('LITOGRAFIA_META:');
  if (idx < 0) return null;
  const json = raw.slice(idx + 'LITOGRAFIA_META:'.length).trim();
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const rec = parsed as Record<string, unknown>;
    const version = Number(rec.version);
    if (![1, 2].includes(version)) return null;
    const costoProduccion =
      typeof rec.costoProduccion === 'number' ? rec.costoProduccion : Number(rec.costoProduccion);
    const precioVenta =
      typeof rec.precioVenta === 'number' ? rec.precioVenta : Number(rec.precioVenta);
    if (!Number.isFinite(costoProduccion) || !Number.isFinite(precioVenta)) return null;
    return { costoProduccion, precioVenta };
  } catch {
    return null;
  }
}

function computeGananciaFromItems(itemsRaw: unknown): { ganancia: number | null; margenPct: number | null } {
  const items = Array.isArray(itemsRaw) ? (itemsRaw as Array<Record<string, unknown>>) : [];
  if (!items.length) return { ganancia: null, margenPct: null };

  let venta = 0;
  let costo = 0;

  for (const it of items) {
    const meta = parseLitografiaMetaFromObservaciones(it.observaciones);
    if (meta) {
      venta += meta.precioVenta;
      costo += meta.costoProduccion;
      continue;
    }

    const subtotal = typeof it.subtotal === 'number' ? it.subtotal : Number(it.subtotal);
    venta += Number.isFinite(subtotal) ? subtotal : 0;

    const qty = typeof it.cantidad === 'number' ? it.cantidad : Number(it.cantidad);
    const q = Number.isFinite(qty) ? qty : 0;

    const cm = typeof it.costoMaterial === 'number' ? it.costoMaterial : Number(it.costoMaterial);
    const ci = typeof it.costoImpresion === 'number' ? it.costoImpresion : Number(it.costoImpresion);
    const ca = typeof it.costoAcabados === 'number' ? it.costoAcabados : Number(it.costoAcabados);
    const cins = typeof it.costoInstalacion === 'number' ? it.costoInstalacion : Number(it.costoInstalacion);

    costo += (Number.isFinite(cm) ? cm : 0) * q;
    costo += (Number.isFinite(ci) ? ci : 0) * q;
    costo += Number.isFinite(ca) ? ca : 0;
    costo += Number.isFinite(cins) ? cins : 0;
  }

  if (venta <= 0) return { ganancia: null, margenPct: null };
  const ganancia = venta - costo;
  const margenPct = (ganancia / venta) * 100;
  return { ganancia, margenPct };
}

function PdfPreviewLoading() {
  const { t } = useI18n();
  return <div className="flex h-96 items-center justify-center">{t('quotes.preview.loading')}</div>;
}

const PDFViewer = dynamic(
  () => import('@react-pdf/renderer').then((mod) => mod.PDFViewer),
  { ssr: false, loading: () => <PdfPreviewLoading /> }
);

const CotizadorModalClient = dynamic(
  () => import('@/components/cotizador/cotizador-client').then((mod) => mod.CotizadorClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-96 items-center justify-center text-sm text-muted-foreground">Cargando cotizador…</div>
    ),
  }
);

interface Cotizacion {
  id: string;
  numero: string;
  createdAt: string;
  estado: string;
  subtotal: number;
  iva: number;
  total: number;
  validezDias: number;
  postApprovalEditCount?: number;
  ventaRealizadaAt?: string | null;
  ganancia?: number | null;
  margenPct?: number | null;
  emailSentCount: number;
  whatsappSentCount: number;
  lastEmailSentAt?: string | null;
  lastWhatsappSentAt?: string | null;
  orden?: { id: string } | null;
  cliente: {
    nombre: string;
    email: string;
    telefono?: string | null;
  };
  items: {
    id: string;
    materialId?: string;
    descripcion?: string;
    cantidad?: number;
    unidad?: string;
    material?: {
      nombre: string;
    } | null;
  }[];
}

type CotizacionRopDetail = Cotizacion & {
  cliente: Cotizacion['cliente'] & {
    ciudad?: string | null;
    departamento?: string | null;
    direccion?: string | null;
  };
};

type AuditEvent = {
  id: string;
  action:
    | 'CREATED'
    | 'UPDATED'
    | 'APPROVED'
    | 'SENT'
    | 'SALE_REALIZED_SET'
    | 'SALE_REALIZED_UNSET';
  effect: 'NONE' | 'DEBIT' | 'CREDIT';
  note: string | null;
  autoSummary?: string[];
  before?: unknown;
  after?: unknown;
  createdAt: string;
  performedBy: { id: string; name: string | null; email: string } | null;
  requestedBy: { id: string; name: string | null; email: string } | null;
};

export default function CotizacionesPage() {
  const { t, language } = useI18n();
  const locale = language === 'en' ? 'en-US' : 'es-MX';
  const isMobileViewport = useIsMobileViewport();
  const { mode: dataViewMode, setMode: setDataViewMode } = useDataViewMode('cotizaciones.history', 'list');

  // La facturación electrónica aún no está habilitada: se muestran opciones, pero quedan deshabilitadas.
  const electronicBillingEnabled = false;

  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [filtroSede, setFiltroSede] = useState<string>('');
  const [sedes, setSedes] = useState<{ id: string; nombre: string; codigo?: string }[]>([]);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState<string | null>(null);
  const [aprobando, setAprobando] = useState<string | null>(null);
  const [facturando, setFacturando] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<25 | 50 | 100 | 'all'>(25);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const pageCount = useMemo(() => {
    if (pageSize === 'all') return 1;
    return totalPages;
  }, [pageSize, totalPages]);

  // Estado para el preview
  const [previewOpen, setPreviewOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceTarget, setTraceTarget] = useState<{ id: string; numero: string } | null>(null);
  const [previewNumero, setPreviewNumero] = useState<string | null>(null);
  const [previewCotizacion, setPreviewCotizacion] = useState<
    (CotizacionPdfData & { id: string; estado?: string }) | null
  >(null);
  const [previewTemplate, setPreviewTemplate] = useState<CotizacionTemplateSettings | null>(null);
  const [previewTraceExpanded, setPreviewTraceExpanded] = useState(false);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  const [diffOpen, setDiffOpen] = useState(false);
  const [diffEvent, setDiffEvent] = useState<AuditEvent | null>(null);

  const [ventaRealizadaBusy, setVentaRealizadaBusy] = useState(false);
  const [ropDialogOpen, setRopDialogOpen] = useState(false);
  const [ropLoading, setRopLoading] = useState(false);
  const [ropCotizacion, setRopCotizacion] = useState<CotizacionRopDetail | null>(null);

  // Cotizador embebido en modal: se cotiza sin salir del historial.
  const [cotizadorOpen, setCotizadorOpen] = useState(false);
  const [cotizadorEditId, setCotizadorEditId] = useState<string | null>(null);

  useEffect(() => {
    cargarCotizaciones({ page: 1 });
    cargarSedes();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cargarSedes = async () => {
    try {
      const res = await fetch('/api/sedes');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setSedes(data.data);
        }
      }
    } catch (error) {
      console.error('Error cargando sedes:', error);
    }
  };

  const cargarCotizaciones = async (opts?: { page?: number; pageSize?: 25 | 50 | 100 | 'all' }) => {
    try {
      setLoading(true);
      const effectivePageSize = opts?.pageSize ?? pageSize;
      const params = new URLSearchParams();
      if (busqueda) params.append('search', busqueda);
      if (filtroEstado) params.append('estado', filtroEstado);
      if (filtroSede) params.append('sedeId', filtroSede);
      if (from) params.append('from', from);
      if (to) params.append('to', to);

      const pageToLoad = effectivePageSize === 'all' ? 1 : (opts?.page ?? page);
      if (effectivePageSize !== 'all') {
        params.append('page', String(pageToLoad));
        params.append('pageSize', String(effectivePageSize));
      } else {
        params.append('pageSize', 'all');
      }

      const res = await fetch(`/api/cotizaciones?${params.toString()}`);
      const contentType = res.headers.get('content-type') ?? '';
      const rawText = await res.text().catch(() => '');
      const response: unknown = (() => {
        if (!rawText) return {};
        try {
          return JSON.parse(rawText) as unknown;
        } catch {
          return {};
        }
      })();
      
      // El API retorna { success, data, meta }
      const parsedResponse = response && typeof response === 'object'
        ? (response as Record<string, unknown>)
        : null;
      const parsedData = parsedResponse?.data;
      const parsedMeta = parsedResponse?.meta as
        | { page?: number; pageSize?: number | 'all'; total?: number; totalPages?: number }
        | undefined;

      if (res.ok && parsedResponse?.success === true && Array.isArray(parsedData)) {
        const nextCotizaciones = parsedData as Cotizacion[];
        setCotizaciones(nextCotizaciones);
        const nextTotalPages =
          typeof parsedMeta?.totalPages === 'number' && parsedMeta.totalPages > 0 ? parsedMeta.totalPages : 1;
        const nextTotal =
          typeof parsedMeta?.total === 'number' && parsedMeta.total >= 0
            ? parsedMeta.total
            : nextCotizaciones.length;

        setTotalPages(effectivePageSize === 'all' ? 1 : nextTotalPages);
        setTotal(nextTotal);
        setPage(effectivePageSize === 'all' ? 1 : pageToLoad);
      } else {
        const apiError = typeof parsedResponse?.error === 'string' ? parsedResponse.error : null;
        console.error('La respuesta no tiene el formato esperado:', {
          status: res.status,
          ok: res.ok,
          contentType,
          rawStart: rawText ? rawText.slice(0, 220) : null,
          error: apiError,
          response,
        });
        setCotizaciones([]);
        setTotalPages(1);
        setTotal(0);
      }
    } catch (error) {
      console.error('Error:', error);
      setCotizaciones([]);
      setTotalPages(1);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = () => {
    const params = new URLSearchParams();
    if (busqueda) params.append('search', busqueda);
    if (filtroEstado) params.append('estado', filtroEstado);
    if (filtroSede) params.append('sedeId', filtroSede);
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    const url = params.toString() ? `/api/cotizaciones/export?${params}` : '/api/cotizaciones/export';
    window.location.href = url;
  };

  const openCotizador = (cotizacionId?: string | null) => {
    setCotizadorEditId(cotizacionId ?? null);
    setCotizadorOpen(true);
  };

  const closeCotizador = () => {
    setCotizadorOpen(false);
    setCotizadorEditId(null);
  };

  const handleCotizadorSaved = () => {
    void cargarCotizaciones({ page });
  };

  const descargarPDF = async (id: string, numero: string) => {
    try {
      const res = await fetch(`/api/cotizaciones/${id}/pdf?download=1`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${t('quotes.pdf.filenamePrefix')}-${numero}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error descargando PDF:', error);
      alert(t('quotes.errors.downloadPdf'));
    }
  };

  const enviarPorEmail = async (cotizacion: Cotizacion) => {
    const confirmar = window.confirm(
      t('quotes.confirm.sendEmail', { numero: cotizacion.numero, email: cotizacion.cliente.email })
    );
    
    if (!confirmar) return;

    setEnviando(cotizacion.id);
    try {
      const res = await fetch(`/api/cotizaciones/${cotizacion.id}/enviar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinatarios: [cotizacion.cliente.email],
          copiarContabilidad: cotizacion.estado === 'APROBADA',
        }),
      });

      if (res.ok) {
        alert(t('quotes.success.emailSent'));
        cargarCotizaciones();
      } else {
        const error = await res.json();
        alert(t('common.errorWithDetails', { details: error.error }));
      }
    } catch (error) {
      console.error('Error:', error);
      alert(t('quotes.errors.sendEmail'));
    } finally {
      setEnviando(null);
    }
  };

  const compartirPorWhatsApp = async (cotizacion: Cotizacion) => {
    setCompartiendo(cotizacion.id);
    try {
      const res = await fetch(`/api/cotizaciones/${cotizacion.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttlSeconds: 60 * 60 * 24 * 14 }),
      });

      const json = await res.json().catch(() => ({ success: false }));
      if (!res.ok || !json?.success) {
        alert(
          t('quotes.errors.whatsappLink', {
            details: json?.error ?? t('common.error'),
          })
        );
        return;
      }

      const url: string = json.data.url;
      const mensaje = buildWhatsAppMessage(cotizacion, url);

      const whatsappUrl = buildWhatsAppWebUrl({
        phone: cotizacion.cliente?.telefono,
        message: mensaje,
      });
      window.open(whatsappUrl, '_blank');
      cargarCotizaciones();
    } catch (error) {
      console.error('Error:', error);
      alert(t('quotes.errors.whatsappPrepare'));
    } finally {
      setCompartiendo(null);
    }
  };

  const eliminarCotizacion = async (id: string, numero: string) => {
    const confirmar = window.confirm(
      t('quotes.confirm.delete', { numero })
    );
    
    if (!confirmar) return;

    try {
      const res = await fetch(`/api/cotizaciones/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        alert(t('quotes.success.deleted'));
        cargarCotizaciones();
      } else {
        const error = await res.json();
        alert(t('common.errorWithDetails', { details: error.error }));
      }
    } catch (error) {
      console.error('Error:', error);
      alert(t('quotes.errors.delete'));
    }
  };

  const cargarAuditoria = async (cotizacionId: string) => {
    try {
      const auditRes = await fetch(`/api/cotizaciones/${cotizacionId}/audit`, { cache: 'no-store' });
      if (!auditRes.ok) {
        setAuditEvents([]);
        return;
      }

      const auditJson = await auditRes.json().catch(() => null);
      const events = auditJson?.success ? auditJson?.data?.events : null;
      setAuditEvents(Array.isArray(events) ? (events as AuditEvent[]) : []);
    } catch {
      setAuditEvents([]);
    }
  };

  const abrirTrazabilidad = async (cotizacion: Cotizacion) => {
    try {
      setTraceTarget({ id: cotizacion.id, numero: cotizacion.numero });
      setAuditEvents([]);
      setTraceOpen(true);
      await cargarAuditoria(cotizacion.id);
    } catch {
      setAuditEvents([]);
      setTraceOpen(true);
    }
  };

  const closePreview = () => {
    setPreviewOpen(false);
    setPreviewNumero(null);
    setPreviewCotizacion(null);
    setPreviewTemplate(null);
    setPreviewTraceExpanded(false);
    setAuditEvents([]);
    setTraceOpen(false);
  };

  const abrirPreview = async (cotizacion: Cotizacion) => {
    try {
      setPreviewNumero(cotizacion.numero);
      setPreviewOpen(true);
      setPreviewTemplate(null);
      setPreviewCotizacion(null);
      setPreviewTraceExpanded(false);
      setAuditEvents([]);

      const res = await fetch(`/api/cotizaciones/${cotizacion.id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(t('quotes.errors.loadQuote'));
      const data = await res.json();
      if (!data?.success || !data?.data) throw new Error(data?.error ?? t('quotes.errors.loadQuote'));
      setPreviewCotizacion(data.data as CotizacionPdfData & { id: string; estado?: string });

      await cargarAuditoria(cotizacion.id);

      const templateRes = await fetch('/api/cotizacion-template', { cache: 'no-store' });
      if (templateRes.ok) {
        const templateData = await templateRes.json();
        const settings = templateData?.success && templateData?.data?.settings
          ? (templateData.data.settings as CotizacionTemplateSettings)
          : null;
        setPreviewTemplate(settings);
      } else {
        setPreviewTemplate(null);
      }
    } catch (error) {
      console.error('Error al cargar datos para preview:', error);
      alert(t('quotes.errors.loadPreview'));
      setPreviewCotizacion(null);
      setPreviewTemplate(null);
      setPreviewNumero(null);
      setPreviewOpen(false);
      setAuditEvents([]);
    }
  };

  const setVentaRealizada = async (nextValue: boolean) => {
    if (!previewCotizacion?.id) return;
    setVentaRealizadaBusy(true);
    try {
      const res = await fetch(`/api/cotizaciones/${previewCotizacion.id}/venta-realizada`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: nextValue }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        alert(t('common.errorWithDetails', { details: json?.error ?? 'No se pudo actualizar' }));
        return;
      }

      const ventaRealizadaAt = (json?.data as { ventaRealizadaAt?: string | null } | null)?.ventaRealizadaAt ?? null;
      setPreviewCotizacion((prev) => (prev ? ({ ...prev, ventaRealizadaAt } as typeof prev) : prev));
      await cargarAuditoria(previewCotizacion.id);
      cargarCotizaciones();
    } catch (error) {
      console.error('Error:', error);
      alert('Error al actualizar venta realizada');
    } finally {
      setVentaRealizadaBusy(false);
    }
  };

  const crearOrden = async (cotizacionId: string, numero: string) => {
    const confirmar = window.confirm(t('quotes.confirm.createOrder', { numero }));
    
    if (!confirmar) return;

    try {
      const res = await fetch('/api/ordenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cotizacionId }),
      });

      const response = await res.json();

      if (response.success) {
        alert(t('quotes.success.orderCreated', { numero: response.data.numero }));
        cargarCotizaciones(); // Recargar para actualizar estados
        // Opcional: redirigir a la página de órdenes
        // window.location.href = '/dashboard/ordenes';
      } else {
        alert(t('common.errorWithDetails', { details: response.error }));
      }
    } catch (error) {
      console.error('Error:', error);
      alert(t('quotes.errors.createOrder'));
    }
  };

  const aprobarCotizacion = async (cotizacionId: string, numero: string) => {
    const confirmar = window.confirm(t('quotes.confirm.approve', { numero }));
    if (!confirmar) return;

    setAprobando(cotizacionId);
    try {
      const res = await fetch(`/api/cotizaciones/${cotizacionId}/aprobar`, { method: 'POST' });
      const json = await res.json().catch(() => ({ success: false }));
      if (!res.ok || !json?.success) {
        alert(t('common.errorWithDetails', { details: json?.error ?? t('quotes.errors.approveFallback') }));
        return;
      }
      const facturaNumero = json?.data?.facturaNumero as string | undefined;
      const ordenNumero = json?.data?.ordenTrabajoNumero as string | null | undefined;
      if (facturaNumero || ordenNumero) {
        const partes = [
          facturaNumero ? `Factura ${facturaNumero}` : null,
          ordenNumero ? `Orden ${ordenNumero}` : null,
        ].filter(Boolean);
        if (partes.length) {
          alert(`Cotización aprobada. ${partes.join(' | ')}`);
        }
      }
      cargarCotizaciones();
    } catch (error) {
      console.error('Error:', error);
      alert(t('quotes.errors.approve'));
    } finally {
      setAprobando(null);
    }
  };

  const facturarCotizacion = async (cotizacionId: string, numero: string) => {
    if (!electronicBillingEnabled) {
      alert(t('quoteBuilder.preview.billingDisabled'));
      return;
    }
    const confirmar = window.confirm(t('quotes.confirm.createInvoice', { numero }));
    if (!confirmar) return;

    setFacturando(cotizacionId);
    try {
      const res = await fetch(`/api/cotizaciones/${cotizacionId}/facturar`, { method: 'POST' });
      const json = await res.json().catch(() => ({ ok: false }));
      if (!res.ok || !json?.ok || !json?.data) {
        alert(t('common.errorWithDetails', { details: json?.error ?? t('quotes.errors.createInvoiceFallback') }));
        return;
      }

      const inv = json.data as { id: string; numero: string; alreadyExisted?: boolean };
      const msg = inv.alreadyExisted
        ? t('quotes.invoice.alreadyExists', { numero: inv.numero })
        : t('quotes.invoice.created', { numero: inv.numero });

      const go = window.confirm(`${msg}.\n\n${t('quotes.invoice.goToHistory')}`);
      if (go) {
        window.location.href = '/dashboard/pos';
        return;
      }

      // Mantener lista actualizada (por si luego se quiere reflejar estado)
      cargarCotizaciones();
    } catch (error) {
      console.error('Error:', error);
      alert(t('quotes.errors.createInvoice'));
    } finally {
      setFacturando(null);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'MXN',
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const previewGanancia = useMemo(() => {
    const items = (previewCotizacion as unknown as { items?: unknown } | null)?.items;
    return computeGananciaFromItems(items);
  }, [previewCotizacion]);

  // Fila del listado asociada al preview: la vista previa solo trae los datos del PDF,
  // así que las acciones (WhatsApp, email, editar…) reutilizan el registro del listado.
  const previewRow = useMemo(
    () => cotizaciones.find((cot) => cot.id === previewCotizacion?.id) ?? null,
    [cotizaciones, previewCotizacion],
  );

  const buildWhatsAppMessage = (cotizacion: Cotizacion, pdfUrl: string) => {
    const createdAt = new Date(cotizacion.createdAt);
    const validUntil = new Date(
      createdAt.getTime() + cotizacion.validezDias * 24 * 60 * 60 * 1000
    );

    const resumenItems = (cotizacion.items || [])
      .slice(0, 4)
      .map((it) => {
        const name = it.descripcion?.trim() || it.material?.nombre?.trim() || t('quotes.whatsapp.itemFallback');
        const qty = typeof it.cantidad === 'number' && !Number.isNaN(it.cantidad) ? it.cantidad : null;
        const unit = it.unidad?.trim();
        const qtyLabel = qty !== null ? `${qty}${unit ? ` ${unit}` : ''}` : null;
        return `• ${qtyLabel ? `${qtyLabel} - ` : ''}${name}`;
      })
      .join('\n');

    const hayMasItems = (cotizacion.items?.length ?? 0) > 4;

    return [
      '*SGDigital Softwares*',
      t('quotes.whatsapp.title', { numero: cotizacion.numero }),
      '',
      t('quotes.whatsapp.client', { name: cotizacion.cliente?.nombre ?? '-' }),
      t('quotes.whatsapp.total', { total: formatCurrency(cotizacion.total) }),
      t('quotes.whatsapp.date', { date: createdAt.toLocaleDateString(locale) }),
      t('quotes.whatsapp.validUntil', { date: validUntil.toLocaleDateString(locale) }),
      '',
      resumenItems
        ? t('quotes.whatsapp.summaryHeader') + '\n' + resumenItems + (hayMasItems ? '\n• …' : '')
        : '',
      '',
      t('quotes.whatsapp.pdf', { url: pdfUrl }),
      '',
      t('quotes.whatsapp.closing'),
    ]
      .filter(Boolean)
      .join('\n');
  };

  const buildRopItemSummary = (cotizacion: Cotizacion | CotizacionRopDetail) => {
    return (cotizacion.items || [])
      .slice(0, 3)
      .map((item) => item.material?.nombre || item.descripcion || 'Ítem sin detalle')
      .join(', ');
  };

  const buildRopNeedHref = (cotizacion: CotizacionRopDetail) => {
    const params = new URLSearchParams();
    params.set('title', `Apoyo para ${cotizacion.numero} · ${cotizacion.cliente.nombre}`);
    params.set('descriptionPublic', `Necesidad derivada de la cotización ${cotizacion.numero} para ${cotizacion.cliente.nombre}. Alcance inicial: ${buildRopItemSummary(cotizacion)}.`);
    params.set('requirementsPrivate', `Origen ERP: cotización ${cotizacion.numero}. Total estimado ${formatCurrency(cotizacion.total)}.`);
    params.set('sourceRef', `cotizacion:${cotizacion.id}`);
    params.set('sourceType', 'CRM');
    if (cotizacion.cliente.ciudad) params.set('city', cotizacion.cliente.ciudad);
    if (cotizacion.cliente.departamento) params.set('region', cotizacion.cliente.departamento);
    return `/dashboard/rop/necesidades/nueva?${params.toString()}`;
  };

  const abrirBuscarAliado = async (cotizacion: Cotizacion) => {
    setRopDialogOpen(true);
    setRopLoading(true);
    setRopCotizacion(null);

    try {
      const res = await fetch(`/api/cotizaciones/${cotizacion.id}`, { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.data) {
        throw new Error(data?.error || 'No se pudo cargar el contexto ROP de la cotización.');
      }
      setRopCotizacion(data.data as CotizacionRopDetail);
    } catch (error) {
      console.error('ROP quote context error:', error);
      setRopDialogOpen(false);
    } finally {
      setRopLoading(false);
    }
  };

  const getEstadoColor = (estado: string) => {
    const colores: Record<string, string> = {
      BORRADOR: 'bg-gray-100 text-gray-800',
      ENVIADA: 'bg-blue-100 text-blue-800',
      APROBADA: 'bg-green-100 text-green-800',
      RECHAZADA: 'bg-red-100 text-red-800',
      VENCIDA: 'bg-orange-100 text-orange-800',
    };
    return colores[estado] || 'bg-gray-100 text-gray-800';
  };

  const getEstadoIcon = (estado: string) => {
    switch (estado) {
      case 'APROBADA':
        return <CheckCircle className="w-4 h-4" />;
      case 'ENVIADA':
        return <Clock className="w-4 h-4" />;
      case 'RECHAZADA':
      case 'VENCIDA':
        return <XCircle className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getEstadoLabel = (estado: string) => {
    switch (estado) {
      case 'BORRADOR':
        return t('quotes.status.draft');
      case 'ENVIADA':
        return t('quotes.status.sent');
      case 'APROBADA':
        return t('quotes.status.approved');
      case 'RECHAZADA':
        return t('quotes.status.rejected');
      case 'VENCIDA':
        return t('quotes.status.expired');
      case 'CONVERTIDA':
        return t('quotes.status.converted');
      default:
        return estado;
    }
  };

  return (
    <div className="space-y-4 p-3 sm:p-4 lg:p-6">
      <ErpPageHero
        breadcrumbs={[{ label: 'Inicio', href: '/dashboard' }, { label: 'Ventas' }, { label: t('quotes.page.title') }]}
        title={t('quotes.page.title')}
        description={t('quotes.page.subtitle')}
        titleActions={
          <Button onClick={() => openCotizador(null)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('quotes.actions.newQuote')}
          </Button>
        }
        stats={[
          { label: 'Cotizaciones', value: total, hint: 'Resultados en paginación', tone: 'neutral' },
          { label: 'Página', value: `${page}/${pageCount || 1}`, hint: 'Navegación actual', tone: 'sky' },
          {
            label: 'Estado',
            value: filtroEstado ? getEstadoLabel(filtroEstado) : t('quotes.filters.allStatuses'),
            hint: filtroSede ? sedes.find((sede) => sede.id === filtroSede)?.nombre || filtroSede : t('quotes.filters.allBranches'),
            tone: 'teal',
          },
        ]}
      />

      {/* Filtros */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
            <div className="relative w-full md:min-w-[240px] md:flex-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                placeholder={t('quotes.filters.searchPlaceholder')}
                className="pl-10"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            <Input
              type="date"
              className="md:w-[150px]"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              title={t('quotes.filters.from')}
            />
            <Input
              type="date"
              className="md:w-[150px]"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              title={t('quotes.filters.to')}
            />

            <select
              className="h-10 px-3 py-2 border rounded-md"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
            >
              <option value="">{t('quotes.filters.allStatuses')}</option>
              <option value="BORRADOR">{getEstadoLabel('BORRADOR')}</option>
              <option value="ENVIADA">{getEstadoLabel('ENVIADA')}</option>
              <option value="APROBADA">{getEstadoLabel('APROBADA')}</option>
              <option value="RECHAZADA">{getEstadoLabel('RECHAZADA')}</option>
              <option value="VENCIDA">{getEstadoLabel('VENCIDA')}</option>
            </select>

            <select
              className="h-10 px-3 py-2 border rounded-md"
              value={filtroSede}
              onChange={(e) => setFiltroSede(e.target.value)}
            >
              <option value="">{t('quotes.filters.allBranches')}</option>
              {sedes.map((sede) => (
                <option key={sede.id} value={sede.id}>
                  {sede.codigo ? `${sede.codigo} - ` : ''}{sede.nombre}
                </option>
              ))}
            </select>

            <Button
              onClick={() => cargarCotizaciones({ page: 1 })}
              variant="outline"
              className="h-10"
            >
              <Filter className="w-4 h-4 mr-2" />
              {t('quotes.filters.apply')}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 rounded-full"
                  aria-label="Más acciones de cotizaciones"
                  title="Más acciones"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem asChild className="gap-2" onSelect={(e) => e.preventDefault()}>
                  <Link href="/dashboard/cotizaciones/plantilla">
                    <ClipboardCheck className="h-4 w-4" />
                    {t('quotes.actions.editTemplate')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2" onSelect={() => exportExcel()}>
                  <Download className="h-4 w-4" />
                  {t('quotes.actions.exportExcel')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>

      {/* Lista de Cotizaciones */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      ) : cotizaciones.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">{t('quotes.empty.title')}</p>
            <Button onClick={() => openCotizador(null)}>{t('quotes.empty.createFirst')}</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-end">
            <DataViewToggle mode={dataViewMode} onChange={setDataViewMode} />
          </div>

          {dataViewMode === 'grid' ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cotizaciones.map((cot) => (
              <Card key={cot.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-semibold text-foreground">{cot.numero}</div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${getEstadoColor(cot.estado)}`}
                        >
                          {getEstadoIcon(cot.estado)}
                          {getEstadoLabel(cot.estado)}
                        </span>
                        {cot.ventaRealizadaAt ? (
                          <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-800">
                            Venta realizada
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{formatDate(cot.createdAt)}</p>
                      <p className="mt-2 text-sm font-medium text-foreground">{cot.cliente.nombre}</p>
                    </div>
                    <RowActionsMenu label={cot.numero}>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => {
                        abrirPreview(cot);
                      }}>
                        Ver vista previa
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => {
                        void abrirTrazabilidad(cot);
                      }}>
                        Trazabilidad
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => {
                        void abrirBuscarAliado(cot);
                      }}>
                        Buscar aliado
                      </DropdownMenuItem>
                      {!cot.orden ? (
                        <DropdownMenuItem onSelect={() => {
                          openCotizador(cot.id);
                        }}>
                          Editar
                        </DropdownMenuItem>
                      ) : null}
                      {cot.estado !== 'APROBADA' && cot.estado !== 'CONVERTIDA' ? (
                        <DropdownMenuItem onSelect={(e) => {
                          e.preventDefault();
                          aprobarCotizacion(cot.id, cot.numero);
                        }} disabled={aprobando === cot.id}>
                          Aprobar para facturar
                        </DropdownMenuItem>
                      ) : null}
                      {cot.estado === 'APROBADA' && !electronicBillingEnabled ? (
                        <DropdownMenuItem disabled>
                          {t('quoteBuilder.preview.billingDisabled')}
                        </DropdownMenuItem>
                      ) : null}
                      {cot.estado === 'APROBADA' && electronicBillingEnabled ? (
                        <DropdownMenuItem onSelect={(e) => {
                          e.preventDefault();
                          facturarCotizacion(cot.id, cot.numero);
                        }} disabled={facturando === cot.id}>
                          Crear factura
                        </DropdownMenuItem>
                      ) : null}
                      {cot.estado === 'APROBADA' && !cot.orden ? (
                        <DropdownMenuItem onSelect={(e) => {
                          e.preventDefault();
                          crearOrden(cot.id, cot.numero);
                        }}>
                          Crear orden
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem onSelect={(e) => {
                        e.preventDefault();
                        descargarPDF(cot.id, cot.numero);
                      }}>
                        Descargar PDF
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={(e) => {
                        e.preventDefault();
                        enviarPorEmail(cot);
                      }} disabled={enviando === cot.id}>
                        Enviar por email{cot.emailSentCount > 0 ? ` (${cot.emailSentCount})` : ''}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={(e) => {
                        e.preventDefault();
                        compartirPorWhatsApp(cot);
                      }} disabled={compartiendo === cot.id}>
                        Compartir por WhatsApp{cot.whatsappSentCount > 0 ? ` (${cot.whatsappSentCount})` : ''}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => {
                        e.preventDefault();
                        eliminarCotizacion(cot.id, cot.numero);
                      }}>
                        Eliminar
                      </DropdownMenuItem>
                    </RowActionsMenu>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Items</p>
                      <p className="font-medium text-foreground">{cot.items.length}</p>
                      {(cot.postApprovalEditCount ?? 0) > 0 ? (
                        <p className="text-xs text-muted-foreground">Post-aprob.: {cot.postApprovalEditCount}</p>
                      ) : null}
                    </div>
                    <div>
                      <p className="text-muted-foreground">Total</p>
                      <p className="font-medium text-foreground">{formatCurrency(cot.total)}</p>
                      {typeof cot.ganancia === 'number' && Number.isFinite(cot.ganancia) ? (
                        <p className="text-xs text-muted-foreground">
                          Ganancia: {formatCurrency(cot.ganancia)}
                          {typeof cot.margenPct === 'number' && Number.isFinite(cot.margenPct)
                            ? ` (${cot.margenPct.toFixed(1)}%)`
                            : ''}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          ) : (
          <div className="overflow-x-auto rounded-xl border bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr className="border-b text-left text-muted-foreground">
                  <th className="sticky left-0 z-10 border-r border-border bg-slate-50 py-2.5 pr-4 pl-4">{t('quotes.columns.date')}</th>
                  <th className="py-2.5 pr-4">{t('quotes.columns.number')}</th>
                  <th className="py-2.5 pr-4">{t('quotes.columns.client')}</th>
                  <th className="py-2.5 pr-4">{t('quotes.columns.status')}</th>
                  <th className="py-2.5 pr-4">{t('quotes.columns.items')}</th>
                  <th className="py-2.5 pr-4">{t('quotes.columns.total')}</th>
                  <th className="sticky right-0 z-10 border-l border-border bg-slate-50 py-2.5 pr-4 text-right">{t('quotes.columns.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {cotizaciones.map((cot) => (
                  <tr key={cot.id} className="border-b last:border-b-0 align-top">
                    <td className="sticky left-0 z-10 border-r border-border bg-white py-2.5 pr-4 pl-4 whitespace-nowrap text-muted-foreground">
                      {formatDate(cot.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-foreground">{cot.numero}</div>
                      {cot.ventaRealizadaAt ? (
                        <span className="mt-1 inline-flex rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-800">
                          Venta realizada
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-4 text-foreground">{cot.cliente.nombre}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${getEstadoColor(
                          cot.estado
                        )}`}
                      >
                        {getEstadoIcon(cot.estado)}
                        {getEstadoLabel(cot.estado)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-foreground">
                      <div>{cot.items.length}</div>
                      {(cot.postApprovalEditCount ?? 0) > 0 ? (
                        <div className="text-xs text-muted-foreground">Post-aprob.: {cot.postApprovalEditCount}</div>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <div className="font-medium text-foreground">{formatCurrency(cot.total)}</div>
                      {typeof cot.ganancia === 'number' && Number.isFinite(cot.ganancia) ? (
                        <div className="text-xs text-muted-foreground">
                          Ganancia: {formatCurrency(cot.ganancia)}
                          {typeof cot.margenPct === 'number' && Number.isFinite(cot.margenPct)
                            ? ` (${cot.margenPct.toFixed(1)}%)`
                            : ''}
                        </div>
                      ) : null}
                    </td>
                    <td className="sticky right-0 z-10 border-l border-border bg-white py-2.5 pr-4">
                      <RowActionsMenu label={cot.numero}>
                        <DropdownMenuItem onSelect={() => {
                          abrirPreview(cot);
                        }}>
                          <Eye className="mr-2 h-4 w-4" /> Ver vista previa
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => {
                          void abrirTrazabilidad(cot);
                        }}>
                          <History className="mr-2 h-4 w-4" /> Trazabilidad
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => {
                          void abrirBuscarAliado(cot);
                        }}>
                          <Search className="mr-2 h-4 w-4" /> Buscar aliado
                        </DropdownMenuItem>
                        {!cot.orden ? (
                          <DropdownMenuItem onSelect={() => {
                            openCotizador(cot.id);
                          }}>
                            <Pencil className="mr-2 h-4 w-4" /> Editar
                          </DropdownMenuItem>
                        ) : null}
                        {cot.estado !== 'APROBADA' && cot.estado !== 'CONVERTIDA' ? (
                          <DropdownMenuItem onSelect={(e) => {
                            e.preventDefault();
                            aprobarCotizacion(cot.id, cot.numero);
                          }} disabled={aprobando === cot.id}>
                            <CheckCircle className="mr-2 h-4 w-4" /> Aprobar para facturar
                          </DropdownMenuItem>
                        ) : null}
                        {cot.estado === 'APROBADA' && !electronicBillingEnabled ? (
                          <DropdownMenuItem disabled>
                            {t('quoteBuilder.preview.billingDisabled')}
                          </DropdownMenuItem>
                        ) : null}
                        {cot.estado === 'APROBADA' && electronicBillingEnabled ? (
                          <DropdownMenuItem onSelect={(e) => {
                            e.preventDefault();
                            facturarCotizacion(cot.id, cot.numero);
                          }} disabled={facturando === cot.id}>
                            <FileText className="mr-2 h-4 w-4" /> Crear factura
                          </DropdownMenuItem>
                        ) : null}
                        {cot.estado === 'APROBADA' && !cot.orden ? (
                          <DropdownMenuItem onSelect={(e) => {
                            e.preventDefault();
                            crearOrden(cot.id, cot.numero);
                          }}>
                            <ClipboardCheck className="mr-2 h-4 w-4" /> Crear orden
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem onSelect={(e) => {
                          e.preventDefault();
                          descargarPDF(cot.id, cot.numero);
                        }}>
                          <Download className="mr-2 h-4 w-4" /> Descargar PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={(e) => {
                          e.preventDefault();
                          enviarPorEmail(cot);
                        }} disabled={enviando === cot.id}>
                          <Mail className="mr-2 h-4 w-4" /> Enviar por email{cot.emailSentCount > 0 ? ` (${cot.emailSentCount})` : ''}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={(e) => {
                          e.preventDefault();
                          compartirPorWhatsApp(cot);
                        }} disabled={compartiendo === cot.id}>
                          <MessageCircle className="mr-2 h-4 w-4" /> Compartir por WhatsApp{cot.whatsappSentCount > 0 ? ` (${cot.whatsappSentCount})` : ''}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => {
                          e.preventDefault();
                          eliminarCotizacion(cot.id, cot.numero);
                        }}>
                          <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                        </DropdownMenuItem>
                      </RowActionsMenu></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          {/* Paginación */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pt-2">
            <div className="text-sm text-muted-foreground">
              Mostrando <span className="font-medium text-foreground">{cotizaciones.length}</span> de{' '}
              <span className="font-medium text-foreground">{total}</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={String(pageSize)}
                onChange={(e) => {
                  const v = e.target.value;
                  const next = v === 'all' ? 'all' : (Number(v) as 25 | 50 | 100);
                  setPageSize(next);
                  cargarCotizaciones({ page: 1, pageSize: next });
                }}
                className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="all">Todos</option>
              </select>

              <Button
                variant="outline"
                size="sm"
                disabled={loading || pageSize === 'all' || page <= 1}
                onClick={() => cargarCotizaciones({ page: Math.max(1, page - 1) })}
              >
                {t('quotes.pagination.previous')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={loading || pageSize === 'all' || page >= pageCount}
                onClick={() => cargarCotizaciones({ page: Math.min(pageCount, page + 1) })}
              >
                {t('quotes.pagination.next')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog para Preview PDF */}
      <Dialog
        open={previewOpen}
        onOpenChange={(open) => {
          if (!open) {
            closePreview();
            return;
          }
          setPreviewOpen(true);
        }}
      >
        <DialogContent className="w-full max-w-6xl max-h-[92vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle>
              {t('quotes.preview.title', {
                numero: previewCotizacion?.numero ?? previewNumero ?? '',
              })}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 overflow-hidden lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
            {/* Columna izquierda: acciones + trazabilidad */}
            <div className="order-2 max-h-[68vh] space-y-3 overflow-y-auto pr-1 lg:order-1">
              {previewCotizacion?.id ? (
                <div className="space-y-2 rounded-lg border p-3">
                  <div className="text-sm font-semibold">Acciones</div>

                  <Button
                    type="button"
                    className="w-full justify-center gap-2"
                    disabled={!previewRow || compartiendo === previewRow.id}
                    onClick={() => previewRow && void compartirPorWhatsApp(previewRow)}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Compartir por WhatsApp
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-center gap-2"
                    disabled={!previewRow || enviando === previewRow.id}
                    onClick={() => previewRow && void enviarPorEmail(previewRow)}
                  >
                    <Mail className="h-4 w-4" />
                    Enviar por email
                  </Button>

                  <div className="space-y-1.5 border-t pt-2">
                    {previewRow && !previewRow.orden ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          const id = previewCotizacion.id;
                          closePreview();
                          openCotizador(id);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                        Editar
                      </Button>
                    ) : null}

                    {previewCotizacion.estado !== 'APROBADA' && previewCotizacion.estado !== 'CONVERTIDA' ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start gap-2"
                        disabled={aprobando === previewCotizacion.id}
                        onClick={() => void aprobarCotizacion(previewCotizacion.id, previewCotizacion.numero)}
                      >
                        <CheckCircle className="h-4 w-4" />
                        Aprobar para facturar
                      </Button>
                    ) : null}

                    {previewCotizacion.estado === 'APROBADA' && !electronicBillingEnabled ? (
                      <div className="px-2 text-xs text-muted-foreground">
                        {t('quoteBuilder.preview.billingDisabled')}
                      </div>
                    ) : null}

                    {previewCotizacion.estado === 'APROBADA' && electronicBillingEnabled ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start gap-2"
                        disabled={facturando === previewCotizacion.id}
                        onClick={() => void facturarCotizacion(previewCotizacion.id, previewCotizacion.numero)}
                      >
                        <FileText className="h-4 w-4" />
                        Crear factura
                      </Button>
                    ) : null}

                    {previewCotizacion.estado === 'APROBADA' && previewRow && !previewRow.orden ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start gap-2"
                        onClick={() => void crearOrden(previewCotizacion.id, previewCotizacion.numero)}
                      >
                        <ClipboardCheck className="h-4 w-4" />
                        Crear orden
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-start gap-2"
                      onClick={() => void descargarPDF(previewCotizacion.id, previewCotizacion.numero)}
                    >
                      <Download className="h-4 w-4" />
                      Descargar PDF
                    </Button>
                  </div>

                  <div className="space-y-2 border-t pt-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Total</span>
                      <span className="font-medium text-foreground">{formatCurrency(previewCotizacion.total)}</span>
                    </div>

                    {typeof previewGanancia.ganancia === 'number' && Number.isFinite(previewGanancia.ganancia) ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-muted-foreground">Ganancia</span>
                        <span className="font-medium text-foreground">
                          {formatCurrency(previewGanancia.ganancia)}
                          {typeof previewGanancia.margenPct === 'number' && Number.isFinite(previewGanancia.margenPct)
                            ? ` (${previewGanancia.margenPct.toFixed(1)}%)`
                            : ''}
                        </span>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Ediciones</span>
                      <span className="font-medium text-foreground">
                        {auditEvents.filter((e) => e.action === 'UPDATED').length}
                        {typeof (previewCotizacion as unknown as { postApprovalEditCount?: unknown }).postApprovalEditCount === 'number'
                          ? ` • Post-aprob.: ${(previewCotizacion as unknown as { postApprovalEditCount: number }).postApprovalEditCount}`
                          : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Venta realizada</span>
                      <Switch
                        checked={Boolean((previewCotizacion as unknown as { ventaRealizadaAt?: unknown }).ventaRealizadaAt)}
                        onCheckedChange={(checked) => setVentaRealizada(checked)}
                        disabled={ventaRealizadaBusy || String((previewCotizacion as unknown as { estado?: unknown }).estado) !== 'APROBADA'}
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {previewCotizacion?.id ? (
                <div className="rounded-lg border">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium"
                    onClick={() => setPreviewTraceExpanded((current) => !current)}
                    aria-expanded={previewTraceExpanded}
                  >
                    <span className="flex items-center gap-2">
                      {previewTraceExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      Trazabilidad
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {auditEvents.length} {auditEvents.length === 1 ? 'evento' : 'eventos'}
                    </span>
                  </button>

                  {previewTraceExpanded ? (
                    <div className="border-t p-2 text-sm">
                      <div className="mb-2 flex items-center justify-between gap-2 px-1">
                        <span className="text-muted-foreground">
                          Ediciones: {auditEvents.filter((e) => e.action === 'UPDATED').length}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTraceTarget({ id: previewCotizacion.id, numero: previewCotizacion.numero });
                            setTraceOpen(true);
                          }}
                          disabled={!auditEvents.length}
                        >
                          Ver detalle
                        </Button>
                      </div>

                      {auditEvents.length ? (
                        <div className="max-h-64 space-y-1 overflow-auto">
                          {auditEvents.map((e) => {
                            const fecha = new Date(e.createdAt).toLocaleString(locale);
                            const performed = e.performedBy?.name || e.performedBy?.email || '-';
                            const requested = e.requestedBy?.name || e.requestedBy?.email || null;
                            const who = requested && requested !== performed
                              ? `Solicitó: ${requested} • Ejecutó: ${performed}`
                              : `Por: ${performed}`;

                            const effectLabel =
                              e.effect === 'DEBIT'
                                ? ' (Nota débito)'
                                : e.effect === 'CREDIT'
                                  ? ' (Nota crédito)'
                                  : '';

                            const actionLabel =
                              e.action === 'CREATED'
                                ? 'Creada'
                                : e.action === 'APPROVED'
                                  ? 'Aprobada'
                                  : `Editada${effectLabel}`;

                            const canDiff = e.action === 'UPDATED' && Boolean(e.before) && Boolean(e.after);

                            return (
                              <div key={e.id} className="flex flex-col gap-0.5 rounded px-2 py-1 hover:bg-muted/50">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="font-medium">{actionLabel}</div>
                                  <div className="flex items-center gap-2">
                                    {canDiff ? (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          setDiffEvent(e);
                                          setDiffOpen(true);
                                        }}
                                      >
                                        Ver cambios
                                      </Button>
                                    ) : null}
                                    <div className="text-muted-foreground">{fecha}</div>
                                  </div>
                                </div>
                                <div className="text-muted-foreground">{who}</div>
                                {Array.isArray(e.autoSummary) && e.autoSummary.length ? (
                                  <div className="text-muted-foreground">
                                    {e.autoSummary.slice(0, 2).map((line, idx) => (
                                      <div key={idx}>{line}</div>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="px-1 text-muted-foreground">Sin registros</div>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Columna derecha: previsualización del PDF */}
            <div className="order-1 min-w-0 lg:order-2">
              <div className="h-[68vh] w-full overflow-hidden rounded border">
                {previewCotizacion ? (
                  isMobileViewport ? (
                    <MobilePdfFallback
                      title={`Cotización ${previewCotizacion.numero}`}
                      description="En móvil usamos apertura externa o descarga del PDF para evitar fallos del visor embebido."
                      pdfUrl={`/api/cotizaciones/${previewCotizacion.id}/pdf`}
                      downloadName={`Cotizacion-${previewCotizacion.numero}.pdf`}
                    />
                  ) : (
                    <PDFViewer width="100%" height="100%">
                      <CotizacionPDF
                        cotizacion={previewCotizacion}
                        template={previewTemplate || undefined}
                      />
                    </PDFViewer>
                  )
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    {t('quotes.preview.loading')}
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="justify-end">
            <Button type="button" variant="outline" onClick={closePreview}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={ropDialogOpen}
        onOpenChange={(open) => {
          setRopDialogOpen(open);
          if (open) return;
          setRopCotizacion(null);
          setRopLoading(false);
        }}
      >
        <DialogContent className="left-auto right-0 top-0 h-screen max-w-xl translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none border-l border-slate-200 p-0 sm:rounded-none">
          <DialogHeader className="border-b border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.16),_transparent_34%),linear-gradient(135deg,_#f8fafc_0%,_#f0fdfa_100%)] px-6 py-6 text-left">
            <DialogTitle>Buscar aliado</DialogTitle>
            <DialogDescription>
              Convierte la cotización en una necesidad operativa ROP sin perder el contexto comercial.
            </DialogDescription>
          </DialogHeader>

          {ropLoading ? (
            <div className="flex min-h-[40vh] items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
            </div>
          ) : ropCotizacion ? (
            <div className="space-y-5 px-6 py-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Contexto ERP</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">{ropCotizacion.numero}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Cliente: {ropCotizacion.cliente.nombre}</p>
                <p className="text-sm leading-6 text-slate-600">Total: {formatCurrency(ropCotizacion.total)}</p>
                <p className="text-sm leading-6 text-slate-600">Ubicación: {ropCotizacion.cliente.ciudad || ropCotizacion.cliente.departamento || 'Sin ubicación estructurada'}</p>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5">
                <h3 className="text-sm font-semibold text-slate-950">Señales para abrir la necesidad</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Se usará la cotización como origen CRM, se precargará el cliente y se resumirán los primeros ítems para acelerar el brief operativo.
                </p>
                <div className="mt-4 space-y-2 text-sm text-slate-600">
                  {(ropCotizacion.items || []).slice(0, 4).map((item) => (
                    <div key={item.id} className="rounded-2xl border border-slate-200 bg-white px-3 py-2">
                      {item.material?.nombre || item.descripcion || 'Ítem sin detalle'}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-1">
                <Button asChild className="rounded-full px-5">
                  <Link href={buildRopNeedHref(ropCotizacion)}>Abrir en Joinclap ROP</Link>
                </Button>
                <Button variant="outline" className="rounded-full px-5" onClick={() => setRopDialogOpen(false)}>
                  Cerrar
                </Button>
              </div>
            </div>
          ) : (
            <div className="px-6 py-6 text-sm text-slate-600">No fue posible cargar el contexto de esta cotización.</div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog para trazabilidad (automática) */}
      <Dialog
        open={traceOpen}
        onOpenChange={(open) => {
          setTraceOpen(open);
          if (!open) {
            setTraceTarget(null);
            setAuditEvents([]);
          }
        }}
      >
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              Trazabilidad de cambios{traceTarget?.numero ? ` (${traceTarget.numero})` : ''}
            </DialogTitle>
          </DialogHeader>

          {auditEvents.length ? (
            <div className="space-y-2 text-sm">
              {auditEvents.map((e) => {
                const fecha = new Date(e.createdAt).toLocaleString(locale);
                const performed = e.performedBy?.name || e.performedBy?.email || '-';
                const requested = e.requestedBy?.name || e.requestedBy?.email || null;
                const who = requested && requested !== performed
                  ? `Solicitó: ${requested} • Ejecutó: ${performed}`
                  : `Por: ${performed}`;

                const effectLabel =
                  e.effect === 'DEBIT'
                    ? ' (Nota débito)'
                    : e.effect === 'CREDIT'
                      ? ' (Nota crédito)'
                      : '';

                const channel = (e.after && typeof e.after === 'object')
                  ? String((e.after as Record<string, unknown>).channel || '')
                  : '';

                const actionLabel =
                  e.action === 'CREATED'
                    ? 'Creada'
                    : e.action === 'APPROVED'
                      ? 'Aprobada'
                      : e.action === 'SENT'
                        ? (channel ? `Enviada (${channel})` : 'Enviada')
                        : e.action === 'SALE_REALIZED_SET'
                          ? 'Venta realizada (marcada)'
                          : e.action === 'SALE_REALIZED_UNSET'
                            ? 'Venta realizada (desmarcada)'
                            : `Editada${effectLabel}`;

                return (
                  <div key={e.id} className="rounded border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium">{actionLabel}</div>
                      <div className="text-muted-foreground">{fecha}</div>
                    </div>
                    <div className="text-muted-foreground">{who}</div>

                    {Array.isArray(e.autoSummary) && e.autoSummary.length ? (
                      <div className="mt-2 space-y-1">
                        {e.autoSummary.map((line, idx) => (
                          <div key={idx}>{line}</div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-2 text-muted-foreground">Sin detalle automático</div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-muted-foreground text-sm">Sin registros</div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog para ver cambios (diff) */}
      <Dialog
        open={diffOpen}
        onOpenChange={(open) => {
          setDiffOpen(open);
          if (open) return;
          setDiffEvent(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Ver cambios</DialogTitle>
          </DialogHeader>

          {diffEvent ? (
            (() => {
              const before = diffEvent.before && typeof diffEvent.before === 'object'
                ? (diffEvent.before as Record<string, unknown>)
                : {};
              const after = diffEvent.after && typeof diffEvent.after === 'object'
                ? (diffEvent.after as Record<string, unknown>)
                : {};

              const beforeItemsRaw = Array.isArray(before.items) ? (before.items as unknown[]) : [];
              const afterItemsRaw = Array.isArray(after.items) ? (after.items as unknown[]) : [];

              const norm = (x: unknown) => {
                const it = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
                return {
                  materialId: typeof it.materialId === 'string' ? it.materialId : null,
                  descripcion: String(it.descripcion || '').trim(),
                  unidad: String(it.unidad || '').trim(),
                  cantidad: Number(it.cantidad) || 0,
                  precioUnitario: Number(it.precioUnitario) || 0,
                  subtotal: Number(it.subtotal) || 0,
                };
              };

              const beforeItems = beforeItemsRaw.map(norm);
              const afterItems = afterItemsRaw.map(norm);

              const keyOf = (it: ReturnType<typeof norm>) =>
                `${it.materialId ?? ''}::${it.descripcion}::${it.unidad}`;

              const group = (items: Array<ReturnType<typeof norm>>) => {
                const map = new Map<string, Array<ReturnType<typeof norm>>>();
                for (const it of items) {
                  const k = keyOf(it);
                  const arr = map.get(k);
                  if (arr) arr.push(it);
                  else map.set(k, [it]);
                }
                return map;
              };

              const bMap = group(beforeItems);
              const aMap = group(afterItems);
              const allKeys = new Set<string>([...Array.from(bMap.keys()), ...Array.from(aMap.keys())]);

              const added: Array<ReturnType<typeof norm>> = [];
              const removed: Array<ReturnType<typeof norm>> = [];
              const changed: Array<{ before: ReturnType<typeof norm>; after: ReturnType<typeof norm> }> = [];

              for (const k of allKeys) {
                const b = bMap.get(k) ?? [];
                const a = aMap.get(k) ?? [];
                const m = Math.min(b.length, a.length);
                for (let i = 0; i < m; i++) {
                  const bb = b[i];
                  const aa = a[i];
                  if (
                    bb.cantidad !== aa.cantidad ||
                    Math.abs(bb.precioUnitario - aa.precioUnitario) > 1e-9 ||
                    Math.abs(bb.subtotal - aa.subtotal) > 1e-9
                  ) {
                    changed.push({ before: bb, after: aa });
                  }
                }
                for (let i = m; i < b.length; i++) removed.push(b[i]);
                for (let i = m; i < a.length; i++) added.push(a[i]);
              }

              const beforeTotal = Number(before.total) || 0;
              const afterTotal = Number(after.total) || 0;
              const beforeSub = Number(before.subtotal) || 0;
              const afterSub = Number(after.subtotal) || 0;

              return (
                <div className="space-y-4 text-sm">
                  <div className="rounded border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium">Totales</div>
                      <div className="text-muted-foreground">
                        Subtotal: {formatCurrency(beforeSub)} → {formatCurrency(afterSub)}
                        {' '}• Total: {formatCurrency(beforeTotal)} → {formatCurrency(afterTotal)}
                      </div>
                    </div>
                  </div>

                  {changed.length ? (
                    <div className="rounded border p-3">
                      <div className="font-medium mb-2">Modificados</div>
                      <div className="space-y-2">
                        {changed.map((x, idx) => (
                          <div key={`chg-${idx}`} className="rounded bg-muted/40 p-2">
                            <div className="font-medium">{x.after.descripcion || x.before.descripcion || 'Ítem'}</div>
                            <div className="text-muted-foreground">
                              Cant: {x.before.cantidad} → {x.after.cantidad}
                              {' '}• Unit: {formatCurrency(x.before.precioUnitario)} → {formatCurrency(x.after.precioUnitario)}
                              {' '}• Subtotal: {formatCurrency(x.before.subtotal)} → {formatCurrency(x.after.subtotal)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {added.length ? (
                    <div className="rounded border p-3">
                      <div className="font-medium mb-2">Agregados</div>
                      <div className="space-y-1">
                        {added.map((x, idx) => (
                          <div key={`add-${idx}`} className="text-muted-foreground">
                            + {x.cantidad}{x.unidad ? ` ${x.unidad}` : ''} • {x.descripcion || 'Ítem'} • {formatCurrency(x.subtotal)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {removed.length ? (
                    <div className="rounded border p-3">
                      <div className="font-medium mb-2">Eliminados</div>
                      <div className="space-y-1">
                        {removed.map((x, idx) => (
                          <div key={`rem-${idx}`} className="text-muted-foreground">
                            - {x.cantidad}{x.unidad ? ` ${x.unidad}` : ''} • {x.descripcion || 'Ítem'} • {formatCurrency(x.subtotal)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {!changed.length && !added.length && !removed.length ? (
                    <div className="text-muted-foreground">No se detectaron cambios en los ítems.</div>
                  ) : null}
                </div>
              );
            })()
          ) : (
            <div className="text-muted-foreground">Sin datos de cambios.</div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={cotizadorOpen}
        onOpenChange={(open) => {
          if (!open) closeCotizador();
        }}
      >
        <DialogContent
          className="h-[calc(100dvh-8px)] w-[calc(100vw-8px)] max-w-none grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden border-none bg-white/98 p-0 shadow-[0_30px_90px_-32px_rgba(15,23,42,0.5)]"
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-500" />
              {cotizadorEditId ? t('quotes.actions.edit') : t('quotes.actions.newQuote')}
            </DialogTitle>
            <DialogDescription>{t('quoteBuilder.page.subtitle')}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto">
            {cotizadorOpen ? (
              <CotizadorModalClient
                embedded
                cotizacionId={cotizadorEditId}
                onSaved={handleCotizadorSaved}
                onPreviewClose={closeCotizador}
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
