import { useEffect, useRef, useState } from "react";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, IdCard, Lock, RotateCw } from "lucide-react";
import logo from "@/assets/logo.png";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import QRCode from "qrcode";

const WEBSITE = "www.newlifeecom.shop";
const COMPANY = "NEWLIFE GLOBAL E-COMMERCE PVT LTD";
const ADDRESS = "Corporate Office: Chennai, Tamil Nadu, India";
const CARE_EMAIL = "care@newlifeecom.shop";
const CARE_PHONE = "+91 90000 00000";

const RULES = [
  "This ID Card is the property of NEWLIFE GLOBAL E-COMMERCE PVT LTD.",
  "Card is non-transferable and valid only for the registered distributor.",
  "Report loss/damage to the corporate office immediately.",
  "Misuse will result in immediate termination of distributorship.",
  "Present this card at all official company events & training.",
  "If found, please return to the address printed above.",
];

const UserIDCard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<"front" | "back">("front");
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [qr, setQr] = useState("");
  const [sellerApproved, setSellerApproved] = useState(false);
  const [data, setData] = useState({
    name: "",
    member_code: "",
    photo_url: "",
    kyc_status: "not_submitted",
  });

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const [{ data: profile }, { data: member }, { data: kyc }] = await Promise.all([
        supabase.from("profiles").select("full_name,photo_url").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_members").select("member_code").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_kyc").select("status,photo_url").eq("user_id", user.id).maybeSingle(),
      ]);
      const { data: onb } = await (supabase.from("direct_seller_onboarding" as any) as any)
        .select("admin_approved_at").eq("user_id", user.id).maybeSingle();
      setSellerApproved(!!onb?.admin_approved_at);

      let photo = profile?.photo_url || "";
      if (!photo && kyc?.photo_url) {
        const { data: signed } = await supabase.storage.from("kyc-documents").createSignedUrl(kyc.photo_url, 3600);
        if (signed?.signedUrl) photo = signed.signedUrl;
      }

      const info = {
        name: profile?.full_name || "Member",
        member_code: member?.member_code || "Pending",
        photo_url: photo,
        kyc_status: kyc?.status || "not_submitted",
      };
      setData(info);

      const verifyUrl = `https://${WEBSITE}/verify/${info.member_code}`;
      const qrData = await QRCode.toDataURL(verifyUrl, { width: 300, margin: 1, color: { dark: "#0b3d2e", light: "#ffffff" } });
      setQr(qrData);
      setLoading(false);
    })();
  }, [user]);

  const downloadPDF = async () => {
    if (!frontRef.current || !backRef.current) return;
    setDownloading(true);
    try {
      const opts = { scale: 3, backgroundColor: "#ffffff", useCORS: true };
      const [frontCanvas, backCanvas] = await Promise.all([
        html2canvas(frontRef.current, opts),
        html2canvas(backRef.current, opts),
      ]);
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [85.6, 53.98] });
      pdf.addImage(frontCanvas.toDataURL("image/png"), "PNG", 0, 0, 85.6, 53.98);
      pdf.addPage([85.6, 53.98], "landscape");
      pdf.addImage(backCanvas.toDataURL("image/png"), "PNG", 0, 0, 85.6, 53.98);
      pdf.save(`NewLife-IDCard-${data.member_code}.pdf`);
      toast({ title: "ID Card downloaded (front + back)" });
    } catch (e: any) {
      toast({ title: "Download failed", description: e.message, variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  const canDownload = data.kyc_status === "approved" && sellerApproved;
  const initial = (data.name.charAt(0) || "M").toUpperCase();

  return (
    <UserDashboardLayout>
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <IdCard className="w-6 h-6 text-primary" /> Distributor ID Card
          </h1>
          <Button variant="outline" size="sm" onClick={() => setSide(s => s === "front" ? "back" : "front")}>
            <RotateCw className="w-4 h-4 mr-1" /> Flip ({side === "front" ? "Show Back" : "Show Front"})
          </Button>
        </div>

        {!canDownload && (
          <Card className="border-yellow-500/30 bg-yellow-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <Lock className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-yellow-700 dark:text-yellow-400">ID Card Locked</p>
                <p className="text-xs text-muted-foreground mt-1">Your ID card unlocks once KYC is verified, you accept the <a href="/dashboard/agreement" className="text-primary underline">Direct Seller Agreement & Code of Conduct</a>, and the admin approves.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading...</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-6 justify-items-center">
            {/* FRONT */}
            <div className={side === "back" ? "opacity-40 md:opacity-100" : ""}>
              <p className="text-center text-xs font-semibold text-muted-foreground mb-2 tracking-widest">FRONT</p>
              <div
                ref={frontRef}
                className="relative w-[420px] h-[265px] rounded-2xl overflow-hidden shadow-2xl"
                style={{
                  background: "linear-gradient(135deg, #073d2a 0%, #0b5236 45%, #0e7a4d 100%)",
                  color: "white",
                  fontFamily: "'Outfit', system-ui, sans-serif",
                }}
              >
                {/* decorative rings */}
                <div className="absolute -top-16 -right-16 w-52 h-52 rounded-full" style={{ background: "radial-gradient(circle, rgba(212,175,55,0.35), transparent 70%)" }} />
                <div className="absolute -bottom-24 -left-16 w-56 h-56 rounded-full" style={{ background: "radial-gradient(circle, rgba(255,255,255,0.08), transparent 70%)" }} />

                {/* Header */}
                <div className="relative flex items-center gap-2.5 px-4 pt-3 pb-2 border-b" style={{ borderColor: "rgba(212,175,55,0.35)" }}>
                  <img src={logo} alt="logo" className="h-9 w-9 object-contain bg-white rounded-full p-0.5 shadow" crossOrigin="anonymous" />
                  <div className="leading-tight">
                    <p className="font-bold text-[11px] tracking-wide" style={{ color: "#f4d97a" }}>NEWLIFE GLOBAL</p>
                    <p className="text-[8px] opacity-90">E-COMMERCE PVT LTD</p>
                  </div>
                  <span className="ml-auto text-[8px] px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(212,175,55,0.9)", color: "#0b3d2e" }}>DISTRIBUTOR</span>
                </div>

                {/* Body */}
                <div className="relative flex p-4 gap-4 items-center">
                  <div className="w-24 h-28 rounded-lg overflow-hidden bg-white/10 flex items-center justify-center flex-shrink-0" style={{ border: "2px solid rgba(212,175,55,0.7)" }}>
                    {data.photo_url ? (
                      <img src={data.photo_url} alt="user" className="w-full h-full object-cover" crossOrigin="anonymous" />
                    ) : (
                      <span className="text-4xl font-bold">{initial}</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div>
                      <p className="text-[8px] uppercase tracking-widest opacity-70">Member Name</p>
                      <p className="font-bold text-[15px] leading-tight truncate">{data.name}</p>
                    </div>
                    <div>
                      <p className="text-[8px] uppercase tracking-widest opacity-70">Member ID</p>
                      <p className="font-extrabold text-[16px] tracking-wider" style={{ color: "#f4d97a" }}>{data.member_code}</p>
                    </div>
                  </div>
                  {qr && (
                    <div className="flex-shrink-0 bg-white p-1 rounded">
                      <img src={qr} alt="qr" className="w-14 h-14" />
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="absolute bottom-0 left-0 right-0 px-4 py-1.5 text-[9px] flex items-center justify-between font-medium" style={{ background: "rgba(0,0,0,0.35)" }}>
                  <span className="opacity-90">{WEBSITE}</span>
                  <span style={{ color: "#f4d97a" }}>Scan to Verify</span>
                </div>
              </div>
            </div>

            {/* BACK */}
            <div className={side === "front" ? "opacity-40 md:opacity-100" : ""}>
              <p className="text-center text-xs font-semibold text-muted-foreground mb-2 tracking-widest">BACK</p>
              <div
                ref={backRef}
                className="relative w-[420px] h-[265px] rounded-2xl overflow-hidden shadow-2xl"
                style={{
                  background: "linear-gradient(135deg, #f8fafc 0%, #ffffff 60%, #ecfdf5 100%)",
                  color: "#0b3d2e",
                  fontFamily: "'Inter', system-ui, sans-serif",
                }}
              >
                <div className="absolute top-0 left-0 right-0 h-1.5" style={{ background: "linear-gradient(90deg, #f4d97a, #0e7a4d, #f4d97a)" }} />
                <div className="px-4 pt-3 pb-2">
                  <p className="text-[10px] font-bold tracking-wider" style={{ color: "#0b3d2e" }}>{COMPANY}</p>
                  <p className="text-[8px] text-slate-600">{ADDRESS}</p>
                </div>
                <div className="px-4 py-1 border-t border-b border-slate-200 text-[8px] text-slate-700 flex items-center justify-between">
                  <span>📧 {CARE_EMAIL}</span>
                  <span>📞 {CARE_PHONE}</span>
                </div>

                <div className="px-4 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "#0e7a4d" }}>Rules & Regulations</p>
                  <ul className="text-[7.5px] leading-[1.35] text-slate-700 space-y-[1px] list-disc pl-3">
                    {RULES.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>

                <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between">
                  <div className="text-[7px] text-slate-600 max-w-[220px]">
                    <p className="font-semibold text-[8px]" style={{ color: "#0b3d2e" }}>Verification</p>
                    <p className="break-all">{`https://${WEBSITE}/verify/${data.member_code}`}</p>
                  </div>
                  {qr && (
                    <div className="bg-white p-1 rounded border border-slate-200">
                      <img src={qr} alt="qr" className="w-14 h-14" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-center">
          <Button onClick={downloadPDF} disabled={!canDownload || downloading || loading} className="btn-gold rounded-xl">
            <Download className="w-4 h-4 mr-2" />
            {downloading ? "Generating..." : "Download PDF (Front + Back)"}
          </Button>
        </div>
      </div>
    </UserDashboardLayout>
  );
};

export default UserIDCard;
