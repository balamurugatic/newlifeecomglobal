import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Package, Award, Crown } from "lucide-react";

interface Props {
  selectedPackage: string;
  setSelectedPackage: (v: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const packages = [
  {
    id: "2490",
    name: "Starter Package",
    price: "₹2,490",
    bv: "3,000 BV",
    icon: Package,
    color: "border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/20",
    selectedColor: "border-primary bg-primary/10 ring-2 ring-primary/30",
    features: ["Entry-level package", "Binary Matching Income", "Starter Rank"],
  },
  {
    id: "4990",
    name: "Silver Package",
    price: "₹4,990",
    bv: "5,000 BV",
    icon: Award,
    color: "border-blue-500/40 bg-blue-50 dark:bg-blue-950/20",
    selectedColor: "border-primary bg-primary/10 ring-2 ring-primary/30",
    features: ["5,000 Business Volume", "Binary Matching Income", "Silver Rank"],
  },
  {
    id: "9999",
    name: "Gold Package",
    price: "₹9,999",
    bv: "10,000 BV",
    icon: Crown,
    color: "border-yellow-500/40 bg-yellow-50 dark:bg-yellow-950/20",
    selectedColor: "border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20 ring-2 ring-yellow-500/40",
    features: ["10,000 Business Volume", "Binary Matching Income", "Gold Rank", "2x BV Advantage"],
  },
];

const SignupStep3Package = ({ selectedPackage, setSelectedPackage, onNext, onBack }: Props) => {
  return (
    <div className="space-y-4">
      <Label className="text-sm font-medium">Select Package *</Label>
      <div className="space-y-3">
        {packages.map((pkg) => {
          const Icon = pkg.icon;
          const isSelected = selectedPackage === pkg.id;
          return (
            <div
              key={pkg.id}
              onClick={() => setSelectedPackage(pkg.id)}
              className={`rounded-xl p-4 border-2 cursor-pointer transition-all ${
                isSelected ? pkg.selectedColor : pkg.color + " hover:border-primary/50"
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isSelected ? "bg-primary/20" : "bg-muted"}`}>
                  <Icon className={`w-5 h-5 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-foreground">{pkg.name}</h3>
                  <p className="text-xs text-muted-foreground">{pkg.bv}</p>
                </div>
                <span className="text-lg font-bold text-foreground">{pkg.price}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {pkg.features.map((f) => (
                  <span key={f} className="text-[10px] bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{f}</span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1 rounded-xl h-11">
          ← Back
        </Button>
        <Button type="button" onClick={onNext} disabled={!selectedPackage} className="flex-1 btn-gold rounded-xl h-11 text-sm font-semibold">
          Next → Payment
        </Button>
      </div>
    </div>
  );
};

export default SignupStep3Package;
