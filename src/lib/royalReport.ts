// Royal-themed PDF + Excel report generator for NewLife
// Dark navy + gold accents, "Your Growth Is Our Mission"
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export type ReportRow = (string | number)[];
export type ReportSection = { title: string; head: string[]; rows: ReportRow[] };

export type RoyalReportInput = {
  title: string;            // e.g. "Weekly Income Report"
  subtitle?: string;        // e.g. "Week 18, 2026 (Apr 27 – May 03)"
  user: { name: string; id?: string; email?: string; mobile?: string; address?: string; photoUrl?: string };
  summary: { label: string; value: string }[];
  sections: ReportSection[];
  fileBaseName: string;     // without extension
  watermarkText?: string;
  footerNote?: string;
};

async function loadImageDataURL(url: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    const dims = await new Promise<{ w: number; h: number }>((resolve) => {
      const im = new Image();
      im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => resolve({ w: 1, h: 1 });
      im.src = data;
    });
    return { data, w: dims.w, h: dims.h };
  } catch {
    return null;
  }
}

const NAVY: [number, number, number] = [10, 22, 40];
const GOLD: [number, number, number] = [212, 175, 55];
const SOFT: [number, number, number] = [230, 220, 190];
const WHITE: [number, number, number] = [255, 255, 255];

export async function generateRoyalPDF(input: RoyalReportInput) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const photo = input.user.photoUrl ? await loadImageDataURL(input.user.photoUrl) : null;
  const watermark = input.watermarkText || "NEWLIFE";
  const footerNote = input.footerNote || "System generated. For queries contact your sponsor or admin.";

  const drawWatermark = () => {
    const anyDoc = doc as any;
    if (typeof anyDoc.setGState === "function") {
      try { anyDoc.setGState(new anyDoc.GState({ opacity: 0.06 })); } catch { /* ignore */ }
    }
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(90);
    doc.text(watermark, pageW / 2, pageH / 2, { align: "center", angle: 30 });
    if (typeof anyDoc.setGState === "function") {
      try { anyDoc.setGState(new anyDoc.GState({ opacity: 1 })); } catch { /* ignore */ }
    }
  };

  const drawHeader = () => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageW, 90, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, 90, pageW, 3, "F");

    doc.setTextColor(...GOLD);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("NEWLIFE GLOBAL E-COMMERCE", 40, 40);

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Your Growth Is Our Mission", 40, 58);

    doc.setFontSize(9);
    doc.setTextColor(...SOFT);
    doc.text(`Generated: ${new Date().toLocaleString()}`, pageW - 40, 40, { align: "right" });
    doc.text(input.subtitle || "", pageW - 40, 58, { align: "right" });
  };

  const drawFooter = (pageNum: number, totalPages: number) => {
    doc.setFillColor(...NAVY);
    doc.rect(0, pageH - 40, pageW, 40, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, pageH - 40, pageW, 2, "F");
    doc.setTextColor(...GOLD);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.text("Your Growth Is Our Mission", 40, pageH - 18);
    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(footerNote, pageW / 2, pageH - 18, { align: "center" });
    doc.text(`Page ${pageNum} / ${totalPages}`, pageW - 40, pageH - 18, { align: "right" });
  };

  drawWatermark();
  drawHeader();

  let y = 120;
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(input.title, 40, y);
  y += 8;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(1.2);
  doc.line(40, y, 40 + doc.getTextWidth(input.title), y);
  y += 22;

  // User card with photo
  const cardH = 96;
  doc.setFillColor(247, 244, 232);
  doc.roundedRect(40, y, pageW - 80, cardH, 6, 6, "F");

  const photoSize = 72;
  const photoX = pageW - 80 - photoSize + 28;
  const textX = 56;
  if (photo) {
    try {
      const fmt = photo.data.startsWith("data:image/png") ? "PNG" : "JPEG";
      doc.addImage(photo.data, fmt, photoX, y + 12, photoSize, photoSize);
      doc.setDrawColor(...GOLD);
      doc.setLineWidth(1);
      doc.rect(photoX, y + 12, photoSize, photoSize);
    } catch { /* ignore */ }
  }

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Member Details", textX, y + 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Name: ${input.user.name}`, textX, y + 38);
  if (input.user.id) doc.text(`Member ID: ${input.user.id}`, textX, y + 52);
  if (input.user.mobile) doc.text(`Mobile: ${input.user.mobile}`, textX + 220, y + 52);
  if (input.user.email) doc.text(`Email: ${input.user.email}`, textX, y + 66);
  if (input.user.address) {
    const addr = doc.splitTextToSize(`Address: ${input.user.address}`, pageW - 80 - photoSize - 40);
    doc.text(addr, textX, y + 80);
  }
  y += cardH + 20;


  // Summary tiles
  if (input.summary.length) {
    const tileW = (pageW - 80 - (input.summary.length - 1) * 10) / input.summary.length;
    input.summary.forEach((s, i) => {
      const x = 40 + i * (tileW + 10);
      doc.setFillColor(...NAVY);
      doc.roundedRect(x, y, tileW, 56, 6, 6, "F");
      doc.setTextColor(...SOFT);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(s.label.toUpperCase(), x + 12, y + 20);
      doc.setTextColor(...GOLD);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(s.value, x + 12, y + 42);
    });
    y += 76;
  }

  // Sections
  for (const sec of input.sections) {
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(sec.title, 40, y);
    y += 6;
    autoTable(doc, {
      startY: y + 4,
      head: [sec.head],
      body: sec.rows.length ? sec.rows : [Array(sec.head.length).fill("—")],
      styles: { fontSize: 9, cellPadding: 6 },
      headStyles: { fillColor: NAVY, textColor: GOLD, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [250, 247, 235] },
      margin: { left: 40, right: 40, bottom: 60 },
      didDrawPage: () => { drawWatermark(); drawHeader(); },
    });
    // @ts-expect-error lastAutoTable is added by plugin
    y = (doc.lastAutoTable?.finalY || y) + 24;
  }

  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    drawFooter(i, total);
  }
  doc.save(`${input.fileBaseName}.pdf`);
}

export function generateExcel(input: RoyalReportInput) {
  const wb = XLSX.utils.book_new();
  // Summary sheet
  const sumRows = [
    [input.title],
    [input.subtitle || ""],
    [],
    ["Member", input.user.name],
    ["ID", input.user.id || ""],
    ["Email", input.user.email || ""],
    ["Generated", new Date().toLocaleString()],
    [],
    ["Metric", "Value"],
    ...input.summary.map((s) => [s.label, s.value]),
  ];
  const sumWs = XLSX.utils.aoa_to_sheet(sumRows);
  XLSX.utils.book_append_sheet(wb, sumWs, "Summary");

  for (const sec of input.sections) {
    const ws = XLSX.utils.aoa_to_sheet([sec.head, ...sec.rows]);
    const safe = sec.title.replace(/[^A-Za-z0-9 ]/g, "").slice(0, 30) || "Sheet";
    XLSX.utils.book_append_sheet(wb, ws, safe);
  }

  XLSX.writeFile(wb, `${input.fileBaseName}.xlsx`);
}

export function getWeekRange(offsetWeeks = 0) {
  const now = new Date();
  const day = now.getDay(); // 0 Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7) + offsetWeeks * 7);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

export function getMonthRange(offsetMonths = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0, 23, 59, 59, 999);
  return { start, end };
}

export const fmtINR = (n: number) =>
  "₹" + (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
