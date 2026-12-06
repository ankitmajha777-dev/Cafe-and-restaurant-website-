import { useState } from 'react';
import { formatINR } from '../lib/format.ts';

export function MiniSparkline({
  values,
  color = '#DC2626',
}: {
  values: number[];
  color?: string;
}) {
  const pts = values.length >= 2 ? values : [4, 7, 5, 9, 8, 12];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = Math.max(1, max - min);
  const w = 96;
  const h = 34;

  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = h - 4 - ((v - min) / range) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-24 shrink-0 overflow-visible" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

export function SalesAreaChart({
  series,
  periodLabel,
}: {
  series: Array<{ label: string; revenue: number; orders: number }>;
  periodLabel: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const data = series.length > 0 ? series : [{ label: 'Today', revenue: 0, orders: 0 }];
  const maxRev = Math.max(1000, ...data.map((d) => d.revenue));
  const niceMax = Math.ceil(maxRev / 1000) * 1000;

  const w = 600;
  const h = 210;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const chartW = w - padLeft - padRight;
  const chartH = h - padTop - padBottom;

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - (d.revenue / niceMax) * chartH;
    return { x, y, ...d };
  });

  // Smooth cubic bezier path
  const linePath = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`
      : '';

  const activeIdx = hoverIdx !== null && points[hoverIdx] ? hoverIdx : points.length - 1;
  const activePt = points[activeIdx];

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative mt-4">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-56 w-full select-none"
        role="img"
        aria-label={`Sales revenue ${periodLabel} chart`}
      >
        <defs>
          <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DC2626" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((ratio) => {
          const y = padTop + chartH - ratio * chartH;
          const val = Math.round(niceMax * ratio);
          const formatted = val >= 1000 ? `${Math.round(val / 1000)}k` : String(val);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={w - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {formatted}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#salesAreaGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#DC2626"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}

        {points.map((pt, idx) => (
          <g
            key={pt.label}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          >
            <rect
              x={pt.x - 18}
              y={padTop}
              width={36}
              height={chartH + 20}
              fill="transparent"
            />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={activeIdx === idx ? 5 : 3.5}
              fill={activeIdx === idx ? '#DC2626' : '#FFFFFF'}
              stroke="#DC2626"
              strokeWidth="2"
            />
            <text
              x={pt.x}
              y={h - 6}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-medium"
            >
              {pt.label}
            </text>
          </g>
        ))}
      </svg>

      {activePt && (
        <div className="pointer-events-none absolute right-3 top-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-right shadow-sm dark:border-[#2E3342] dark:bg-[#0F1117]">
          <p className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-white">
            {formatINR(activePt.revenue)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {activePt.label} · {activePt.orders} {activePt.orders === 1 ? 'order' : 'orders'}
          </p>
        </div>
      )}
    </div>
  );
}

export function OrderStatusDonut({
  totalOrders,
  completed,
  preparing,
  placed,
  rejected,
}: {
  totalOrders: number;
  completed: number;
  preparing: number;
  placed: number;
  rejected: number;
}) {
  const sum = Math.max(1, completed + preparing + placed + rejected);
  const segments = [
    { label: 'Completed', count: completed, color: '#10B981' },
    { label: 'Preparing', count: preparing, color: '#F59E0B' },
    { label: 'New / Placed', count: placed, color: '#94A3B8' },
    { label: 'Declined', count: rejected, color: '#EF4444' },
  ];

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="16"
            className="text-slate-100 dark:text-[#232734]"
          />
          {totalOrders > 0 &&
            segments.map((seg) => {
              if (seg.count === 0) return null;
              const segLen = (seg.count / sum) * circumference;
              const dashArray = `${segLen} ${circumference - segLen}`;
              const dashOffset = -offset;
              offset += segLen;
              return (
                <circle
                  key={seg.label}
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
            {totalOrders}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Total Orders</span>
        </div>
      </div>

      <div className="w-full space-y-2.5">
        {segments.map((seg) => {
          const pct = totalOrders > 0 ? Math.round((seg.count / sum) * 100) : 0;
          return (
            <div key={seg.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-slate-600 dark:text-slate-300">{seg.label}</span>
              </div>
              <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
