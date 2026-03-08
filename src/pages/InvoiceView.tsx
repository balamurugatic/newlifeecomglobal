import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Share2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import logoImg from "@/assets/logo.png";

const numberToWords = (num: number): string => {
  if (num === 0) return "Zero";
  const ones = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
  const tens = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
  const convert = (n: number): string => {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
    if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " + convert(n % 100) : "");
    if (n < 100000) return convert(Math.floor(n / 1000)) + " Thousand" + (n % 1000 ? " " + convert(n % 1000) : "");
    if (n < 10000000) return convert(Math.floor(n / 100000)) + " Lakh" + (n % 100000 ? " " + convert(n % 100000) : "");
    return convert(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 ? " " + convert(n % 10000000) : "");
  };
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  let result = "Rupees " + convert(rupees);
  if (paise > 0) result += " and " + convert(paise) + " Paise";
  return result + " Only";
};

const InvoiceView = () => {
  const { user, loading } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const printRef = useRef<HTMLDivElement>(null);
  const [invoice, setInvoice] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => { if (!loading && !user) navigate("/training/login"); }, [user, loading]);

  useEffect(() => {
    if (!user || !id) return;
    const fetch = async () => {
      const { data: inv } = await supabase.from("invoices").select("*").eq("id", id).single();
      if (inv) {
        setInvoice(inv);
        const { data: cust } = await supabase.from("customers").select("*").eq("id", inv.customer_id).single();
        setCustomer(cust);
        const { data: itms } = await supabase.from("invoice_items").select("*").eq("invoice_id", id);
        setItems(itms || []);
      }
    };
    fetch();
  }, [user, id]);

  const handlePrint = () => window.print();

  const handleWhatsApp = () => {
    if (!customer?.mobile || !invoice) return;
    const msg = `Dear ${customer.name},\n\nInvoice ${invoice.invoice_number}\nDate: ${invoice.invoice_date}\nTotal: ₹${Number(invoice.total).toFixed(2)}\n\nThank you for your business!\n\nNEWLIFE GLOBAL E-COMMERCE PVT LTD`;
    window.open(`https://wa.me/91${customer.mobile.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  if (!invoice) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>;

  const upiUrl = invoice.upi_id ? `upi://pay?pa=${invoice.upi_id}&pn=NEWLIFE GLOBAL&am=${invoice.total}&cu=INR&tn=Invoice ${invoice.invoice_number}` : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4 print:hidden">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/billing/invoices")}><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-xl font-bold font-[var(--font-display)]">Invoice {invoice.invoice_number}</h1>
          </div>
          <div className="flex gap-2">
            {customer?.mobile && <Button variant="outline" size="sm" onClick={handleWhatsApp}><Share2 className="h-4 w-4 mr-1" /> WhatsApp</Button>}
            <Button size="sm" onClick={handlePrint} className="bg-primary text-primary-foreground"><Printer className="h-4 w-4 mr-1" /> Print / PDF</Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 md:p-6">
        <div ref={printRef} className="bg-card border border-border rounded-lg p-6 md:p-8 print:border-0 print:shadow-none print:p-0">
          {/* Header */}
          <div className="flex justify-between items-start mb-6 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <img src={logoImg} alt="NEWLIFE" className="h-14 w-14 object-contain" />
              <div>
                <h2 className="text-lg font-bold text-primary">NEWLIFE GLOBAL E-COMMERCE PVT LTD</h2>
                <p className="text-xs text-muted-foreground">Maharashtra, India</p>
              </div>
            </div>
            <div className="text-right">
              <h3 className="text-xl font-bold text-foreground">TAX INVOICE</h3>
              <p className="text-sm font-mono">{invoice.invoice_number}</p>
              <p className="text-sm text-muted-foreground">Date: {invoice.invoice_date}</p>
              {invoice.due_date && <p className="text-sm text-muted-foreground">Due: {invoice.due_date}</p>}
            </div>
          </div>

          {/* Bill To */}
          {customer && (
            <div className="mb-6 bg-secondary/50 rounded-lg p-4">
              <p className="text-xs text-muted-foreground mb-1">BILL TO</p>
              <p className="font-bold">{customer.name}</p>
              {customer.address && <p className="text-sm">{customer.address}{customer.city ? `, ${customer.city}` : ""}</p>}
              <p className="text-sm">{customer.state}{customer.pincode ? ` - ${customer.pincode}` : ""}</p>
              {customer.gstin && <p className="text-sm font-mono">GSTIN: {customer.gstin}</p>}
            </div>
          )}

          {/* Items Table */}
          <table className="w-full text-sm mb-6">
            <thead>
              <tr className="border-b-2 border-primary">
                <th className="text-left py-2">#</th>
                <th className="text-left py-2">Description</th>
                <th className="text-left py-2">HSN</th>
                <th className="text-right py-2">Qty</th>
                <th className="text-right py-2">Rate</th>
                <th className="text-right py-2">GST%</th>
                <th className="text-right py-2">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={item.id} className="border-b border-border">
                  <td className="py-2">{i + 1}</td>
                  <td className="py-2">{item.description}</td>
                  <td className="py-2 font-mono text-xs">{item.hsn_code}</td>
                  <td className="py-2 text-right">{item.quantity}</td>
                  <td className="py-2 text-right">₹{Number(item.price).toFixed(2)}</td>
                  <td className="py-2 text-right">{item.gst_percent}%</td>
                  <td className="py-2 text-right">₹{Number(item.amount).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="flex justify-between items-start">
            <div className="flex-1">
              {upiUrl && (
                <div className="mb-4">
                  <p className="text-xs text-muted-foreground mb-1">Scan to Pay (UPI)</p>
                  <QRCodeSVG value={upiUrl} size={120} />
                  <p className="text-xs mt-1 font-mono">{invoice.upi_id}</p>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-2">
                <p className="font-medium text-foreground">Amount in words:</p>
                <p>{numberToWords(Number(invoice.total))}</p>
              </div>
            </div>
            <div className="text-right space-y-1 min-w-[200px]">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal:</span><span>₹{Number(invoice.subtotal).toFixed(2)}</span></div>
              {!invoice.is_igst ? <>
                <div className="flex justify-between"><span className="text-muted-foreground">CGST:</span><span>₹{Number(invoice.cgst).toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">SGST:</span><span>₹{Number(invoice.sgst).toFixed(2)}</span></div>
              </> : <div className="flex justify-between"><span className="text-muted-foreground">IGST:</span><span>₹{Number(invoice.igst).toFixed(2)}</span></div>}
              <div className="flex justify-between border-t-2 border-primary pt-2 font-bold text-lg">
                <span>Total:</span><span className="text-primary">₹{Number(invoice.total).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {invoice.notes && <p className="text-xs text-muted-foreground mt-4 border-t border-border pt-2">Note: {invoice.notes}</p>}

          <div className="mt-8 pt-4 border-t border-border text-center text-xs text-muted-foreground">
            <p>Thank you for your business!</p>
            <p className="font-medium text-primary">NEWLIFE GLOBAL E-COMMERCE PVT LTD</p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default InvoiceView;
