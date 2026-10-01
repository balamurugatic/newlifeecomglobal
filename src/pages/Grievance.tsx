import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import PublicShell from "@/components/legal/PublicShell";
import OfficerCard from "@/components/legal/OfficerCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { GRIEVANCE_CATEGORIES, GRIEVANCE_STATUS } from "@/lib/legal";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  mobile: z.string().trim().regex(/^\d{10,12}$/, "Enter a valid mobile number"),
  email: z.string().trim().email("Invalid email").max(255).or(z.literal("")),
  member_code: z.string().trim().max(30),
  category: z.string().min(1, "Choose a category"),
  description: z.string().trim().min(10, "Describe the issue (min 10 characters)").max(3000),
});

const Grievance = () => {
  const { toast } = useToast();
  const [f, setF] = useState({ name: "", mobile: "", email: "", member_code: "", category: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [tr, setTr] = useState({ no: "", mobile: "" });
  const [result, setResult] = useState<any | null | undefined>(undefined);

  const submit = async () => {
    const p = schema.safeParse(f);
    if (!p.success) return toast({ title: p.error.issues[0].message, variant: "destructive" });
    setBusy(true);
    const { data, error } = await supabase.rpc("submit_grievance" as any, {
      p_name: f.name, p_mobile: f.mobile, p_email: f.email, p_member_code: f.member_code, p_category: f.category, p_description: f.description,
    });
    setBusy(false);
    if (error) return toast({ title: "Could not submit", description: error.message, variant: "destructive" });
    setTicket(data as any);
  };
  const track = async () => {
    const { data } = await supabase.rpc("track_grievance" as any, { p_ticket_no: tr.no, p_mobile: tr.mobile });
    setResult((data as any)?.[0] || null);
  };

  return (
    <PublicShell title="Grievance Redressal" description="Raise a complaint or track your grievance ticket with NEWLIFE GLOBAL E-COMMERCE." path="/grievance">
      <h1 className="font-display text-3xl font-bold mb-6">Grievance Redressal</h1>
      <div className="grid md:grid-cols-[1fr_300px] gap-8">
        <div className="space-y-4">
          {ticket ? (
            <div className="border rounded-lg p-6 bg-primary/5">
              <p className="font-semibold">Complaint registered</p>
              <p className="text-sm mt-1">Your ticket number is <b className="font-mono">{ticket}</b>. Keep it with your mobile number to track progress.</p>
              <Button variant="outline" className="mt-4" onClick={() => { setTicket(null); setF({ name: "", mobile: "", email: "", member_code: "", category: "", description: "" }); }}>Raise another</Button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Name *</Label><Input value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
              <div><Label>Mobile *</Label><Input value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "").slice(0, 12) })} /></div>
              <div><Label>Email</Label><Input value={f.email} maxLength={255} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
              <div><Label>Customer / Seller ID</Label><Input value={f.member_code} maxLength={30} onChange={(e) => setF({ ...f, member_code: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Category *</Label>
                <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                  <SelectContent>{Object.entries(GRIEVANCE_CATEGORIES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select></div>
              <div className="sm:col-span-2"><Label>Describe the issue *</Label><Textarea rows={5} maxLength={3000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
              <Button className="sm:col-span-2" disabled={busy} onClick={submit}>{busy ? "Submitting..." : "Submit complaint"}</Button>
            </div>
          )}
          <div className="border-t pt-6">
            <h2 className="font-semibold mb-3">Track a complaint</h2>
            <div className="flex gap-2 flex-wrap">
              <Input className="w-48" placeholder="Ticket number" value={tr.no} onChange={(e) => setTr({ ...tr, no: e.target.value })} />
              <Input className="w-48" placeholder="Mobile" value={tr.mobile} onChange={(e) => setTr({ ...tr, mobile: e.target.value })} />
              <Button variant="outline" onClick={track}>Track</Button>
            </div>
            {result === null && <p className="text-sm text-muted-foreground mt-3">No ticket found for these details.</p>}
            {result && <div className="border rounded-lg p-4 mt-3 text-sm">
              <p><b>{result.ticket_no}</b> · {GRIEVANCE_CATEGORIES[result.category]}</p>
              <p>Status: <b>{GRIEVANCE_STATUS[result.status]}</b></p>
              {result.resolution_remarks && <p className="mt-1">Remarks: {result.resolution_remarks}</p>}
            </div>}
          </div>
        </div>
        <OfficerCard type="grievance" />
      </div>
    </PublicShell>
  );
};
export default Grievance;
