import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Upload, CreditCard, Smartphone, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  paymentMethod: string;
  setPaymentMethod: (v: string) => void;
  paymentFile: File | null;
  setPaymentFile: (v: File | null) => void;
  termsAccepted: boolean;
  setTermsAccepted: (v: boolean) => void;
  selectedPackage: string;
  onBack: () => void;
  onSubmit: () => void;
  loading: boolean;
}

const paymentMethods = [
  { id: "upi", label: "UPI", icon: Smartphone },
  { id: "bank", label: "Bank Transfer", icon: Building2 },
  { id: "qr", label: "QR Code", icon: CreditCard },
];

const SignupStep4Payment = ({
  paymentMethod, setPaymentMethod, paymentFile, setPaymentFile,
  termsAccepted, setTermsAccepted, selectedPackage,
  onBack, onSubmit, loading,
}: Props) => {
  const [upiId, setUpiId] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("company_settings_public" as any).select("upi_id").limit(1).single().then(({ data }: any) => {
      if (data?.upi_id) setUpiId(data.upi_id);
    });
  }, []);

  const amountMap: Record<string, string> = {
    "2490": "₹2,490", Starter: "₹2,490",
    "4990": "₹4,990", "4999": "₹4,999", Silver: "₹4,990",
    "9999": "₹9,999", Gold: "₹9,999",
  };
  const amount = amountMap[selectedPackage] || "₹2,490";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("File size must be under 5MB");
        return;
      }
      setPaymentFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const canSubmit = paymentMethod && paymentFile && termsAccepted;

  return (
    <div className="space-y-4">
      {/* Amount */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
        <p className="text-xs text-muted-foreground mb-1">Amount to Pay</p>
        <p className="text-2xl font-bold text-primary">{amount}</p>
        <p className="text-xs text-muted-foreground">{selectedPackage} Package</p>
      </div>

      {/* Payment Method */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">Payment Method *</Label>
        <div className="flex gap-2">
          {paymentMethods.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id)}
                className={`flex-1 py-2.5 px-2 rounded-lg text-xs font-semibold border-2 flex flex-col items-center gap-1 transition-all ${
                  paymentMethod === m.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Payment Details */}
      {paymentMethod && (
        <div className="bg-secondary/50 rounded-xl p-3 space-y-2">
          {(paymentMethod === "upi" || paymentMethod === "qr") && upiId && (
            <div className="text-center">
              <p className="text-xs text-muted-foreground">UPI ID</p>
              <p className="text-sm font-bold text-foreground select-all">{upiId}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Send {amount} to the above UPI ID</p>
            </div>
          )}
          {paymentMethod === "bank" && (
            <div className="text-xs space-y-1 text-muted-foreground">
              <p className="font-medium text-foreground">Bank Transfer Details:</p>
              <p>Account: NEWLIFE GLOBAL E-COMMERCE PVT LTD</p>
              <p>Please transfer {amount} and upload the receipt below.</p>
            </div>
          )}
        </div>
      )}

      {/* Upload Screenshot */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">Upload Payment Screenshot *</Label>
        <div className="border-2 border-dashed border-border rounded-xl p-4 text-center hover:border-primary/50 transition-colors">
          <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" id="payment-file" />
          <label htmlFor="payment-file" className="cursor-pointer flex flex-col items-center gap-2">
            {previewUrl ? (
              <img src={previewUrl} alt="Payment proof" className="w-24 h-24 object-cover rounded-lg border" />
            ) : (
              <Upload className="w-8 h-8 text-muted-foreground" />
            )}
            <span className="text-xs text-muted-foreground">
              {paymentFile ? paymentFile.name : "Click to upload (max 5MB)"}
            </span>
          </label>
        </div>
      </div>

      {/* Terms */}
      <div className="flex items-start gap-2">
        <Checkbox
          id="terms"
          checked={termsAccepted}
          onCheckedChange={(checked) => setTermsAccepted(checked === true)}
          className="mt-0.5"
        />
        <label htmlFor="terms" className="text-xs text-muted-foreground cursor-pointer">
          I agree to the Terms & Conditions and confirm that I have made the payment of {amount} for the {selectedPackage} Package.
        </label>
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1 rounded-xl h-11">
          ← Back
        </Button>
        <Button type="button" onClick={onSubmit} disabled={!canSubmit || loading} className="flex-1 btn-gold rounded-xl h-11 text-sm font-semibold">
          {loading ? "Submitting..." : "Submit Registration"}
        </Button>
      </div>
    </div>
  );
};

export default SignupStep4Payment;
