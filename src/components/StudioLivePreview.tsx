import { Maximize2, Minimize2, Monitor, Smartphone, Tablet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Category, MenuItem, WebsiteConfig } from '../types.ts';
import { AppRoute } from './Navbar.tsx';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
export type PreviewRoute = Exclude<AppRoute, '/admin' | '/track'> | '/track';

interface StudioLivePreviewProps {
  config: WebsiteConfig;
  categories: Category[];
  items: MenuItem[];
  viewport: PreviewViewport;
  onViewportChange: (v: PreviewViewport) => void;
  route: PreviewRoute;
  onRouteChange: (r: PreviewRoute) => void;
  hasUnpublishedChanges: boolean;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const PREVIEW_PAGES: Array<{ id: PreviewRoute; label: string }> = [
  { id: '/', label: 'Home' },
  { id: '/menu', label: 'Menu' },
  { id: '/about', label: 'About' },
  { id: '/gallery', label: 'Gallery' },
  { id: '/contact', label: 'Contact' },
  { id: '/reservations', label: 'Reservations' },
];

export function StudioLivePreview({
  config,
  categories,
  items,
  viewport,
  onViewportChange,
  route,
  onRouteChange,
  hasUnpublishedChanges,
  fullscreen = false,
  onToggleFullscreen,
}: StudioLivePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [stageWidth, setStageWidth] = useState(640);

  // Measure preview stage container to scale 1280px desktop or 768px tablet cleanly without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageWidth(el.clientWidth || 640);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullscreen]);

  const sendPreviewPayload = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'STUDIO_PREVIEW_UPDATE',
        config,
        categories,
        items,
        route,
      },
      window.location.origin
    );
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'STUDIO_PREVIEW_READY') {
        setIframeReady(true);
        sendPreviewPayload();
      } else if (data.type === 'STUDIO_PREVIEW_ROUTE' && typeof data.route === 'string') {
        onRouteChange(data.route as PreviewRoute);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRouteChange, config, categories, items, route]);

  useEffect(() => {
    if (iframeReady) {
      sendPreviewPayload();
    }
  }, [iframeReady, config, categories, items, route]);

  const targetWidth =
    viewport === 'mobile' ? 390 : viewport === 'tablet' ? 768 : 1280;
  const availableWidth = Math.max(300, stageWidth - 24);
  const scale = Math.min(1, availableWidth / targetWidth);
  const stageHeight = fullscreen ? 760 : 620;
  const internalHeight = Math.round(stageHeight / scale);

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-[#262A36] dark:bg-[#12151D]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Live Preview
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            · {hasUnpublishedChanges ? 'Unpublished Draft' : 'Matches Live Site'}
          </span>
        </div>

        {/* Viewport Switcher */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#2E3342] dark:bg-[#0F1117]">
          {(
            [
              { id: 'desktop', icon: <Monitor className="h-3.5 w-3.5" />, label: 'Desktop' },
              { id: 'tablet', icon: <Tablet className="h-3.5 w-3.5" />, label: 'Tablet' },
              { id: 'mobile', icon: <Smartphone className="h-3.5 w-3.5" />, label: 'Mobile' },
            ] as const
          ).map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => onViewportChange(vp.id)}
              title={`${vp.label} Preview`}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                viewport === vp.id
                  ? 'bg-[#991B2D] text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1C202B]'
              }`}
            >
              {vp.icon}
              <span className="hidden sm:inline">{vp.label}</span>
            </button>
          ))}
        </div>

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={fullscreen ? 'Exit full preview' : 'Expand preview'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{fullscreen ? 'Close' : 'Expand'}</span>
          </button>
        )}
      </div>

      {/* Preview Page Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-1.5 dark:border-[#262A36] dark:bg-[#161922]">
        {PREVIEW_PAGES.map((pg) => (
          <button
            key={pg.id}
            type="button"
            onClick={() => onRouteChange(pg.id)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              route === pg.id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1E222D]'
            }`}
          >
            {pg.label}
          </button>
        ))}
      </div>

      {/* Responsive Iframe Stage */}
      <div
        ref={stageRef}
        style={{ height: `${stageHeight}px` }}
        className="relative flex w-full items-start justify-center overflow-hidden bg-slate-200/70 p-3 dark:bg-[#0A0C10]"
      >
        <div
          style={{
            width: `${targetWidth}px`,
            height: `${internalHeight}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top center',
          }}
          className="shrink-0 overflow-hidden rounded-xl border border-slate-300 bg-black shadow-lg dark:border-[#2E3342]"
        >
          <iframe
            ref={iframeRef}
            src={`${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}/__preview`}
            title="Live Website Design Preview"
            onLoad={() => {
              setIframeReady(true);
              sendPreviewPayload();
            }}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
