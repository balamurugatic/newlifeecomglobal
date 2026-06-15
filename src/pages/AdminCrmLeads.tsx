import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import { Plus, Phone, MessageCircle, Mail, Filter, Search } from "lucide-react";

type Lead = {
  id: string;
  source: string;
  name: string;
  mobile: string | null;
  email: string | null;
  city: string | null;
  interest: string;
  status: string;
  score: number;
  assigned_to: string | null;
  next_followup_at: string | null;
  created_at: string;
};

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500/10 text-blue-700",
  contacted: "bg-amber-500/10 text-amber-700",
  interested: "bg-emerald-500/10 text-emerald-700",
  not_interested: "bg-gray-500/10 text-gray-700",
  converted: "bg-violet-500/10 text-violet-700",
  dropped: "bg-red-500/10 text-red-700",
};

const STATUSES = ["new", "contacted", "interested", "not_interested", "converted", "dropped"];
const SOURCES = ["all", "facebook", "google", "whatsapp", "manual", "website"];

const AdminCrmLeads = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [newLead, setNewLead] = useState({ name: "", mobile: "", email: "", city: "", interest: "mlm", notes: "" });
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    let q = supabase.from("crm_leads").select("*").order("created_at", { ascending: false }).limit(500);
    if (statusFilter !== "all") q = q.eq("status", statusFilter);
    if (sourceFilter !== "all") q = q.eq("source", sourceFilter);
    const { data, error } = await q;
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else setLeads(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [statusFilter, sourceFilter]);

  const filtered = leads.filter((l) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      l.name.toLowerCase().includes(s) ||
      (l.mobile || "").includes(s) ||
      (l.email || "").toLowerCase().includes(s)
    );
  });

  const counts = STATUSES.reduce((acc, s) => {
    acc[s] = leads.filter((l) => l.status === s).length;
    return acc;
  }, {} as Record<string, number>);

  const handleAdd = async () => {
    if (!newLead.name || (!newLead.mobile && !newLead.email)) {
      toast({ title: "Name + mobile/email required", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("crm_leads").insert({
      source: "manual",
      name: newLead.name,
      mobile: newLead.mobile || null,
      email: newLead.email || null,
      city: newLead.city || null,
      interest: newLead.interest,
      notes: newLead.notes || null,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Lead added" });
      setShowAdd(false);
      setNewLead({ name: "", mobile: "", email: "", city: "", interest: "mlm", notes: "" });
      load();
    }
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("crm_leads").update({ status, last_contacted_at: new Date().toISOString() }).eq("id", id);
    if (!error) {
      await supabase.from("crm_lead_activities").insert({ lead_id: id, type: "status_change", payload: { to: status } });
      load();
    }
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">CRM — Leads</h1>
            <p className="text-sm text-muted-foreground">All leads from Facebook, Google, WhatsApp, manual & website.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/admin/crm/followups"><Button variant="outline">Follow-ups</Button></Link>
            <Button onClick={() => setShowAdd((s) => !s)}><Plus className="w-4 h-4 mr-1" /> Add Lead</Button>
          </div>
        </div>

        {/* Pipeline counts */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {STATUSES.map((s) => (
            <Card key={s} className="cursor-pointer hover:shadow-md" onClick={() => setStatusFilter(s === statusFilter ? "all" : s)}>
              <CardContent className="p-4">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.replace("_", " ")}</p>
                <p className="text-2xl font-bold mt-1">{counts[s] || 0}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {showAdd && (
          <Card>
            <CardHeader><CardTitle className="text-base">Add new lead</CardTitle></CardHeader>
            <CardContent className="grid md:grid-cols-3 gap-3">
              <Input placeholder="Full name *" value={newLead.name} onChange={(e) => setNewLead({ ...newLead, name: e.target.value })} />
              <Input placeholder="Mobile" value={newLead.mobile} onChange={(e) => setNewLead({ ...newLead, mobile: e.target.value })} />
              <Input placeholder="Email" value={newLead.email} onChange={(e) => setNewLead({ ...newLead, email: e.target.value })} />
              <Input placeholder="City" value={newLead.city} onChange={(e) => setNewLead({ ...newLead, city: e.target.value })} />
              <Select value={newLead.interest} onValueChange={(v) => setNewLead({ ...newLead, interest: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mlm">MLM</SelectItem>
                  <SelectItem value="product">Product</SelectItem>
                  <SelectItem value="realestate">Real Estate</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Notes" value={newLead.notes} onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })} />
              <div className="md:col-span-3 flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button onClick={handleAdd}>Save Lead</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <Card>
          <CardContent className="p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search by name, mobile, email..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="w-40"><Filter className="w-3 h-3 mr-1" /><SelectValue /></SelectTrigger>
              <SelectContent>
                {SOURCES.map((s) => <SelectItem key={s} value={s}>{s.toUpperCase()}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Contact</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Interest</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Created</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Loading...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No leads found.</td></tr>
                ) : filtered.map((l) => (
                  <tr key={l.id} className="border-t hover:bg-muted/30">
                    <td className="p-3 font-medium">{l.name}{l.city && <span className="text-xs text-muted-foreground block">{l.city}</span>}</td>
                    <td className="p-3 text-xs">
                      {l.mobile && <div>{l.mobile}</div>}
                      {l.email && <div className="text-muted-foreground">{l.email}</div>}
                    </td>
                    <td className="p-3"><Badge variant="outline">{l.source}</Badge></td>
                    <td className="p-3 capitalize">{l.interest}</td>
                    <td className="p-3">
                      <Select value={l.status} onValueChange={(v) => updateStatus(l.id, v)}>
                        <SelectTrigger className={`h-7 text-xs w-32 ${STATUS_COLORS[l.status]}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleDateString()}</td>
                    <td className="p-3">
                      <div className="flex gap-1">
                        {l.mobile && (
                          <>
                            <a href={`tel:${l.mobile}`}><Button size="icon" variant="ghost" className="h-7 w-7"><Phone className="w-3.5 h-3.5" /></Button></a>
                            <a href={`https://wa.me/${l.mobile.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><Button size="icon" variant="ghost" className="h-7 w-7"><MessageCircle className="w-3.5 h-3.5 text-emerald-600" /></Button></a>
                          </>
                        )}
                        {l.email && (
                          <a href={`mailto:${l.email}`}><Button size="icon" variant="ghost" className="h-7 w-7"><Mail className="w-3.5 h-3.5" /></Button></a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminCrmLeads;
