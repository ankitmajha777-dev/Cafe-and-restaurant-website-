import {
  Archive,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDateTime, formatINR, getOrderStatusLabel, getOrderTypeLabel } from '../lib/format.ts';
import { OrderRecord, OrderStatus } from '../types.ts';
import { OrderTimeline } from './OrderTimeline.tsx';

interface AdminOrderCardProps {
  order: OrderRecord;
  onUpdateStatus: (orderId: number, status: OrderStatus) => Promise<void> | void;
  onSaveHistory?: (order: OrderRecord) => Promise<void> | void;
  onDeleteOrder?: (order: OrderRecord) => void;
  savingHistory?: boolean;
}

export function getStatusTextClass(status: string): string {
  switch (status) {
    case 'completed':
    case 'delivered':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'preparing':
    case 'accepted':
    case 'ready':
      return 'text-amber-700 dark:text-amber-400';
    case 'rejected':
      return 'text-rose-700 dark:text-rose-400';
    case 'archived':
      return 'text-slate-600 dark:text-slate-400';
    default:
      return 'text-[#991B2D] dark:text-rose-300';
  }
}

function formatRemainingWindow(expiresAtIso: string, nowMs: number): string {
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return 'Expiring shortly';
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export function AdminOrderCard({
  order,
  onUpdateStatus,
  onSaveHistory,
  onDeleteOrder,
  savingHistory = false,
}: AdminOrderCardProps) {
  const [showTimeline, setShowTimeline] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!order.expiresAt || order.isArchived) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [order.expiresAt, order.isArchived]);

  const isArchived = Boolean(order.isArchived);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors dark:border-[#262A36] dark:bg-[#161922]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-[#262A36]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-white">
              {order.orderCode}
            </span>
            <span className="text-slate-400 dark:text-slate-500">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {formatDateTime(order.createdAt)}
            </span>
            <span className="text-slate-400 dark:text-slate-500">·</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {getOrderTypeLabel(order.orderType)}
            </span>
            {order.qrCodeRef && (
              <>
                <span className="text-slate-400 dark:text-slate-500">·</span>
                <span className="font-mono font-semibold text-[#991B2D] dark:text-rose-400">
                  QR {order.qrCodeRef}
                  {order.tableNumber ? ` (Table ${order.tableNumber})` : ''}
                </span>
              </>
            )}
          </div>

          <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
            {order.customerName || 'Table Guest'}
            {(order.customerPhone || order.customerEmail) && (
              <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                {order.customerEmail ? ` · ${order.customerEmail}` : ''}
              </span>
            )}
          </p>

          {order.deliveryAddress && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Address: {order.deliveryAddress}
            </p>
          )}
          {order.notes && (
            <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              Kitchen Note: {order.notes}
            </p>
          )}

          {/* 1-Day Retention / Price-Only Indicator */}
          {isArchived ? (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <Archive className="h-3.5 w-3.5 shrink-0" />
              <span>
                Price-Only Record · Products removed after 24h ({order.archivedAt ? formatDateTime(order.archivedAt) : 'Archived'})
              </span>
            </div>
          ) : (
            order.acceptedAt &&
            order.expiresAt && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 tabular-nums dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  1-Day Active Products · {formatRemainingWindow(order.expiresAt, nowMs)}
                </span>
              </div>
            )
          )}
        </div>

        <div className="text-right">
          <p className="font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
            {formatINR(order.totalAmount)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {order.paymentMethod === 'online'
              ? 'Razorpay'
              : order.orderType === 'dine_in'
                ? 'Pay at Table'
                : 'COD'}{' '}
            ·{' '}
            <span
              className={
                order.paymentStatus === 'paid'
                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                  : 'font-semibold text-amber-700 dark:text-amber-400'
              }
            >
              {order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
            </span>
          </p>
          <p className={`mt-1 text-xs font-semibold ${getStatusTextClass(order.status)}`}>
            {getOrderStatusLabel(order.status, order.orderType)}
          </p>
        </div>
      </div>

      {/* Ordered Items OR Price-Only Retention Summary */}
      {isArchived ? (
        <div className="my-4 flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-[#2E3342] dark:bg-[#0F1117]">
          <span className="text-slate-600 dark:text-slate-300">
            Product line items automatically cleared after 1-day acceptance period. Order total retained:
          </span>
          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
            {formatINR(order.totalAmount)}
          </span>
        </div>
      ) : (
        <div className="my-4 space-y-1.5 text-sm">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between text-slate-700 dark:text-slate-300">
              <span>
                {item.quantity} × {item.itemName}
              </span>
              <span className="font-mono text-xs font-medium text-slate-900 tabular-nums dark:text-slate-200">
                {formatINR(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Workflow Controls */}
      {order.id && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-[#262A36]">
          <div className="flex flex-wrap gap-2">
            {!isArchived && order.status === 'placed' && (
              <>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(order.id!, 'accepted')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#991B2D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#7F1D1D]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Accept</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(order.id!, 'rejected')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 px-3.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reject</span>
                </button>
              </>
            )}
            {!isArchived && order.status === 'accepted' && (
              <button
                type="button"
                onClick={() => onUpdateStatus(order.id!, 'preparing')}
                className="min-h-[36px] rounded-lg bg-[#991B2D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#7F1D1D]"
              >
                Mark Preparing
              </button>
            )}
            {!isArchived && order.status === 'preparing' && (
              <button
                type="button"
                onClick={() => onUpdateStatus(order.id!, 'ready')}
                className="min-h-[36px] rounded-lg bg-[#991B2D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#7F1D1D]"
              >
                Mark Ready
              </button>
            )}
            {!isArchived && order.status === 'ready' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateStatus(order.id!, order.orderType === 'delivery' ? 'delivered' : 'completed')
                }
                className="min-h-[36px] rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
              >
                {order.orderType === 'delivery' ? 'Mark Delivered' : 'Mark Completed'}
              </button>
            )}

            {order.statusHistory && order.statusHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTimeline((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-[#2E3342] dark:text-slate-300 dark:hover:text-white"
              >
                <span>Timeline ({order.statusHistory.length})</span>
                {showTimeline ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            )}

            {onSaveHistory && (
              <button
                type="button"
                disabled={savingHistory}
                onClick={() => onSaveHistory(order)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:border-[#991B2D] hover:text-[#991B2D] disabled:opacity-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:border-rose-400 dark:hover:text-rose-400"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>{savingHistory ? 'Saving...' : 'Save History'}</span>
              </button>
            )}

            {onDeleteOrder && (
              <button
                type="button"
                onClick={() => onDeleteOrder(order)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>

          {!isArchived && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 dark:text-slate-400">Status:</label>
              <select
                value={order.status}
                onChange={(e) => onUpdateStatus(order.id!, e.target.value as OrderStatus)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
              >
                <option value="placed">Order Placed</option>
                <option value="accepted">Accepted (24h)</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready</option>
                <option value="completed">Completed</option>
                <option value="delivered">Delivered</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          )}
        </div>
      )}

      {showTimeline && order.statusHistory && order.statusHistory.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-[#262A36]">
          <OrderTimeline
            entries={order.statusHistory}
            orderType={order.orderType}
            acceptedAt={order.acceptedAt}
            expiresAt={order.expiresAt}
            isArchived={order.isArchived}
          />
        </div>
      )}
    </div>
  );
}
