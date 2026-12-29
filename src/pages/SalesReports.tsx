import { useState, useEffect } from "react";
import { csvCell } from "@/lib/exportUtils";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Download } from "lucide-react";

const SalesReports = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().split("T")[0]; });
  const [to, setTo] = useState(new Date().toISOString().split("T")[0]);

  useEffect(() => { if (!loading && !user) navigate("/training/login"); }, [user, loading]);

  useEffect(() => {
    if (!user) return;
    supabase.from("invoices").select("*, customers(name)").gte("invoice_date", from).lte("invoice_date", to).order("invoice_date", { ascending: false })
      .then(({ data }) => data && setInvoices(data));
  }, [user, from, to]);

  const totals = invoices.reduce((acc, inv) => ({
    subtotal: acc.subtotal + Number(inv.subtotal),
    cgst: acc.cgst + Number(inv.cgst),
    sgst: acc.sgst + Number(inv.sgst),
    igst: acc.igst + Number(inv.igst),
    total: acc.total + Number(inv.total),
  }), { subtotal: 0, cgst: 0, sgst: 0, igst: 0, total: 0 });

  const downloadCSV = () => {
    const headers = "Invoice #,Customer,Date,Subtotal,CGST,SGST,IGST,Total\n";
    const rows = invoices.map(inv => [inv.invoice_number, (inv.customers as any)?.name || "", inv.invoice_date, inv.subtotal, inv.cgst, inv.sgst, inv.igst, inv.total].map(csvCell).join(",")).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sales-report-${from}-to-${to}.csv`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/billing")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold font-[var(--font-display)]">Sales Reports</h1>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-3 items-end">
              <div><Label>From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
              <div><Label>To</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
              <Button variant="outline" onClick={downloadCSV}><Download className="h-4 w-4 mr-1" /> Download CSV</Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Subtotal", val: totals.subtotal },
            { label: "CGST", val: totals.cgst },
            { label: "SGST", val: totals.sgst },
            { label: "IGST", val: totals.igst },
            { label: "Total", val: totals.total },
          ].map(t => (
            <Card key={t.label}>
              <CardContent className="pt-4 pb-4 text-center">
                <p className="text-xs text-muted-foreground">{t.label}</p>
                <p className="text-lg font-bold text-primary">₹{t.val.toFixed(2)}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader><CardTitle>Invoice Details ({invoices.length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice #</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Subtotal</TableHead><TableHead className="text-right">GST</TableHead><TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map(inv => (
                    <TableRow key={inv.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/billing/invoice/${inv.id}`)}>
                      <TableCell className="font-mono text-xs">{inv.invoice_number}</TableCell>
                      <TableCell>{(inv.customers as any)?.name}</TableCell>
                      <TableCell>{inv.invoice_date}</TableCell>
                      <TableCell className="text-right">₹{Number(inv.subtotal).toFixed(2)}</TableCell>
                      <TableCell className="text-right">₹{(Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst)).toFixed(2)}</TableCell>
                      <TableCell className="text-right font-medium">₹{Number(inv.total).toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  {invoices.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No invoices in this period</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default SalesReports;
