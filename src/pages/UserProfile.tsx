import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useToast } from "@/hooks/use-toast";
import { User, Phone, Mail, Save, Lock, Upload, Languages } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const UserProfile = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState({
    full_name: "", mobile: "", date_of_birth: "", address: "", photo_url: "",
  });
  const [loading, setLoading] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [pwd, setPwd] = useState({ new: "", confirm: "" });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [popupLang, setPopupLang] = useState<"en" | "ta" | "both">("both");
  const [langSaving, setLangSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*").eq("user_id", user.id).single().then(({ data }) => {
      if (data) setProfile({
        full_name: data.full_name || "",
        mobile: data.mobile || "",
        date_of_birth: (data as any).date_of_birth || "",
        address: (data as any).address || "",
        photo_url: (data as any).photo_url || "",
      });
    });
    supabase.from("user_settings" as any).select("popup_language").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if ((data as any)?.popup_language) setPopupLang((data as any).popup_language);
    });
  }, [user]);

  const savePopupLang = async (val: "en" | "ta" | "both") => {
    if (!user) return;
    setPopupLang(val);
    setLangSaving(true);
    const { error } = await supabase
      .from("user_settings" as any)
      .upsert({ user_id: user.id, popup_language: val } as any, { onConflict: "user_id" });
    setLangSaving(false);
    if (error) toast({ title: "Error saving preference", description: error.message, variant: "destructive" });
    else toast({ title: "Popup language preference saved" });
  };

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    let photo_url = profile.photo_url;
    try {
      if (photoFile) {
        const ext = photoFile.name.split(".").pop();
        const path = `${user.id}/profile-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("kyc-documents").upload(path, photoFile, { upsert: true });
        if (upErr) throw upErr;
        const { data: signed } = await supabase.storage.from("kyc-documents").createSignedUrl(path, 60 * 60 * 24 * 365);
        photo_url = signed?.signedUrl || path;
      }
      const { error } = await supabase.from("profiles").update({
        full_name: profile.full_name,
        mobile: profile.mobile,
        date_of_birth: profile.date_of_birth || null,
        address: profile.address || null,
        photo_url,
      } as any).eq("user_id", user.id);
      if (error) throw error;
      setProfile(p => ({ ...p, photo_url }));
      setPhotoFile(null);
      toast({ title: "Profile updated!" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handlePassword = async () => {
    if (pwd.new.length < 6) return toast({ title: "Password must be at least 6 characters", variant: "destructive" });
    if (pwd.new !== pwd.confirm) return toast({ title: "Passwords do not match", variant: "destructive" });
    setPwdSaving(true);
    const { data, error } = await supabase.functions.invoke("member-change-password", {
      body: { new_password: pwd.new },
    });
    if (!error && data?.success) await supabase.auth.refreshSession();
    setPwdSaving(false);
    if (error || !data?.success) toast({ title: "Error", description: error?.message || data?.error || "Password update failed", variant: "destructive" });
    else { toast({ title: "Password updated!" }); setPwd({ new: "", confirm: "" }); }
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">My Profile</h1>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5 text-primary" /> Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-full bg-primary/10 overflow-hidden flex items-center justify-center flex-shrink-0">
                {profile.photo_url ? (
                  <img src={profile.photo_url} alt="profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-8 h-8 text-primary" />
                )}
              </div>
              <div className="flex-1">
                <Label className="text-xs">Profile Photo</Label>
                <Input type="file" accept="image/*" onChange={e => setPhotoFile(e.target.files?.[0] || null)} className="text-xs" />
                {photoFile && <p className="text-[10px] text-primary mt-1">New: {photoFile.name}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Full Name</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={profile.full_name} onChange={(e) => setProfile(p => ({ ...p, full_name: e.target.value }))} className="pl-10" maxLength={100} />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Mobile Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input value={profile.mobile} onChange={(e) => setProfile(p => ({ ...p, mobile: e.target.value }))} className="pl-10" maxLength={15} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input type="date" value={profile.date_of_birth} onChange={e => setProfile(p => ({ ...p, date_of_birth: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea value={profile.address} onChange={e => setProfile(p => ({ ...p, address: e.target.value }))} maxLength={500} rows={2} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={user?.email || ""} disabled className="pl-10 bg-muted/50" />
              </div>
            </div>
            <Button onClick={handleSave} disabled={loading} className="btn-gold rounded-xl">
              <Save className="w-4 h-4 mr-2" /> {loading ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary" /> Change Password
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>New Password</Label>
                <Input type="password" value={pwd.new} onChange={e => setPwd({ ...pwd, new: e.target.value })} placeholder="Min 6 characters" />
              </div>
              <div className="space-y-2">
                <Label>Confirm Password</Label>
                <Input type="password" value={pwd.confirm} onChange={e => setPwd({ ...pwd, confirm: e.target.value })} />
              </div>
            </div>
            <Button onClick={handlePassword} disabled={pwdSaving || !pwd.new} variant="outline" className="rounded-xl">
              {pwdSaving ? "Updating..." : "Update Password"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Languages className="w-5 h-5 text-primary" /> Sign-In Quote Popup Language
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Choose which language(s) the motivational quote shown after sign-in should display in.
            </p>
            <RadioGroup value={popupLang} onValueChange={(v) => savePopupLang(v as any)} className="grid sm:grid-cols-3 gap-3">
              <label className="flex items-center gap-2 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="en" id="lang-en" />
                <span className="text-sm">English only</span>
              </label>
              <label className="flex items-center gap-2 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="ta" id="lang-ta" />
                <span className="text-sm">தமிழ் மட்டும்</span>
              </label>
              <label className="flex items-center gap-2 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="both" id="lang-both" />
                <span className="text-sm">Both / இரண்டும்</span>
              </label>
            </RadioGroup>
            {langSaving && <p className="text-xs text-muted-foreground">Saving…</p>}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserProfile;
