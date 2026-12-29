import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import logoUrl from "@/assets/logo.png";
import { amountInWords } from "./amountInWords";
import { VoucherData, fmtMoney, fmtPv, fmtVoucherDate, summarizeVoucher, voucherLines } from "./weeklyVoucher";

type RGB = [number, number, number];
const BLUE: RGB = [27, 63, 176], GREEN: RGB = [21, 128, 61], INK: RGB = [22, 30, 50], TINT: RGB = [240, 244, 253];
export type VoucherCompany = { name: string; address?: string | null; gstin?: string; phone?: string | null };

async function loadLogo(): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const blob = await (await fetch(logoUrl)).blob();
    const data = await new Promise<string>((res, rej) => {
      const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(blob);
    });
    const dims = await new Promise<{ w: number; h: number }>((res) => {
      const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => res({ w: 1, h: 1 }); im.src = data;
    });
    return { data, ...dims };
  } catch { return null; }
}

export async function downloadVoucherPdf(v: VoucherData, company: VoucherCompany) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), M = 40;
  const logo = await loadLogo();

  doc.setFillColor(...BLUE); doc.rect(0, 0, W, 84, "F");
  doc.setFillColor(...GREEN); doc.rect(0, 84, W, 4, "F");
  let x = M;
  if (logo) {
    const h = 54, w = Math.min(84, (logo.w / logo.h) * h);
    doc.addImage(logo.data, "PNG", M, 15, w, h); x = M + w + 14;
  }
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(14);
  doc.text(company.name, x, 34);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  const sub = [company.address, [company.gstin && `GSTIN: ${company.gstin}`, company.phone && `Phone: +${company.phone}`].filter(Boolean).join("   ")]
    .filter(Boolean) as string[];
  doc.text(doc.splitTextToSize(sub.join("\n"), W - x - M), x, 49);

  doc.setTextColor(...BLUE); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text("WEEKLY INCOME VOUCHER", W / 2, 110, { align: "center" });

  const base = { margin: { left: M, right: M }, styles: { fontSize: 9, textColor: INK, cellPadding: 4.5, lineColor: [205, 213, 230] as RGB, lineWidth: 0.5 } };
  autoTable(doc, {
    ...base, startY: 120, theme: "grid",
    body: [
      ["Voucher Number", v.voucher_no, "Voucher Date", fmtVoucherDate(v.voucher_date)],
      ["Member Name", v.member.name, "Member ID", v.member.code],
      ["Week Number", String(v.week.number), "Year", String(v.week.year)],
      ["Week Period", `${fmtVoucherDate(v.week.start)} - ${fmtVoucherDate(v.week.end)}`, "Member Address", v.member.address || "-"],
    ],
    columnStyles: { 0: { fontStyle: "bold", fillColor: TINT, cellWidth: 84 }, 2: { fontStyle: "bold", fillColor: TINT, cellWidth: 84 } },
  });
  const lastY = () => (doc as any).lastAutoTable.finalY as number;

  const pv = (n: number | null) => (n == null ? "-" : fmtPv(n));
  const pvY = lastY() + 18;
  doc.setTextColor(...BLUE); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("PV Statement", M, pvY);
  autoTable(doc, {
    ...base, startY: pvY + 6, theme: "grid",
    head: [["Placement", "Actual PV", "Matched PV", "Carry Forward PV"]],
    body: (["left", "right"] as const).map(side => {
      const l = v.placement[side];
      return [side === "left" ? "Left" : "Right", pv(l.actual), pv(l.matched), pv(l.cf)];
    }),
    headStyles: { fillColor: BLUE, textColor: 255, halign: "right" },
    columnStyles: { 0: { fontStyle: "bold" }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    didParseCell: (d) => { if (d.section === "head" && d.column.index === 0) d.cell.styles.halign = "left"; },
  });

  const y = lastY() + 18;
  doc.setTextColor(...GREEN); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("Weekly Income Summary", M, y);
  const lines = voucherLines(v);
  autoTable(doc, {
    ...base, startY: y + 6, theme: "grid",
    head: [["Particulars", "Amount (Rs.)"]],
    body: lines.map(l => [l.label, `${l.kind === "less" ? "- " : ""}${fmtMoney(l.amount)}`]),
    headStyles: { fillColor: GREEN, textColor: 255 },
    columnStyles: { 1: { halign: "right", cellWidth: 150 } },
    didParseCell: (d) => {
      if (d.section === "head" && d.column.index === 1) d.cell.styles.halign = "right";
      if (d.section === "body" && lines[d.row.index]?.kind === "total") { d.cell.styles.fontStyle = "bold"; d.cell.styles.fillColor = TINT; }
    },
  });

  const { netPayable } = summarizeVoucher(v.income);
  let ny = lastY() + 14;
  doc.setFillColor(...GREEN); doc.roundedRect(M, ny, W - 2 * M, 40, 4, 4, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text("NET PAYABLE", M + 14, ny + 25);
  doc.setFontSize(16); doc.text(`Rs. ${fmtMoney(netPayable)}`, W - M - 14, ny + 26, { align: "right" });
  ny += 58;
  doc.setTextColor(...INK); doc.setFontSize(9.5); doc.setFont("helvetica", "bold"); doc.text("Amount in words:", M, ny);
  doc.setFont("helvetica", "normal");
  doc.text(doc.splitTextToSize(amountInWords(netPayable), W - 2 * M - 90), M + 88, ny);
  doc.setFontSize(8); doc.setTextColor(110, 118, 135);
  doc.text("This is a computer-generated voucher and does not require a signature.", W / 2, doc.internal.pageSize.getHeight() - 28, { align: "center" });

  doc.save(`NEWLIFE-Weekly-Voucher-${v.member.code}-${v.week.tag}.pdf`);
}
