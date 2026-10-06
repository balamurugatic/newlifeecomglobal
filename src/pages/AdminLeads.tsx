import { csvCell } from "@/lib/exportUtils";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Download, Search, MessageCircle, Trash2, Phone, Edit3, TrendingUp, Users, UserCheck, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Lead = {
  id: string;
  full_name: string;
  mobile: string;
  whatsapp_number: string | null;
  city: string | null;
  state: string;
  interested_products: string | null;
  source: string | null;
  interest: string | null;
  status: string;
  notes: string | null;
  created_at: string;
};

const STATUS_OPTIONS = ["new", "contacted", "follow-up", "joined"];
const STATUS_COLORS: Record<string, string> = {
  new: "bg-primary/10 text-primary border-primary/20",
  contacted: "bg-accent/10 text-accent-foreground border-accent/20",
  "follow-up": "bg-blue-50 text-blue-700 border-blue-200",
  joined: "bg-green-50 text-green-700 border-green-200",
};

const ADMIN_WA = "919087843077";

const AdminLeads = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [editingNote, setEditingNote] = useState<{ id: string; notes: string } | null>(null);
  const [editingStatus, setEditingStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    fetchLeads();
  }, [user, isAdmin]);

  const fetchLeads = async () => {
    const { data } = await supabase
      .from("distributor_leads")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setLeads(data as Lead[]);
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("distributor_leads").update({ status }).eq("id", id);
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    setEditingStatus(null);
    toast({ title: "Status updated" });
  };

  const saveNote = async () => {
    if (!editingNote) return;
    await supabase.from("distributor_leads").update({ notes: editingNote.notes }).eq("id", editingNote.id);
    setLeads((prev) => prev.map((l) => (l.id === editingNote.id ? { ...l, notes: editingNote.notes } : l)));
    setEditingNote(null);
    toast({ title: "Note saved" });
  };

  const deleteLead = async (id: string) => {
    if (!confirm("Delete this lead?")) return;
    await supabase.from("distributor_leads").delete().eq("id", id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
  };

  const callLead = (mobile: string) => {
    window.open(`tel:${mobile}`);
  };

  const whatsappLead = (lead: Lead) => {
    const num = (lead.whatsapp_number || lead.mobile).replace(/\D/g, "");
    const fullNum = num.startsWith("91") ? num : `91${num}`;
    const msg = encodeURIComponent(
      `Hi ${lead.full_name}! 👋\n\nThanks for your interest in *NEWLIFE GLOBAL*! 🌿\n\n✅ Watch our intro video:\nhttps://youtu.be/example\n\n📲 Join our WhatsApp community:\nhttps://chat.whatsapp.com/example\n\n📚 Free Training:\nhttps://newlifeglobalecommerce.lovable.app/training\n\n— Team NEWLIFE 🌱`
    );
    window.open(`https://wa.me/${fullNum}?text=${msg}`, "_blank");
  };

  const exportCSV = () => {
    const headers = ["Name", "Mobile", "City", "Source", "Interest", "Status", "Notes", "Date"];
    const rows = filtered.map((l) => [
      l.full_name, l.mobile, l.city || "", l.source || "", l.interest || "",
      l.status, (l.notes || "").replace(/,/g, ";"), new Date(l.created_at).toLocaleDateString("en-IN"),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => csvCell(c)).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  // Stats
  const today = new Date().toISOString().split("T")[0];
  const todayLeads = leads.filter((l) => l.created_at.startsWith(today)).length;
  const joinedLeads = leads.filter((l) => l.status === "joined").length;
  const sourceCount = leads.reduce((acc: Record<string, number>, l) => {
    const s = l.source || "Unknown";
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});

  const filtered = leads.filter((l) => {
    const matchSearch =
      l.full_name.toLowerCase().includes(search.toLowerCase()) ||
      l.mobile.includes(search) ||
      (l.city || "").toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || l.status === statusFilter;
    const matchSource = sourceFilter === "all" || l.source === sourceFilter;
    return matchSearch && matchStatus && matchSource;
  });

  const allSources = Array.from(new Set(leads.map((l) => l.source).filter(Boolean))) as string[];

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">Leads CRM</h1>
            <p className="text-sm text-muted-foreground">Manage all incoming leads and follow-ups</p>
          </div>
          <div className="flex gap-2">
            <Link to="/leads">
              <Button variant="outline" size="sm" className="rounded-full text-xs">
                🔗 Lead Page
              </Button>
            </Link>
            <Button onClick={exportCSV} size="sm" variant="outline" className="rounded-full text-xs">
              <Download className="w-3 h-3 mr-1" /> Export CSV
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="bg-card">
            <CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{leads.length}</p>
                <p className="text-xs text-muted-foreground">Total Leads</p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-accent" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{todayLeads}</p>
                <p className="text-xs text-muted-foreground">Today's Leads</p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <UserCheck className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{joinedLeads}</p>
                <p className="text-xs text-muted-foreground">Joined</p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-2 font-medium">Source Breakdown</p>
              <div className="space-y-1">
                {Object.entries(sourceCount).slice(0, 3).map(([src, cnt]) => (
                  <div key={src} className="flex items-center justify-between">
                    <span className="text-xs text-foreground truncate">{src}</span>
                    <span className="text-xs font-bold text-primary">{cnt}</span>
                  </div>
                ))}
                {Object.keys(sourceCount).length === 0 && (
                  <p className="text-xs text-muted-foreground">No data yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search name, mobile, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 bg-card border-border rounded-xl"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-border bg-card text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-border bg-card text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Sources</option>
            {allSources.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <p className="self-center text-sm text-muted-foreground whitespace-nowrap">{filtered.length} leads</p>
        </div>

        {/* Table (desktop) */}
        <div className="hidden md:block overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Name</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Mobile</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">City</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Source</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Interest</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Status</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Notes</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Date</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{lead.full_name}</td>
                  <td className="px-4 py-3 text-foreground">{lead.mobile}</td>
                  <td className="px-4 py-3 text-muted-foreground">{lead.city || "—"}</td>
                  <td className="px-4 py-3">
                    {lead.source ? (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-secondary text-xs font-medium text-secondary-foreground">
                        {lead.source}
                      </span>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{lead.interest || lead.interested_products || "—"}</td>
                  <td className="px-4 py-3">
                    {editingStatus === lead.id ? (
                      <select
                        autoFocus
                        defaultValue={lead.status}
                        onBlur={(e) => updateStatus(lead.id, e.target.value)}
                        onChange={(e) => updateStatus(lead.id, e.target.value)}
                        className="text-xs px-2 py-1 rounded-lg border border-border bg-background focus:outline-none"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                        ))}
                      </select>
                    ) : (
                      <button
                        onClick={() => setEditingStatus(lead.id)}
                        className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border font-medium cursor-pointer hover:opacity-80 ${STATUS_COLORS[lead.status] || "bg-muted text-muted-foreground border-muted"}`}
                      >
                        {lead.status}
                        <Edit3 className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-[160px]">
                    {editingNote?.id === lead.id ? (
                      <div className="flex gap-1">
                        <input
                          autoFocus
                          value={editingNote.notes}
                          onChange={(e) => setEditingNote({ id: lead.id, notes: e.target.value })}
                          onKeyDown={(e) => e.key === "Enter" && saveNote()}
                          className="w-full text-xs border border-border rounded px-2 py-1 bg-background focus:outline-none"
                          maxLength={500}
                        />
                        <button onClick={saveNote} className="text-xs text-primary font-bold">✓</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setEditingNote({ id: lead.id, notes: lead.notes || "" })}
                        className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 truncate max-w-full"
                      >
                        <span className="truncate">{lead.notes || "Add note..."}</span>
                        <Edit3 className="w-3 h-3 flex-shrink-0" />
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(lead.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => callLead(lead.mobile)}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Call"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => whatsappLead(lead)}
                        className="p-1.5 rounded-lg hover:bg-green-50 text-muted-foreground hover:text-green-600 transition-colors"
                        title="WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteLead(lead.id)}
                        className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                    No leads found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Cards (mobile) */}
        <div className="md:hidden space-y-3">
          {filtered.map((lead) => (
            <Card key={lead.id} className="bg-card">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-foreground">{lead.full_name}</p>
                    <p className="text-sm text-muted-foreground">{lead.mobile} {lead.city && `• ${lead.city}`}</p>
                  </div>
                  <select
                    value={lead.status}
                    onChange={(e) => updateStatus(lead.id, e.target.value)}
                    className={`text-xs px-2 py-1 rounded-full border font-medium focus:outline-none ${STATUS_COLORS[lead.status] || "bg-muted text-muted-foreground border-muted"}`}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {lead.source && <span className="px-2 py-0.5 bg-secondary rounded-full">{lead.source}</span>}
                  {(lead.interest || lead.interested_products) && (
                    <span className="px-2 py-0.5 bg-primary/10 text-primary rounded-full">{lead.interest || lead.interested_products}</span>
                  )}
                  <span className="px-2 py-0.5 bg-muted rounded-full text-muted-foreground">
                    {new Date(lead.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </span>
                </div>
                {editingNote?.id === lead.id ? (
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      value={editingNote.notes}
                      onChange={(e) => setEditingNote({ id: lead.id, notes: e.target.value })}
                      className="flex-1 text-xs border border-border rounded px-2 py-1 bg-background focus:outline-none"
                      maxLength={500}
                    />
                    <button onClick={saveNote} className="text-xs text-primary font-bold px-2">Save</button>
                    <button onClick={() => setEditingNote(null)} className="text-xs text-muted-foreground">Cancel</button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingNote({ id: lead.id, notes: lead.notes || "" })}
                    className="w-full text-left text-xs text-muted-foreground p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    📝 {lead.notes || "Add note..."}
                  </button>
                )}
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1 rounded-xl text-xs h-9" onClick={() => callLead(lead.mobile)}>
                    <Phone className="w-3 h-3 mr-1" /> Call
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1 rounded-xl text-xs h-9 text-green-700 border-green-200 hover:bg-green-50" onClick={() => whatsappLead(lead)}>
                    <MessageCircle className="w-3 h-3 mr-1" /> WhatsApp
                  </Button>
                  <button onClick={() => deleteLead(lead.id)} className="p-2 text-destructive hover:bg-destructive/10 rounded-xl transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-10">No leads found</p>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminLeads;
