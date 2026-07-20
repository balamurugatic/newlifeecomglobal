import { ReactNode, useMemo, useState } from "react";
import { Search, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportToExcel, exportToPDF, exportToCSV } from "@/lib/exportUtils";

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
  exportValue?: (row: T) => string | number;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  searchKeys?: (keyof T)[];
  searchPlaceholder?: string;
  filters?: ReactNode;
  exportFilename?: string;
  pageSize?: number;
  emptyMessage?: string;
  rowKey?: (row: T) => string;
}

function DataTable<T extends Record<string, any>>({
  columns,
  rows,
  searchKeys,
  searchPlaceholder = "Search…",
  filters,
  exportFilename = "export",
  pageSize: initialPageSize = 10,
  emptyMessage = "No records found.",
  rowKey,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const filtered = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((r) => {
      const keys = searchKeys ?? (Object.keys(r) as (keyof T)[]);
      return keys.some((k) => String(r[k] ?? "").toLowerCase().includes(q));
    });
  }, [rows, query, searchKeys]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const exportRows = () =>
    filtered.map((r) => {
      const obj: Record<string, any> = {};
      columns.forEach((c) => {
        obj[c.header] = c.exportValue ? c.exportValue(r) : r[c.key];
      });
      return obj;
    });

  const handleExcel = () => exportToExcel(exportRows(), exportFilename);
  const handleCSV = () => exportToCSV(exportRows(), exportFilename);
  const handlePDF = () =>
    exportToPDF(
      exportFilename,
      columns.map((c) => c.header),
      exportRows().map((r) => columns.map((c) => r[c.header] ?? "")),
      exportFilename
    );

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 p-4 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-[#E5E7EB] bg-white flex-1 min-w-0 max-w-md">
          <Search className="w-4 h-4 text-[#6B7280]" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder={searchPlaceholder}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-[#9CA3AF]"
          />
        </div>
        {filters && <div className="flex items-center gap-2">{filters}</div>}
        <div className="md:ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleExcel}>
            <Download className="w-4 h-4 mr-1" /> Excel
          </Button>
          <Button size="sm" variant="outline" onClick={handleCSV}>
            <Download className="w-4 h-4 mr-1" /> CSV
          </Button>
          <Button size="sm" variant="outline" onClick={handlePDF}>
            <Download className="w-4 h-4 mr-1" /> PDF
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#F9FAFB] text-[#6B7280] text-xs uppercase tracking-wide">
              {columns.map((c) => (
                <th key={c.key} className={`text-left font-medium px-4 py-3 ${c.className ?? ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-10 text-[#6B7280]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paged.map((row, idx) => (
                <tr
                  key={rowKey ? rowKey(row) : idx}
                  className="border-t border-[#E5E7EB] hover:bg-[#F9FAFB]/60"
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 text-[#111827] ${c.className ?? ""}`}>
                      {c.render ? c.render(row) : (row[c.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-[#E5E7EB] text-sm">
        <div className="flex items-center gap-2 text-[#6B7280]">
          <span>Rows per page</span>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2 text-sm outline-none"
          >
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="text-[#6B7280]">
          {filtered.length === 0
            ? "0 of 0"
            : `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filtered.length)} of ${filtered.length}`}
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="px-3">Page {currentPage} / {totalPages}</span>
          <Button size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => setPage((p) => p + 1)}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default DataTable;
