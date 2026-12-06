import {
  ArrowLeft,
  BarChart2,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Printer,
  QrCode,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { formatINR } from '../lib/format.ts';
import {
  downloadQrJpg,
  downloadQrPdf,
  downloadQrPng,
  generateQrDataUrl,
  getQrMenuUrl,
  printQrCard,
} from '../lib/qrExport.ts';
import {
  OrderRecord,
  OrderStatus,
  QrAnalyticsData,
  QrCodeRecord,
} from '../types.ts';
import { AdminOrderCard } from './AdminOrderCard.tsx';

interface AdminQrSectionProps {
  qrCodes: QrCodeRecord[];
  qrAnalytics: QrAnalyticsData | null;
  authedFetch: (url: string, options?: RequestInit) => Promise<any>;
  onRefreshAll: (silent?: boolean) => Promise<void>;
  onUpdateOrderStatus: (orderId: number, status: OrderStatus) => Promise<void>;
  onOpenQrMenu: (code: string) => void;
  notifySuccess: (msg: string) => void;
  setActionError: (msg: string | null) => void;
  realtimeSignal: number;
}

type QrSubView = 'stations' | 'orders' | 'details' | 'analytics';

function QrPreviewImage({ code, size = 140 }: { code: string; size?: number }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let active = true;
    generateQrDataUrl(getQrMenuUrl(code), size * 2).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [code, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-lg bg-slate-100 text-slate-400"
      >
        <QrCode className="h-7 w-7 opacity-50" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={`QR code for ${code}`}
      width={size}
      height={size}
      className="block rounded-lg bg-white p-1"
    />
  );
}

export function AdminQrSection({
  qrCodes,
  qrAnalytics,
  authedFetch,
  onRefreshAll,
  onUpdateOrderStatus,
  onOpenQrMenu,
  notifySuccess,
  setActionError,
  realtimeSignal,
}: AdminQrSectionProps) {
  const [subView, setSubView] = useState<QrSubView>('stations');
  const [selectedQrId, setSelectedQrId] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [qrOrders, setQrOrders] = useState<OrderRecord[]>([]);
  const [loadingQrOrders, setLoadingQrOrders] = useState(false);
  const [qrOrderStatusFilter, setQrOrderStatusFilter] = useState<string>('all');
  const [qrOrderSearch, setQrOrderSearch] = useState('');
  const [qrOrderDateFrom, setQrOrderDateFrom] = useState('');
  const [qrOrderDateTo, setQrOrderDateTo] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newQrName, setNewQrName] = useState('');
  const [newQrCode, setNewQrCode] = useState('');
  const [newQrLocationType, setNewQrLocationType] = useState('table');
  const [newQrTableNumber, setNewQrTableNumber] = useState('');
  const [newQrNotes, setNewQrNotes] = useState('');
  const [savingNewQr, setSavingNewQr] = useState(false);

  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editLocationType, setEditLocationType] = useState('table');
  const [editTableNumber, setEditTableNumber] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingEditQr, setSavingEditQr] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const selectedQr = qrCodes.find((q) => q.id === selectedQrId) || null;

  useEffect(() => {
    if (selectedQr) {
      setEditName(selectedQr.name);
      setEditCode(selectedQr.code);
      setEditLocationType(selectedQr.locationType);
      setEditTableNumber(selectedQr.tableNumber || '');
      setEditNotes(selectedQr.notes || '');
      setEditIsActive(selectedQr.isActive);
      setConfirmDeleteId(null);
    }
  }, [selectedQr]);

  const loadSelectedQrOrders = useCallback(
    async (silent = false) => {
      if (!selectedQrId) return;
      if (!silent) setLoadingQrOrders(true);
      try {
        const params = new URLSearchParams();
        params.set('qrCodeId', String(selectedQrId));
        if (qrOrderStatusFilter !== 'all') params.set('status', qrOrderStatusFilter);
        if (qrOrderSearch.trim()) params.set('q', qrOrderSearch.trim());
        if (qrOrderDateFrom) params.set('dateFrom', qrOrderDateFrom);
        if (qrOrderDateTo) params.set('dateTo', qrOrderDateTo);

        const data = await authedFetch(`/api/admin/orders?${params.toString()}`);
        setQrOrders(data.orders || []);
      } catch (err: any) {
        if (!silent) setActionError(err.message || 'Failed to load orders for QR station.');
      } finally {
        if (!silent) setLoadingQrOrders(false);
      }
    },
    [selectedQrId, qrOrderStatusFilter, qrOrderSearch, qrOrderDateFrom, qrOrderDateTo, authedFetch, setActionError]
  );

  useEffect(() => {
    if (subView === 'orders' && selectedQrId) {
      loadSelectedQrOrders(false);
    }
  }, [subView, selectedQrId, loadSelectedQrOrders]);

  useEffect(() => {
    if (subView === 'orders' && selectedQrId && realtimeSignal > 0) {
      loadSelectedQrOrders(true);
    }
  }, [realtimeSignal, subView, selectedQrId, loadSelectedQrOrders]);

  const handleCopyLink = async (code: string) => {
    const url = getQrMenuUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      notifySuccess(`Copied menu link for ${code}.`);
      window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2000);
    } catch {
      setActionError(`Copy manually: ${url}`);
    }
  };

  const handleCreateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingNewQr) return;
    setSavingNewQr(true);
    setActionError(null);
    try {
      const resp = await authedFetch('/api/admin/qr-codes', {
        method: 'POST',
        body: JSON.stringify({
          name: newQrName,
          code: newQrCode || undefined,
          locationType: newQrLocationType,
          tableNumber: newQrTableNumber || null,
          notes: newQrNotes || null,
          isActive: true,
        }),
      });
      notifySuccess(`Generated QR code ${resp.qrCode.code}.`);
      setNewQrName('');
      setNewQrCode('');
      setNewQrTableNumber('');
      setNewQrNotes('');
      setShowCreateForm(false);
      await onRefreshAll(true);
    } catch (err: any) {
      setActionError(err.message || 'Could not create QR code.');
    } finally {
      setSavingNewQr(false);
    }
  };

  const handleToggleQrActive = async (qr: QrCodeRecord) => {
    try {
      await authedFetch(`/api/admin/qr-codes/${qr.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !qr.isActive }),
      });
      notifySuccess(`${qr.code} is now ${!qr.isActive ? 'Active' : 'Paused'}.`);
      await onRefreshAll(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update QR status.');
    }
  };

  const handleSaveQrDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQr || savingEditQr) return;
    setSavingEditQr(true);
    setActionError(null);
    try {
      await authedFetch(`/api/admin/qr-codes/${selectedQr.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName,
          code: editCode,
          locationType: editLocationType,
          tableNumber: editTableNumber || null,
          notes: editNotes || null,
          isActive: editIsActive,
        }),
      });
      notifySuccess(`Updated ${editCode}.`);
      await onRefreshAll(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update QR code.');
    } finally {
      setSavingEditQr(false);
    }
  };

  const handleDeleteQr = async (id: number) => {
    try {
      await authedFetch(`/api/admin/qr-codes/${id}`, { method: 'DELETE' });
      notifySuccess('QR code deleted. Historical orders remain intact.');
      setSelectedQrId(null);
      setSubView('stations');
      await onRefreshAll(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete QR code.');
    }
  };

  // ---------- INDIVIDUAL QR ORDERS PAGE ----------
  if (subView === 'orders' && selectedQr) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
          <div>
            <button
              type="button"
              onClick={() => setSubView('stations')}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to QR Stations</span>
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-sans text-xl font-bold text-slate-900 dark:text-white">
                {selectedQr.name}
              </h2>
              <span className="font-mono text-xs font-semibold text-[#991B2D] dark:text-rose-400">
                · {selectedQr.code}
              </span>
              {selectedQr.tableNumber && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · Station {selectedQr.tableNumber}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Showing orders received exclusively via{' '}
              <span className="font-mono text-slate-700 dark:text-slate-300">/menu/{selectedQr.code}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex gap-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-[#262A36] dark:bg-[#0F1117]">
              <div>
                <p className="text-slate-500 dark:text-slate-400">New</p>
                <p className="font-mono text-base font-bold text-[#991B2D] tabular-nums dark:text-rose-400">
                  {selectedQr.stats?.newOrders ?? 0}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Preparing</p>
                <p className="font-mono text-base font-bold text-amber-600 tabular-nums dark:text-amber-400">
                  {selectedQr.stats?.preparing ?? 0}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Completed</p>
                <p className="font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {selectedQr.stats?.completed ?? 0}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubView('details')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#1C202B] dark:text-slate-200"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>QR Details & Export</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-[#262A36] dark:bg-[#161922]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={qrOrderSearch}
                onChange={(e) => setQrOrderSearch(e.target.value)}
                placeholder="Order ID or guest..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <input
                type="date"
                aria-label="Filter from date"
                value={qrOrderDateFrom}
                onChange={(e) => setQrOrderDateFrom(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
              />
              <span>to</span>
              <input
                type="date"
                aria-label="Filter to date"
                value={qrOrderDateTo}
                onChange={(e) => setQrOrderDateTo(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
              />
              {(qrOrderDateFrom || qrOrderDateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setQrOrderDateFrom('');
                    setQrOrderDateTo('');
                  }}
                  className="px-2 text-xs font-medium text-[#991B2D] hover:underline dark:text-rose-400"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0F1117]">
            {(['all', 'placed', 'accepted', 'preparing', 'ready', 'completed', 'rejected'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setQrOrderStatusFilter(st)}
                  className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold capitalize transition-colors ${
                    qrOrderStatusFilter === st
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-[#991B2D]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        </div>

        {loadingQrOrders ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-[#262A36] dark:bg-[#161922] dark:text-slate-400">
            Loading orders for {selectedQr.code}...
          </div>
        ) : qrOrders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <p className="font-sans text-lg font-bold text-slate-900 dark:text-white">
              No orders on {selectedQr.code} yet
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Orders placed from{' '}
              <span className="font-mono text-slate-700 dark:text-slate-300">/menu/{selectedQr.code}</span>{' '}
              will appear here immediately.
            </p>
            <button
              type="button"
              onClick={() => onOpenQrMenu(selectedQr.code)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#991B2D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open {selectedQr.code} Menu</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {qrOrders.map((order) => (
              <AdminOrderCard
                key={order.id ?? order.orderCode}
                order={order}
                onUpdateStatus={async (id, status) => {
                  await onUpdateOrderStatus(id, status);
                  await loadSelectedQrOrders(true);
                }}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---------- QR DETAILS & EXPORT PAGE ----------
  if (subView === 'details' && selectedQr) {
    const fullUrl = getQrMenuUrl(selectedQr.code);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => setSubView('stations')}
              className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to QR Menu Management</span>
            </button>
            <h2 className="font-sans text-xl font-bold text-slate-900 dark:text-white">
              {selectedQr.name} — Station Details
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSubView('orders')}
              className="rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
            >
              Station Orders ({selectedQr.stats?.totalOrders ?? 0})
            </button>
            <button
              type="button"
              onClick={() => onOpenQrMenu(selectedQr.code)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Live Menu</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs lg:col-span-5 dark:border-[#262A36] dark:bg-[#161922]">
            <p className="text-xs font-semibold tracking-wider text-[#991B2D] uppercase dark:text-rose-400">
              CELESTIAL CUISINE
            </p>
            <p className="mt-1 font-sans text-lg font-bold text-slate-900 dark:text-white">
              {selectedQr.name}
            </p>
            <div className="my-5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
              <QrPreviewImage code={selectedQr.code} size={200} />
            </div>
            <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
              ID: {selectedQr.code}
            </p>
            <p className="mt-1 max-w-full break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {fullUrl}
            </p>

            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Scans: <strong className="font-mono text-slate-900 tabular-nums dark:text-white">{selectedQr.scanCount}</strong>
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className={selectedQr.isActive ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-rose-700 dark:text-rose-400'}>
                {selectedQr.isActive ? 'Active' : 'Paused'}
              </span>
            </div>

            <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyLink(selectedQr.code)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
              >
                {copiedCode === selectedQr.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode === selectedQr.code ? 'Copied' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => printQrCard(selectedQr)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print QR</span>
              </button>
              <button
                type="button"
                onClick={() => downloadQrPng(selectedQr)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#1C202B] dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => downloadQrJpg(selectedQr)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#1C202B] dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download JPG</span>
              </button>
              <button
                type="button"
                onClick={() => downloadQrPdf(selectedQr)}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#991B2D] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Printable PDF</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 dark:border-[#262A36] dark:bg-[#161922]">
            <h3 className="font-sans text-lg font-bold text-slate-900 dark:text-white">
              Edit QR Configuration
            </h3>
            <form onSubmit={handleSaveQrDetails} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">QR Name *</label>
                  <input
                    required
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Unique QR ID *</label>
                  <input
                    required
                    type="text"
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-[#991B2D] focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-rose-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Location Type</label>
                  <select
                    value={editLocationType}
                    onChange={(e) => setEditLocationType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  >
                    <option value="table">Dining Table</option>
                    <option value="takeaway">Takeaway Counter</option>
                    <option value="counter">Espresso / Bar Counter</option>
                    <option value="patio">Patio / Terrace</option>
                    <option value="lounge">Private Lounge</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Table / Station Label</label>
                  <input
                    type="text"
                    value={editTableNumber}
                    onChange={(e) => setEditTableNumber(e.target.value)}
                    placeholder="e.g. 01, Patio-2, Counter A"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Staff Notes</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="accent-[#991B2D]"
                />
                <span>QR Code Active (customers can scan & place orders)</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-[#262A36]">
                {confirmDeleteId === selectedQr.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteQr(selectedQr.id)}
                      className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-[#2E3342] dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedQr.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete QR</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={savingEditQr}
                  className="rounded-xl bg-[#991B2D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
                >
                  {savingEditQr ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ---------- QR ANALYTICS ----------
  if (subView === 'analytics') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => setSubView('stations')}
              className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to QR Stations</span>
            </button>
            <h2 className="font-sans text-xl font-bold text-slate-900 dark:text-white">
              QR Scan & Ordering Analytics
            </h2>
          </div>
        </div>

        {qrAnalytics && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {[
                { label: 'Total QR Codes', value: String(qrAnalytics.summary.totalQrCodes) },
                { label: 'Active QR Codes', value: String(qrAnalytics.summary.activeQrCodes) },
                { label: 'Total QR Scans', value: String(qrAnalytics.summary.totalScans) },
                { label: 'QR Orders Placed', value: String(qrAnalytics.summary.totalQrOrders) },
                { label: 'QR Revenue', value: formatINR(qrAnalytics.summary.totalQrRevenue) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-[#262A36] dark:bg-[#11141B] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3.5">Station</th>
                    <th className="px-4 py-3.5">Code ID</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Scans</th>
                    <th className="px-4 py-3.5 text-right">Orders</th>
                    <th className="px-4 py-3.5 text-right">Conv.</th>
                    <th className="px-4 py-3.5 text-right">Revenue</th>
                    <th className="px-4 py-3.5 text-right">Queue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#262A36]">
                  {qrAnalytics.stations.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/80 dark:hover:bg-[#1C202B]">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{st.name}</td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#991B2D] dark:text-rose-400">
                        {st.code}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className={st.isActive ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-rose-700 dark:text-rose-400'}>
                          {st.isActive ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums dark:text-slate-300">
                        {st.scanCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums dark:text-slate-300">
                        {st.totalOrders}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {st.conversionRate}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-white">
                        {formatINR(st.totalRevenue)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedQrId(st.id);
                            setSubView('orders');
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-[#991B2D] hover:text-[#991B2D] dark:border-[#2E3342] dark:text-slate-200"
                        >
                          Orders
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  }

  // ---------- STATIONS & SEPARATE ORDER SECTIONS ----------
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Select any QR station to view its isolated order queue, print table cards, or generate new QR endpoints.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setSubView('analytics')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200"
          >
            <BarChart2 className="h-4 w-4" />
            <span>QR Analytics</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#991B2D] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#7F1D1D]"
          >
            <Plus className="h-4 w-4" />
            <span>Generate QR Code</span>
          </button>
        </div>
      </div>

      {showCreateForm && (
        <div className="rounded-2xl border border-[#991B2D]/30 bg-white p-6 shadow-xs dark:border-rose-900/50 dark:bg-[#161922]">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#262A36]">
            <h3 className="font-sans text-lg font-bold text-slate-900 dark:text-white">
              Generate New QR Ordering Station
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleCreateQr} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Station / Table Name *</label>
                <input
                  required
                  type="text"
                  value={newQrName}
                  onChange={(e) => setNewQrName(e.target.value)}
                  placeholder="Table 04 — Garden Terrace"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Unique QR ID (Optional)</label>
                <input
                  type="text"
                  value={newQrCode}
                  onChange={(e) => setNewQrCode(e.target.value.toUpperCase())}
                  placeholder="Auto or TABLE04"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-[#991B2D] placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-rose-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Location Type</label>
                <select
                  value={newQrLocationType}
                  onChange={(e) => setNewQrLocationType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                >
                  <option value="table">Table</option>
                  <option value="takeaway">Takeaway</option>
                  <option value="counter">Counter</option>
                  <option value="patio">Patio</option>
                  <option value="lounge">Lounge</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Table / Station Number</label>
                <input
                  type="text"
                  value={newQrTableNumber}
                  onChange={(e) => setNewQrTableNumber(e.target.value)}
                  placeholder="e.g. 04, Counter B, Takeaway"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Notes (Optional)</label>
                <input
                  type="text"
                  value={newQrNotes}
                  onChange={(e) => setNewQrNotes(e.target.value)}
                  placeholder="Outdoor terrace seating"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#262A36]">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-slate-200 px-5 py-2 text-xs font-semibold text-slate-600 dark:border-[#2E3342] dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNewQr}
                className="rounded-xl bg-[#991B2D] px-6 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
              >
                {savingNewQr ? 'Generating...' : 'Create QR Station'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {qrCodes.map((qr) => (
          <div
            key={qr.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300 dark:border-[#262A36] dark:bg-[#161922] dark:hover:border-[#3A4052]"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#991B2D] dark:text-rose-400">{qr.code}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-500 uppercase dark:text-slate-400">{qr.locationType}</span>
                    <span className="text-slate-400">·</span>
                    <button
                      type="button"
                      onClick={() => handleToggleQrActive(qr)}
                      className={
                        qr.isActive
                          ? 'font-semibold text-emerald-700 hover:underline dark:text-emerald-400'
                          : 'font-semibold text-rose-700 hover:underline dark:text-rose-400'
                      }
                    >
                      {qr.isActive ? 'Active' : 'Paused'}
                    </button>
                  </div>
                  <h3 className="mt-1 truncate font-sans text-base font-bold text-slate-900 dark:text-white">
                    {qr.name}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    /menu/{qr.code} · <span className="tabular-nums">{qr.scanCount}</span> scans
                  </p>
                </div>

                <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-1 dark:border-[#2E3342]">
                  <QrPreviewImage code={qr.code} size={64} />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-100 py-3 text-center dark:border-[#262A36]">
                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">New Orders</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-[#991B2D] tabular-nums dark:text-rose-400">
                    {qr.stats?.newOrders ?? 0}
                  </p>
                </div>
                <div className="border-x border-slate-100 dark:border-[#262A36]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Preparing</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-amber-600 tabular-nums dark:text-amber-400">
                    {qr.stats?.preparing ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Completed</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {qr.stats?.completed ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedQrId(qr.id);
                    setSubView('orders');
                  }}
                  className="rounded-xl bg-[#991B2D] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7F1D1D]"
                >
                  Open Orders ({qr.stats?.totalOrders ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedQrId(qr.id);
                    setSubView('details');
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                >
                  Details & Export
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => handleCopyLink(qr.code)}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <Copy className="h-3 w-3" />
                  <span>{copiedCode === qr.code ? 'Copied' : 'Copy Link'}</span>
                </button>
                <button type="button" onClick={() => downloadQrPng(qr)} className="hover:text-slate-900 dark:hover:text-white">
                  PNG
                </button>
                <button type="button" onClick={() => downloadQrJpg(qr)} className="hover:text-slate-900 dark:hover:text-white">
                  JPG
                </button>
                <button type="button" onClick={() => downloadQrPdf(qr)} className="hover:text-slate-900 dark:hover:text-white">
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => printQrCard(qr)}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <Printer className="h-3 w-3" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenQrMenu(qr.code)}
                  className="inline-flex items-center gap-1 font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Preview</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
