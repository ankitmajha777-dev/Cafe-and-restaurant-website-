export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getOrderTypeLabel(orderType: string): string {
  switch (orderType) {
    case 'dine_in':
      return 'Dine-In (Table)';
    case 'pickup':
      return 'Self Pickup';
    case 'delivery':
      return 'Delivery';
    default:
      return orderType;
  }
}

export function getOrderStatusLabel(status: string, orderType?: string): string {
  switch (status) {
    case 'placed':
      return 'Order Placed';
    case 'accepted':
      return 'Order Accepted';
    case 'preparing':
      return 'Preparing in Kitchen';
    case 'ready':
      if (orderType === 'dine_in') return 'Ready to Serve';
      return orderType === 'pickup' ? 'Ready for Pickup' : 'Out for Delivery';
    case 'completed':
      return orderType === 'dine_in' ? 'Served / Completed' : 'Completed';
    case 'delivered':
      if (orderType === 'dine_in') return 'Served';
      return orderType === 'pickup' ? 'Picked Up' : 'Delivered';
    case 'rejected':
      return 'Declined';
    case 'archived':
      return 'Products Cleared (Price Only)';
    default:
      return status;
  }
}

export function getReservationStatusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'Awaiting Confirmation';
    case 'accepted':
      return 'Confirmed';
    case 'rejected':
      return 'Declined';
    case 'completed':
      return 'Seated / Completed';
    default:
      return status;
  }
}

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  const baseUrl =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.BASE_URL
      ? String((import.meta as any).env.BASE_URL)
      : '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  if (normalizedBase && trimmed.startsWith('/src/assets/')) {
    return `${normalizedBase}${trimmed}`;
  }
  return trimmed;
}

