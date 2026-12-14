/** Escape a CSV cell and neutralize spreadsheet formula triggers (=, +, -, @, tab, CR). */
export const csvCell = (val: any): string => {
  let s = val == null ? "" : String(val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) || s.startsWith("'") ? `"${s.replace(/"/g, '""')}"` : s;
};

export const exportToExcel = async (rows: any[], filename: string, sheetName = "Sheet1") => {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

export const exportToCSV = (rows: any[], filename: string) => {
  if (!rows.length) {
    const blob = new Blob([""], { type: "text/csv;charset=utf-8;" });
    triggerDownload(blob, `${filename}.csv`);
    return;
  }
  const headers = Object.keys(rows[0]);
  const escape = (val: any) => csvCell(val);
  const csv = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `${filename}.csv`);
};

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const exportToPDF = async (
  title: string,
  columns: string[],
  rows: (string | number)[][],
  filename: string,
) => {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF();
  doc.setFontSize(14);
  doc.text(title, 14, 16);
  autoTable(doc, {
    head: [columns],
    body: rows.map((r) => r.map((c) => (c == null ? "" : String(c)))),
    startY: 22,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [22, 163, 74] },
  });
  doc.save(`${filename}.pdf`);
};
