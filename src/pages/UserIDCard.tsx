import { useEffect, useRef, useState } from "react";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, IdCard, Lock } from "lucide-react";
import logo from "@/assets/logo.png";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const UserIDCard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [data, setData] = useState({
    name: "",
    mobile: "",
    member_code: "",
    photo_url: "",
    package: "",
    sponsor_code: "",
    kyc_status: "not_submitted",
  });

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const [{ data: profile }, { data: member }, { data: kyc }] = await Promise.all([
        supabase.from("profiles").select("full_name,mobile,photo_url").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_members").select("member_code,join_package,sponsor_id").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_kyc").select("status,photo_url").eq("user_id", user.id).maybeSingle(),
      ]);

      let photo = profile?.photo_url || "";
      // Fallback: signed URL from KYC photo (private bucket)
      if (!photo && kyc?.photo_url) {
        const { data: signed } = await supabase.storage.from("kyc-documents").createSignedUrl(kyc.photo_url, 3600);
        if (signed?.signedUrl) photo = signed.signedUrl;
      }

      let sponsorCode = "";
      if (member?.sponsor_id) {
        const { data: sp } = await supabase.from("mlm_members").select("member_code").eq("id", member.sponsor_id).maybeSingle();
        sponsorCode = sp?.member_code || "";
      }

      setData({
        name: profile?.full_name || "User",
        mobile: profile?.mobile || "",
        member_code: member?.member_code || "Pending",
        photo_url: photo,
        package: member?.join_package || "—",
        sponsor_code: sponsorCode,
        kyc_status: kyc?.status || "not_submitted",
      });
      setLoading(false);
    })();
  }, [user]);

  const downloadPDF = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(cardRef.current, { scale: 3, backgroundColor: "#ffffff", useCORS: true });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [85.6, 53.98] });
      pdf.addImage(imgData, "PNG", 0, 0, 85.6, 53.98);
      pdf.save(`NewLife-IDCard-${data.member_code}.pdf`);
      toast({ title: "ID Card downloaded!" });
    } catch (e: any) {
      toast({ title: "Download failed", description: e.message, variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  const canDownload = data.kyc_status === "approved";

  return (
    <UserDashboardLayout>
      <div className="max-w-2xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <IdCard className="w-6 h-6 text-primary" /> My ID Card
        </h1>

        {!canDownload && (
          <Card className="border-yellow-500/30 bg-yellow-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <Lock className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-yellow-700 dark:text-yellow-400">ID Card Locked</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Your ID card will be available once your KYC is approved by admin.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading...</p>
        ) : (
          <div className="flex justify-center">
            <div
              ref={cardRef}
              className="relative w-[420px] h-[265px] rounded-xl overflow-hidden shadow-2xl"
              style={{ background: "linear-gradient(135deg, hsl(140 50% 20%) 0%, hsl(140 60% 30%) 100%)", color: "white" }}
            >
              {/* Header */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-white/20" style={{ background: "rgba(0,0,0,0.2)" }}>
                <img src={logo} alt="logo" className="h-8 w-8 object-contain bg-white rounded-full p-0.5" crossOrigin="anonymous" />
                <div>
                  <p className="font-bold text-[11px] leading-tight">NEWLIFE GLOBAL</p>
                  <p className="text-[8px] opacity-80 leading-tight">E-Commerce Pvt Ltd · Distributor ID</p>
                </div>
                <div className="ml-auto text-[7px] text-right opacity-90">
                  <p>DPIIT Registered</p>
                  <p>Startup India</p>
                </div>
              </div>

              {/* Body */}
              <div className="flex p-4 gap-3 items-center">
                <div className="w-20 h-24 rounded-lg overflow-hidden border-2 border-white/40 bg-white/10 flex items-center justify-center flex-shrink-0">
                  {data.photo_url ? (
                    <img src={data.photo_url} alt="user" className="w-full h-full object-cover" crossOrigin="anonymous" />
                  ) : (
                    <span className="text-3xl font-bold">{data.name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 space-y-1.5 text-[11px]">
                  <div>
                    <p className="text-[8px] opacity-70 uppercase tracking-wider">Name</p>
                    <p className="font-bold text-sm leading-tight">{data.name}</p>
                  </div>
                  <div>
                    <p className="text-[8px] opacity-70 uppercase tracking-wider">Member ID</p>
                    <p className="font-bold text-sm" style={{ color: "hsl(45 100% 65%)" }}>{data.member_code}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[8px] opacity-70 uppercase">Mobile</p>
                      <p className="font-semibold text-[10px]">{data.mobile || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[8px] opacity-70 uppercase">Package</p>
                      <p className="font-semibold text-[10px]">{data.package}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="absolute bottom-0 left-0 right-0 px-4 py-1.5 text-[7px] flex items-center justify-between" style={{ background: "rgba(0,0,0,0.3)" }}>
                <span>Sponsor: {data.sponsor_code || "—"}</span>
                <span>www.newlifeglobalecommerce.com</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-center">
          <Button
            onClick={downloadPDF}
            disabled={!canDownload || downloading || loading}
            className="btn-gold rounded-xl"
          >
            <Download className="w-4 h-4 mr-2" />
            {downloading ? "Generating..." : "Download as PDF"}
          </Button>
        </div>
      </div>
    </UserDashboardLayout>
  );
};

export default UserIDCard;
