import { lazy, Suspense } from "react";
import { useAuth } from "@/contexts/AuthContext";

const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));

const Fallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

/**
 * /admin gate — keeps the URL clean.
 * - Not signed in as admin → renders AdminLogin inline.
 * - Signed in as admin → renders AdminDashboard.
 */
const AdminGate = () => {
  const { user, isAdmin, loading, role } = useAuth();
  if (loading) return <Fallback />;
  const authed = role === "admin" && !!user && isAdmin;
  return (
    <Suspense fallback={<Fallback />}>
      {authed ? <AdminDashboard /> : <AdminLogin />}
    </Suspense>
  );
};

export default AdminGate;
