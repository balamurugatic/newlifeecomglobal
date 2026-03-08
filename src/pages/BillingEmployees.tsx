import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Search, Trash2, Edit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BillingEmployees = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [employees, setEmployees] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", mobile: "", email: "", designation: "", basic_salary: "", bank_name: "", account_number: "", ifsc_code: "", pan_number: "" });

  useEffect(() => { if (!loading && !user) navigate("/training/login"); }, [user, loading]);

  const fetchEmployees = async () => {
    const { data } = await supabase.from("employees").select("*").order("created_at", { ascending: false });
    if (data) setEmployees(data);
  };

  useEffect(() => { if (user) fetchEmployees(); }, [user]);

  const handleSubmit = async () => {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    const payload = { ...form, basic_salary: Number(form.basic_salary) || 0 };

    if (editId) {
      const { error } = await supabase.from("employees").update(payload).eq("id", editId);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Employee updated" });
    } else {
      const { data: code } = await supabase.rpc("generate_employee_code");
      const { error } = await supabase.from("employees").insert({ ...payload, employee_code: code, created_by: user?.id });
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Employee added" });
    }
    setForm({ name: "", mobile: "", email: "", designation: "", basic_salary: "", bank_name: "", account_number: "", ifsc_code: "", pan_number: "" });
    setEditId(null);
    setOpen(false);
    fetchEmployees();
  };

  const handleEdit = (e: any) => {
    setEditId(e.id);
    setForm({ name: e.name, mobile: e.mobile || "", email: e.email || "", designation: e.designation || "", basic_salary: String(e.basic_salary), bank_name: e.bank_name || "", account_number: e.account_number || "", ifsc_code: e.ifsc_code || "", pan_number: e.pan_number || "" });
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this employee?")) return;
    await supabase.from("employees").delete().eq("id", id);
    fetchEmployees();
    toast({ title: "Employee deleted" });
  };

  const filtered = employees.filter(e => e.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/billing")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold font-[var(--font-display)]">Employees / Distributors</h1>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search employees..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditId(null); setForm({ name: "", mobile: "", email: "", designation: "", basic_salary: "", bank_name: "", account_number: "", ifsc_code: "", pan_number: "" }); } }}>
            <DialogTrigger asChild>
              <Button className="bg-primary text-primary-foreground"><Plus className="h-4 w-4 mr-2" /> Add Employee</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{editId ? "Edit" : "Add"} Employee</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Mobile</Label><Input value={form.mobile} onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))} /></div>
                  <div><Label>Email</Label><Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Designation</Label><Input value={form.designation} onChange={e => setForm(f => ({ ...f, designation: e.target.value }))} /></div>
                  <div><Label>Basic Salary (₹)</Label><Input type="number" value={form.basic_salary} onChange={e => setForm(f => ({ ...f, basic_salary: e.target.value }))} /></div>
                </div>
                <div><Label>PAN Number</Label><Input value={form.pan_number} onChange={e => setForm(f => ({ ...f, pan_number: e.target.value }))} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Bank Name</Label><Input value={form.bank_name} onChange={e => setForm(f => ({ ...f, bank_name: e.target.value }))} /></div>
                  <div><Label>IFSC Code</Label><Input value={form.ifsc_code} onChange={e => setForm(f => ({ ...f, ifsc_code: e.target.value }))} /></div>
                </div>
                <div><Label>Account Number</Label><Input value={form.account_number} onChange={e => setForm(f => ({ ...f, account_number: e.target.value }))} /></div>
                <Button onClick={handleSubmit} className="w-full bg-primary text-primary-foreground">{editId ? "Update" : "Add"} Employee</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Designation</TableHead><TableHead>Mobile</TableHead><TableHead className="text-right">Basic Salary</TableHead><TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(e => (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono text-xs">{e.employee_code}</TableCell>
                      <TableCell className="font-medium">{e.name}</TableCell>
                      <TableCell>{e.designation}</TableCell>
                      <TableCell>{e.mobile}</TableCell>
                      <TableCell className="text-right">₹{Number(e.basic_salary).toFixed(2)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(e)}><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(e.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No employees found</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default BillingEmployees;
