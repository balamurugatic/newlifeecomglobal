import { lazy, Suspense } from "react";
import { useAuth } from "@/contexts/AuthContext";

const ServiceCenterLogin = lazy(() => import("@/pages/ServiceCenterLogin"));
const ServiceCenterDashboard = lazy(() => import("@/pages/ServiceCenterDashboard"));

const Fallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

/**
 * /service gate — keeps the URL clean.
 * - Not signed in as service center → renders ServiceCenterLogin inline.
 * - Signed in → renders ServiceCenterDashboard.
 */
const ServiceGate = () => {
  const { user, loading, role } = useAuth();
  if (loading) return <Fallback />;
  const authed = role === "center" && !!user;
  return (
    <Suspense fallback={<Fallback />}>
      {authed ? <ServiceCenterDashboard /> : <ServiceCenterLogin />}
    </Suspense>
  );
};

export default ServiceGate;
