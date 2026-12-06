import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { SECTION_LABELS } from '../lib/websiteDefaults.ts';
import {
  Category,
  FontPairingId,
  MenuItem,
  WebsiteConfig,
  WebsiteCustomSection,
} from '../types.ts';
import { ConfirmDialog, ImageFieldPicker } from './StudioMediaModal.tsx';

export type ContentPageSubTab =
  | 'home'
  | 'menu'
  | 'about'
  | 'gallery'
  | 'contact'
  | 'footer';

interface BrandingEditorProps {
  config: WebsiteConfig;
  onChange: (updater: (prev: WebsiteConfig) => WebsiteConfig) => void;
  onUploadFile: (file: File) => Promise<string>;
  openLibraryFor: (cb: (url: string) => void) => void;
}

export function BrandingEditorPanel({
  config,
  onChange,
  onUploadFile,
  openLibraryFor,
}: BrandingEditorProps) {
  const { branding } = config;
  const setBrand = (patch: Partial<WebsiteConfig['branding']>) => {
    onChange((prev) => ({
      ...prev,
      branding: { ...prev.branding, ...patch },
    }));
  };

  const colorFields: Array<{ key: keyof WebsiteConfig['branding']; label: string }> = [
    { key: 'primaryColor', label: 'Primary Brand Colour' },
    { key: 'secondaryColor', label: 'Secondary Brand Colour' },
    { key: 'backgroundColor', label: 'Background Colour' },
    { key: 'textColor', label: 'Text Colour' },
    { key: 'buttonColor', label: 'Button Colour' },
    { key: 'buttonTextColor', label: 'Button Text Colour' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Identity & Brand Assets
        </h3>
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Website Brand Name
              </label>
              <input
                type="text"
                value={branding.brandName}
                onChange={(e) => setBrand({ brandName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Brand Tagline
              </label>
              <input
                type="text"
                value={branding.tagline}
                onChange={(e) => setBrand({ tagline: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Website Description
            </label>
            <textarea
              rows={2}
              value={branding.description}
              onChange={(e) => setBrand({ description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            />
          </div>

          <ImageFieldPicker
            label="Website Header Logo (PNG / JPG / WEBP / SVG)"
            value={branding.logoUrl}
            allowClear
            onChange={(url) => setBrand({ logoUrl: url || null })}
            onUploadFile={onUploadFile}
            onOpenLibrary={() => openLibraryFor((url) => setBrand({ logoUrl: url }))}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Header Logo Size
              </label>
              <select
                value={branding.headerLogoSize}
                onChange={(e) =>
                  setBrand({ headerLogoSize: e.target.value as 'sm' | 'md' | 'lg' })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              >
                <option value="sm">Small (28px)</option>
                <option value="md">Medium (36px)</option>
                <option value="lg">Large (48px)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Brand Typography Pairing
              </label>
              <select
                value={branding.fontPairing}
                onChange={(e) => setBrand({ fontPairing: e.target.value as FontPairingId })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              >
                <option value="noir-luxury">Noir Luxury (Cormorant Garamond + Plus Jakarta)</option>
                <option value="editorial-serif">Editorial Serif (Playfair Display + Lora)</option>
                <option value="minimal-sans">Modern Minimal (Plus Jakarta + DM Sans)</option>
                <option value="botanical-serif">Botanical Serif (Fraunces + Plus Jakarta)</option>
                <option value="creative-display">Creative Display (Bricolage + Plus Jakarta)</option>
              </select>
            </div>
          </div>

          <ImageFieldPicker
            label="Footer Logo (Optional — defaults to header logo)"
            value={branding.footerLogoUrl}
            allowClear
            onChange={(url) => setBrand({ footerLogoUrl: url || null })}
            onUploadFile={onUploadFile}
            onOpenLibrary={() => openLibraryFor((url) => setBrand({ footerLogoUrl: url }))}
          />

          <ImageFieldPicker
            label="Favicon (PNG / SVG)"
            value={branding.faviconUrl}
            allowClear
            onChange={(url) => setBrand({ faviconUrl: url || null })}
            onUploadFile={onUploadFile}
            onOpenLibrary={() => openLibraryFor((url) => setBrand({ faviconUrl: url }))}
          />
        </div>
      </div>

      {/* Palette Pickers */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Global Colour Palette
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {colorFields.map((field) => {
            const val = String(branding[field.key] || '#000000');
            return (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {field.label}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={val}
                    onChange={(e) => setBrand({ [field.key]: e.target.value })}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-[#2E3342]"
                  />
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => setBrand({ [field.key]: e.target.value })}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface ContentEditorPanelProps {
  config: WebsiteConfig;
  categories: Category[];
  menuItems: MenuItem[];
  onChange: (updater: (prev: WebsiteConfig) => WebsiteConfig) => void;
  onUploadFile: (file: File) => Promise<string>;
  openLibraryFor: (cb: (url: string) => void) => void;
  onQuickUpdateMenuItem: (id: number, patch: Partial<MenuItem>) => Promise<void>;
  onQuickAddCategory: (name: string) => Promise<void>;
  onQuickDeleteCategory: (id: number) => Promise<void>;
}

export function ContentEditorPanel({
  config,
  categories,
  menuItems,
  onChange,
  onUploadFile,
  openLibraryFor,
  onQuickUpdateMenuItem,
  onQuickAddCategory,
  onQuickDeleteCategory,
}: ContentEditorPanelProps) {
  const [subTab, setSubTab] = useState<ContentPageSubTab>('home');
  const [newCatName, setNewCatName] = useState('');
  const [editingDishId, setEditingDishId] = useState<number | null>(null);
  const [dishDraft, setDishDraft] = useState<{
    name: string;
    description: string;
    price: string;
    imageUrl: string;
  }>({ name: '', description: '', price: '', imageUrl: '' });
  const [savingDish, setSavingDish] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    action: () => void;
  } | null>(null);

  const { home, menuPage, aboutPage, gallery, contact, footer } = config.content;

  const setHome = (patch: Partial<WebsiteConfig['content']['home']>) =>
    onChange((prev) => ({
      ...prev,
      content: { ...prev.content, home: { ...prev.content.home, ...patch } },
    }));

  const setMenuPage = (patch: Partial<WebsiteConfig['content']['menuPage']>) =>
    onChange((prev) => ({
      ...prev,
      content: { ...prev.content, menuPage: { ...prev.content.menuPage, ...patch } },
    }));

  const setAboutPage = (patch: Partial<WebsiteConfig['content']['aboutPage']>) =>
    onChange((prev) => ({
      ...prev,
      content: { ...prev.content, aboutPage: { ...prev.content.aboutPage, ...patch } },
    }));

  const setGallery = (patch: Partial<WebsiteConfig['content']['gallery']>) =>
    onChange((prev) => ({
      ...prev,
      content: { ...prev.content, gallery: { ...prev.content.gallery, ...patch } },
    }));

  const setContact = (patch: Partial<WebsiteConfig['content']['contact']>) =>
    onChange((prev) => ({
      ...prev,
      content: { ...prev.content, contact: { ...prev.content.contact, ...patch } },
    }));

  const setFooter = (patch: Partial<WebsiteConfig['content']['footer']>) =>
    onChange((prev) => ({
      ...prev,
      content: { ...prev.content, footer: { ...prev.content.footer, ...patch } },
    }));

  const moveGalleryItem = (index: number, dir: -1 | 1) => {
    const next = [...gallery.images];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    setGallery({ images: next });
  };

  return (
    <div className="space-y-5">
      {/* Page Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-[#262A36] dark:bg-[#161922]">
        {(
          [
            { id: 'home', label: 'Home Page' },
            { id: 'menu', label: 'Menu Page' },
            { id: 'about', label: 'About Page' },
            { id: 'gallery', label: 'Gallery' },
            { id: 'contact', label: 'Contact Page' },
            { id: 'footer', label: 'Footer' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === tab.id
                ? 'bg-[#991B2D] text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E222D]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* HOME PAGE CONTENT */}
      {subTab === 'home' && (
        <div className="space-y-5">
          {/* Hero */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Hero Banner</h4>
            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Hero Eyebrow
                </label>
                <input
                  type="text"
                  value={home.heroEyebrow}
                  onChange={(e) => setHome({ heroEyebrow: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Hero Title
                </label>
                <input
                  type="text"
                  value={home.heroTitle}
                  onChange={(e) => setHome({ heroTitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Hero Subtitle
                </label>
                <textarea
                  rows={2}
                  value={home.heroSubtitle}
                  onChange={(e) => setHome({ heroSubtitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
              <ImageFieldPicker
                label="Hero Background Image"
                value={home.heroBgImage}
                onChange={(url) => setHome({ heroBgImage: url })}
                onUploadFile={onUploadFile}
                onOpenLibrary={() => openLibraryFor((url) => setHome({ heroBgImage: url }))}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Primary Button Text
                  </label>
                  <input
                    type="text"
                    value={home.heroButtonText}
                    onChange={(e) => setHome({ heroButtonText: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Primary Button Link
                  </label>
                  <select
                    value={home.heroButtonLink}
                    onChange={(e) => setHome({ heroButtonLink: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  >
                    <option value="/menu">Menu Page (/menu)</option>
                    <option value="/reservations">Reservations (/reservations)</option>
                    <option value="/about">About Page (/about)</option>
                    <option value="/gallery">Gallery Page (/gallery)</option>
                    <option value="/contact">Contact Page (/contact)</option>
                    <option value="/track">Track Order (/track)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Secondary Button Text
                  </label>
                  <input
                    type="text"
                    value={home.heroSecondaryButtonText}
                    onChange={(e) => setHome({ heroSecondaryButtonText: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Secondary Button Link
                  </label>
                  <select
                    value={home.heroSecondaryButtonLink}
                    onChange={(e) => setHome({ heroSecondaryButtonLink: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                  >
                    <option value="/reservations">Reservations (/reservations)</option>
                    <option value="/menu">Menu Page (/menu)</option>
                    <option value="/about">About Page (/about)</option>
                    <option value="/contact">Contact Page (/contact)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Featured Products */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Featured Products Selection
            </h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={home.featuredEyebrow}
                onChange={(e) => setHome({ featuredEyebrow: e.target.value })}
                placeholder="Featured Eyebrow"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <input
                type="text"
                value={home.featuredTitle}
                onChange={(e) => setHome({ featuredTitle: e.target.value })}
                placeholder="Featured Section Title"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
              Pin up to 4 dishes to showcase on the homepage (leave all unchecked to show catalog featured items):
            </p>
            <div className="mt-2 grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {menuItems.map((item) => {
                const checked = (home.featuredIds || []).includes(item.id);
                return (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-[#2E3342]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const curr = home.featuredIds || [];
                        const next = checked
                          ? curr.filter((id) => id !== item.id)
                          : [...curr, item.id].slice(0, 4);
                        setHome({ featuredIds: next });
                      }}
                    />
                    <span className="truncate text-slate-800 dark:text-slate-200">{item.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* About Section on Home */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Home About Section
            </h4>
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={home.aboutEyebrow}
                  onChange={(e) => setHome({ aboutEyebrow: e.target.value })}
                  placeholder="Eyebrow"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
                <input
                  type="text"
                  value={home.aboutTitle}
                  onChange={(e) => setHome({ aboutTitle: e.target.value })}
                  placeholder="Title"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
              <textarea
                rows={3}
                value={home.aboutDescription}
                onChange={(e) => setHome({ aboutDescription: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <ImageFieldPicker
                label="About Section Image"
                value={home.aboutImage}
                onChange={(url) => setHome({ aboutImage: url })}
                onUploadFile={onUploadFile}
                onOpenLibrary={() => openLibraryFor((url) => setHome({ aboutImage: url }))}
              />
            </div>
          </div>

          {/* Special Offers */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Special Offers
              </h4>
              <button
                type="button"
                onClick={() =>
                  setHome({
                    specialOffers: [
                      ...(home.specialOffers || []),
                      {
                        id: `offer-${Date.now()}`,
                        title: 'Seasonal Wine & Pairing Flight',
                        badge: 'Limited Offer',
                        description: 'Enjoy complimentary sommelier pairings with our 5-course dinner.',
                        code: 'CELESTIAL15',
                        ctaText: 'Book Now',
                        ctaLink: '/reservations',
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#991B2D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Offer</span>
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {(home.specialOffers || []).map((offer, idx) => (
                <div
                  key={offer.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#2E3342] dark:bg-[#0F1117]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={offer.title}
                      onChange={(e) => {
                        const next = [...home.specialOffers];
                        next[idx] = { ...offer, title: e.target.value };
                        setHome({ specialOffers: next });
                      }}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Delete Special Offer?',
                          message: `Remove "${offer.title}" from the homepage offers?`,
                          action: () => {
                            setHome({
                              specialOffers: home.specialOffers.filter((o) => o.id !== offer.id),
                            });
                            setConfirmState(null);
                          },
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={offer.badge}
                      onChange={(e) => {
                        const next = [...home.specialOffers];
                        next[idx] = { ...offer, badge: e.target.value };
                        setHome({ specialOffers: next });
                      }}
                      placeholder="Badge"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                    />
                    <input
                      type="text"
                      value={offer.code}
                      onChange={(e) => {
                        const next = [...home.specialOffers];
                        next[idx] = { ...offer, code: e.target.value };
                        setHome({ specialOffers: next });
                      }}
                      placeholder="Promo Code"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={offer.description}
                    onChange={(e) => {
                      const next = [...home.specialOffers];
                      next[idx] = { ...offer, description: e.target.value };
                      setHome({ specialOffers: next });
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Testimonials */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Testimonials</h4>
              <button
                type="button"
                onClick={() =>
                  setHome({
                    testimonials: [
                      ...(home.testimonials || []),
                      {
                        id: `rev-${Date.now()}`,
                        author: 'Aarav Khanna',
                        role: 'Culinary Critic',
                        quote: 'An extraordinary evening experience with impeccable pacing.',
                        rating: 5,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#991B2D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Review</span>
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {home.testimonials.map((rev, idx) => (
                <div
                  key={rev.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#2E3342] dark:bg-[#0F1117]"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={rev.author}
                      onChange={(e) => {
                        const next = [...home.testimonials];
                        next[idx] = { ...rev, author: e.target.value };
                        setHome({ testimonials: next });
                      }}
                      placeholder="Guest Name"
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                    />
                    <input
                      type="text"
                      value={rev.role}
                      onChange={(e) => {
                        const next = [...home.testimonials];
                        next[idx] = { ...rev, role: e.target.value };
                        setHome({ testimonials: next });
                      }}
                      placeholder="Role / Title"
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Delete Testimonial?',
                          message: `Remove testimonial from ${rev.author}?`,
                          action: () => {
                            setHome({
                              testimonials: home.testimonials.filter((t) => t.id !== rev.id),
                            });
                            setConfirmState(null);
                          },
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={rev.quote}
                    onChange={(e) => {
                      const next = [...home.testimonials];
                      next[idx] = { ...rev, quote: e.target.value };
                      setHome({ testimonials: next });
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MENU PAGE CONTENT + LIVE CATALOG EDITING */}
      {subTab === 'menu' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Menu Page Header Copy
            </h4>
            <div className="mt-3 space-y-3">
              <input
                type="text"
                value={menuPage.eyebrow}
                onChange={(e) => setMenuPage({ eyebrow: e.target.value })}
                placeholder="Menu Eyebrow"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <input
                type="text"
                value={menuPage.title}
                onChange={(e) => setMenuPage({ title: e.target.value })}
                placeholder="Menu Title"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <textarea
                rows={2}
                value={menuPage.subtitle}
                onChange={(e) => setMenuPage({ subtitle: e.target.value })}
                placeholder="Menu Subtitle"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
          </div>

          {/* Categories Quick Editor */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Categories
            </h4>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Add new category..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  await onQuickAddCategory(newCatName.trim());
                  setNewCatName('');
                }}
                className="rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white"
              >
                Add
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {categories.map((cat) => (
                <span
                  key={cat.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                >
                  <span>{cat.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Delete Category?',
                        message: `Remove category "${cat.name}"? Dishes in this category remain uncategorized.`,
                        action: async () => {
                          await onQuickDeleteCategory(cat.id);
                          setConfirmState(null);
                        },
                      })
                    }
                    className="text-slate-400 hover:text-rose-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Dishes Quick Editor */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Food Items, Prices, Images, Availability & Featured
            </h4>
            <div className="mt-3 max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {menuItems.map((item) => {
                const isEditing = editingDishId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#2E3342] dark:bg-[#0F1117]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.name} · ₹{item.price}
                        </p>
                        <p className="line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onQuickUpdateMenuItem(item.id, { isAvailable: !item.isAvailable })
                          }
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            item.isAvailable
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                          }`}
                        >
                          {item.isAvailable ? 'Available' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onQuickUpdateMenuItem(item.id, { isFeatured: !item.isFeatured })
                          }
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                            item.isFeatured
                              ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300'
                              : 'border-slate-200 text-slate-500 dark:border-[#2E3342] dark:text-slate-400'
                          }`}
                        >
                          {item.isFeatured ? 'Featured' : 'Standard'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingDishId(null);
                            } else {
                              setEditingDishId(item.id);
                              setDishDraft({
                                name: item.name,
                                description: item.description,
                                price: String(item.price),
                                imageUrl: item.imageUrl || '',
                              });
                            }
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200"
                        >
                          {isEditing ? 'Close' : 'Edit'}
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3 dark:border-[#262A36]">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            value={dishDraft.name}
                            onChange={(e) =>
                              setDishDraft((d) => ({ ...d, name: e.target.value }))
                            }
                            placeholder="Dish Name"
                            className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                          />
                          <input
                            type="number"
                            min={1}
                            value={dishDraft.price}
                            onChange={(e) =>
                              setDishDraft((d) => ({ ...d, price: e.target.value }))
                            }
                            placeholder="Price ₹"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={dishDraft.description}
                          onChange={(e) =>
                            setDishDraft((d) => ({ ...d, description: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                        />
                        <ImageFieldPicker
                          label="Dish Photo"
                          value={dishDraft.imageUrl}
                          allowClear
                          onChange={(url) => setDishDraft((d) => ({ ...d, imageUrl: url }))}
                          onUploadFile={onUploadFile}
                          onOpenLibrary={() =>
                            openLibraryFor((url) =>
                              setDishDraft((d) => ({ ...d, imageUrl: url }))
                            )
                          }
                        />
                        <button
                          type="button"
                          disabled={savingDish}
                          onClick={async () => {
                            setSavingDish(true);
                            try {
                              await onQuickUpdateMenuItem(item.id, {
                                name: dishDraft.name,
                                description: dishDraft.description,
                                price: Number(dishDraft.price),
                                imageUrl: dishDraft.imageUrl || null,
                              });
                              setEditingDishId(null);
                            } finally {
                              setSavingDish(false);
                            }
                          }}
                          className="rounded-lg bg-[#991B2D] px-3.5 py-1.5 text-xs font-semibold text-white"
                        >
                          {savingDish ? 'Saving...' : 'Save Dish Changes'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ABOUT PAGE CONTENT */}
      {subTab === 'about' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            About Page Story, Mission & Vision
          </h4>
          <input
            type="text"
            value={aboutPage.heading}
            onChange={(e) => setAboutPage({ heading: e.target.value })}
            placeholder="Heading"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
          />
          <textarea
            rows={2}
            value={aboutPage.description}
            onChange={(e) => setAboutPage({ description: e.target.value })}
            placeholder="Intro Description"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
          />
          <textarea
            rows={3}
            value={aboutPage.story}
            onChange={(e) => setAboutPage({ story: e.target.value })}
            placeholder="Restaurant Story"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
          />
          <ImageFieldPicker
            label="Primary Story Image"
            value={aboutPage.image1}
            onChange={(url) => setAboutPage({ image1: url })}
            onUploadFile={onUploadFile}
            onOpenLibrary={() => openLibraryFor((url) => setAboutPage({ image1: url }))}
          />
          <ImageFieldPicker
            label="Secondary Atelier Image"
            value={aboutPage.image2}
            onChange={(url) => setAboutPage({ image2: url })}
            onUploadFile={onUploadFile}
            onOpenLibrary={() => openLibraryFor((url) => setAboutPage({ image2: url }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <input
                type="text"
                value={aboutPage.missionTitle}
                onChange={(e) => setAboutPage({ missionTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <textarea
                rows={3}
                value={aboutPage.missionText}
                onChange={(e) => setAboutPage({ missionText: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={aboutPage.visionTitle}
                onChange={(e) => setAboutPage({ visionTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
              <textarea
                rows={3}
                value={aboutPage.visionText}
                onChange={(e) => setAboutPage({ visionText: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* GALLERY CONTENT */}
      {subTab === 'gallery' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Gallery Images ({gallery.images.length})
            </h4>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#991B2D] px-3 py-1.5 text-xs font-semibold text-white">
                <Plus className="h-3.5 w-3.5" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await onUploadFile(file);
                    setGallery({
                      images: [
                        ...gallery.images,
                        {
                          id: `gal-${Date.now()}`,
                          url,
                          caption: file.name.replace(/\.[^/.]+$/, ''),
                          category: 'Atelier',
                        },
                      ],
                    });
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  openLibraryFor((url) =>
                    setGallery({
                      images: [
                        ...gallery.images,
                        {
                          id: `gal-${Date.now()}`,
                          url,
                          caption: 'Signature Selection',
                          category: 'Dining Room',
                        },
                      ],
                    })
                  )
                }
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-[#2E3342] dark:text-slate-200"
              >
                Add from Library
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={gallery.title}
              onChange={(e) => setGallery({ title: e.target.value })}
              placeholder="Gallery Heading"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            />
            <input
              type="text"
              value={gallery.subtitle}
              onChange={(e) => setGallery({ subtitle: e.target.value })}
              placeholder="Gallery Subtitle"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            />
          </div>

          <div className="space-y-3">
            {gallery.images.map((img, idx) => (
              <div
                key={img.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#2E3342] dark:bg-[#0F1117]"
              >
                <img
                  src={img.url}
                  alt={img.caption}
                  referrerPolicy="no-referrer"
                  className="h-14 w-16 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-[180px] flex-1 space-y-1.5">
                  <input
                    type="text"
                    value={img.caption}
                    onChange={(e) => {
                      const next = [...gallery.images];
                      next[idx] = { ...img, caption: e.target.value };
                      setGallery({ images: next });
                    }}
                    placeholder="Caption"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                  />
                  <input
                    type="text"
                    value={img.category}
                    onChange={(e) => {
                      const next = [...gallery.images];
                      next[idx] = { ...img, category: e.target.value };
                      setGallery({ images: next });
                    }}
                    placeholder="Category"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveGalleryItem(idx, -1)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-30 dark:border-[#2E3342] dark:text-slate-300"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === gallery.images.length - 1}
                    onClick={() => moveGalleryItem(idx, 1)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-30 dark:border-[#2E3342] dark:text-slate-300"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Remove Gallery Photo?',
                        message: `Remove "${img.caption}" from your public gallery?`,
                        action: () => {
                          setGallery({
                            images: gallery.images.filter((g) => g.id !== img.id),
                          });
                          setConfirmState(null);
                        },
                      })
                    }
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-rose-600 dark:border-[#2E3342]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTACT PAGE CONTENT */}
      {subTab === 'contact' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Contact Details, Maps, WhatsApp & Hours
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Phone Number</label>
              <input
                type="text"
                value={contact.phone}
                onChange={(e) => setContact({ phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email</label>
              <input
                type="email"
                value={contact.email}
                onChange={(e) => setContact({ email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">WhatsApp Number</label>
              <input
                type="text"
                value={contact.whatsapp}
                onChange={(e) => setContact({ whatsapp: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Google Maps Link</label>
              <input
                type="url"
                value={contact.mapsUrl}
                onChange={(e) => setContact({ mapsUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Address</label>
            <input
              type="text"
              value={contact.address}
              onChange={(e) => setContact({ address: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Opening Hours</label>
              <button
                type="button"
                onClick={() =>
                  setContact({
                    openingHours: [
                      ...contact.openingHours,
                      { label: 'Weekend Brunch', hours: 'Sat – Sun · 10:00 AM – 03:00 PM' },
                    ],
                  })
                }
                className="text-xs font-semibold text-[#991B2D] dark:text-rose-400"
              >
                + Add Slot
              </button>
            </div>
            {contact.openingHours.map((slot, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={slot.label}
                  onChange={(e) => {
                    const next = [...contact.openingHours];
                    next[idx] = { ...slot, label: e.target.value };
                    setContact({ openingHours: next });
                  }}
                  className="w-1/2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
                <input
                  type="text"
                  value={slot.hours}
                  onChange={(e) => {
                    const next = [...contact.openingHours];
                    next[idx] = { ...slot, hours: e.target.value };
                    setContact({ openingHours: next });
                  }}
                  className="w-1/2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                { key: 'instagram', label: 'Instagram URL' },
                { key: 'facebook', label: 'Facebook URL' },
                { key: 'twitter', label: 'X / Journal URL' },
                { key: 'youtube', label: 'YouTube URL' },
              ] as const
            ).map((soc) => (
              <div key={soc.key}>
                <label className="mb-1 block text-xs font-semibold">{soc.label}</label>
                <input
                  type="url"
                  value={contact.socialLinks[soc.key] || ''}
                  onChange={(e) =>
                    setContact({
                      socialLinks: { ...contact.socialLinks, [soc.key]: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FOOTER CONTENT */}
      {subTab === 'footer' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Footer Customization
          </h4>
          <div>
            <label className="mb-1 block text-xs font-semibold">Footer Description</label>
            <textarea
              rows={2}
              value={footer.description}
              onChange={(e) => setFooter({ description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Copyright Text</label>
            <input
              type="text"
              value={footer.copyrightText}
              onChange={(e) => setFooter({ copyrightText: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            />
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={footer.showContact}
                onChange={(e) => setFooter({ showContact: e.target.checked })}
              />
              <span>Show Contact Details Column</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={footer.showSocials}
                onChange={(e) => setFooter({ showSocials: e.target.checked })}
              />
              <span>Show Social Media Links</span>
            </label>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel="Confirm Delete"
        confirmTone="danger"
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.action()}
      />
    </div>
  );
}

interface LayoutEditorPanelProps {
  config: WebsiteConfig;
  onChange: (updater: (prev: WebsiteConfig) => WebsiteConfig) => void;
  onUploadFile: (file: File) => Promise<string>;
  openLibraryFor: (cb: (url: string) => void) => void;
}

export function LayoutEditorPanel({
  config,
  onChange,
  onUploadFile,
  openLibraryFor,
}: LayoutEditorPanelProps) {
  const { layout } = config;
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [editingSectionStyleId, setEditingSectionStyleId] = useState<string | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionEyebrow, setNewSectionEyebrow] = useState('');
  const [newSectionBody, setNewSectionBody] = useState('');
  const [newSectionImage, setNewSectionImage] = useState('');
  const [newSectionLayout, setNewSectionLayout] = useState<'split' | 'centered' | 'banner'>('split');
  const [pendingDeleteSec, setPendingDeleteSec] = useState<string | null>(null);

  const setLayout = (patch: Partial<WebsiteConfig['layout']>) => {
    onChange((prev) => ({
      ...prev,
      layout: { ...prev.layout, ...patch },
    }));
  };

  const reorderSection = (from: number, to: number) => {
    if (from === to || to < 0 || to >= layout.sectionOrder.length) return;
    const next = [...layout.sectionOrder];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setLayout({ sectionOrder: next });
  };

  const handleAddCustomSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    const id = `custom_${Date.now()}`;
    const custom: WebsiteCustomSection = {
      id,
      eyebrow: newSectionEyebrow.trim() || 'Featured Highlight',
      title: newSectionTitle.trim(),
      body:
        newSectionBody.trim() ||
        'Crafted exclusively for our evening guests with seasonal coastal produce.',
      imageUrl: newSectionImage.trim(),
      buttonText: 'Explore Menu',
      buttonLink: '/menu',
      layout: newSectionLayout,
    };
    onChange((prev) => ({
      ...prev,
      layout: {
        ...prev.layout,
        customSections: [...(prev.layout.customSections || []), custom],
        sectionOrder: [...prev.layout.sectionOrder, id],
        sectionVisibility: { ...prev.layout.sectionVisibility, [id]: true },
      },
    }));
    setNewSectionTitle('');
    setNewSectionEyebrow('');
    setNewSectionBody('');
    setNewSectionImage('');
  };

  const getSectionDisplayTitle = (id: string): string => {
    if (SECTION_LABELS[id]) return SECTION_LABELS[id];
    const custom = (layout.customSections || []).find((c) => c.id === id);
    return custom ? `Custom: ${custom.title}` : id;
  };

  return (
    <div className="space-y-6">
      {/* Global Layout Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Global Layout & Visual Geometry
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Font Size Scale</label>
            <select
              value={layout.fontSizeScale}
              onChange={(e) => setLayout({ fontSizeScale: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="large">Large Editorial</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Default Text Alignment</label>
            <select
              value={layout.textAlignment}
              onChange={(e) => setLayout({ textAlignment: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="left">Left Aligned</option>
              <option value="center">Centered</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Image Aspect Size</label>
            <select
              value={layout.imageSize}
              onChange={(e) => setLayout({ imageSize: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="compact">Compact (16:9)</option>
              <option value="standard">Standard (4:3)</option>
              <option value="large">Tall Square (1:1)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Button Style</label>
            <select
              value={layout.buttonStyle}
              onChange={(e) => setLayout({ buttonStyle: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="sharp">Sharp Architectural</option>
              <option value="rounded">Soft Rounded</option>
              <option value="pill">Pill Capsule</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Section Spacing</label>
            <select
              value={layout.sectionSpacing}
              onChange={(e) => setLayout({ sectionSpacing: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="compact">Compact</option>
              <option value="normal">Balanced</option>
              <option value="spacious">Spacious Luxury</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Border Radius</label>
            <select
              value={layout.borderRadius}
              onChange={(e) => setLayout({ borderRadius: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="none">0px (Crisp Square)</option>
              <option value="subtle">6px (Subtle)</option>
              <option value="rounded">12px (Modern)</option>
              <option value="soft">20px (Organic Soft)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Card Layout Style</label>
            <select
              value={layout.cardLayout}
              onChange={(e) => setLayout({ cardLayout: e.target.value as any })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
            >
              <option value="grid-4">4-Column Gallery Grid</option>
              <option value="grid-3">3-Column Classic Grid</option>
              <option value="editorial">Editorial Showcase Grid</option>
              <option value="minimal-list">Minimal Horizontal Cards</option>
            </select>
          </div>
        </div>
      </div>

      {/* Drag & Drop Section Order + Visibility + Per-Section Background */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Section Order & Visibility (Drag & Drop)
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Drag rows to reorder sections on the homepage, toggle visibility, or customize section background & alignment.
        </p>

        <div className="mt-4 space-y-2">
          {layout.sectionOrder.map((secId, idx) => {
            const visible = layout.sectionVisibility[secId] !== false;
            const isCustom = secId.startsWith('custom_');
            const secStyle = layout.sectionStyles?.[secId] || {};
            const styleOpen = editingSectionStyleId === secId;

            return (
              <div
                key={secId}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) reorderSection(dragIndex, idx);
                  setDragIndex(null);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 transition-colors dark:border-[#2E3342] dark:bg-[#0F1117]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <GripVertical className="h-4 w-4 cursor-grab text-slate-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {getSectionDisplayTitle(secId)}
                    </span>
                    {!visible && (
                      <span className="text-[11px] font-medium text-slate-400">· Hidden</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => reorderSection(idx, idx - 1)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-30 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-300"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === layout.sectionOrder.length - 1}
                      onClick={() => reorderSection(idx, idx + 1)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-30 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-300"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLayout({
                          sectionVisibility: {
                            ...layout.sectionVisibility,
                            [secId]: !visible,
                          },
                        })
                      }
                      title={visible ? 'Hide section' : 'Show section'}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-300"
                    >
                      {visible ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSectionStyleId(styleOpen ? null : secId)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-[#2E3342] dark:bg-[#161922] dark:text-slate-200"
                    >
                      Style
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteSec(secId)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-rose-600 dark:border-[#2E3342] dark:bg-[#161922]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {styleOpen && (
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-3 dark:border-[#262A36]">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">
                        Background Override
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={secStyle.backgroundColor || config.branding.backgroundColor}
                          onChange={(e) =>
                            setLayout({
                              sectionStyles: {
                                ...layout.sectionStyles,
                                [secId]: { ...secStyle, backgroundColor: e.target.value },
                              },
                            })
                          }
                          className="h-7 w-9 rounded border border-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...layout.sectionStyles };
                            if (next[secId]) delete next[secId].backgroundColor;
                            setLayout({ sectionStyles: next });
                          }}
                          className="text-[11px] text-slate-500 underline"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">
                        Text Alignment
                      </label>
                      <select
                        value={secStyle.textAlign || ''}
                        onChange={(e) =>
                          setLayout({
                            sectionStyles: {
                              ...layout.sectionStyles,
                              [secId]: {
                                ...secStyle,
                                textAlign: (e.target.value || undefined) as any,
                              },
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                      >
                        <option value="">Default</option>
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">Padding</label>
                      <select
                        value={secStyle.paddingY || ''}
                        onChange={(e) =>
                          setLayout({
                            sectionStyles: {
                              ...layout.sectionStyles,
                              [secId]: {
                                ...secStyle,
                                paddingY: (e.target.value || undefined) as any,
                              },
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                      >
                        <option value="">Default</option>
                        <option value="compact">Compact</option>
                        <option value="normal">Balanced</option>
                        <option value="spacious">Spacious</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Custom Content Section */}
      <form
        onSubmit={handleAddCustomSection}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Add New Content Section
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={newSectionEyebrow}
            onChange={(e) => setNewSectionEyebrow(e.target.value)}
            placeholder="Eyebrow (e.g. Private Dining)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
          />
          <select
            value={newSectionLayout}
            onChange={(e) => setNewSectionLayout(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
          >
            <option value="split">Split Image & Text</option>
            <option value="centered">Centered Feature</option>
            <option value="banner">Callout Banner</option>
          </select>
        </div>
        <input
          required
          type="text"
          value={newSectionTitle}
          onChange={(e) => setNewSectionTitle(e.target.value)}
          placeholder="Section Title (e.g. Host Your Private Evening)"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
        />
        <textarea
          rows={2}
          value={newSectionBody}
          onChange={(e) => setNewSectionBody(e.target.value)}
          placeholder="Section body description..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
        />
        <ImageFieldPicker
          label="Section Image (Optional)"
          value={newSectionImage}
          allowClear
          onChange={setNewSectionImage}
          onUploadFile={onUploadFile}
          onOpenLibrary={() => openLibraryFor(setNewSectionImage)}
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Section to Homepage</span>
        </button>
      </form>

      <ConfirmDialog
        open={Boolean(pendingDeleteSec)}
        title="Delete Custom Section?"
        message="This removes the custom section from your draft homepage layout."
        confirmLabel="Delete Section"
        confirmTone="danger"
        onCancel={() => setPendingDeleteSec(null)}
        onConfirm={() => {
          if (pendingDeleteSec) {
            onChange((prev) => ({
              ...prev,
              layout: {
                ...prev.layout,
                sectionOrder: prev.layout.sectionOrder.filter((id) => id !== pendingDeleteSec),
                customSections: (prev.layout.customSections || []).filter(
                  (s) => s.id !== pendingDeleteSec
                ),
              },
            }));
            setPendingDeleteSec(null);
          }
        }}
      />
    </div>
  );
}
