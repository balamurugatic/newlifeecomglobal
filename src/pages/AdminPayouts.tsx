import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet, CheckCircle, XCircle, Clock, IndianRupee, Search } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

type Filter = "today" | "week" | "range" | "all";
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const startOfWeek = (d: Date) => { const x = startOfDay(d); const day = x.getDay(); x.setDate(x.getDate() - ((day + 6) % 7)); return x; };

type WithdrawalRequest = {
  id: string;
  user_id: string;
  amount: number;
  bank_name: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  upi_id: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  processed_at: string | null;
};

const statusColors: Record<string, string> = {
  pending: "secondary",
  approved: "default",
  rejected: "destructive",
  paid: "default",
};

const AdminPayouts = () => {
  const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const { user } = useAuth();

  const fetchData = async () => {
    setLoading(true);
    const [{ data: w }, { data: p }] = await Promise.all([
      supabase.from("withdrawal_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id, full_name"),
    ]);
    setRequests(w || []);
    const map: Record<string, string> = {};
    (p || []).forEach(pr => { map[pr.user_id] = pr.full_name; });
    setProfiles(map);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const updateStatus = async (id: string, status: string) => {
    const adminNotes = notes[id] || "";
    const req = requests.find(r => r.id === id);
    if (!req) return;

    // On approval or paid: deduct from wallet balance
    if (status === "approved" || status === "paid") {
      const { data: w, error: we } = await supabase
        .from("wallets")
        .select("balance, total_withdrawn")
        .eq("user_id", req.user_id)
        .single();
      if (we || !w) {
        toast({ title: "Wallet not found", description: we?.message, variant: "destructive" });
        return;
      }
      const bal = Number(w.balance || 0);
      if (bal < Number(req.amount)) {
        toast({ title: "Insufficient wallet balance", description: `Available ₹${bal}, requested ₹${req.amount}`, variant: "destructive" });
        return;
      }
      const { error: ue } = await supabase.from("wallets").update({
        balance: bal - Number(req.amount),
        total_withdrawn: Number(w.total_withdrawn || 0) + Number(req.amount),
      }).eq("user_id", req.user_id);
      if (ue) {
        toast({ title: "Wallet update failed", description: ue.message, variant: "destructive" });
        return;
      }
    }

    const { error } = await supabase
      .from("withdrawal_requests")
      .update({
        status,
        admin_notes: adminNotes,
        processed_at: new Date().toISOString(),
        processed_by: user?.id,
      })
      .eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Request ${status}` });
      fetchData();
    }
  };

  const [filter, setFilter] = useState<Filter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const now = new Date();
    const rs = filter === "today" ? startOfDay(now)
      : filter === "week" ? startOfWeek(now)
      : filter === "range" && from ? new Date(from) : null;
    const re = filter === "range" && to ? (() => { const d = new Date(to); d.setHours(23,59,59,999); return d; })() : null;
    return requests.filter(r => {
      const t = new Date(r.created_at).getTime();
      if (rs && t < rs.getTime()) return false;
      if (re && t > re.getTime()) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        if (!(profiles[r.user_id] || "").toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [requests, filter, from, to, q, profiles]);

  const pendingTotal = requests.filter(r => r.status === "pending").reduce((s, r) => s + Number(r.amount), 0);
  const paidTotal = requests.filter(r => r.status === "paid").reduce((s, r) => s + Number(r.amount), 0);

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <Wallet className="w-6 h-6" /> Payout Management
        </h1>

        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { label: "Total Requests", value: requests.length, icon: Clock },
            { label: "Pending", value: requests.filter(r => r.status === "pending").length, icon: Clock },
            { label: "Pending Amount", value: `₹${pendingTotal}`, icon: IndianRupee },
            { label: "Total Paid", value: `₹${paidTotal}`, icon: CheckCircle },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <s.icon className="w-5 h-5 mx-auto mb-1 text-primary" />
                <p className="text-xl font-bold text-foreground">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card><CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-end">
            <Tabs value={filter} onValueChange={v => setFilter(v as Filter)}>
              <TabsList>
                <TabsTrigger value="today">Today</TabsTrigger>
                <TabsTrigger value="week">This Week</TabsTrigger>
                <TabsTrigger value="range">Date Range</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </Tabs>
            {filter === "range" && (
              <>
                <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-40" />
                <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-40" />
              </>
            )}
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search by name" value={q} onChange={e => setQ(e.target.value)} className="pl-9" />
            </div>
          </div>
        </CardContent></Card>

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading...</p>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="p-8 text-center text-muted-foreground">No withdrawal requests</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {filtered.map(req => (
              <Card key={req.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{profiles[req.user_id] || "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(req.created_at).toLocaleDateString()} •{" "}
                        {req.bank_name ? `${req.bank_name} - ${req.account_number}` : req.upi_id ? `UPI: ${req.upi_id}` : "No bank details"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-xl font-bold text-primary">₹{req.amount}</p>
                      <Badge variant={statusColors[req.status] as any}>{req.status}</Badge>
                    </div>
                  </div>

                  {req.status === "pending" && (
                    <div className="flex items-center gap-2">
                      <Textarea
                        placeholder="Admin notes..."
                        value={notes[req.id] || ""}
                        onChange={e => setNotes({ ...notes, [req.id]: e.target.value })}
                        className="text-xs h-16"
                      />
                      <div className="flex flex-col gap-1">
                        <Button size="sm" onClick={() => updateStatus(req.id, "approved")} className="text-xs">
                          <CheckCircle className="w-3 h-3 mr-1" /> Approve
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => updateStatus(req.id, "paid")} className="text-xs">
                          <IndianRupee className="w-3 h-3 mr-1" /> Paid
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => updateStatus(req.id, "rejected")} className="text-xs">
                          <XCircle className="w-3 h-3 mr-1" /> Reject
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminPayouts;
