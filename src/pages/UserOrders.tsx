import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { ShoppingBag } from "lucide-react";

const UserOrders = () => {
  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">My Orders</h1>

        <Card>
          <CardContent className="p-8 text-center">
            <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">No orders yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Your order history will appear here once you make a purchase.</p>
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserOrders;
