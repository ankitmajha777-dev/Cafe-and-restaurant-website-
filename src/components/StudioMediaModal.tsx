import { Check, Copy, Image as ImageIcon, Trash2, Upload, X } from 'lucide-react';
import React, { useState } from 'react';
import { MediaAssetRecord } from '../types.ts';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmTone?: 'danger' | 'primary';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  confirmTone = 'primary',
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#262A36] dark:bg-[#161922]">
        <h3 className="font-sans text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {message}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1E222D]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
              confirmTone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#991B2D] hover:bg-[#7F1D1D]'
            }`}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ImageFieldPickerProps {
  label: string;
  value: string | null | undefined;
  onChange: (url: string) => void;
  onUploadFile: (file: File) => Promise<string>;
  onOpenLibrary: () => void;
  allowClear?: boolean;
  helperText?: string;
}

export function ImageFieldPicker({
  label,
  value,
  onChange,
  onUploadFile,
  onOpenLibrary,
  allowClear = false,
  helperText,
}: ImageFieldPickerProps) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await onUploadFile(file);
      onChange(url);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {value ? (
          <img
            src={value}
            alt={label}
            referrerPolicy="no-referrer"
            className="h-11 w-14 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-[#2E3342]"
          />
        ) : (
          <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400 dark:border-[#2E3342] dark:bg-[#0F1117]">
            <ImageIcon className="h-4 w-4" />
          </div>
        )}
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/api/media/... or https://..."
          className="min-w-[140px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
        />
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200">
          <Upload className="h-3.5 w-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleFile}
            className="hidden"
          />
        </label>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200"
        >
          Library
        </button>
        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Clear image"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:text-rose-600 dark:border-[#2E3342] dark:text-slate-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {helperText && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{helperText}</p>
      )}
    </div>
  );
}

const BUILTIN_IMAGES = [
  { label: 'Hero Dining Salon', url: '/src/assets/images/hero_celestial_dining_1796042338650.jpg' },
  { label: 'Chef Atelier Plating', url: '/src/assets/images/story_chef_atelier_1796042339091.jpg' },
  { label: 'A5 Wagyu Tenderloin', url: '/src/assets/images/dish_truffle_wagyu_1796042337686.jpg' },
  { label: 'Artisan Truffle Pizza', url: '/src/assets/images/dish_artisan_pizza_1796042339676.jpg' },
  { label: 'Valrhona 24k Sphere', url: '/src/assets/images/dish_gold_dessert_1796042340095.jpg' },
  { label: 'Saffron Botanical Elixir', url: '/src/assets/images/dish_craft_cocktail_1796042341414.jpg' },
];

interface StudioMediaModalProps {
  open: boolean;
  media: MediaAssetRecord[];
  onClose: () => void;
  onSelectUrl: (url: string) => void;
  onUploadFile: (file: File) => Promise<string>;
  onDeleteMedia: (id: number) => Promise<void>;
}

export function StudioMediaModal({
  open,
  media,
  onClose,
  onSelectUrl,
  onUploadFile,
  onDeleteMedia,
}: StudioMediaModalProps) {
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MediaAssetRecord | null>(null);

  if (!open) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await onUploadFile(file);
      onSelectUrl(url);
      onClose();
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-[#262A36] dark:bg-[#161922]">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-[#262A36]">
          <div>
            <h3 className="font-sans text-lg font-bold text-slate-900 dark:text-white">
              Image Upload Manager
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a photograph or upload PNG, JPG, WEBP, or sanitized SVG (max 4 MB).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:text-slate-900 dark:border-[#2E3342] dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Uploaded Assets */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Uploaded Library ({media.length})
            </p>
            {media.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-[#2E3342] dark:text-slate-400">
                No custom images uploaded yet. Click Upload Image above to add logos, favicons, heroes, or gallery photos.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {media.map((item) => (
                  <div
                    key={item.id}
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-[#2E3342] dark:bg-[#0F1117]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectUrl(item.url);
                        onClose();
                      }}
                      className="block aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-[#161922]"
                    >
                      <img
                        src={item.url}
                        alt={item.filename}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    </button>
                    <div className="flex items-center justify-between gap-2 p-2.5 text-xs">
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {item.filename}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          title="Copy image URL"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.url);
                            setCopiedId(item.url);
                            window.setTimeout(() => setCopiedId(null), 1400);
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-[#1E222D]"
                        >
                          {copiedId === item.url ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Delete image"
                          onClick={() => setPendingDelete(item)}
                          className="rounded p-1 text-slate-500 hover:text-rose-600 dark:text-slate-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Curated Studio Assets */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Curated Studio Photography
            </p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {BUILTIN_IMAGES.map((asset) => (
                <button
                  key={asset.url}
                  type="button"
                  onClick={() => {
                    onSelectUrl(asset.url);
                    onClose();
                  }}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition-colors hover:border-[#991B2D] dark:border-[#2E3342] dark:bg-[#0F1117]"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={asset.url}
                      alt={asset.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                  </div>
                  <p className="truncate px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                    {asset.label}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete Uploaded Image?"
        message={`Remove "${pendingDelete?.filename || ''}" from the media library? Any sections referencing this URL will fall back to default visuals.`}
        confirmLabel="Delete Image"
        confirmTone="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete) {
            await onDeleteMedia(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
