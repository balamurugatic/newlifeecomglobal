import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { credentialWhatsappLinkFor } from "@/lib/memberNotifications";
import { useToast } from "@/hooks/use-toast";
import {
  Search, Users, Shield, ShieldCheck, Trash2, Eye, Power,
  KeyRound, FileSpreadsheet, FileText, ChevronLeft, ChevronRight,
  UserCheck, UserX, Filter, X, Undo2, Flame, Copy, MessageCircle,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Profile = {
  id: string;
  user_id: string;
  full_name: string;
  mobile: string | null;
  photo_url: string | null;
  created_at: string;
  deleted_at: string | null;
  suspended_at: string | null;
};
type Member = {
  user_id: string;
  member_code: string | null;
  status: string;
  registration_status: string;
  sponsor_id: string | null;
  id: string;
  join_package: string | null;
};
type Kyc = { user_id: string; status: string };
type PkgRow = { id: string; name: string; amount: number; active: boolean };

const PAGE_SIZE = 15;

const AdminUsers = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [kycs, setKycs] = useState<Kyc[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [roles, setRoles] = useState<{ user_id: string; role: string }[]>([]);
  const [packagesList, setPackagesList] = useState<PkgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [revealing, setRevealing] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<{
    password: string; memberCode: string; fullName: string; mobile: string | null;
  } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kycFilter, setKycFilter] = useState<string>("all");
  const [packageFilter, setPackageFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sponsorFilter, setSponsorFilter] = useState("");

  const fetchData = async () => {
    setLoading(true);
    const [{ data: p }, { data: m }, { data: k }, { data: r }, { data: pk }] = await Promise.all([
      supabase.from("profiles").select("*").eq("is_service_center", false).order("created_at", { ascending: false }),
      supabase.from("mlm_members").select("id, user_id, member_code, status, registration_status, sponsor_id, join_package"),
      supabase.from("user_kyc").select("user_id, status"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("mlm_packages").select("id, name, amount, active").order("amount"),
    ]);
    setProfiles((p as Profile[]) || []);
    setMembers((m as Member[]) || []);
    setKycs((k as Kyc[]) || []);
    setRoles(r || []);
    setPackagesList((pk as PkgRow[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  // Build sponsor lookup: mlm_members.sponsor_id is another mlm_members.id
  const memberById = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach(m => map.set(m.id, m));
    return map;
  }, [members]);
  const memberByUser = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach(m => map.set(m.user_id, m));
    return map;
  }, [members]);
  const profileByUser = useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach(p => map.set(p.user_id, p));
    return map;
  }, [profiles]);
  const kycByUser = useMemo(() => {
    const map = new Map<string, string>();
    kycs.forEach(k => map.set(k.user_id, k.status));
    return map;
  }, [kycs]);

  const enriched = useMemo(() => profiles.map(p => {
    const member = memberByUser.get(p.user_id);
    const sponsorMember = member?.sponsor_id ? memberById.get(member.sponsor_id) : null;
    const sponsorProfile = sponsorMember ? profileByUser.get(sponsorMember.user_id) : null;
    const isDeleted = !!p.deleted_at;
    return {
      ...p,
      member_code: member?.member_code || "—",
      status: isDeleted
        ? "deleted"
        : (p.suspended_at ? "suspended" : (member?.status || "inactive")),
      isDeleted,
      kyc: kycByUser.get(p.user_id) || "not_submitted",
      sponsor_id: sponsorMember?.member_code || "—",
      sponsor_name: sponsorProfile?.full_name || "—",
      email: emails[p.user_id] || "—",
      join_package: member?.join_package || "",
    };
  }), [profiles, memberByUser, memberById, profileByUser, kycByUser, emails]);

  const filtered = useMemo(() => enriched.filter(u => {
    if (search) {
      const s = search.toLowerCase();
      if (!(u.full_name?.toLowerCase().includes(s) ||
        u.mobile?.includes(search) ||
        u.member_code?.toLowerCase().includes(s) ||
        u.email?.toLowerCase().includes(s))) return false;
    }
    if (statusFilter !== "all" && u.status !== statusFilter) return false;
    if (kycFilter !== "all" && u.kyc !== kycFilter) return false;
    if (packageFilter !== "all" && String(u.join_package) !== packageFilter) return false;
    if (sponsorFilter && !u.sponsor_id?.toLowerCase().includes(sponsorFilter.toLowerCase())) return false;
    if (dateFrom && new Date(u.created_at) < new Date(dateFrom)) return false;
    if (dateTo && new Date(u.created_at) > new Date(dateTo + "T23:59:59")) return false;
    return true;
  }), [enriched, search, statusFilter, kycFilter, packageFilter, sponsorFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, statusFilter, kycFilter, packageFilter, sponsorFilter, dateFrom, dateTo]);

  const logAction = async (action: string, target_user_id: string | null, details: any = {}) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("admin_activity_logs").insert({
      admin_id: user.id, target_user_id, action, details,
    });
  };

  const softDelete = async (userId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("profiles")
      .update({ deleted_at: new Date().toISOString(), deleted_by: user?.id })
      .eq("user_id", userId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await logAction("soft_delete_user", userId);
    toast({ title: "User moved to Trash" });
    fetchData();
  };

  const bulkSoftDelete = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const ids = Array.from(selected);
    const { error } = await supabase.from("profiles")
      .update({ deleted_at: new Date().toISOString(), deleted_by: user?.id })
      .in("user_id", ids);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await logAction("bulk_soft_delete", null, { count: ids.length, user_ids: ids });
    toast({ title: `${ids.length} users moved to Trash` });
    setSelected(new Set());
    fetchData();
  };

  const permanentDelete = async (userId: string, name: string) => {
    const { data, error } = await supabase.functions.invoke("admin-delete-user", {
      body: { user_id: userId, reason: `Deleted by admin from Users table (${name})` },
    });
    if (error) return toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    if ((data as any)?.warning) {
      toast({ title: "Deleted (partial)", description: (data as any).warning });
    } else {
      toast({ title: "User permanently deleted", description: name });
    }
    fetchData();
  };

  const bulkPermanentDelete = async () => {
    const ids = Array.from(selected);
    let ok = 0, fail = 0;
    for (const id of ids) {
      const { error } = await supabase.functions.invoke("admin-delete-user", {
        body: { user_id: id, reason: "Bulk permanent delete" },
      });
      if (error) fail++; else ok++;
    }
    toast({
      title: `Deleted ${ok} user(s)`,
      description: fail ? `${fail} failed` : "All records removed permanently",
      variant: fail ? "destructive" : "default",
    });
    setSelected(new Set());
    fetchData();
  };

  const restoreUser = async (userId: string) => {
    const { error } = await supabase.from("profiles")
      .update({ deleted_at: null, deleted_by: null })
      .eq("user_id", userId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await logAction("restore_user", userId);
    toast({ title: "User restored" });
    fetchData();
  };

  const toggleSuspend = async (userId: string, currentlySuspended: boolean) => {
    const { error } = await supabase.from("profiles")
      .update({ suspended_at: currentlySuspended ? null : new Date().toISOString() })
      .eq("user_id", userId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await logAction(currentlySuspended ? "unsuspend_user" : "suspend_user", userId);
    toast({ title: currentlySuspended ? "User reactivated" : "User suspended" });
    fetchData();
  };

  const approveKyc = async (userId: string) => {
    const { error } = await supabase.from("user_kyc")
      .update({ status: "approved" }).eq("user_id", userId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await logAction("approve_kyc", userId);
    toast({ title: "KYC approved" });
    fetchData();
  };

  const bulkApproveKyc = async () => {
    const ids = Array.from(selected);
    const { error } = await supabase.from("user_kyc")
      .update({ status: "approved" }).in("user_id", ids);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await logAction("bulk_approve_kyc", null, { count: ids.length, user_ids: ids });
    toast({ title: `${ids.length} KYC approved` });
    setSelected(new Set());
    fetchData();
  };

  const resetPassword = async (userId: string) => {
    const { error } = await supabase.functions.invoke("admin-reset-password", { body: { user_id: userId } });
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Password reset email sent" });
  };

  const viewPassword = async (user: { user_id: string; member_code: string; full_name: string; mobile: string | null }) => {
    setRevealing(user.user_id);
    const { data, error } = await supabase.functions.invoke("admin-reset-password", {
      body: { user_id: user.user_id, generate_and_reveal: true },
    });
    setRevealing(null);
    if (error || !data?.password) {
      toast({ title: "Password not generated", description: error?.message || data?.error || "Please try again.", variant: "destructive" });
      return;
    }
    setRevealed({
      password: data.password,
      memberCode: user.member_code,
      fullName: user.full_name,
      mobile: user.mobile,
    });
  };

  const exportRows = filtered.map(u => ({
    "Profile ID": u.member_code,
    "Full Name": u.full_name,
    "Mobile": u.mobile,
    "Sponsor ID": u.sponsor_id,
    "Sponsor Name": u.sponsor_name,
    "Status": u.status,
    "KYC": u.kyc,
    "Registered": new Date(u.created_at).toLocaleDateString(),
  }));

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users");
    XLSX.writeFile(wb, `users_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  const exportPDF = () => {
    const doc = new jsPDF("landscape");
    doc.setFontSize(14);
    doc.text("NEWLIFE — User Report", 14, 14);
    autoTable(doc, {
      startY: 20,
      head: [Object.keys(exportRows[0] || {})],
      body: exportRows.map(r => Object.values(r).map(v => String(v ?? ""))),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [16, 122, 87] },
    });
    doc.save(`users_${new Date().toISOString().slice(0,10)}.pdf`);
  };

  const allOnPageSelected = pageItems.length > 0 && pageItems.every(i => selected.has(i.user_id));

  const togglePageSelection = () => {
    const next = new Set(selected);
    if (allOnPageSelected) pageItems.forEach(i => next.delete(i.user_id));
    else pageItems.forEach(i => next.add(i.user_id));
    setSelected(next);
  };

  const stats = useMemo(() => ({
    total: profiles.length,
    active: enriched.filter(u => u.status === "active").length,
    pendingKyc: enriched.filter(u => u.kyc === "pending").length,
    approvedKyc: enriched.filter(u => u.kyc === "approved").length,
  }), [profiles, enriched]);

  const clearFilters = () => {
    setSearch(""); setStatusFilter("all"); setKycFilter("all");
    setPackageFilter("all"); setSponsorFilter(""); setDateFrom(""); setDateTo("");
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Users className="w-6 h-6" /> User Management
            </h1>
            <p className="text-sm text-muted-foreground">{filtered.length} of {profiles.length} users</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => navigate("/admin/users/new")}>
              <Users className="w-4 h-4 mr-1" /> + Create User
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/admin/users/trash")}>
              <Trash2 className="w-4 h-4 mr-1" /> Trash
            </Button>
            <Button variant="outline" size="sm" onClick={exportExcel} disabled={!filtered.length}>
              <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={exportPDF} disabled={!filtered.length}>
              <FileText className="w-4 h-4 mr-1" /> PDF
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total Users", value: stats.total, icon: Users, color: "bg-primary/10 text-primary" },
            { label: "Active", value: stats.active, icon: UserCheck, color: "bg-emerald-500/10 text-emerald-600" },
            { label: "Pending KYC", value: stats.pendingKyc, icon: ShieldCheck, color: "bg-amber-500/10 text-amber-600" },
            { label: "Approved KYC", value: stats.approvedKyc, icon: ShieldCheck, color: "bg-blue-500/10 text-blue-600" },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.color}`}>
                  <s.icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div className="relative md:col-span-2">
                <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                <Input
                  placeholder="Search name, mobile, ID, email..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Input placeholder="Sponsor ID" value={sponsorFilter} onChange={e => setSponsorFilter(e.target.value)} />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="deleted">Deleted</SelectItem>
                </SelectContent>
              </Select>
              <Select value={kycFilter} onValueChange={setKycFilter}>
                <SelectTrigger><SelectValue placeholder="KYC" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All KYC</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="not_submitted">Not Submitted</SelectItem>
                </SelectContent>
              </Select>
              <Select value={packageFilter} onValueChange={setPackageFilter}>
                <SelectTrigger><SelectValue placeholder="Package" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Packages</SelectItem>
                  {packagesList.filter(p => p.active).map(p => (
                    <SelectItem key={p.id} value={String(p.amount)}>
                      {p.name} (₹{p.amount})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="w-4 h-4 mr-1" /> Clear
              </Button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div className="md:col-span-2 flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} placeholder="From" />
                <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} placeholder="To" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk actions */}
        {selected.size > 0 && (
          <Card className="bg-primary/5 border-primary/30">
            <CardContent className="p-3 flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm font-medium">{selected.size} selected</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={bulkApproveKyc}>
                  <ShieldCheck className="w-4 h-4 mr-1" /> Approve KYC
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="destructive">
                      <Trash2 className="w-4 h-4 mr-1" /> Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete {selected.size} users?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Users will be moved to Trash. They can be restored within 30 days. This is a soft-delete.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={bulkSoftDelete}>Move to Trash</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="destructive" className="bg-red-700 hover:bg-red-800">
                      <Flame className="w-4 h-4 mr-1" /> Delete Forever
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Permanently delete {selected.size} users?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This <strong>cannot be undone</strong>. Auth accounts, profiles, wallets, income logs, KYC, orders and all related records will be removed. Genealogy links from these users will be broken.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={bulkPermanentDelete} className="bg-red-700 hover:bg-red-800">
                        Delete Forever
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Table */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {loading ? (
              <p className="text-muted-foreground text-center py-12">Loading users...</p>
            ) : pageItems.length === 0 ? (
              <p className="text-muted-foreground text-center py-12">No users match your filters.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr className="text-left">
                    <th className="p-3 w-10">
                      <Checkbox checked={allOnPageSelected} onCheckedChange={togglePageSelection} />
                    </th>
                    <th className="p-3">User</th>
                    <th className="p-3">Profile ID</th>
                    <th className="p-3">Sponsor</th>
                    <th className="p-3">Mobile</th>
                    <th className="p-3">Registered</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">KYC</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map(u => (
                    <tr key={u.user_id} className={`border-b border-border hover:bg-muted/30 transition-colors ${u.isDeleted ? "opacity-60" : ""}`}>
                      <td className="p-3">
                        <Checkbox
                          checked={selected.has(u.user_id)}
                          onCheckedChange={(c) => {
                            const next = new Set(selected);
                            if (c) next.add(u.user_id); else next.delete(u.user_id);
                            setSelected(next);
                          }}
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          {u.photo_url ? (
                            <img src={u.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-primary font-bold text-xs">
                                {u.full_name?.charAt(0)?.toUpperCase() || "U"}
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-foreground">{u.full_name || "No Name"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-mono text-xs">{u.member_code}</td>
                      <td className="p-3">
                        <div>
                          <p className="font-mono text-xs text-foreground">{u.sponsor_id}</p>
                          <p className="text-xs text-muted-foreground">{u.sponsor_name}</p>
                        </div>
                      </td>
                      <td className="p-3">{u.mobile || "—"}</td>
                      <td className="p-3 text-xs">{new Date(u.created_at).toLocaleDateString()}</td>
                      <td className="p-3">
                        <Badge variant={
                          u.status === "deleted" ? "destructive" :
                          u.status === "active" ? "default" :
                          u.status === "suspended" ? "destructive" : "secondary"
                        }>{u.status === "deleted" ? "Deleted" : u.status}</Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={
                          u.kyc === "approved" ? "default" :
                          u.kyc === "pending" ? "secondary" :
                          u.kyc === "rejected" ? "destructive" : "outline"
                        }>{u.kyc}</Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => navigate(`/admin/users/${u.user_id}`)} title="View">
                            <Eye className="w-4 h-4" />
                          </Button>
                          {u.isDeleted ? (
                            <Button size="icon" variant="ghost" onClick={() => restoreUser(u.user_id)} title="Restore user">
                              <Undo2 className="w-4 h-4 text-emerald-600" />
                            </Button>
                          ) : (
                            <>
                              {u.kyc === "pending" && (
                                <Button size="icon" variant="ghost" onClick={() => approveKyc(u.user_id)} title="Approve KYC">
                                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                </Button>
                              )}
                              <Button size="icon" variant="ghost" onClick={() => toggleSuspend(u.user_id, !!u.suspended_at)}
                                title={u.suspended_at ? "Reactivate" : "Suspend"}>
                                <Power className={`w-4 h-4 ${u.suspended_at ? "text-amber-600" : ""}`} />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" title="View Password" disabled={revealing === u.user_id}>
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>View a temporary password for {u.member_code}?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Only continue if the member requested a password reset. The existing password cannot be retrieved. This creates and shows a new temporary password once. The old password stops working, the member must change it at next login, and this access is recorded in the admin audit log.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => viewPassword(u)}>View Temporary Password</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                              <Button size="icon" variant="ghost" onClick={() => resetPassword(u.user_id)} title="Reset Password">
                                <KeyRound className="w-4 h-4" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" title="Delete">
                                    <Trash2 className="w-4 h-4 text-destructive" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Are you sure you want to delete this user?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      <strong>{u.full_name}</strong> will be moved to Trash but kept visible with a "Deleted" badge. Genealogy, financial records, payouts, and orders are preserved. You can restore them later.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => softDelete(u.user_id)}>
                                      Move to Trash
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" title="Delete Forever">
                                    <Flame className="w-4 h-4 text-red-700" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Permanently delete {u.full_name}?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This action <strong>cannot be undone</strong>. The auth account, profile, wallets, KYC, income logs, orders, and all related records will be removed permanently.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => permanentDelete(u.user_id, u.full_name)}
                                      className="bg-red-700 hover:bg-red-800"
                                    >
                                      Delete Forever
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!revealed} onOpenChange={(open) => !open && setRevealed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary Password for {revealed?.memberCode}</DialogTitle>
            <DialogDescription>
              Shown once. The old password no longer works, and the member must change this temporary password at next login.
            </DialogDescription>
          </DialogHeader>
          {revealed && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-lg bg-muted p-3 font-mono break-all">
                <span className="flex-1">{revealed.password}</span>
                <Button size="icon" variant="ghost" title="Copy password" onClick={async () => {
                  await navigator.clipboard.writeText(revealed.password);
                  toast({ title: "Password copied" });
                }}><Copy className="w-4 h-4" /></Button>
              </div>
              <Button className="w-full" onClick={() => window.open(credentialWhatsappLinkFor({
                mobile: revealed.mobile || "",
                memberName: revealed.fullName,
                memberCode: revealed.memberCode,
                temporaryPassword: revealed.password,
              }), "_blank", "noopener")}>
                <MessageCircle className="w-4 h-4 mr-2" /> Send Credentials via WhatsApp
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminUsers;
