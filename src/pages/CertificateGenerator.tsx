import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { Award, Download, ArrowLeft } from "lucide-react";
import logo from "@/assets/logo.png";

const CertificateGenerator = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [generated, setGenerated] = useState(false);
  const certRef = useRef<HTMLDivElement>(null);

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="glass-card p-10 text-center max-w-md">
          <Award className="w-12 h-12 text-primary mx-auto mb-4" />
          <h2 className="font-display text-2xl font-bold text-foreground mb-2">Admin Access Required</h2>
          <p className="text-muted-foreground mb-6">Only admins can generate certificates.</p>
          <Button onClick={() => navigate("/training/login")} className="rounded-full">Login as Admin</Button>
        </div>
      </div>
    );
  }

  const handleGenerate = () => {
    if (!name.trim()) return;
    setGenerated(true);
  };

  const handlePrint = () => {
    const printContents = certRef.current?.innerHTML;
    if (!printContents) return;
    const w = window.open("", "", "width=900,height=700");
    if (!w) return;
    w.document.write(`
      <html><head><title>Certificate</title>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&family=Inter:wght@400;500&display=swap" rel="stylesheet">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Inter', sans-serif; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style></head><body>${printContents}</body></html>
    `);
    w.document.close();
    setTimeout(() => { w.print(); w.close(); }, 500);
  };

  const formattedDate = new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>

        <div className="glass-card p-8 mb-8">
          <h1 className="font-display text-3xl font-bold text-foreground mb-6 flex items-center gap-3">
            <Award className="w-8 h-8 text-primary" /> Certificate Generator
          </h1>
          <div className="grid sm:grid-cols-2 gap-4 mb-6">
            <div className="space-y-1.5">
              <Label>Recipient Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" className="h-12 bg-secondary border-border rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label>Completion Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-12 bg-secondary border-border rounded-xl" />
            </div>
          </div>
          <div className="flex gap-3">
            <Button onClick={handleGenerate} disabled={!name.trim()} className="btn-gold rounded-full">
              <Award className="w-4 h-4 mr-2" /> Generate Certificate
            </Button>
            {generated && (
              <Button onClick={handlePrint} variant="outline" className="rounded-full">
                <Download className="w-4 h-4 mr-2" /> Download / Print
              </Button>
            )}
          </div>
        </div>

        {generated && (
          <div ref={certRef}>
            <div style={{
              width: "100%", maxWidth: "800px", margin: "0 auto", aspectRatio: "1.414",
              border: "8px double hsl(145, 55%, 28%)", borderRadius: "8px",
              background: "linear-gradient(135deg, #f8fdf5 0%, #ffffff 50%, #fefcf0 100%)",
              padding: "48px", display: "flex", flexDirection: "column", alignItems: "center",
              justifyContent: "center", textAlign: "center", position: "relative", overflow: "hidden",
            }}>
              {/* Corner decorations */}
              <div style={{ position: "absolute", top: "16px", left: "16px", width: "60px", height: "60px", borderTop: "3px solid hsl(42, 85%, 50%)", borderLeft: "3px solid hsl(42, 85%, 50%)" }} />
              <div style={{ position: "absolute", top: "16px", right: "16px", width: "60px", height: "60px", borderTop: "3px solid hsl(42, 85%, 50%)", borderRight: "3px solid hsl(42, 85%, 50%)" }} />
              <div style={{ position: "absolute", bottom: "16px", left: "16px", width: "60px", height: "60px", borderBottom: "3px solid hsl(42, 85%, 50%)", borderLeft: "3px solid hsl(42, 85%, 50%)" }} />
              <div style={{ position: "absolute", bottom: "16px", right: "16px", width: "60px", height: "60px", borderBottom: "3px solid hsl(42, 85%, 50%)", borderRight: "3px solid hsl(42, 85%, 50%)" }} />

              <img src={logo} alt="NEWLIFE" style={{ height: "60px", marginBottom: "16px" }} />
              <p style={{ fontFamily: "Outfit", fontSize: "12px", letterSpacing: "4px", color: "#666", textTransform: "uppercase", marginBottom: "8px" }}>
                NEWLIFE GLOBAL E-COMMERCE PVT LTD
              </p>
              <h2 style={{ fontFamily: "Outfit", fontSize: "36px", fontWeight: 800, color: "hsl(145, 55%, 28%)", marginBottom: "8px" }}>
                Certificate of Completion
              </h2>
              <p style={{ fontSize: "14px", color: "#888", marginBottom: "24px" }}>This is proudly presented to</p>
              <p style={{ fontFamily: "Outfit", fontSize: "32px", fontWeight: 700, color: "hsl(42, 85%, 40%)", borderBottom: "2px solid hsl(42, 85%, 50%)", paddingBottom: "8px", marginBottom: "24px", minWidth: "300px" }}>
                {name}
              </p>
              <p style={{ fontSize: "14px", color: "#555", maxWidth: "500px", lineHeight: 1.6, marginBottom: "32px" }}>
                For successfully completing the NEWLIFE Distributor Training Program, demonstrating commitment to personal growth and professional excellence.
              </p>
              <div style={{ display: "flex", justifyContent: "space-between", width: "100%", maxWidth: "500px" }}>
                <div style={{ textAlign: "center" }}>
                  <p style={{ fontFamily: "Outfit", fontWeight: 600, fontSize: "14px", color: "#333", borderTop: "1px solid #ccc", paddingTop: "8px" }}>{formattedDate}</p>
                  <p style={{ fontSize: "11px", color: "#999" }}>Date</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ fontFamily: "Outfit", fontWeight: 600, fontSize: "14px", color: "#333", borderTop: "1px solid #ccc", paddingTop: "8px" }}>NEWLIFE GLOBAL</p>
                  <p style={{ fontSize: "11px", color: "#999" }}>Authorized Signature</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CertificateGenerator;
