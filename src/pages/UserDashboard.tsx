import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { ShoppingBag, Users, Wallet, HeadphonesIcon, User, Package } from "lucide-react";

const UserDashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*").eq("user_id", user.id).single().then(({ data }) => {
      setProfile(data);
    });
  }, [user]);

  const quickLinks = [
    { label: "My Profile", desc: "View and edit your profile", icon: User, href: "/dashboard/profile", color: "text-primary" },
    { label: "Shop Products", desc: "Browse and buy products", icon: Package, href: "/dashboard/shop", color: "text-accent" },
    { label: "My Orders", desc: "Track your orders", icon: ShoppingBag, href: "/dashboard/orders", color: "text-primary" },
    { label: "Referral & Team", desc: "View your referrals & team", icon: Users, href: "/dashboard/referrals", color: "text-accent" },
    { label: "Earnings & Wallet", desc: "Check your income", icon: Wallet, href: "/dashboard/wallet", color: "text-primary" },
    { label: "Support", desc: "Raise a support ticket", icon: HeadphonesIcon, href: "/dashboard/support", color: "text-accent" },
  ];

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Welcome */}
        <div className="bg-gradient-to-r from-primary to-primary/80 rounded-2xl p-6 md:p-8 text-primary-foreground">
          <h1 className="font-display text-2xl md:text-3xl font-bold mb-1">
            Welcome back, {profile?.full_name || "User"}! 👋
          </h1>
          <p className="text-primary-foreground/70 text-sm">
            Manage your account, shop products, and track your earnings.
          </p>
        </div>

        {/* Quick Links */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickLinks.map((item) => (
            <Link key={item.label} to={item.href}>
              <Card className="bg-card hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer h-full">
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <item.icon className={`w-5 h-5 ${item.color}`} />
                  </div>
                  <div>
                    <p className="font-display font-bold text-foreground text-sm">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </UserDashboardLayout>
  );
};

export default UserDashboard;
