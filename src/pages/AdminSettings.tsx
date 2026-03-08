import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save, Settings } from "lucide-react";

const AdminSettings = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    id: "",
    company_name: "",
    whatsapp_number: "",
    admin_number: "",
    logo_url: "",
    training_link: "",
    catalogue_link: "",
    upi_id: "",
  });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const fetchSettings = async () => {
      const { data } = await supabase.from("company_settings").select("*").limit(1).single();
      if (data) setSettings(data as any);
    };
    fetchSettings();
  }, [user, isAdmin]);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase.from("company_settings").update({
      company_name: settings.company_name,
      whatsapp_number: settings.whatsapp_number,
      admin_number: settings.admin_number,
      logo_url: settings.logo_url,
      training_link: settings.training_link,
      catalogue_link: settings.catalogue_link,
      upi_id: settings.upi_id,
      updated_at: new Date().toISOString(),
    }).eq("id", settings.id);
    setSaving(false);
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Settings saved!" });
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const fields = [
    { key: "company_name", label: "Company Name" },
    { key: "whatsapp_number", label: "WhatsApp Number (with country code)" },
    { key: "admin_number", label: "Admin Mobile Number" },
    { key: "logo_url", label: "Company Logo URL" },
    { key: "training_link", label: "Training Portal Link" },
    { key: "catalogue_link", label: "Product Catalogue Link" },
    { key: "upi_id", label: "UPI ID (for payment QR)" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <Settings className="w-5 h-5" /> Settings
            </h1>
          </div>
          <Button onClick={handleSave} disabled={saving} size="sm" className="btn-gold rounded-full">
            <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8">
        <Card className="bg-card">
          <CardContent className="p-6 space-y-5">
            {fields.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{f.label}</Label>
                <Input
                  value={(settings as any)[f.key] || ""}
                  onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
                  className="h-11 bg-secondary border-border rounded-xl"
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminSettings;
