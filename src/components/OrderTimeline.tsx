import { Archive, BookmarkCheck, CheckCircle2, ChefHat, Clock, PackageCheck, XCircle } from 'lucide-react';
import { formatDateTime, getOrderStatusLabel } from '../lib/format.ts';

export interface TimelineEntry {
  id?: number | string;
  status: string;
  changedBy: string;
  note?: string | null;
  createdAt: string;
}

interface OrderTimelineProps {
  entries: TimelineEntry[];
  orderType?: string;
  acceptedAt?: string | null;
  expiresAt?: string | null;
  isArchived?: boolean;
}

function getTimelineNodeStyle(status: string, note?: string | null) {
  const isSavedNote = note?.toLowerCase().includes('saved order snapshot');
  if (isSavedNote) {
    return {
      icon: <BookmarkCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />,
      ring: 'border-indigo-300 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/50',
      labelClass: 'text-indigo-700 dark:text-indigo-300',
    };
  }
  switch (status) {
    case 'accepted':
      return {
        icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
        ring: 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/50',
        labelClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'preparing':
      return {
        icon: <ChefHat className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />,
        ring: 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/50',
        labelClass: 'text-amber-700 dark:text-amber-400',
      };
    case 'ready':
    case 'completed':
    case 'delivered':
      return {
        icon: <PackageCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
        ring: 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/50',
        labelClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'rejected':
      return {
        icon: <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />,
        ring: 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50',
        labelClass: 'text-rose-700 dark:text-rose-400',
      };
    case 'archived':
      return {
        icon: <Archive className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />,
        ring: 'border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800',
        labelClass: 'text-slate-700 dark:text-slate-300',
      };
    default:
      return {
        icon: <Clock className="h-3.5 w-3.5 text-[#991B2D] dark:text-rose-400" />,
        ring: 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40',
        labelClass: 'text-[#991B2D] dark:text-rose-300',
      };
  }
}

export function OrderTimeline({
  entries,
  orderType,
  acceptedAt,
  expiresAt,
  isArchived,
}: OrderTimelineProps) {
  if (!entries || entries.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        No timeline events recorded yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {(acceptedAt || isArchived) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-[#262A36] dark:bg-[#0F1117] dark:text-slate-300">
          {acceptedAt && (
            <span>
              Accepted: <strong className="font-mono tabular-nums">{formatDateTime(acceptedAt)}</strong>
            </span>
          )}
          {expiresAt && !isArchived && (
            <span>
              Product Auto-Removal:{' '}
              <strong className="font-mono tabular-nums">{formatDateTime(expiresAt)}</strong>
            </span>
          )}
          {isArchived && (
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              Products removed after 1-day window · Total Price preserved
            </span>
          )}
        </div>
      )}

      <ol className="relative ml-3 space-y-4 border-l border-slate-200 pl-5 dark:border-[#2E3342]">
        {entries.map((entry, idx) => {
          const style = getTimelineNodeStyle(entry.status, entry.note);
          const isSavedSnapshot = entry.note?.toLowerCase().includes('saved order snapshot');
          return (
            <li key={entry.id ?? `${entry.status}-${entry.createdAt}-${idx}`} className="relative">
              <span
                className={`absolute -left-[29px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full border ${style.ring}`}
              >
                {style.icon}
              </span>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className={`text-xs font-semibold ${style.labelClass}`}>
                  {isSavedSnapshot
                    ? 'Saved to Order History'
                    : getOrderStatusLabel(entry.status, orderType)}
                </p>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                  {formatDateTime(entry.createdAt)}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {entry.note || `Updated by ${entry.changedBy}`}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                Actor: {entry.changedBy}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
