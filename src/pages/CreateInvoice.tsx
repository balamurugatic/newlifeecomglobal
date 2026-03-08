import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const COMPANY_STATE = "Maharashtra";

type LineItem = {
  product_id: string;
  description: string;
  hsn_code: string;
  quantity: number;
  price: number;
  gst_percent: number;
};

const CreateInvoice = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [customerState, setCustomerState] = useState(COMPANY_STATE);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [upiId, setUpiId] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItem[]>([{ product_id: "", description: "", hsn_code: "", quantity: 1, price: 0, gst_percent: 18 }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!loading && !user) navigate("/training/login"); }, [user, loading]);

  useEffect(() => {
    if (user) {
      supabase.from("customers").select("*").order("name").then(({ data }) => data && setCustomers(data));
      supabase.from("products").select("*").order("name").then(({ data }) => data && setProducts(data));
    }
  }, [user]);

  useEffect(() => {
    const c = customers.find(c => c.id === customerId);
    if (c) setCustomerState(c.state);
  }, [customerId, customers]);

  const isIGST = customerState !== COMPANY_STATE;

  const addItem = () => setItems([...items, { product_id: "", description: "", hsn_code: "", quantity: 1, price: 0, gst_percent: 18 }]);
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));

  const updateItem = (i: number, field: string, value: any) => {
    const newItems = [...items];
    (newItems[i] as any)[field] = value;
    if (field === "product_id" && value) {
      const p = products.find(p => p.id === value);
      if (p) {
        newItems[i].description = p.name;
        newItems[i].hsn_code = p.hsn_code || "";
        newItems[i].price = Number(p.price);
        newItems[i].gst_percent = Number(p.gst_percent);
      }
    }
    setItems(newItems);
  };

  const subtotal = items.reduce((s, item) => s + item.quantity * item.price, 0);
  const totalGst = items.reduce((s, item) => s + (item.quantity * item.price * item.gst_percent / 100), 0);
  const cgst = isIGST ? 0 : totalGst / 2;
  const sgst = isIGST ? 0 : totalGst / 2;
  const igst = isIGST ? totalGst : 0;
  const total = subtotal + totalGst;

  const handleSave = async () => {
    if (!customerId) { toast({ title: "Select a customer", variant: "destructive" }); return; }
    if (items.some(i => !i.description || i.price <= 0)) { toast({ title: "Fill all item details", variant: "destructive" }); return; }

    setSaving(true);
    try {
      const { data: invNum } = await supabase.rpc("generate_invoice_number");
      const { data: invoice, error } = await supabase.from("invoices").insert({
        invoice_number: invNum,
        customer_id: customerId,
        invoice_date: invoiceDate,
        due_date: dueDate || null,
        subtotal, cgst, sgst, igst, total,
        is_igst: isIGST,
        company_state: COMPANY_STATE,
        upi_id: upiId || null,
        notes: notes || null,
        created_by: user?.id,
      }).select().single();

      if (error) throw error;

      const itemsToInsert = items.map(item => ({
        invoice_id: invoice.id,
        product_id: item.product_id || null,
        description: item.description,
        hsn_code: item.hsn_code || null,
        quantity: item.quantity,
        price: item.price,
        gst_percent: item.gst_percent,
        amount: item.quantity * item.price,
      }));

      const { error: itemsError } = await supabase.from("invoice_items").insert(itemsToInsert);
      if (itemsError) throw itemsError;

      toast({ title: "Invoice created!", description: `Invoice ${invNum}` });
      navigate(`/billing/invoice/${invoice.id}`);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/billing")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold font-[var(--font-display)]">Create Invoice</h1>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
        <Card>
          <CardHeader><CardTitle>Invoice Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label>Customer *</Label>
                <select className="w-full border border-input rounded-md px-3 py-2 bg-background text-foreground text-sm" value={customerId} onChange={e => setCustomerId(e.target.value)}>
                  <option value="">Select customer</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.customer_code})</option>)}
                </select>
              </div>
              <div><Label>Invoice Date</Label><Input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} /></div>
              <div><Label>Due Date</Label><Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></div>
            </div>
            {isIGST && <p className="text-sm text-accent font-medium">⚡ Inter-state supply — IGST will apply</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>UPI ID (for QR)</Label><Input value={upiId} onChange={e => setUpiId(e.target.value)} placeholder="yourname@upi" /></div>
              <div><Label>Notes</Label><Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Payment terms, etc." /></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Line Items</CardTitle>
            <Button size="sm" onClick={addItem} variant="outline"><Plus className="h-4 w-4 mr-1" /> Add Item</Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((item, i) => (
              <div key={i} className="border border-border rounded-lg p-3 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                  <div className="sm:col-span-2">
                    <Label className="text-xs">Product</Label>
                    <select className="w-full border border-input rounded-md px-2 py-1.5 bg-background text-foreground text-sm" value={item.product_id} onChange={e => updateItem(i, "product_id", e.target.value)}>
                      <option value="">Custom / Select</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-xs">Description</Label>
                    <Input className="h-8 text-sm" value={item.description} onChange={e => updateItem(i, "description", e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">HSN</Label>
                    <Input className="h-8 text-sm" value={item.hsn_code} onChange={e => updateItem(i, "hsn_code", e.target.value)} />
                  </div>
                  <div className="flex items-end gap-1">
                    <div className="flex-1">
                      <Label className="text-xs">Qty</Label>
                      <Input className="h-8 text-sm" type="number" min="1" value={item.quantity} onChange={e => updateItem(i, "quantity", Number(e.target.value))} />
                    </div>
                    {items.length > 1 && <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeItem(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><Label className="text-xs">Price (₹)</Label><Input className="h-8 text-sm" type="number" value={item.price} onChange={e => updateItem(i, "price", Number(e.target.value))} /></div>
                  <div>
                    <Label className="text-xs">GST %</Label>
                    <select className="w-full border border-input rounded-md px-2 py-1.5 bg-background text-foreground text-sm" value={item.gst_percent} onChange={e => updateItem(i, "gst_percent", Number(e.target.value))}>
                      {[0, 5, 12, 18, 28].map(r => <option key={r} value={r}>{r}%</option>)}
                    </select>
                  </div>
                  <div className="flex items-end"><p className="text-sm font-medium pb-1.5">₹{(item.quantity * item.price).toFixed(2)}</p></div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-end space-y-1 text-sm">
              <div className="flex gap-8"><span className="text-muted-foreground">Subtotal:</span><span className="font-medium">₹{subtotal.toFixed(2)}</span></div>
              {!isIGST && <>
                <div className="flex gap-8"><span className="text-muted-foreground">CGST:</span><span>₹{cgst.toFixed(2)}</span></div>
                <div className="flex gap-8"><span className="text-muted-foreground">SGST:</span><span>₹{sgst.toFixed(2)}</span></div>
              </>}
              {isIGST && <div className="flex gap-8"><span className="text-muted-foreground">IGST:</span><span>₹{igst.toFixed(2)}</span></div>}
              <div className="flex gap-8 text-lg font-bold border-t border-border pt-2 mt-2"><span>Total:</span><span className="text-primary">₹{total.toFixed(2)}</span></div>
            </div>
            <Button onClick={handleSave} disabled={saving} className="w-full mt-4 bg-primary text-primary-foreground">
              {saving ? "Saving..." : "Create Invoice"}
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default CreateInvoice;
