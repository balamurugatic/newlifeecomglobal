import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Printer, Share2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import logoImg from "@/assets/logo.png";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const Payslips = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [employees, setEmployees] = useState<any[]>([]);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [viewSlip, setViewSlip] = useState<any>(null);
  const [viewEmp, setViewEmp] = useState<any>(null);
  const [form, setForm] = useState({ employee_id: "", month: String(new Date().getMonth() + 1), year: String(new Date().getFullYear()), basic: "", hra: "", incentives: "", bonus: "", deductions: "", notes: "" });
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!loading && !user) navigate("/training/login"); }, [user, loading]);

  const fetchData = async () => {
    const { data: emps } = await supabase.from("employees").select("*").order("name");
    if (emps) setEmployees(emps);
    const { data: slips } = await supabase.from("payslips").select("*, employees(name, employee_code, designation)").order("created_at", { ascending: false });
    if (slips) setPayslips(slips);
  };

  useEffect(() => { if (user) fetchData(); }, [user]);

  const selectedEmp = employees.find(e => e.id === form.employee_id);
  const netSalary = (Number(form.basic) || 0) + (Number(form.hra) || 0) + (Number(form.incentives) || 0) + (Number(form.bonus) || 0) - (Number(form.deductions) || 0);

  const handleEmpChange = (empId: string) => {
    const emp = employees.find(e => e.id === empId);
    setForm(f => ({ ...f, employee_id: empId, basic: emp ? String(emp.basic_salary) : "" }));
  };

  const handleSubmit = async () => {
    if (!form.employee_id) { toast({ title: "Select employee", variant: "destructive" }); return; }
    const { error } = await supabase.from("payslips").insert({
      employee_id: form.employee_id,
      month: Number(form.month),
      year: Number(form.year),
      basic: Number(form.basic) || 0,
      hra: Number(form.hra) || 0,
      incentives: Number(form.incentives) || 0,
      bonus: Number(form.bonus) || 0,
      deductions: Number(form.deductions) || 0,
      net_salary: netSalary,
      notes: form.notes || null,
      created_by: user?.id,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Payslip created!" });
    setOpen(false);
    setForm({ employee_id: "", month: String(new Date().getMonth() + 1), year: String(new Date().getFullYear()), basic: "", hra: "", incentives: "", bonus: "", deductions: "", notes: "" });
    fetchData();
  };

  const viewPayslip = (slip: any) => {
    setViewSlip(slip);
    const emp = employees.find(e => e.id === slip.employee_id);
    setViewEmp(emp);
  };

  const handleWhatsApp = () => {
    if (!viewEmp?.mobile || !viewSlip) return;
    const msg = `Dear ${viewEmp.name},\n\nYour payslip for ${MONTHS[viewSlip.month - 1]} ${viewSlip.year}:\n\nBasic: ₹${Number(viewSlip.basic).toFixed(2)}\nHRA: ₹${Number(viewSlip.hra).toFixed(2)}\nIncentives: ₹${Number(viewSlip.incentives).toFixed(2)}\nBonus: ₹${Number(viewSlip.bonus).toFixed(2)}\nDeductions: ₹${Number(viewSlip.deductions).toFixed(2)}\n\nNet Salary: ₹${Number(viewSlip.net_salary).toFixed(2)}\n\nNEWLIFE GLOBAL E-COMMERCE PVT LTD`;
    window.open(`https://wa.me/91${viewEmp.mobile.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4 print:hidden">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/billing")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold font-[var(--font-display)]">Payslips</h1>
        </div>
      </header>

      {viewSlip ? (
        <main className="max-w-3xl mx-auto p-4 md:p-6">
          <div className="flex gap-2 mb-4 print:hidden">
            <Button variant="outline" onClick={() => setViewSlip(null)}><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button>
            {viewEmp?.mobile && <Button variant="outline" onClick={handleWhatsApp}><Share2 className="h-4 w-4 mr-1" /> WhatsApp</Button>}
            <Button onClick={() => window.print()} className="bg-primary text-primary-foreground"><Printer className="h-4 w-4 mr-1" /> Print / PDF</Button>
          </div>
          <div ref={printRef} className="bg-card border border-border rounded-lg p-6 md:p-8 print:border-0 print:p-0">
            <div className="flex justify-between items-start border-b border-border pb-4 mb-4">
              <div className="flex items-center gap-3">
                <img src={logoImg} alt="NEWLIFE" className="h-12 w-12 object-contain" />
                <div>
                  <h2 className="text-lg font-bold text-primary">NEWLIFE GLOBAL E-COMMERCE PVT LTD</h2>
                  <p className="text-xs text-muted-foreground">Maharashtra, India</p>
                </div>
              </div>
              <div className="text-right">
                <h3 className="text-xl font-bold">PAYSLIP</h3>
                <p className="text-sm">{MONTHS[viewSlip.month - 1]} {viewSlip.year}</p>
              </div>
            </div>
            {viewEmp && (
              <div className="bg-secondary/50 rounded-lg p-4 mb-6">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-muted-foreground">Name:</span> <span className="font-medium">{viewEmp.name}</span></div>
                  <div><span className="text-muted-foreground">Code:</span> <span className="font-mono">{viewEmp.employee_code}</span></div>
                  <div><span className="text-muted-foreground">Designation:</span> {viewEmp.designation}</div>
                  {viewEmp.pan_number && <div><span className="text-muted-foreground">PAN:</span> <span className="font-mono">{viewEmp.pan_number}</span></div>}
                </div>
              </div>
            )}
            <div className="space-y-2 text-sm">
              <h4 className="font-bold border-b border-primary pb-1">Earnings</h4>
              <div className="flex justify-between"><span>Basic Salary</span><span>₹{Number(viewSlip.basic).toFixed(2)}</span></div>
              <div className="flex justify-between"><span>HRA</span><span>₹{Number(viewSlip.hra).toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Incentives</span><span>₹{Number(viewSlip.incentives).toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Bonus</span><span>₹{Number(viewSlip.bonus).toFixed(2)}</span></div>
              <div className="flex justify-between font-medium border-t border-border pt-1">
                <span>Total Earnings</span>
                <span>₹{(Number(viewSlip.basic) + Number(viewSlip.hra) + Number(viewSlip.incentives) + Number(viewSlip.bonus)).toFixed(2)}</span>
              </div>
              <h4 className="font-bold border-b border-primary pb-1 mt-4">Deductions</h4>
              <div className="flex justify-between"><span>Total Deductions</span><span>₹{Number(viewSlip.deductions).toFixed(2)}</span></div>
              <div className="flex justify-between font-bold text-lg border-t-2 border-primary pt-2 mt-2">
                <span>Net Salary</span><span className="text-primary">₹{Number(viewSlip.net_salary).toFixed(2)}</span>
              </div>
            </div>
            {viewSlip.notes && <p className="text-xs text-muted-foreground mt-4 border-t border-border pt-2">Note: {viewSlip.notes}</p>}
            <p className="text-center text-xs text-muted-foreground mt-6">This is a computer-generated payslip.</p>
          </div>
        </main>
      ) : (
        <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
          <div className="flex justify-end">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="bg-primary text-primary-foreground"><Plus className="h-4 w-4 mr-2" /> Generate Payslip</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Generate Payslip</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Employee *</Label>
                    <select className="w-full border border-input rounded-md px-3 py-2 bg-background text-foreground text-sm" value={form.employee_id} onChange={e => handleEmpChange(e.target.value)}>
                      <option value="">Select employee</option>
                      {employees.map(e => <option key={e.id} value={e.id}>{e.name} ({e.employee_code})</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Month</Label>
                      <select className="w-full border border-input rounded-md px-3 py-2 bg-background text-foreground text-sm" value={form.month} onChange={e => setForm(f => ({ ...f, month: e.target.value }))}>
                        {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                      </select>
                    </div>
                    <div><Label>Year</Label><Input value={form.year} onChange={e => setForm(f => ({ ...f, year: e.target.value }))} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Basic (₹)</Label><Input type="number" value={form.basic} onChange={e => setForm(f => ({ ...f, basic: e.target.value }))} /></div>
                    <div><Label>HRA (₹)</Label><Input type="number" value={form.hra} onChange={e => setForm(f => ({ ...f, hra: e.target.value }))} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Incentives (₹)</Label><Input type="number" value={form.incentives} onChange={e => setForm(f => ({ ...f, incentives: e.target.value }))} /></div>
                    <div><Label>Bonus (₹)</Label><Input type="number" value={form.bonus} onChange={e => setForm(f => ({ ...f, bonus: e.target.value }))} /></div>
                  </div>
                  <div><Label>Deductions (₹)</Label><Input type="number" value={form.deductions} onChange={e => setForm(f => ({ ...f, deductions: e.target.value }))} /></div>
                  <div className="bg-secondary/50 rounded p-2 text-center font-bold text-primary">Net Salary: ₹{netSalary.toFixed(2)}</div>
                  <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
                  <Button onClick={handleSubmit} className="w-full bg-primary text-primary-foreground">Generate Payslip</Button>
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
                      <TableHead>Employee</TableHead><TableHead>Month</TableHead><TableHead className="text-right">Net Salary</TableHead><TableHead className="w-16">View</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payslips.map(s => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{(s.employees as any)?.name} <span className="text-xs text-muted-foreground font-mono">({(s.employees as any)?.employee_code})</span></TableCell>
                        <TableCell>{MONTHS[s.month - 1]} {s.year}</TableCell>
                        <TableCell className="text-right font-medium">₹{Number(s.net_salary).toFixed(2)}</TableCell>
                        <TableCell><Button variant="ghost" size="icon" onClick={() => viewPayslip(s)}><Eye className="h-4 w-4" /></Button></TableCell>
                      </TableRow>
                    ))}
                    {payslips.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No payslips generated</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </main>
      )}
    </div>
  );
};

export default Payslips;
