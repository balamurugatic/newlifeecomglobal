import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import { FormCard } from "@/components/admin/ui/FormRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type Row = { id: string; name: string; pv: number };

const AdminPVSettings = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("id,name,pv")
      .eq("active", true)
      .order("name");
    setRows(((data as any) ?? []).map((p: any) => ({ ...p, pv: Number(p.pv ?? 0) })));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const update = (id: string, pv: number) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, pv } : r)));

  const save = async () => {
    setSaving(true);
    const updates = rows.map((r) =>
      supabase.from("products").update({ pv: r.pv }).eq("id", r.id)
    );
    const results = await Promise.all(updates);
    setSaving(false);
    const failed = results.filter((r) => r.error);
    if (failed.length) {
      toast({ title: "Some updates failed", description: `${failed.length} of ${results.length}`, variant: "destructive" });
    } else {
      toast({ title: "PV updated for all products" });
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        title="PV Settings"
        subtitle="Update the Point Value assigned to each active product."
      />
      <div className="max-w-3xl">
        <FormCard>
          {loading ? (
            <p className="text-[#6B7280] py-6 text-center">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-[#6B7280] py-6 text-center">No active products.</p>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {rows.map((r) => (
                <div key={r.id} className="flex items-center gap-4 py-3">
                  <p className="flex-1 text-sm font-medium text-[#111827] truncate">{r.name}</p>
                  <div className="w-40">
                    <Input
                      className="h-11 text-right"
                      type="number"
                      min={0}
                      value={r.pv}
                      onChange={(e) => update(r.id, Number(e.target.value))}
                    />
                  </div>
                  <span className="text-xs text-[#6B7280] w-8">PV</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-[#E5E7EB] flex justify-end">
            <Button
              onClick={save}
              disabled={saving || loading}
              className="bg-[#16A34A] hover:bg-[#15803D] text-white h-11 px-8"
            >
              <Save className="w-4 h-4 mr-2" />
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </FormCard>
      </div>
    </AdminLayout>
  );
};

export default AdminPVSettings;
