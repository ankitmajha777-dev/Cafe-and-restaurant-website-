import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Archive,
  ArrowRight,
  Bell,
  BookmarkCheck,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  ExternalLink,
  History,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Palette,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingCart,
  Sun,
  Trash2,
  Upload,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDesignStudio } from '../components/AdminDesignStudio.tsx';
import { AdminOrderCard, getStatusTextClass } from '../components/AdminOrderCard.tsx';
import {
  MiniSparkline,
  OrderStatusDonut,
  SalesAreaChart,
} from '../components/AdminOverviewWidgets.tsx';
import { AdminQrSection } from '../components/AdminQrSection.tsx';
import { DishVisual } from '../components/DishVisual.tsx';
import { AppRoute } from '../components/Navbar.tsx';
import { OrderTimeline } from '../components/OrderTimeline.tsx';
import { ConfirmDialog } from '../components/StudioMediaModal.tsx';
import { useRealtime } from '../hooks/useRealtime.ts';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import {
  formatDateTime,
  formatINR,
  getOrderStatusLabel,
  getOrderTypeLabel,
  getReservationStatusLabel,
  resolveAssetUrl,
} from '../lib/format.ts';
import {
  AdminOverviewData,
  Category,
  CustomerRecord,
  MenuItem,
  OrderRecord,
  OrderStatus,
  QrAnalyticsData,
  QrCodeRecord,
  ReservationRecord,
  SavedOrderHistoryRecord,
} from '../types.ts';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'history'
  | 'reservations'
  | 'qr'
  | 'menu'
  | 'customers'
  | 'design-studio';

interface LiveOrderAlert {
  alertId: string;
  orderId?: number;
  orderCode: string;
  customerName: string;
  orderType: string;
  qrCodeRef?: string | null;
  totalAmount: number;
  itemsSummary: string;
  createdAt: string;
}

function playOrderNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.16, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(784, 0, 0.18);
    playTone(1046.5, 0.14, 0.32);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

interface AdminPageProps {
  onNavigate: (route: AppRoute) => void;
  onMenuMutated: () => void;
  onOpenQrMenu?: (code: string) => void;
  onWebsitePublished?: () => void;
}

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning!';
  if (hr < 17) return 'Good Afternoon!';
  return 'Good Evening!';
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function AdminPage({
  onNavigate,
  onMenuMutated,
  onOpenQrMenu,
  onWebsitePublished,
}: AdminPageProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [wsToken, setWsToken] = useState<string | null>(null);
  const [realtimeSignal, setRealtimeSignal] = useState(0);
  const [authChecking, setAuthChecking] = useState(true);
  const [adminProfile, setAdminProfile] = useState<{ email: string; name: string | null; role: string } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('celestial_admin_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showAlertsMenu, setShowAlertsMenu] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Admin datasets
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [qrCodes, setQrCodes] = useState<QrCodeRecord[]>([]);
  const [qrAnalytics, setQrAnalytics] = useState<QrAnalyticsData | null>(null);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [savedOrderHistory, setSavedOrderHistory] = useState<SavedOrderHistoryRecord[]>([]);
  const [orderArchiveFilter, setOrderArchiveFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [historySubTab, setHistorySubTab] = useState<'saved' | 'archived'>('saved');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedSavedHistoryIds, setExpandedSavedHistoryIds] = useState<Record<number, boolean>>({});
  const [savingHistoryOrderId, setSavingHistoryOrderId] = useState<number | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<
    | { kind: 'order'; id: number; label: string }
    | { kind: 'history'; id: number; label: string }
    | null
  >(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('celestial_admin_sound') !== 'muted';
    } catch {
      return true;
    }
  });
  const [liveOrderAlerts, setLiveOrderAlerts] = useState<LiveOrderAlert[]>([]);
  const seenOrderCodesRef = useRef<Set<string>>(new Set());
  const initialOrdersSeededRef = useRef(false);

  const [orderFilterStatus, setOrderFilterStatus] = useState<string>('all');
  const [orderFilterQrId, setOrderFilterQrId] = useState<string>('all');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [orderSearch, setOrderSearch] = useState('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);

  // Menu Item Form Modal State
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [showItemForm, setShowItemForm] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategoryId, setFormCategoryId] = useState<string>('');
  const [formPrice, setFormPrice] = useState('');
  const [formPrepTime, setFormPrepTime] = useState('20');
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formIsVeg, setFormIsVeg] = useState(true);
  const [formIsAvailable, setFormIsAvailable] = useState(true);
  const [formIsFeatured, setFormIsFeatured] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // New Category state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  const toggleTheme = (next: 'light' | 'dark') => {
    setAdminTheme(next);
    try {
      window.localStorage.setItem('celestial_admin_theme', next);
    } catch {
      // ignore
    }
  };

  const authedFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      if (!firebaseUser) {
        throw new Error('Not signed in');
      }
      const token = await firebaseUser.getIdToken();
      const headers = new Headers(options.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [firebaseUser]
  );

  // Verify admin role with server whenever Firebase auth user changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setAdminProfile(null);
        setWsToken(null);
        setAuthChecking(false);
        return;
      }
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) {
          setAdminProfile(null);
          setWsToken(null);
          setAuthError(data.error || 'Admin access denied.');
        } else {
          setAdminProfile(data.user);
          setWsToken(token);
        }
      } catch (err: any) {
        setAuthError(err.message || 'Unable to verify admin privileges.');
        setAdminProfile(null);
        setWsToken(null);
      } finally {
        setAuthChecking(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('celestial_admin_sound', next ? 'enabled' : 'muted');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const pushIncomingOrderAlert = useCallback(
    (ord: Partial<OrderRecord> & { orderCode?: string }) => {
      if (!ord.orderCode) return;
      if (seenOrderCodesRef.current.has(ord.orderCode)) return;
      seenOrderCodesRef.current.add(ord.orderCode);

      const itemsSummary =
        Array.isArray(ord.items) && ord.items.length > 0
          ? ord.items
              .slice(0, 2)
              .map((i) => `${i.quantity}× ${i.itemName}`)
              .join(', ') + (ord.items.length > 2 ? ` +${ord.items.length - 2} more` : '')
          : 'New order received';

      const newAlert: LiveOrderAlert = {
        alertId: `${ord.orderCode}-${Date.now()}`,
        orderId: typeof ord.id === 'number' ? ord.id : undefined,
        orderCode: ord.orderCode,
        customerName: ord.customerName || 'Table Guest',
        orderType: ord.orderType || 'dine_in',
        qrCodeRef: ord.qrCodeRef,
        totalAmount: Number(ord.totalAmount || 0),
        itemsSummary,
        createdAt: ord.createdAt || new Date().toISOString(),
      };

      setLiveOrderAlerts((prev) => [newAlert, ...prev.slice(0, 7)]);
      if (soundEnabled) {
        playOrderNotificationChime();
      }
    },
    [soundEnabled]
  );

  const loadAllAdminData = useCallback(
    async (silent = false) => {
      if (!firebaseUser || !adminProfile) return;
      if (!silent) {
        setLoadingData(true);
        setActionError(null);
      }
      try {
        const orderParams = new URLSearchParams();
        orderParams.set('status', orderFilterStatus);
        if (orderSearch.trim()) orderParams.set('q', orderSearch.trim());
        if (orderFilterQrId !== 'all') orderParams.set('qrCodeId', orderFilterQrId);
        if (orderDateFrom) orderParams.set('dateFrom', orderDateFrom);
        if (orderDateTo) orderParams.set('dateTo', orderDateTo);

        const [ovData, ordData, histData, qrData, qrAnData, menuData, custData, resData] =
          await Promise.all([
            authedFetch('/api/admin/overview'),
            authedFetch(`/api/admin/orders?${orderParams.toString()}`),
            authedFetch('/api/admin/order-history'),
            authedFetch('/api/admin/qr-codes'),
            authedFetch('/api/admin/qr-analytics'),
            authedFetch('/api/admin/menu'),
            authedFetch('/api/admin/customers'),
            authedFetch('/api/admin/reservations'),
          ]);

        const fetchedOrders: OrderRecord[] = ordData.orders || [];
        if (!initialOrdersSeededRef.current) {
          for (const o of fetchedOrders) {
            seenOrderCodesRef.current.add(o.orderCode);
          }
          initialOrdersSeededRef.current = true;
        } else {
          for (const o of fetchedOrders) {
            if (o.status === 'placed' && !seenOrderCodesRef.current.has(o.orderCode)) {
              pushIncomingOrderAlert(o);
            } else {
              seenOrderCodesRef.current.add(o.orderCode);
            }
          }
        }

        setOverview(ovData);
        setOrders(fetchedOrders);
        setSavedOrderHistory(histData.history || []);
        setQrCodes(qrData.qrCodes || []);
        setQrAnalytics(qrAnData);
        setCategories(menuData.categories || []);
        setMenuItems(menuData.items || []);
        setCustomers(custData.customers || []);
        setReservations(resData.reservations || []);
      } catch (err: any) {
        if (!silent) setActionError(err.message || 'Failed to load admin console data.');
      } finally {
        if (!silent) setLoadingData(false);
      }
    },
    [
      firebaseUser,
      adminProfile,
      authedFetch,
      orderFilterStatus,
      orderFilterQrId,
      orderDateFrom,
      orderDateTo,
      orderSearch,
      pushIncomingOrderAlert,
    ]
  );

  useEffect(() => {
    if (adminProfile) {
      loadAllAdminData();
    }
  }, [adminProfile, loadAllAdminData]);

  // Real-time WebSocket listener
  useRealtime({
    enabled: Boolean(adminProfile && wsToken),
    subscribePayload: wsToken ? { type: 'subscribe_admin', token: wsToken } : null,
    onMessage: (msg) => {
      if (msg.type === 'order:created' && msg.order) {
        pushIncomingOrderAlert(msg.order as OrderRecord);
        setRealtimeSignal((n) => n + 1);
        loadAllAdminData(true);
      } else if (msg.type === 'order:updated' || msg.type === 'qr:scanned') {
        setRealtimeSignal((n) => n + 1);
        loadAllAdminData(true);
      }
    },
  });

  useEffect(() => {
    if (!adminProfile) return;
    const interval = window.setInterval(() => {
      loadAllAdminData(true);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [adminProfile, loadAllAdminData]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      setAuthError(err.message || 'Google sign-in was cancelled or blocked.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminProfile(null);
  };

  const notifySuccess = (msg: string) => {
    setActionMessage(msg);
    setActionError(null);
    window.setTimeout(() => {
      setActionMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const handleUpdateOrderStatus = async (orderId: number, status: OrderStatus) => {
    try {
      await authedFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setLiveOrderAlerts((prev) => prev.filter((a) => a.orderId !== orderId));
      notifySuccess(
        status === 'accepted'
          ? 'Order accepted — active products kept for 24 hours.'
          : `Order updated to ${getOrderStatusLabel(status)}.`
      );
      await loadAllAdminData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update order.');
    }
  };

  const handleSaveOrderToHistory = async (order: OrderRecord) => {
    if (!order.id) return;
    setSavingHistoryOrderId(order.id);
    try {
      await authedFetch(`/api/admin/orders/${order.id}/save-history`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      notifySuccess(`Saved ${order.orderCode} (${formatINR(order.totalAmount)}) to Order History.`);
      await loadAllAdminData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to save order to history.');
    } finally {
      setSavingHistoryOrderId(null);
    }
  };

  const handleConfirmDeleteAction = async () => {
    if (!confirmDeleteTarget || deletingTarget) return;
    setDeletingTarget(true);
    try {
      if (confirmDeleteTarget.kind === 'order') {
        await authedFetch(`/api/admin/orders/${confirmDeleteTarget.id}`, {
          method: 'DELETE',
        });
        notifySuccess(`Deleted order record ${confirmDeleteTarget.label}.`);
      } else {
        await authedFetch(`/api/admin/order-history/${confirmDeleteTarget.id}`, {
          method: 'DELETE',
        });
        notifySuccess(`Deleted saved history entry ${confirmDeleteTarget.label}.`);
      }
      setConfirmDeleteTarget(null);
      await loadAllAdminData(true);
    } catch (err: any) {
      setActionError(err.message || 'Delete operation failed.');
    } finally {
      setDeletingTarget(false);
    }
  };

  const handleUpdateReservationStatus = async (
    id: number,
    status: 'pending' | 'accepted' | 'rejected' | 'completed'
  ) => {
    try {
      await authedFetch(`/api/admin/reservations/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notifySuccess(`Reservation marked ${getReservationStatusLabel(status)}.`);
      await loadAllAdminData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update reservation.');
    }
  };

  const openCreateItemForm = () => {
    setEditingItem(null);
    setFormName('');
    setFormCategoryId(categories[0] ? String(categories[0].id) : '');
    setFormPrice('');
    setFormPrepTime('20');
    setFormDescription('');
    setFormImageUrl('');
    setFormIsVeg(true);
    setFormIsAvailable(true);
    setFormIsFeatured(false);
    setShowItemForm(true);
  };

  const openEditItemForm = (item: MenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormCategoryId(item.categoryId ? String(item.categoryId) : '');
    setFormPrice(String(item.price));
    setFormPrepTime(String(item.prepTimeMinutes));
    setFormDescription(item.description);
    setFormImageUrl(item.imageUrl || '');
    setFormIsVeg(item.isVeg);
    setFormIsAvailable(item.isAvailable);
    setFormIsFeatured(item.isFeatured);
    setShowItemForm(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setActionError(null);

    try {
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const resp = await authedFetch('/api/admin/upload-image', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64: base64,
        }),
      });
      setFormImageUrl(resp.url);
      notifySuccess('Food photograph uploaded and saved.');
    } catch (err: any) {
      setActionError(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingItem) return;
    setSavingItem(true);
    setActionError(null);

    try {
      const payload = {
        name: formName,
        categoryId: formCategoryId ? Number(formCategoryId) : null,
        price: Number(formPrice),
        prepTimeMinutes: Number(formPrepTime) || 20,
        description: formDescription,
        imageUrl: formImageUrl || null,
        isVeg: formIsVeg,
        isAvailable: formIsAvailable,
        isFeatured: formIsFeatured,
      };

      if (editingItem) {
        await authedFetch(`/api/admin/menu/items/${editingItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notifySuccess(`Updated "${formName}".`);
      } else {
        await authedFetch('/api/admin/menu/items', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifySuccess(`Added "${formName}" to menu.`);
      }

      setShowItemForm(false);
      await loadAllAdminData(true);
      onMenuMutated();
    } catch (err: any) {
      setActionError(err.message || 'Could not save dish.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    try {
      await authedFetch(`/api/admin/menu/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !item.isAvailable }),
      });
      notifySuccess(`${item.name} is now ${!item.isAvailable ? 'Available' : 'Hidden'}.`);
      await loadAllAdminData(true);
      onMenuMutated();
    } catch (err: any) {
      setActionError(err.message || 'Failed to update availability.');
    }
  };

  const handleDeleteMenuItem = async (item: MenuItem) => {
    try {
      await authedFetch(`/api/admin/menu/items/${item.id}`, {
        method: 'DELETE',
      });
      notifySuccess(`Removed "${item.name}" from catalog.`);
      await loadAllAdminData(true);
      onMenuMutated();
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete dish.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim() || savingCategory) return;
    setSavingCategory(true);
    try {
      await authedFetch('/api/admin/menu/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newCategoryName.trim(),
          displayOrder: categories.length + 1,
        }),
      });
      setNewCategoryName('');
      notifySuccess('Category added.');
      await loadAllAdminData(true);
      onMenuMutated();
    } catch (err: any) {
      setActionError(err.message || 'Failed to add category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (catId: number) => {
    try {
      await authedFetch(`/api/admin/menu/categories/${catId}`, {
        method: 'DELETE',
      });
      notifySuccess('Category removed.');
      await loadAllAdminData(true);
      onMenuMutated();
    } catch (err: any) {
      setActionError(err.message || 'Failed to remove category.');
    }
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    setOrderSearch(q);
    setActiveTab('orders');
  };

  // Global search live quick matches
  const quickSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    return {
      orders: orders.filter(
        (o) =>
          o.orderCode.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.qrCodeRef || '').toLowerCase().includes(q)
      ).slice(0, 3),
      qrs: qrCodes.filter(
        (qr) => qr.code.toLowerCase().includes(q) || qr.name.toLowerCase().includes(q)
      ).slice(0, 3),
      dishes: menuItems.filter((m) => m.name.toLowerCase().includes(q)).slice(0, 3),
      customers: customers.filter(
        (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
      ).slice(0, 3),
    };
  }, [globalSearch, orders, qrCodes, menuItems, customers]);

  const menuItemById = useMemo(
    () => new Map(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  // ---------- AUTHENTICATION GATE ----------
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] text-slate-600">
        <p className="text-sm font-medium">Verifying executive credentials...</p>
      </div>
    );
  }

  if (!firebaseUser || !adminProfile) {
    return (
      <div className={adminTheme === 'dark' ? 'admin-dark' : ''}>
        <div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] px-4 py-16 dark:bg-[#0D0F14]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-[#262A36] dark:bg-[#161922]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#111114] text-white">
              <Utensils className="h-5 w-5" />
            </div>
            <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-[#991B2D] uppercase dark:text-rose-400">
              Restaurant Operations Console
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900 dark:text-white">
              CELESTIAL CUISINE
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Sign in with your authorized Google account to manage live QR orders, kitchen status, reservations, and menu offerings.
            </p>

            {authError && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-left text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {!firebaseUser ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="mt-6 w-full rounded-xl bg-[#991B2D] py-3.5 text-xs font-semibold tracking-wider text-white uppercase transition-colors hover:bg-[#7F1D1D] disabled:opacity-50"
              >
                {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
              </button>
            ) : (
              <div className="mt-6 space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Signed in as <span className="font-semibold text-slate-900 dark:text-white">{firebaseUser.email}</span>
                </p>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full rounded-xl border border-[#991B2D] py-3 text-xs font-semibold tracking-wider text-[#991B2D] uppercase hover:bg-[#991B2D] hover:text-white dark:text-rose-400"
                >
                  Switch Google Account
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="mt-5 text-xs font-medium text-slate-500 underline-offset-4 hover:text-[#991B2D] hover:underline dark:text-slate-400"
            >
              Return to Customer Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));
  const activeChartSeries = overview?.analytics[revenuePeriod] || [];

  // Order status breakdown for Donut Chart
  const completedCount = orders.filter((o) => ['completed', 'delivered'].includes(o.status)).length;
  const preparingCount = orders.filter((o) => ['accepted', 'preparing', 'ready'].includes(o.status)).length;
  const placedCount = orders.filter((o) => o.status === 'placed').length;
  const rejectedCount = orders.filter((o) => o.status === 'rejected').length;

  const pendingReservationsCount = reservations.filter((r) => r.status === 'pending').length;
  const pendingOrdersCount = overview?.kpis.pendingOrders ?? 0;
  const totalAlerts = pendingOrdersCount + pendingReservationsCount + liveOrderAlerts.length;

  const archivedPriceOnlyOrders = orders.filter((o) => Boolean(o.isArchived));
  const activeRetentionOrders = orders.filter((o) => !o.isArchived);

  const displayedOrders =
    orderArchiveFilter === 'active'
      ? activeRetentionOrders
      : orderArchiveFilter === 'archived'
        ? archivedPriceOnlyOrders
        : orders;

  const filteredSavedHistory = savedOrderHistory.filter((entry) => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.orderCode.toLowerCase().includes(q) ||
      entry.customerName.toLowerCase().includes(q) ||
      (entry.qrCodeRef || '').toLowerCase().includes(q)
    );
  });

  const sidebarItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'orders',
      label: 'All Orders',
      icon: <ClipboardList className="h-4 w-4" />,
      badge: pendingOrdersCount,
    },
    {
      id: 'history',
      label: 'Order History',
      icon: <History className="h-4 w-4" />,
      badge: savedOrderHistory.length,
    },
    {
      id: 'reservations',
      label: 'Reservations',
      icon: <CalendarCheck2 className="h-4 w-4" />,
      badge: pendingReservationsCount,
    },
    {
      id: 'qr',
      label: 'QR Menu Management',
      icon: <QrCode className="h-4 w-4" />,
      badge: qrCodes.reduce((sum, q) => sum + (q.stats?.newOrders ?? 0), 0),
    },
    { id: 'menu', label: 'Menu Management', icon: <Utensils className="h-4 w-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" /> },
    {
      id: 'design-studio',
      label: 'Website Design Studio',
      icon: <Palette className="h-4 w-4" />,
    },
  ];

  const maxPopularQty = Math.max(
    1,
    ...(overview?.popularDishes.map((d) => d.totalQuantity) || [1])
  );

  const periodHeadlineTotal =
    revenuePeriod === 'daily'
      ? overview?.kpis.weeklyRevenueTotal ?? 0
      : revenuePeriod === 'weekly'
        ? overview?.kpis.monthlyRevenueTotal ?? 0
        : overview?.kpis.totalRevenue ?? 0;

  return (
    <div className={adminTheme === 'dark' ? 'admin-dark' : ''}>
      <div className="flex min-h-screen bg-[#F5F6FA] font-sans text-slate-900 transition-colors dark:bg-[#0D0F14] dark:text-slate-100">
        {/* Mobile Sidebar Backdrop */}
        {mobileSidebarOpen && (
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          />
        )}

        {/* DARK OBSIDIAN LEFT SIDEBAR */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col justify-between bg-[#111114] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
            mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div>
            {/* Brand Lockup */}
            <div className="flex flex-col items-center border-b border-white/10 px-5 py-6 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white">
                <Utensils className="h-5 w-5" />
              </div>
              <p className="mt-3 font-serif text-xl font-semibold tracking-wide text-white">
                CELESTIAL CUISINE
              </p>
              <p className="mt-0.5 text-xs text-slate-400">Café & Restaurant</p>
            </div>

            {/* Navigation */}
            <nav className="space-y-1 p-3.5" aria-label="Admin sections">
              {sidebarItems.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#991B2D] font-semibold text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      {tab.icon}
                      <span>{tab.label}</span>
                    </span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-[#DC2626] text-white'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Utility Panel & Logout */}
          <div className="space-y-3 p-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-xs font-semibold text-[#E5C57B]">Public Storefront</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Preview live menu & QR ordering
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="mt-3 inline-flex w-full items-center justify-between rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                <span>Open Storefront</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* MAIN RIGHT WORKSPACE */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top White/Slate Header Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8 dark:border-[#262A36] dark:bg-[#14171F]">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                aria-label="Open admin menu"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden dark:border-[#2E3342] dark:text-slate-200"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Global Search */}
              <div className="relative w-full max-w-md">
                <form onSubmit={handleGlobalSearchSubmit}>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    placeholder="Search orders, QR codes, customers, or menu items..."
                    aria-label="Search orders, QR codes, customers, or menu items"
                    className="w-full rounded-full border border-slate-200 bg-[#F5F6FA] py-2 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:bg-white focus:outline-none dark:border-[#2E3342] dark:bg-[#0D0F14] dark:text-white dark:focus:bg-[#161922]"
                  />
                </form>

                {quickSearchResults && (
                  <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg dark:border-[#2E3342] dark:bg-[#161922]">
                    {quickSearchResults.orders.length === 0 &&
                    quickSearchResults.qrs.length === 0 &&
                    quickSearchResults.dishes.length === 0 &&
                    quickSearchResults.customers.length === 0 ? (
                      <p className="px-2 py-2 text-xs text-slate-500 dark:text-slate-400">
                        No matches for "{globalSearch}"
                      </p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {quickSearchResults.orders.map((ord) => (
                          <button
                            key={ord.orderCode}
                            type="button"
                            onClick={() => {
                              setOrderSearch(ord.orderCode);
                              setGlobalSearch('');
                              setActiveTab('orders');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-[#1F2430]"
                          >
                            <span className="font-mono font-semibold text-[#991B2D] dark:text-rose-400">
                              {ord.orderCode} · {ord.customerName}
                            </span>
                            <span className="text-slate-400">Order</span>
                          </button>
                        ))}
                        {quickSearchResults.qrs.map((qr) => (
                          <button
                            key={qr.id}
                            type="button"
                            onClick={() => {
                              setGlobalSearch('');
                              setActiveTab('qr');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-[#1F2430]"
                          >
                            <span className="font-medium text-slate-900 dark:text-white">
                              {qr.code} · {qr.name}
                            </span>
                            <span className="text-slate-400">QR Station</span>
                          </button>
                        ))}
                        {quickSearchResults.dishes.map((dish) => (
                          <button
                            key={dish.id}
                            type="button"
                            onClick={() => {
                              setGlobalSearch('');
                              setActiveTab('menu');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-[#1F2430]"
                          >
                            <span className="font-medium text-slate-900 dark:text-white">
                              {dish.name}
                            </span>
                            <span className="text-slate-400">Menu</span>
                          </button>
                        ))}
                        {quickSearchResults.customers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setExpandedCustomerId(c.id);
                              setGlobalSearch('');
                              setActiveTab('customers');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-[#1F2430]"
                          >
                            <span className="font-medium text-slate-900 dark:text-white">
                              {c.name} · {c.phone}
                            </span>
                            <span className="text-slate-400">Customer</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Header Right Controls */}
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Mute order chime' : 'Unmute order chime'}
                title={soundEnabled ? 'Order alert sound: ON' : 'Order alert sound: Muted'}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                  soundEnabled
                    ? 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-[#2E3342] dark:text-slate-300 dark:hover:bg-[#1E222D]'
                    : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300'
                }`}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span className="hidden md:inline">{soundEnabled ? 'Alert Sound' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={() => loadAllAdminData(false)}
                disabled={loadingData}
                aria-label="Sync dashboard data"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-[#2E3342] dark:text-slate-300 dark:hover:bg-[#1E222D]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>

              {/* Alerts Bell Popover */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="View pending alerts"
                  onClick={() => setShowAlertsMenu((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-[#2E3342] dark:text-slate-300 dark:hover:bg-[#1E222D]"
                >
                  <Bell className="h-4 w-4" />
                  {totalAlerts > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                      {totalAlerts}
                    </span>
                  )}
                </button>

                {showAlertsMenu && (
                  <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg dark:border-[#2E3342] dark:bg-[#161922]">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-[#262A36]">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Live Kitchen & Order Alerts
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAlertsMenu(false)}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-3 space-y-2 text-xs">
                      {liveOrderAlerts.length > 0 && (
                        <div className="space-y-1.5 border-b border-slate-100 pb-2.5 dark:border-[#262A36]">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#991B2D] uppercase dark:text-rose-400">
                              New Incoming ({liveOrderAlerts.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => setLiveOrderAlerts([])}
                              className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-white"
                            >
                              Clear
                            </button>
                          </div>
                          {liveOrderAlerts.slice(0, 4).map((al) => (
                            <button
                              key={al.alertId}
                              type="button"
                              onClick={() => {
                                setOrderSearch(al.orderCode);
                                setActiveTab('orders');
                                setShowAlertsMenu(false);
                              }}
                              className="flex w-full items-center justify-between rounded-xl border border-rose-200/70 bg-rose-50/70 px-3 py-2 text-left hover:bg-rose-100/70 dark:border-rose-900/50 dark:bg-rose-950/30 dark:hover:bg-rose-950/50"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-mono font-bold text-[#991B2D] dark:text-rose-300">
                                  {al.orderCode} {al.qrCodeRef ? `· ${al.qrCodeRef}` : ''}
                                </p>
                                <p className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                                  {al.customerName}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono font-bold text-slate-900 tabular-nums dark:text-white">
                                {formatINR(al.totalAmount)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('orders');
                          setShowAlertsMenu(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-left hover:bg-slate-100 dark:bg-[#0F1117] dark:hover:bg-[#1C202B]"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Active / Pending Orders
                        </span>
                        <span className="font-mono font-bold text-[#991B2D] tabular-nums dark:text-rose-400">
                          {pendingOrdersCount}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('reservations');
                          setShowAlertsMenu(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-left hover:bg-slate-100 dark:bg-[#0F1117] dark:hover:bg-[#1C202B]"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Pending Table Bookings
                        </span>
                        <span className="font-mono font-bold text-amber-600 tabular-nums dark:text-amber-400">
                          {pendingReservationsCount}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Light / Dark Mode Switch */}
              <div
                className="inline-flex items-center rounded-full border border-slate-200 bg-[#F5F6FA] p-0.5 dark:border-[#2E3342] dark:bg-[#0D0F14]"
                role="group"
                aria-label="Theme switch"
              >
                <button
                  type="button"
                  aria-label="Light mode"
                  onClick={() => toggleTheme('light')}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    adminTheme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Dark mode"
                  onClick={() => toggleTheme('dark')}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    adminTheme === 'dark'
                      ? 'bg-[#262A36] text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Admin Avatar */}
              <div
                title={adminProfile.email}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111114] font-serif text-sm font-semibold text-[#E5C57B] dark:bg-[#991B2D] dark:text-white"
              >
                {(adminProfile.name || adminProfile.email).charAt(0).toUpperCase()}
              </div>
            </div>
          </header>

          {/* Main Scrollable Content */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 sm:p-7">
            {actionMessage && (
              <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                {actionMessage}
              </div>
            )}
            {actionError && (
              <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {actionError}
              </div>
            )}

            {/* Non-overview page header */}
            {activeTab !== 'overview' && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Dashboard /{' '}
                    <span className="font-semibold text-[#991B2D] dark:text-rose-400">
                      {sidebarItems.find((s) => s.id === activeTab)?.label}
                    </span>
                  </p>
                  <h1 className="mt-1 font-sans text-2xl font-bold text-slate-900 dark:text-white">
                    {sidebarItems.find((s) => s.id === activeTab)?.label}
                  </h1>
                </div>
              </div>
            )}

            {/* TAB 1: OVERVIEW DASHBOARD (Matching Reference Screenshot Design Philosophy) */}
            {activeTab === 'overview' && overview && (
              <div className="space-y-6">
                {/* Greeting + Atmospheric Restaurant Banner */}
                <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <h1 className="font-sans text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                      {getTimeGreeting()}
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      Here’s what’s happening at CELESTIAL CUISINE today.
                    </p>
                  </div>

                  <div className="relative h-28 overflow-hidden rounded-2xl border border-slate-200 bg-[#111114] lg:col-span-7 dark:border-[#262A36]">
                    <img
                      src={resolveAssetUrl('/src/assets/images/hero_celestial_dining_1796042338650.jpg')}
                      alt="CELESTIAL CUISINE dining salon"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover opacity-80"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-r from-black/25 via-black/45 to-black/85"
                    />
                    <div className="absolute inset-y-0 right-6 flex flex-col justify-center text-right">
                      <p className="font-serif text-2xl italic leading-tight text-white sm:text-3xl">
                        Great Food.
                      </p>
                      <p className="font-serif text-2xl italic leading-tight text-[#E5C57B] sm:text-3xl">
                        Better Mood.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Row 1: 4 KPI Cards with Circular Dark Icons + Sparklines */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* KPI 1: Total Orders */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111114] text-white dark:bg-[#991B2D]">
                        <ShoppingCart className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Total Orders
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                          {overview.kpis.totalOrders}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {overview.kpis.todayOrders} today · {overview.kpis.pendingOrders} active
                        </p>
                      </div>
                    </div>
                    <MiniSparkline
                      values={overview.analytics.daily.map((d) => d.orders)}
                      color="#DC2626"
                    />
                  </div>

                  {/* KPI 2: Reservations */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111114] text-white dark:bg-[#262A36]">
                        <CalendarCheck2 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Reservations
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                          {reservations.length}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {pendingReservationsCount} awaiting · {reservations.filter((r) => r.status === 'accepted').length} confirmed
                        </p>
                      </div>
                    </div>
                    <MiniSparkline values={[3, 5, 4, 7, 6, 9]} color="#64748B" />
                  </div>

                  {/* KPI 3: QR Codes & Scans */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111114] text-white dark:bg-[#991B2D]">
                        <QrCode className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          QR Scans
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                          {overview.kpis.totalQrScans}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {overview.kpis.activeQrCodes}/{overview.kpis.totalQrCodes} active QR
                        </p>
                      </div>
                    </div>
                    <MiniSparkline
                      values={
                        qrCodes.slice(0, 6).map((q) => q.scanCount).length >= 2
                          ? qrCodes.slice(0, 6).map((q) => q.scanCount)
                          : [2, 4, 6, 5, 8, 11]
                      }
                      color="#DC2626"
                    />
                  </div>

                  {/* KPI 4: Total Revenue */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111114] text-white dark:bg-[#262A36]">
                        <IndianRupee className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Total Revenue
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                          {formatINR(overview.kpis.totalRevenue)}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {formatINR(overview.kpis.dailyRevenueToday)} today
                        </p>
                      </div>
                    </div>
                    <MiniSparkline
                      values={overview.analytics.daily.map((d) => d.revenue)}
                      color="#64748B"
                    />
                  </div>
                </div>

                {/* Row 2: Sales Overview (6) + Order Status Donut (3) + Today's Summary (3) */}
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                  {/* Sales Overview */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs xl:col-span-6 dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                          Sales Overview
                        </h2>
                        <div className="mt-1 flex items-baseline gap-2.5">
                          <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                            {formatINR(periodHeadlineTotal)}
                          </span>
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            {revenuePeriod === 'daily'
                              ? 'Last 7 days'
                              : revenuePeriod === 'weekly'
                                ? 'Last 30 days'
                                : 'Cumulative'}
                          </span>
                        </div>
                      </div>

                      <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-[#0F1117]">
                        {(
                          [
                            { id: 'daily', label: '7D' },
                            { id: 'weekly', label: '4W' },
                            { id: 'monthly', label: '6M' },
                          ] as const
                        ).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setRevenuePeriod(p.id)}
                            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                              revenuePeriod === p.id
                                ? 'bg-[#111114] text-white dark:bg-[#991B2D]'
                                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <SalesAreaChart series={activeChartSeries} periodLabel={revenuePeriod} />
                  </div>

                  {/* Order Status Donut */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs xl:col-span-3 dark:border-[#262A36] dark:bg-[#161922]">
                    <h2 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                      Order Status
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Live distribution across all tickets
                    </p>
                    <OrderStatusDonut
                      totalOrders={orders.length}
                      completed={completedCount}
                      preparing={preparingCount}
                      placed={placedCount}
                      rejected={rejectedCount}
                    />
                  </div>

                  {/* Today's Summary */}
                  <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs xl:col-span-3 dark:border-[#262A36] dark:bg-[#161922]">
                    <div>
                      <h2 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                        Today’s Summary
                      </h2>
                      <div className="mt-5 divide-y divide-slate-100 dark:divide-[#262A36]">
                        <div className="flex items-center justify-between py-3">
                          <span className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <Utensils className="h-4 w-4 text-slate-400" />
                            <span>Orders Today</span>
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                            {overview.kpis.todayOrders}
                          </span>
                        </div>

                        <div className="flex items-center justify-between py-3">
                          <span className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <QrCode className="h-4 w-4 text-slate-400" />
                            <span>Active QR Stations</span>
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                            {overview.kpis.activeQrCodes} / {overview.kpis.totalQrCodes}
                          </span>
                        </div>

                        <div className="flex items-center justify-between py-3">
                          <span className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <IndianRupee className="h-4 w-4 text-slate-400" />
                            <span>Today’s Revenue</span>
                          </span>
                          <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                            {formatINR(overview.kpis.dailyRevenueToday)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#991B2D] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#7F1D1D]"
                    >
                      <span>View All Orders</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Row 3: Recent Orders (5) + Upcoming Reservations (4) + Top Menu Items (3) */}
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                  {/* Recent Orders */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs xl:col-span-5 dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                        Recent Orders
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
                      >
                        <span>View All</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {orders.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No orders placed yet. Orders from QR tables and storefront appear here live.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 dark:border-[#262A36]">
                            <tr>
                              <th className="pb-2.5 pr-2">Order ID</th>
                              <th className="pb-2.5 pr-2">Guest / QR</th>
                              <th className="pb-2.5 pr-2 text-right">Amount</th>
                              <th className="pb-2.5 pr-2">Status</th>
                              <th className="pb-2.5 text-right">Time</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#262A36]">
                            {orders.slice(0, 5).map((ord) => (
                              <tr
                                key={ord.orderCode}
                                onClick={() => setActiveTab('orders')}
                                className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-[#1C202B]"
                              >
                                <td className="py-2.5 pr-2 font-mono font-semibold text-slate-900 dark:text-white">
                                  {ord.orderCode}
                                </td>
                                <td className="py-2.5 pr-2 text-slate-600 dark:text-slate-300">
                                  <span className="block max-w-[125px] truncate">
                                    {ord.qrCodeRef ? `${ord.qrCodeRef} · ` : ''}
                                    {ord.customerName}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-2 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                                  {formatINR(ord.totalAmount)}
                                </td>
                                <td className={`py-2.5 pr-2 font-semibold ${getStatusTextClass(ord.status)}`}>
                                  {getOrderStatusLabel(ord.status, ord.orderType)}
                                </td>
                                <td className="py-2.5 text-right text-slate-400 tabular-nums">
                                  {formatRelativeTime(ord.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Upcoming Reservations */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs xl:col-span-4 dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                        Upcoming Reservations
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('reservations')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
                      >
                        <span>View All</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {reservations.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No table reservations recorded yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 dark:border-[#262A36]">
                            <tr>
                              <th className="pb-2.5 pr-2">Guest</th>
                              <th className="pb-2.5 pr-2 text-center">Guests</th>
                              <th className="pb-2.5 text-right">Slot</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#262A36]">
                            {reservations.slice(0, 5).map((r) => (
                              <tr
                                key={r.id}
                                onClick={() => setActiveTab('reservations')}
                                className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-[#1C202B]"
                              >
                                <td className="py-2.5 pr-2 font-medium text-slate-900 dark:text-white">
                                  {r.customerName}
                                </td>
                                <td className="py-2.5 pr-2 text-center font-mono text-slate-600 tabular-nums dark:text-slate-300">
                                  {r.guests}
                                </td>
                                <td className="py-2.5 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
                                  {r.reservationDate.slice(5)} · {r.reservationTime}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Top Menu Items */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs xl:col-span-3 dark:border-[#262A36] dark:bg-[#161922]">
                    <h2 className="mb-4 font-sans text-base font-bold text-slate-900 dark:text-white">
                      Top Menu Items
                    </h2>

                    {overview.popularDishes.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        Best-selling dishes populate automatically as orders arrive.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {overview.popularDishes.slice(0, 4).map((dish, idx) => {
                          const linkedItem = dish.menuItemId
                            ? menuItemById.get(dish.menuItemId)
                            : undefined;
                          const pct = Math.max(
                            12,
                            Math.round((dish.totalQuantity / maxPopularQty) * 100)
                          );
                          return (
                            <div key={`${dish.itemName}-${idx}`} className="flex items-center gap-3">
                              <DishVisual
                                imageUrl={linkedItem?.imageUrl ?? null}
                                name={dish.itemName}
                                compact
                                className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 dark:border-[#2E3342]"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                  {dish.itemName}
                                </p>
                                <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                  {dish.totalQuantity} orders · {formatINR(dish.totalRevenue)}
                                </p>
                                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#232734]">
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="h-full rounded-full bg-[#DC2626]"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: QR MENU MANAGEMENT */}
            {activeTab === 'qr' && (
              <AdminQrSection
                qrCodes={qrCodes}
                qrAnalytics={qrAnalytics}
                authedFetch={authedFetch}
                onRefreshAll={loadAllAdminData}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onOpenQrMenu={(code) => {
                  if (onOpenQrMenu) {
                    onOpenQrMenu(code);
                  } else {
                    window.history.pushState({}, '', `/menu/${encodeURIComponent(code)}`);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                notifySuccess={notifySuccess}
                setActionError={setActionError}
                realtimeSignal={realtimeSignal}
              />
            )}

            {/* TAB 3: ALL ORDERS */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                  {/* Retention Window Sub-Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-[#262A36]">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All Orders (${orders.length})` },
                          {
                            id: 'active',
                            label: `Active Products ≤24h (${activeRetentionOrders.length})`,
                          },
                          {
                            id: 'archived',
                            label: `Price-Only Archive >24h (${archivedPriceOnlyOrders.length})`,
                          },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setOrderArchiveFilter(mode.id)}
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            orderArchiveFilter === mode.id
                              ? 'bg-[#991B2D] text-white'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#0F1117] dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B2D] hover:underline dark:text-rose-400"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>Open Saved Order History ({savedOrderHistory.length})</span>
                    </button>
                  </div>

                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Order ID, QR, table, guest..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                        />
                      </div>

                      <select
                        aria-label="Filter by QR station"
                        value={orderFilterQrId}
                        onChange={(e) => setOrderFilterQrId(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                      >
                        <option value="all">All QR & Direct Sources</option>
                        <option value="direct">Direct Website Orders Only</option>
                        {qrCodes.map((qr) => (
                          <option key={qr.id} value={String(qr.id)}>
                            {qr.code} — {qr.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <input
                        type="date"
                        aria-label="Filter from date"
                        value={orderDateFrom}
                        onChange={(e) => setOrderDateFrom(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                      />
                      <span>to</span>
                      <input
                        type="date"
                        aria-label="Filter to date"
                        value={orderDateTo}
                        onChange={(e) => setOrderDateTo(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                      />
                      {(orderDateFrom || orderDateTo) && (
                        <button
                          type="button"
                          onClick={() => {
                            setOrderDateFrom('');
                            setOrderDateTo('');
                          }}
                          className="px-2 text-xs font-medium text-[#991B2D] hover:underline dark:text-rose-400"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0F1117]">
                    {(
                      ['all', 'placed', 'accepted', 'preparing', 'ready', 'completed', 'delivered', 'rejected'] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderFilterStatus(st)}
                        className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold capitalize transition-colors ${
                          orderFilterStatus === st
                            ? 'bg-slate-900 text-white shadow-xs dark:bg-[#991B2D]'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {displayedOrders.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <p className="font-sans text-lg font-bold text-slate-900 dark:text-white">
                      No orders found
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {orderArchiveFilter === 'archived'
                        ? 'Orders automatically move here as Price-Only records 24 hours after acceptance.'
                        : 'New customer orders from any QR station or website appear here automatically.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {displayedOrders.map((order) => (
                      <AdminOrderCard
                        key={order.id ?? order.orderCode}
                        order={order}
                        onUpdateStatus={handleUpdateOrderStatus}
                        onSaveHistory={handleSaveOrderToHistory}
                        savingHistory={savingHistoryOrderId === order.id}
                        onDeleteOrder={(ord) => {
                          if (!ord.id) return;
                          setConfirmDeleteTarget({
                            kind: 'order',
                            id: ord.id,
                            label: `${ord.orderCode} (${formatINR(ord.totalAmount)})`,
                          });
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3B: ORDER HISTORY (SAVED SNAPSHOTS, PRICE-ONLY ARCHIVE & TIMELINES) */}
            {activeTab === 'history' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                  <div>
                    <h2 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                      Order Retention & History Ledger
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Accepted orders keep active product items for 24 hours, then automatically clear product lines and preserve only the total order price. Save permanent snapshots or inspect full order timelines below.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHistorySubTab('saved')}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                        historySubTab === 'saved'
                          ? 'bg-[#991B2D] text-white'
                          : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1C202B]'
                      }`}
                    >
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      <span>Saved History ({savedOrderHistory.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistorySubTab('archived')}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                        historySubTab === 'archived'
                          ? 'bg-[#991B2D] text-white'
                          : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1C202B]'
                      }`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>Price-Only After 24h ({archivedPriceOnlyOrders.length})</span>
                    </button>
                  </div>
                </div>

                {historySubTab === 'saved' && (
                  <div className="space-y-4">
                    <div className="relative max-w-sm">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        placeholder="Search saved history by order ID, guest, QR..."
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#161922] dark:text-white"
                      />
                    </div>

                    {filteredSavedHistory.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                        <p className="font-sans text-lg font-bold text-slate-900 dark:text-white">
                          No saved order history yet
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Click &ldquo;Save History&rdquo; on any order in All Orders to store a permanent snapshot and timeline here.
                        </p>
                      </div>
                    ) : (
                      filteredSavedHistory.map((entry) => {
                        const timelineOpen = Boolean(expandedSavedHistoryIds[entry.id]);
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-[#262A36]">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                                    {entry.orderCode}
                                  </span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-500 dark:text-slate-400">
                                    Ordered {formatDateTime(entry.orderCreatedAt)}
                                  </span>
                                  <span className="text-slate-400">·</span>
                                  <span className="font-medium text-slate-700 dark:text-slate-300">
                                    {getOrderTypeLabel(entry.orderType)}
                                  </span>
                                  {entry.qrCodeRef && (
                                    <span className="font-mono font-semibold text-[#991B2D] dark:text-rose-400">
                                      · QR {entry.qrCodeRef}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                                  {entry.customerName}
                                  {entry.customerPhone && (
                                    <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                                      {' '}· {entry.customerPhone}
                                    </span>
                                  )}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-[#0F1117] dark:text-slate-300">
                                    <Clock className="h-3 w-3" />
                                    Saved {formatDateTime(entry.savedAt)}
                                  </span>
                                  {entry.isPriceOnly && (
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                                      Price-Only Record
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right">
                                <p className="text-[11px] font-medium text-slate-500 uppercase dark:text-slate-400">
                                  Order Price
                                </p>
                                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
                                  {formatINR(entry.totalAmount)}
                                </p>
                                <p className={`mt-0.5 text-xs font-semibold ${getStatusTextClass(entry.status)}`}>
                                  {getOrderStatusLabel(entry.status, entry.orderType)}
                                </p>
                              </div>
                            </div>

                            {!entry.isPriceOnly && entry.itemsSummaryJson.length > 0 ? (
                              <div className="my-3.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                                {entry.itemsSummaryJson.map((it, idx) => (
                                  <div key={`${it.itemName}-${idx}`} className="flex justify-between">
                                    <span>
                                      {it.quantity} × {it.itemName}
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {formatINR(it.lineTotal)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="my-3.5 flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-[#2E3342] dark:bg-[#0F1117]">
                                <span className="text-slate-600 dark:text-slate-300">
                                  Price-only snapshot (product items cleared after 24-hour window).
                                </span>
                                <span className="font-mono font-bold text-slate-900 tabular-nums dark:text-white">
                                  {formatINR(entry.totalAmount)}
                                </span>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-[#262A36]">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSavedHistoryIds((prev) => ({
                                    ...prev,
                                    [entry.id]: !prev[entry.id],
                                  }))
                                }
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1C202B]"
                              >
                                <span>Order Timeline ({entry.timelineJson.length})</span>
                                {timelineOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteTarget({
                                    kind: 'history',
                                    id: entry.id,
                                    label: `${entry.orderCode} (${formatINR(entry.totalAmount)})`,
                                  })
                                }
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete History</span>
                              </button>
                            </div>

                            {timelineOpen && (
                              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-[#262A36]">
                                <OrderTimeline
                                  entries={entry.timelineJson}
                                  orderType={entry.orderType}
                                  isArchived={entry.isPriceOnly}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {historySubTab === 'archived' && (
                  <div className="space-y-4">
                    {archivedPriceOnlyOrders.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                        <p className="font-sans text-lg font-bold text-slate-900 dark:text-white">
                          No expired orders yet
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          When an accepted order completes its 24-hour window, its products are removed and its total price record appears here.
                        </p>
                      </div>
                    ) : (
                      archivedPriceOnlyOrders.map((order) => (
                        <AdminOrderCard
                          key={order.id ?? order.orderCode}
                          order={order}
                          onUpdateStatus={handleUpdateOrderStatus}
                          onSaveHistory={handleSaveOrderToHistory}
                          savingHistory={savingHistoryOrderId === order.id}
                          onDeleteOrder={(ord) => {
                            if (!ord.id) return;
                            setConfirmDeleteTarget({
                              kind: 'order',
                              id: ord.id,
                              label: `${ord.orderCode} (${formatINR(ord.totalAmount)})`,
                            });
                          }}
                        />
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: MENU MANAGEMENT */}
            {activeTab === 'menu' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    All changes save directly to PostgreSQL and sync immediately with the customer & QR menus.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateItemForm}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#991B2D] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#7F1D1D]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add New Dish</span>
                  </button>
                </div>

                {showItemForm && (
                  <div className="rounded-2xl border border-[#991B2D]/30 bg-white p-6 shadow-xs dark:border-rose-900/50 dark:bg-[#161922]">
                    <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#262A36]">
                      <h2 className="font-sans text-lg font-bold text-slate-900 dark:text-white">
                        {editingItem ? `Edit: ${editingItem.name}` : 'Create New Culinary Item'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowItemForm(false)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveMenuItem} className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Dish Name *</label>
                          <input
                            required
                            type="text"
                            value={formName}
                            onChange={(e) => setFormName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Category</label>
                          <select
                            value={formCategoryId}
                            onChange={(e) => setFormCategoryId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                          >
                            <option value="">Uncategorized</option>
                            {categories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Price (INR ₹) *</label>
                          <input
                            required
                            type="number"
                            min={1}
                            value={formPrice}
                            onChange={(e) => setFormPrice(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Description *</label>
                        <textarea
                          required
                          rows={2}
                          value={formDescription}
                          onChange={(e) => setFormDescription(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                            Food Photograph (Upload or URL)
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={formImageUrl}
                              onChange={(e) => setFormImageUrl(e.target.value)}
                              placeholder="/api/media/... or https://..."
                              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                            />
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:bg-[#1C202B] dark:text-slate-200">
                              <Upload className="h-3.5 w-3.5" />
                              <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleImageFileUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Prep Time (minutes)</label>
                          <input
                            type="number"
                            min={1}
                            value={formPrepTime}
                            onChange={(e) => setFormPrepTime(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-6 pt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formIsVeg}
                            onChange={(e) => setFormIsVeg(e.target.checked)}
                            className="accent-[#991B2D]"
                          />
                          <span>Vegetarian Dish</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formIsAvailable}
                            onChange={(e) => setFormIsAvailable(e.target.checked)}
                            className="accent-[#991B2D]"
                          />
                          <span>Available on Storefront</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formIsFeatured}
                            onChange={(e) => setFormIsFeatured(e.target.checked)}
                            className="accent-[#991B2D]"
                          />
                          <span>Featured on Homepage</span>
                        </label>
                      </div>

                      <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#262A36]">
                        <button
                          type="button"
                          onClick={() => setShowItemForm(false)}
                          className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-600 dark:border-[#2E3342] dark:text-slate-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingItem}
                          className="rounded-xl bg-[#991B2D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
                        >
                          {savingItem ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Dish'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-[#262A36] dark:bg-[#11141B] dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3.5">Dish</th>
                        <th className="px-4 py-3.5">Category</th>
                        <th className="px-4 py-3.5">Diet</th>
                        <th className="px-4 py-3.5 text-right">Price</th>
                        <th className="px-4 py-3.5">Availability</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#262A36]">
                      {menuItems.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-[#1C202B]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <DishVisual
                                imageUrl={item.imageUrl}
                                name={item.name}
                                compact
                                className="h-11 w-14 shrink-0 rounded-xl border border-slate-200 dark:border-[#2E3342]"
                              />
                              <div>
                                <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                                <p className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {item.categoryId ? categoryNameMap.get(item.categoryId) || '—' : '—'}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                            {item.isVeg ? 'Veg' : 'Non-Veg'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-white">
                            {formatINR(item.price)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => handleToggleItemAvailability(item)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                item.isAvailable
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-400'
                                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-400'
                              }`}
                            >
                              {item.isAvailable ? 'Available' : 'Disabled'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditItemForm(item)}
                                aria-label={`Edit ${item.name}`}
                                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-[#2E3342] dark:text-slate-300 dark:hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMenuItem(item)}
                                aria-label={`Delete ${item.name}`}
                                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-rose-300 hover:text-rose-700 dark:border-[#2E3342] dark:text-slate-400 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Category Management */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                  <h3 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                    Menu Categories
                  </h3>
                  <form onSubmit={handleAddCategory} className="mt-4 flex max-w-md gap-2">
                    <input
                      required
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category name (e.g. Tasting Flights)"
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#991B2D] focus:outline-none dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={savingCategory}
                      className="rounded-xl bg-[#991B2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                    >
                      Add
                    </button>
                  </form>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                      >
                        <span>{cat.name}</span>
                        <button
                          type="button"
                          aria-label={`Delete category ${cat.name}`}
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: CUSTOMERS */}
            {activeTab === 'customers' && (
              <div className="space-y-4">
                {customers.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <p className="font-sans text-lg font-bold text-slate-900 dark:text-white">
                      No customer records yet
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Customer profiles are created automatically when guests provide contact details on orders.
                    </p>
                  </div>
                ) : (
                  customers.map((customer) => {
                    const isExpanded = expandedCustomerId === customer.id;
                    return (
                      <div
                        key={customer.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <h3 className="font-sans text-base font-bold text-slate-900 dark:text-white">
                              {customer.name}
                            </h3>
                            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                              {customer.phone} · {customer.email}
                            </p>
                            {customer.defaultAddress && (
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Last Address: {customer.defaultAddress}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                                {formatINR(customer.totalSpent)}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                {customer.orderCount} {customer.orderCount === 1 ? 'order' : 'orders'}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCustomerId(isExpanded ? null : customer.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1C202B]"
                            >
                              <span>History</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-[#262A36]">
                            {customer.orders.map((ord) => (
                              <div
                                key={ord.orderCode}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#0F1117]"
                              >
                                <span className="font-mono font-semibold text-[#991B2D] dark:text-rose-400">
                                  {ord.orderCode}
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {formatDateTime(ord.createdAt)}
                                </span>
                                <span className="text-slate-700 dark:text-slate-300">
                                  {ord.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')}
                                </span>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                                  {formatINR(ord.totalAmount)} ({getOrderStatusLabel(ord.status, ord.orderType)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 6: RESERVATIONS */}
            {activeTab === 'reservations' && (
              <div className="space-y-4">
                {reservations.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs dark:border-[#262A36] dark:bg-[#161922]">
                    <p className="font-sans text-lg font-bold text-slate-900 dark:text-white">
                      No table reservations yet
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Table bookings submitted on the Reservations page appear here immediately.
                    </p>
                  </div>
                ) : (
                  reservations.map((resv) => (
                    <div
                      key={resv.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#262A36] dark:bg-[#161922]"
                    >
                      <div>
                        <div className="flex items-center gap-2.5 text-xs">
                          <span className="font-mono font-bold text-[#991B2D] dark:text-rose-400">
                            {resv.reservationCode}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            · {resv.reservationDate} at {resv.reservationTime} · {resv.guests} Guests
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                          {resv.customerName}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                            · {resv.customerPhone}
                            {resv.customerEmail ? ` · ${resv.customerEmail}` : ''}
                          </span>
                        </p>
                        {resv.specialRequests && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Note: {resv.specialRequests}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`mr-2 text-xs font-semibold ${
                            resv.status === 'accepted' || resv.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : resv.status === 'rejected'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {getReservationStatusLabel(resv.status)}
                        </span>
                        {resv.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUpdateReservationStatus(resv.id, 'accepted')}
                              className="rounded-xl bg-[#991B2D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateReservationStatus(resv.id, 'rejected')}
                              className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {resv.status === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateReservationStatus(resv.id, 'completed')}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#2E3342] dark:bg-[#0F1117] dark:text-slate-200"
                          >
                            Mark Seated / Completed
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
            {/* TAB 7: WEBSITE DESIGN STUDIO */}
            {activeTab === 'design-studio' && (
              <AdminDesignStudio
                authedFetch={authedFetch}
                categories={categories}
                menuItems={menuItems}
                onRefreshCatalog={async () => {
                  await loadAllAdminData(true);
                  onMenuMutated();
                }}
                onWebsitePublished={() => {
                  if (onWebsitePublished) onWebsitePublished();
                }}
              />
            )}
          </main>
        </div>

        {/* LIVE INCOMING ORDER TOAST NOTIFICATIONS */}
        {liveOrderAlerts.length > 0 && (
          <div
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-3"
          >
            {liveOrderAlerts.slice(0, 3).map((alert) => (
              <div
                key={alert.alertId}
                className="rounded-2xl border border-[#991B2D]/40 bg-white p-4 shadow-2xl dark:border-rose-700/60 dark:bg-[#161922]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#991B2D] text-white">
                      <Bell className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold tracking-wide text-[#991B2D] uppercase dark:text-rose-400">
                        New Order Arrived
                      </p>
                      <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {alert.orderCode}
                        {alert.qrCodeRef ? ` · QR ${alert.qrCodeRef}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() =>
                      setLiveOrderAlerts((prev) => prev.filter((a) => a.alertId !== alert.alertId))
                    }
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1E222D] dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 flex items-baseline justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                      {alert.customerName} · {getOrderTypeLabel(alert.orderType)}
                    </p>
                    <p className="truncate text-slate-500 dark:text-slate-400">
                      {alert.itemsSummary}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-white">
                    {formatINR(alert.totalAmount)}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {alert.orderId && (
                    <button
                      type="button"
                      onClick={() => handleUpdateOrderStatus(alert.orderId!, 'accepted')}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#991B2D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Accept (1 Day)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOrderSearch(alert.orderCode);
                      setActiveTab('orders');
                      setLiveOrderAlerts((prev) => prev.filter((a) => a.alertId !== alert.alertId));
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2E3342] dark:text-slate-200 dark:hover:bg-[#1C202B]"
                  >
                    View
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CONFIRM DELETE DIALOG */}
        <ConfirmDialog
          open={Boolean(confirmDeleteTarget)}
          title={
            confirmDeleteTarget?.kind === 'history'
              ? 'Delete Saved Order History?'
              : 'Delete Order Record?'
          }
          message={
            confirmDeleteTarget?.kind === 'history'
              ? `Permanently delete saved history snapshot ${confirmDeleteTarget.label}? This cannot be undone.`
              : `Permanently delete order ${confirmDeleteTarget?.label || ''}? All order items and timeline entries for this ticket will be removed.`
          }
          confirmLabel="Delete Permanently"
          confirmTone="danger"
          busy={deletingTarget}
          onCancel={() => setConfirmDeleteTarget(null)}
          onConfirm={handleConfirmDeleteAction}
        />
      </div>
    </div>
  );
}
