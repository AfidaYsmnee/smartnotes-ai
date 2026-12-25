import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function exportElementAsPng(element, fileName = 'smartnotes-mindmap.png') {
  if (!element) throw new Error('Elemen visualisasi tidak ditemukan.');
  const dataUrl = await toPng(element, {
    backgroundColor: '#FFFFFF',
    pixelRatio: 2,
    cacheBust: true,
    filter: (node) => {
      const cls = node?.classList;
      if (!cls) return true;
      return !cls.contains('react-flow__controls') && !cls.contains('no-export');
    },
  });
  const link = document.createElement('a');
  link.download = fileName;
  link.href = dataUrl;
  link.click();
  return dataUrl;
}

export async function exportElementAsPdf(element, title = 'Learning Mind Map', fileName = 'smartnotes-mindmap.pdf') {
  if (!element) throw new Error('Elemen visualisasi tidak ditemukan.');
  const dataUrl = await toPng(element, {
    backgroundColor: '#FFFFFF',
    pixelRatio: 2,
    cacheBust: true,
    filter: (node) => {
      const cls = node?.classList;
      if (!cls) return true;
      return !cls.contains('react-flow__controls') && !cls.contains('no-export');
    },
  });

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  pdf.setFillColor(109, 40, 217);
  pdf.rect(0, 0, pageWidth, 4, 'F');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text(title, 14, 14);
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Diekspor dari SmartNotes AI – Interactive Learning Mind Map', 14, 19);

  const imgProps = pdf.getImageProperties(dataUrl);
  const maxW = pageWidth - 28;
  const maxH = pageHeight - 32;
  const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
  const w = imgProps.width * ratio;
  const h = imgProps.height * ratio;
  const x = (pageWidth - w) / 2;
  const y = 24 + (maxH - h) / 2;

  pdf.addImage(dataUrl, 'PNG', x, y, w, h);
  pdf.save(fileName);
}
