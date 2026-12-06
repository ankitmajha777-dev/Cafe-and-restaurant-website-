import {
  Check,
  Copy,
  Eye,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Monitor,
  Palette,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Tablet,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  applyTemplatePresetToConfig,
  createDefaultWebsiteConfig,
  normalizeWebsiteConfig,
  TEMPLATE_PRESETS,
} from '../lib/websiteDefaults.ts';
import {
  Category,
  MediaAssetRecord,
  MenuItem,
  TemplateId,
  WebsiteConfig,
  WebsiteDraftRecord,
  WebsiteSettingsPayload,
} from '../types.ts';
import {
  BrandingEditorPanel,
  ContentEditorPanel,
  LayoutEditorPanel,
} from './StudioContentEditors.tsx';
import { PreviewRoute, PreviewViewport, StudioLivePreview } from './StudioLivePreview.tsx';
import { ConfirmDialog, StudioMediaModal } from './StudioMediaModal.tsx';

type StudioTab = 'templates' | 'branding' | 'content' | 'layout' | 'drafts';

interface AdminDesignStudioProps {
  authedFetch: (url: string, options?: RequestInit) => Promise<any>;
  categories: Category[];
  menuItems: MenuItem[];
  onRefreshCatalog: () => Promise<void>;
  onWebsitePublished: () => void;
}

export function AdminDesignStudio({
  authedFetch,
  categories,
  menuItems,
  onRefreshCatalog,
  onWebsitePublished,
}: AdminDesignStudioProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [draftConfig, setDraftConfig] = useState<WebsiteConfig>(() =>
    createDefaultWebsiteConfig('dark-premium')
  );
  const [publishedConfig, setPublishedConfig] = useState<WebsiteConfig>(() =>
    createDefaultWebsiteConfig('dark-premium')
  );
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<WebsiteDraftRecord[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetRecord[]>([]);

  // Undo / Redo stacks
  const [pastHistory, setPastHistory] = useState<WebsiteConfig[]>([]);
  const [futureHistory, setFutureHistory] = useState<WebsiteConfig[]>([]);

  // Studio UI controls
  const [activeTab, setActiveTab] = useState<StudioTab>('templates');
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [previewRoute, setPreviewRoute] = useState<PreviewRoute>('/');
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  // Modals & confirmations
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaSelectCallback, setMediaSelectCallback] = useState<((url: string) => void) | null>(
    null
  );
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [pendingDeleteDraft, setPendingDeleteDraft] = useState<WebsiteDraftRecord | null>(null);

  // Named Draft creation
  const [newDraftName, setNewDraftName] = useState('');
  const [savingNamedDraft, setSavingNamedDraft] = useState(false);

  const flashSuccess = useCallback((msg: string) => {
    setStatusMessage(msg);
    setErrorMessage(null);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const applySettingsPayload = useCallback((payload: WebsiteSettingsPayload) => {
    setDraftConfig(normalizeWebsiteConfig(payload.draftConfig));
    setPublishedConfig(normalizeWebsiteConfig(payload.publishedConfig));
    setPublishedAt(payload.publishedAt || null);
    setSavedDrafts(payload.drafts || []);
    setMediaAssets(payload.media || []);
  }, []);

  const loadWebsiteStudio = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const payload = (await authedFetch('/api/admin/website')) as WebsiteSettingsPayload;
      applySettingsPayload(payload);
      setPastHistory([]);
      setFutureHistory([]);
    } catch (err: any) {
      setErrorMessage(err.message || 'Unable to load Website Design Studio.');
    } finally {
      setLoading(false);
    }
  }, [authedFetch, applySettingsPayload]);

  useEffect(() => {
    loadWebsiteStudio();
  }, [loadWebsiteStudio]);

  const updateDraft = useCallback((updater: (prev: WebsiteConfig) => WebsiteConfig) => {
    setDraftConfig((prev) => {
      const next = updater(prev);
      setPastHistory((past) => [...past.slice(-29), prev]);
      setFutureHistory([]);
      return next;
    });
  }, []);

  const handleUndo = () => {
    if (pastHistory.length === 0) return;
    const previous = pastHistory[pastHistory.length - 1];
    setPastHistory((p) => p.slice(0, -1));
    setFutureHistory((f) => [draftConfig, ...f.slice(0, 29)]);
    setDraftConfig(previous);
  };

  const handleRedo = () => {
    if (futureHistory.length === 0) return;
    const next = futureHistory[0];
    setFutureHistory((f) => f.slice(1));
    setPastHistory((p) => [...p.slice(-29), draftConfig]);
    setDraftConfig(next);
  };

  const hasUnpublishedChanges = useMemo(() => {
    return JSON.stringify(draftConfig) !== JSON.stringify(publishedConfig);
  }, [draftConfig, publishedConfig]);

  const handleSelectTemplate = (templateId: TemplateId) => {
    updateDraft((prev) => applyTemplatePresetToConfig(prev, templateId));
    const preset = TEMPLATE_PRESETS.find((t) => t.id === templateId);
    flashSuccess(`Switched preview to "${preset?.name || templateId}". Click Save Changes or Publish Website to apply.`);
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const payload = (await authedFetch('/api/admin/website/draft', {
        method: 'PUT',
        body: JSON.stringify({ config: draftConfig }),
      })) as WebsiteSettingsPayload;
      applySettingsPayload(payload);
      flashSuccess('Draft changes saved securely. Click Publish Website when ready to go live.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishWebsite = async () => {
    if (publishing) return;
    setPublishing(true);
    setErrorMessage(null);
    try {
      const payload = (await authedFetch('/api/admin/website/publish', {
        method: 'POST',
        body: JSON.stringify({ config: draftConfig }),
      })) as WebsiteSettingsPayload;
      applySettingsPayload(payload);
      setConfirmPublishOpen(false);
      onWebsitePublished();
      flashSuccess('Website published! All live customer pages are updated immediately.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to publish website.');
    } finally {
      setPublishing(false);
    }
  };

  const handleResetToDefault = async () => {
    if (resetting) return;
    setResetting(true);
    setErrorMessage(null);
    try {
      const payload = (await authedFetch('/api/admin/website/reset', {
        method: 'POST',
        body: JSON.stringify({ templateId: draftConfig.templateId }),
      })) as WebsiteSettingsPayload;
      setPastHistory((p) => [...p.slice(-29), draftConfig]);
      setFutureHistory([]);
      applySettingsPayload(payload);
      setConfirmResetOpen(false);
      flashSuccess('Draft reset to clean template defaults.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reset design.');
    } finally {
      setResetting(false);
    }
  };

  const handleSaveNamedDraft = async (e?: React.FormEvent, overrideName?: string) => {
    if (e) e.preventDefault();
    const cleanName = (overrideName ?? newDraftName).trim();
    if (cleanName.length < 2 || savingNamedDraft) return;
    setSavingNamedDraft(true);
    setErrorMessage(null);
    try {
      const payload = (await authedFetch('/api/admin/website/drafts', {
        method: 'POST',
        body: JSON.stringify({ name: cleanName, config: draftConfig }),
      })) as WebsiteSettingsPayload;
      setSavedDrafts(payload.drafts || []);
      if (!overrideName) setNewDraftName('');
      flashSuccess(`Saved snapshot "${cleanName}".`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not save named draft.');
    } finally {
      setSavingNamedDraft(false);
    }
  };

  const handleDuplicateCurrent = async () => {
    const presetName =
      TEMPLATE_PRESETS.find((t) => t.id === draftConfig.templateId)?.name ||
      draftConfig.templateId;
    const copyName = `Copy of ${presetName} (${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })})`;
    await handleSaveNamedDraft(undefined, copyName);
  };

  const handleLoadNamedDraft = async (draft: WebsiteDraftRecord) => {
    try {
      const payload = (await authedFetch(`/api/admin/website/drafts/${draft.id}/load`, {
        method: 'POST',
      })) as WebsiteSettingsPayload;
      setPastHistory((p) => [...p.slice(-29), draftConfig]);
      setFutureHistory([]);
      applySettingsPayload(payload);
      flashSuccess(`Loaded "${draft.name}" into active draft editor.`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load saved draft.');
    }
  };

  const handleDeleteNamedDraft = async () => {
    if (!pendingDeleteDraft) return;
    try {
      const payload = (await authedFetch(
        `/api/admin/website/drafts/${pendingDeleteDraft.id}`,
        { method: 'DELETE' }
      )) as WebsiteSettingsPayload;
      setSavedDrafts(payload.drafts || []);
      flashSuccess(`Deleted draft "${pendingDeleteDraft.name}".`);
      setPendingDeleteDraft(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete draft.');
    }
  };

  const handleUploadFile = useCallback(
    async (file: File): Promise<string> => {
      setErrorMessage(null);
      const reader = new FileReader();
      const dataBase64: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const resp = await authedFetch('/api/admin/upload-image', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64,
        }),
      });

      const mediaResp = await authedFetch('/api/admin/media').catch(() => null);
      if (mediaResp?.media) {
        setMediaAssets(mediaResp.media);
      }
      flashSuccess(`Uploaded "${resp.filename}".`);
      return resp.url as string;
    },
    [authedFetch, flashSuccess]
  );

  const handleDeleteMedia = useCallback(
    async (id: number) => {
      try {
        await authedFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
        setMediaAssets((prev) => prev.filter((m) => m.id !== id));
        flashSuccess('Removed image from media library.');
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to delete image.');
      }
    },
    [authedFetch, flashSuccess]
  );

  const openLibraryFor = useCallback((cb: (url: string) => void) => {
    setMediaSelectCallback(() => cb);
    setMediaModalOpen(true);
  }, []);

  const handleQuickUpdateMenuItem = async (id: number, patch: Partial<MenuItem>) => {
    try {
      await authedFetch(`/api/admin/menu/items/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await onRefreshCatalog();
      flashSuccess('Menu dish updated.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update menu dish.');
    }
  };

  const handleQuickAddCategory = async (name: string) => {
    try {
      await authedFetch('/api/admin/menu/categories', {
        method: 'POST',
        body: JSON.stringify({ name, displayOrder: categories.length + 1 }),
      });
      await onRefreshCatalog();
      flashSuccess(`Added category "${name}".`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to add category.');
    }
  };

  const handleQuickDeleteCategory = async (id: number) => {
    try {
      await authedFetch(`/api/admin/menu/categories/${id}`, { method: 'DELETE' });
      await onRefreshCatalog();
      flashSuccess('Category deleted.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete category.');
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading Website Design Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Studio Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Global Design & Theme Studio
            </h2>
            <span
              className={`text-xs font-semibold ${
                hasUnpublishedChanges
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              · {hasUnpublishedChanges ? 'Draft modified' : 'Published & Live'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active template:{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {TEMPLATE_PRESETS.find((t) => t.id === draftConfig.templateId)?.name}
            </span>
            {publishedAt && (
              <span> · Last published {new Date(publishedAt).toLocaleString()}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pastHistory.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1E222D]"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            disabled={futureHistory.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1E222D]"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Redo</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1E222D]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setFullscreenPreview(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1E222D]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Website</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:border-white dark:bg-white dark:text-slate-900"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => setConfirmPublishOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish Website'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {/* Studio Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        {(
          [
            {
              id: 'templates',
              label: '5 Design Templates',
              icon: <LayoutTemplate className="h-4 w-4" />,
            },
            { id: 'branding', label: 'Branding & Colours', icon: <Palette className="h-4 w-4" /> },
            { id: 'content', label: 'Page Content Editor', icon: <Type className="h-4 w-4" /> },
            { id: 'layout', label: 'Layout & Sections', icon: <Layers className="h-4 w-4" /> },
            {
              id: 'drafts',
              label: `Drafts & Media (${savedDrafts.length})`,
              icon: <FolderOpen className="h-4 w-4" />,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[#991B2D] text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E222D]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Main Split Editor + Live Preview */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Left Editor Workspace */}
        <div className="space-y-5 xl:col-span-6">
          {/* TAB 1: 5 DESIGN TEMPLATES */}
          {activeTab === 'templates' && (
            <div className="space-y-4">
              {TEMPLATE_PRESETS.map((preset) => {
                const isSelected = draftConfig.templateId === preset.id;
                const isPublishedTemplate = publishedConfig.templateId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`rounded-2xl border p-5 transition-colors ${
                      isSelected
                        ? 'border-[#991B2D] bg-white shadow-sm dark:border-rose-500 dark:bg-[#161922]'
                        : 'border-slate-200 bg-white dark:border-[#262A36] dark:bg-[#161922]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {preset.name}
                          </h3>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B2D] dark:text-rose-400">
                              <Check className="h-3.5 w-3.5" />
                              Active Design
                            </span>
                          )}
                          {isPublishedTemplate && !isSelected && (
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              · Currently Live
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {preset.subtitle}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {preset.description}
                        </p>
                      </div>

                      {/* Palette Swatches */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {preset.swatches.map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            style={{ backgroundColor: hex }}
                            className="h-6 w-6 rounded-full border border-slate-300 shadow-xs dark:border-slate-600"
                          />
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-[#262A36]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-[11px] font-semibold text-slate-400 uppercase">
                          Preview:
                        </span>
                        {(
                          [
                            { vp: 'desktop', label: 'Desktop', icon: <Monitor className="h-3 w-3" /> },
                            { vp: 'tablet', label: 'Tablet', icon: <Tablet className="h-3 w-3" /> },
                            { vp: 'mobile', label: 'Mobile', icon: <Smartphone className="h-3 w-3" /> },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.vp}
                            type="button"
                            onClick={() => {
                              handleSelectTemplate(preset.id);
                              setViewport(item.vp);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-300 dark:hover:bg-[#1E222D]"
                          >
                            {item.icon}
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectTemplate(preset.id)}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                            : 'bg-[#991B2D] text-white hover:bg-[#7F1D1D]'
                        }`}
                      >
                        {isSelected ? 'Selected in Preview' : 'Select Design'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: BRANDING */}
          {activeTab === 'branding' && (
            <BrandingEditorPanel
              config={draftConfig}
              onChange={updateDraft}
              onUploadFile={handleUploadFile}
              openLibraryFor={openLibraryFor}
            />
          )}

          {/* TAB 3: CONTENT */}
          {activeTab === 'content' && (
            <ContentEditorPanel
              config={draftConfig}
              categories={categories}
              menuItems={menuItems}
              onChange={updateDraft}
              onUploadFile={handleUploadFile}
              openLibraryFor={openLibraryFor}
              onQuickUpdateMenuItem={handleQuickUpdateMenuItem}
              onQuickAddCategory={handleQuickAddCategory}
              onQuickDeleteCategory={handleQuickDeleteCategory}
            />
          )}

          {/* TAB 4: LAYOUT */}
          {activeTab === 'layout' && (
            <LayoutEditorPanel
              config={draftConfig}
              onChange={updateDraft}
              onUploadFile={handleUploadFile}
              openLibraryFor={openLibraryFor}
            />
          )}

          {/* TAB 5: DRAFTS & MEDIA MANAGER */}
          {activeTab === 'drafts' && (
            <div className="space-y-5">
              {/* Save Named Draft / Duplicate */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Save & Duplicate Design Drafts
                  </h3>
                  <button
                    type="button"
                    onClick={handleDuplicateCurrent}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1E222D]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Duplicate Current Design</span>
                  </button>
                </div>

                <form onSubmit={(e) => handleSaveNamedDraft(e)} className="mt-4 flex gap-2">
                  <input
                    required
                    type="text"
                    value={newDraftName}
                    onChange={(e) => setNewDraftName(e.target.value)}
                    placeholder="Draft snapshot name (e.g. Diwali Tasting Theme)"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={savingNamedDraft}
                    className="rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
                  >
                    {savingNamedDraft ? 'Saving...' : 'Save Snapshot'}
                  </button>
                </form>

                <div className="mt-4 space-y-2.5">
                  {savedDrafts.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-[#2E3342] dark:text-slate-400">
                      No named drafts saved yet. Save a snapshot above to switch cleanly between seasonal themes.
                    </p>
                  ) : (
                    savedDrafts.map((draft) => (
                      <div
                        key={draft.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#2E3342] dark:bg-[#0F1117]"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {draft.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {TEMPLATE_PRESETS.find((t) => t.id === draft.templateId)?.name ||
                              draft.templateId}{' '}
                            · {new Date(draft.updatedAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadNamedDraft(draft)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200"
                          >
                            Load Draft
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteDraft(draft)}
                            title="Delete saved draft"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-rose-600 dark:border-[#2E3342] dark:bg-[#161922]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Image Upload Manager Summary */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Uploaded Image Library ({mediaAssets.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Manage logos, favicons, hero photography, and gallery assets.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLibraryFor(() => {})}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Open Media Manager</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sticky Real-Time Preview */}
        <div className="xl:sticky xl:top-20 xl:col-span-6">
          <StudioLivePreview
            config={draftConfig}
            categories={categories}
            items={menuItems}
            viewport={viewport}
            onViewportChange={setViewport}
            route={previewRoute}
            onRouteChange={setPreviewRoute}
            hasUnpublishedChanges={hasUnpublishedChanges}
            onToggleFullscreen={() => setFullscreenPreview(true)}
          />
        </div>
      </div>

      {/* Fullscreen Preview Modal */}
      {fullscreenPreview && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/80 p-4 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3">
            <div className="flex items-center justify-between text-white">
              <div>
                <p className="text-sm font-bold">Full Website Draft Preview</p>
                <p className="text-xs text-slate-300">
                  Interactive zero-reload preview across Desktop, Tablet, and Mobile viewports.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullscreenPreview(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
                <span>Close Preview</span>
              </button>
            </div>

            <StudioLivePreview
              config={draftConfig}
              categories={categories}
              items={menuItems}
              viewport={viewport}
              onViewportChange={setViewport}
              route={previewRoute}
              onRouteChange={setPreviewRoute}
              hasUnpublishedChanges={hasUnpublishedChanges}
              fullscreen
              onToggleFullscreen={() => setFullscreenPreview(false)}
            />
          </div>
        </div>
      )}

      {/* Media Library Modal */}
      <StudioMediaModal
        open={mediaModalOpen}
        media={mediaAssets}
        onClose={() => setMediaModalOpen(false)}
        onSelectUrl={(url) => {
          if (mediaSelectCallback) mediaSelectCallback(url);
        }}
        onUploadFile={handleUploadFile}
        onDeleteMedia={handleDeleteMedia}
      />

      {/* Publish Confirmation Dialog */}
      <ConfirmDialog
        open={confirmPublishOpen}
        title="Publish Website Design Live?"
        message="This will immediately update the live public storefront (all pages, active template, branding, content, and layout) for every guest."
        confirmLabel="Publish Live Now"
        busy={publishing}
        onCancel={() => setConfirmPublishOpen(false)}
        onConfirm={handlePublishWebsite}
      />

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Draft to Default Design?"
        message="This restores the currently selected template's default colors, copy, and section order in your draft editor. Your live published site will not change until you publish."
        confirmLabel="Reset Draft"
        confirmTone="danger"
        busy={resetting}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={handleResetToDefault}
      />

      {/* Delete Draft Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDeleteDraft)}
        title="Delete Saved Draft?"
        message={`Permanently delete saved snapshot "${pendingDeleteDraft?.name || ''}"?`}
        confirmLabel="Delete Draft"
        confirmTone="danger"
        onCancel={() => setPendingDeleteDraft(null)}
        onConfirm={handleDeleteNamedDraft}
      />
    </div>
  );
}
