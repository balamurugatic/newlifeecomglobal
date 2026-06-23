import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { useLocation } from "react-router-dom";
import {
  supabaseUser,
  supabaseAdmin,
  supabaseCenter,
  resolveRoleFromPath,
  getClientForRole,
  AppRole,
} from "@/integrations/supabase/client";

type RoleSession = { user: User | null; session: Session | null };

type AuthContextType = {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  loading: boolean;
  role: AppRole;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
};

const empty: RoleSession = { user: null, session: null };

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

/**
 * AuthProvider keeps all three role sessions alive simultaneously and exposes
 * the one that matches the current route. Signing in / out only touches the
 * client for the current role, so the other two roles stay logged in.
 *
 * Must be mounted INSIDE <BrowserRouter> so we can read the current pathname.
 */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  const role: AppRole = useMemo(
    () => resolveRoleFromPath(location.pathname),
    [location.pathname]
  );

  const [userS, setUserS] = useState<RoleSession>(empty);
  const [adminS, setAdminS] = useState<RoleSession>(empty);
  const [centerS, setCenterS] = useState<RoleSession>(empty);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingMap, setLoadingMap] = useState({ user: true, admin: true, center: true });

  // Subscribe to each client's auth state. Order: register listener first,
  // then read the existing session.
  useEffect(() => {
    const clients: { role: AppRole; setter: (s: RoleSession) => void }[] = [
      { role: "user", setter: setUserS },
      { role: "admin", setter: setAdminS },
      { role: "center", setter: setCenterS },
    ];

    const subs = clients.map(({ role: r, setter }) => {
      const client = getClientForRole(r);
      const { data } = client.auth.onAuthStateChange((_evt, session) => {
        setter({ session, user: session?.user ?? null });
        setLoadingMap((m) => ({ ...m, [r]: false }));
      });
      client.auth.getSession().then(({ data: { session } }) => {
        setter({ session, user: session?.user ?? null });
        setLoadingMap((m) => ({ ...m, [r]: false }));
      });
      return data.subscription;
    });

    return () => subs.forEach((s) => s.unsubscribe());
  }, []);

  // Check admin role against the admin session only.
  useEffect(() => {
    const u = adminS.user;
    if (!u) {
      setIsAdmin(false);
      return;
    }
    supabaseAdmin
      .rpc("has_role", { _user_id: u.id, _role: "admin" })
      .then(({ data }) => setIsAdmin(!!data));
  }, [adminS.user?.id]);

  const current: RoleSession =
    role === "admin" ? adminS : role === "center" ? centerS : userS;

  const signIn = async (email: string, password: string) => {
    const client = getClientForRole(role);
    const { error } = await client.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signOut = async () => {
    const client = getClientForRole(role);
    await client.auth.signOut();
    if (role === "admin") {
      setIsAdmin(false);
      try { sessionStorage.removeItem("admin_2fa_passed_at"); } catch {}
    }
  };

  const value: AuthContextType = {
    user: current.user,
    session: current.session,
    isAdmin: role === "admin" ? isAdmin : false,
    loading: loadingMap[role],
    role,
    signIn,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
