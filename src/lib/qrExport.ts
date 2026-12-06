import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

export interface QrExportMeta {
  code: string;
  name: string;
  locationType: string;
  tableNumber?: string | null;
}

export function getQrMenuUrl(code: string): string {
  const baseUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const prefix = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const routePath = `${prefix}/menu/${encodeURIComponent(code)}`;
  if (typeof window === 'undefined') {
    return routePath;
  }
  return `${window.location.origin}${routePath}`;
}

export async function generateQrDataUrl(url: string, width = 512): Promise<string> {
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0B0B0D',
      light: '#FFFFFF',
    },
  });
}

async function buildBrandedQrCardCanvas(qr: QrExportMeta, url: string): Promise<HTMLCanvasElement> {
  const qrDataUrl = await generateQrDataUrl(url, 600);
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to render QR code image.'));
    img.src = qrDataUrl;
  });

  const width = 800;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');

  // Background charcoal
  ctx.fillStyle = '#0B0B0D';
  ctx.fillRect(0, 0, width, height);

  // Outer champagne gold frame
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Header brand
  ctx.fillStyle = '#E5C57B';
  ctx.textAlign = 'center';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText('CELESTIAL CUISINE', width / 2, 112);

  ctx.fillStyle = '#A39E93';
  ctx.font = '500 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('SCAN TO EXPLORE MENU & ORDER DIRECTLY', width / 2, 148);

  // Station Name
  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 32px Georgia, serif';
  ctx.fillText(qr.name.slice(0, 34), width / 2, 212);

  // High-contrast QR container
  const boxSize = 520;
  const boxX = (width - boxSize) / 2;
  const boxY = 256;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(boxX, boxY, boxSize, boxSize);
  ctx.drawImage(qrImg, boxX + 20, boxY + 20, boxSize - 40, boxSize - 40);

  // Station Code & Table Metadata
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 26px monospace';
  ctx.fillText(`QR ID: ${qr.code}`, width / 2, 845);

  if (qr.tableNumber) {
    ctx.fillStyle = '#C8C3B8';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Station: ${qr.tableNumber} · ${qr.locationType.toUpperCase()}`, width / 2, 886);
  }

  // URL Footer
  ctx.fillStyle = '#7A756B';
  ctx.font = '400 15px monospace';
  ctx.fillText(url.length > 58 ? `${url.slice(0, 55)}...` : url, width / 2, 954);

  return canvas;
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadQrPng(qr: QrExportMeta): Promise<void> {
  const url = getQrMenuUrl(qr.code);
  const canvas = await buildBrandedQrCardCanvas(qr, url);
  triggerDownload(canvas.toDataURL('image/png'), `${qr.code}-celestial-qr.png`);
}

export async function downloadQrJpg(qr: QrExportMeta): Promise<void> {
  const url = getQrMenuUrl(qr.code);
  const canvas = await buildBrandedQrCardCanvas(qr, url);
  triggerDownload(canvas.toDataURL('image/jpeg', 0.95), `${qr.code}-celestial-qr.jpg`);
}

export async function downloadQrPdf(qr: QrExportMeta): Promise<void> {
  const url = getQrMenuUrl(qr.code);
  const canvas = await buildBrandedQrCardCanvas(qr, url);
  const imgData = canvas.toDataURL('image/png');

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const cardW = pageW - 16;
  const cardH = (cardW * 1040) / 800;
  const yOffset = Math.max(8, (pageH - cardH) / 2);

  pdf.setFillColor(11, 11, 13);
  pdf.rect(0, 0, pageW, pageH, 'F');
  pdf.addImage(imgData, 'PNG', 8, yOffset, cardW, cardH);
  pdf.save(`${qr.code}-celestial-qr.pdf`);
}

export async function printQrCard(qr: QrExportMeta): Promise<void> {
  const url = getQrMenuUrl(qr.code);
  const canvas = await buildBrandedQrCardCanvas(qr, url);
  const imgData = canvas.toDataURL('image/png');

  // Render into a clean hidden iframe using safe DOM manipulation (avoids popup blockers & raw HTML injection)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.close();

  const style = doc.createElement('style');
  style.textContent = `
    @page { size: auto; margin: 12mm; }
    body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #fff; }
    img { max-width: 110mm; width: 100%; height: auto; display: block; }
  `;
  doc.head.appendChild(style);

  const img = doc.createElement('img');
  img.alt = `QR Code for ${qr.name}`;
  img.src = imgData;
  img.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };
  doc.body.appendChild(img);
}
