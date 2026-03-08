import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, MessageCircle, AlertTriangle } from "lucide-react";
import { format, addDays } from "date-fns";

type Customer = {
  id: string; name: string; mobile: string; product: string | null;
  purchase_date: string | null; issue: string | null; status: string; created_at: string;
};

type Complaint = {
  id: string; customer_id: string; type: string; status: string; notes: string | null;
  customer_care?: { name: string } | null;
};

const CrmCustomers = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showComplaint, setShowComplaint] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", mobile: "", product: "", purchase_date: "", issue: "" });
  const [complaintForm, setComplaintForm] = useState({ type: "General", notes: "" });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  const fetchAll = async () => {
    const [{ data: c }, { data: co }] = await Promise.all([
      supabase.from("customer_care").select("*").order("created_at", { ascending: false }),
      supabase.from("complaints").select("*, customer_care(name)").order("created_at", { ascending: false }),
    ]);
    if (c) setCustomers(c as Customer[]);
    if (co) setComplaints(co as Complaint[]);
  };

  useEffect(() => { if (user && isAdmin) fetchAll(); }, [user, isAdmin]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.mobile.trim()) { toast({ title: "Name and mobile required", variant: "destructive" }); return; }
    const { data: cust, error } = await supabase.from("customer_care").insert({
      name: form.name.trim(), mobile: form.mobile.trim(),
      product: form.product.trim() || null, purchase_date: form.purchase_date || null,
      issue: form.issue.trim() || null, created_by: user?.id,
    }).select().single();

    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    // Auto-schedule follow-ups: 3-day, 7-day, 30-day
    if (cust && form.purchase_date) {
      const base = new Date(form.purchase_date);
      const followUps = [
        { days: 3, type: "3-day usage" },
        { days: 7, type: "7-day feedback" },
        { days: 30, type: "30-day reorder" },
      ];
      await supabase.from("follow_ups").insert(
        followUps.map((f, i) => ({
          customer_id: cust.id,
          scheduled_date: format(addDays(base, f.days), "yyyy-MM-dd"),
          type: f.type,
          follow_up_number: i + 1,
          created_by: user?.id,
        }))
      );
    }

    toast({ title: "Customer added with auto follow-ups!" });
    setForm({ name: "", mobile: "", product: "", purchase_date: "", issue: "" });
    setShowForm(false);
    fetchAll();
  };

  const addComplaint = async (customerId: string) => {
    const { error } = await supabase.from("complaints").insert({
      customer_id: customerId, type: complaintForm.type,
      notes: complaintForm.notes.trim() || null, created_by: user?.id,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Complaint logged!" });
    setShowComplaint(null);
    setComplaintForm({ type: "General", notes: "" });
    fetchAll();
  };

  const resolveComplaint = async (id: string) => {
    await supabase.from("complaints").update({ status: "Resolved" }).eq("id", id);
    fetchAll();
  };

  const sendFollowUp = (c: Customer, msg: string) => {
    window.open(`https://wa.me/91${c.mobile}?text=${encodeURIComponent(msg.replace("{name}", c.name).replace("{product}", c.product || "product"))}`, "_blank");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const openComplaints = complaints.filter(c => c.status === "Open");

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/crm"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Customer Care</h1>
          </div>
          <Button size="sm" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Add Customer</Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {showForm && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Add Customer</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div><Label className="text-xs uppercase text-muted-foreground">Name *</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Mobile *</Label><Input type="tel" value={form.mobile} onChange={e => setForm({...form, mobile: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Product</Label><Input value={form.product} onChange={e => setForm({...form, product: e.target.value})} /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Purchase Date</Label><Input type="date" value={form.purchase_date} onChange={e => setForm({...form, purchase_date: e.target.value})} /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Issue (optional)</Label><Input value={form.issue} onChange={e => setForm({...form, issue: e.target.value})} /></div>
                <div className="flex items-end"><Button type="submit">Save</Button></div>
              </form>
            </CardContent>
          </Card>
        )}

        {openComplaints.length > 0 && (
          <div>
            <h2 className="font-display font-bold text-foreground mb-3 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-destructive" /> Open Complaints ({openComplaints.length})</h2>
            <div className="space-y-3">
              {openComplaints.map(c => (
                <Card key={c.id} className="border-l-4 border-l-destructive">
                  <CardContent className="p-4 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-foreground text-sm">{c.customer_care?.name} — {c.type}</p>
                      {c.notes && <p className="text-xs text-muted-foreground">{c.notes}</p>}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => resolveComplaint(c.id)}>Resolve</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="font-display font-bold text-foreground mb-3">Customers ({customers.length})</h2>
          <div className="space-y-3">
            {customers.map(c => (
              <Card key={c.id}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground text-sm">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.mobile} · {c.product || "—"} · {c.purchase_date ? format(new Date(c.purchase_date), "dd MMM yyyy") : "—"}</p>
                      {c.issue && <p className="text-xs text-destructive mt-1">{c.issue}</p>}
                    </div>
                    <div className="flex gap-2 flex-wrap items-start">
                      <Button variant="ghost" size="sm" onClick={() => sendFollowUp(c, "Hi {name}! 🌿 How is your experience with {product} from NEWLIFE GLOBAL? We'd love your feedback!")}><MessageCircle className="w-4 h-4" /></Button>
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => sendFollowUp(c, "Hi {name}, time to reorder your {product}! 🛒 Order now from NEWLIFE GLOBAL.")}>Reorder</Button>
                      {showComplaint === c.id ? (
                        <div className="flex gap-2 items-end">
                          <select value={complaintForm.type} onChange={e => setComplaintForm({...complaintForm, type: e.target.value})} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                            <option>General</option><option>Quality</option><option>Delivery</option><option>Refund</option>
                          </select>
                          <Input value={complaintForm.notes} onChange={e => setComplaintForm({...complaintForm, notes: e.target.value})} className="h-8 w-32 text-xs" placeholder="Notes" />
                          <Button size="sm" className="text-xs" onClick={() => addComplaint(c.id)}>Log</Button>
                        </div>
                      ) : (
                        <Button variant="outline" size="sm" className="text-xs" onClick={() => setShowComplaint(c.id)}><AlertTriangle className="w-3 h-3 mr-1" /> Complaint</Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {customers.length === 0 && <p className="text-center text-muted-foreground py-8">No customers yet</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CrmCustomers;
