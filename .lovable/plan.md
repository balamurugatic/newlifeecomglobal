# Multi-Role Independent Login Sessions

## Problem

Today the whole app uses one Supabase client (`src/integrations/supabase/client.ts`) with one localStorage key. Supabase Auth allows only **one active session per client**, so signing in as Admin in tab A wipes the User/Service Center session in tab B — they share the same token in `localStorage`.

To let Admin + User + Service Center stay signed in **at the same time in the same browser**, each role needs its own Supabase client instance with its own storage key.

## Solution Overview

Introduce **three Supabase clients**, one per role, each persisting to a different storage key:

| Role            | Client export      | Storage key                      |
| --------------- | ------------------ | -------------------------------- |
| User / Member   | `supabaseUser`     | `user_auth_token`                |
| Admin           | `supabaseAdmin`    | `admin_auth_token`               |
| Service Center  | `supabaseCenter`   | `service_center_auth_token`      |

The existing `supabase` export keeps pointing at the User client so public pages, shop, CRM, training, etc. keep working unchanged. Admin pages and Service Center pages switch to their own clients.

Each role gets its own React context + provider that wraps only the routes for that role. Logging out of one calls `signOut()` on that role's client only — the other two stay intact.

## Technical Changes

### 1. `src/integrations/supabase/client.ts` (extended, not rewritten)

Add two extra typed clients alongside the existing one. The auto-generated `supabase` export stays as-is (User session) so we do not break the contract Lovable expects:

```ts
const make = (storageKey: string) =>
  createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { storage: localStorage, storageKey, persistSession: true, autoRefreshToken: true },
  });

export const supabase        = make("user_auth_token");        // default / member
export const supabaseUser    = supabase;
export const supabaseAdmin   = make("admin_auth_token");
export const supabaseCenter  = make("service_center_auth_token");
```

(Note: the file header says auto-generated, but we only extend it; the existing `supabase` export stays as the default User client. If regeneration ever overwrites it we re-apply the patch.)

### 2. Three Auth contexts

- `src/contexts/AuthContext.tsx` — already exists, keep it pointing at `supabaseUser`. Used by member pages, shop, training, CRM, billing.
- `src/contexts/AdminAuthContext.tsx` — new. Mirrors `AuthContext` but bound to `supabaseAdmin`, exposes `useAdminAuth()`, including `isAdmin` via `has_role` RPC on the admin client.
- `src/contexts/ServiceCenterAuthContext.tsx` — new. Bound to `supabaseCenter`, exposes `useCenterAuth()`.

Each context calls `onAuthStateChange` + `getSession` on its own client only, so a sign-in/sign-out on one client never fires listeners on another.

### 3. Route wrapping in `src/App.tsx`

Wrap subtrees with their own provider:

```tsx
<AuthProvider>                              {/* user, default */}
  <Routes>
    {/* public + member routes */}

    <Route path="/admin/*" element={
      <AdminAuthProvider><AdminRoutes /></AdminAuthProvider>
    }/>

    <Route path="/service-center/*" element={
      <ServiceCenterAuthProvider><CenterRoutes /></ServiceCenterAuthProvider>
    }/>
  </Routes>
</AuthProvider>
```

`AdminAuthProvider` and `ServiceCenterAuthProvider` are nested **inside** the existing `AuthProvider`, so member context still works on shared components (TopBar, etc.) — but admin/center pages read from their own context via `useAdminAuth` / `useCenterAuth`.

### 4. Components that need to switch clients

- `src/pages/AdminLogin.tsx`, `Admin2FAChallenge.tsx`, `AdminLayout.tsx`, all `src/pages/Admin*.tsx` calls that use `supabase.auth.*` or read the current admin user → switch to `supabaseAdmin` / `useAdminAuth`.
- `src/pages/ServiceCenterLogin.tsx`, `ServiceCenterLayout.tsx`, all `ServiceCenter*.tsx` → switch to `supabaseCenter` / `useCenterAuth`.
- Admin Edge Function invocations (`supabase.functions.invoke(...)`) must use `supabaseAdmin` so the JWT sent to the function is the admin's token; same for center → `supabaseCenter`.
- Database queries for admin tooling (RLS-checked) use `supabaseAdmin` so RLS sees the admin's `auth.uid()`.

Member-facing files (Navbar, Dashboard, UserWallet, Shop, Cart, CRM, Billing, Training, etc.) keep using the existing `supabase` import — no change.

### 5. Auth guards

- `AdminLayout.tsx` — reads `useAdminAuth()`. Redirects to `/admin/login` when no admin session, runs `has_role('admin')` on `supabaseAdmin`, redirects to `/admin/2fa` if 2FA pending.
- `ServiceCenterLayout.tsx` — reads `useCenterAuth()`. Redirects to `/service-center/login` and verifies `service_centers` row on `supabaseCenter`.
- Member routes (e.g. `UserDashboardLayout`) keep using `useAuth()` (member client).

Because each guard reads its own context, signing out elsewhere can never bounce a different role.

### 6. Logout isolation

- Member `signOut` → `supabaseUser.auth.signOut()` only.
- Admin `signOut` → `supabaseAdmin.auth.signOut()` only + clears `admin_2fa_passed_at`.
- Center `signOut` → `supabaseCenter.auth.signOut()` only.

No cross-client calls.

### 7. Edge function compatibility

No backend change. Each edge function still validates the bearer JWT from the Authorization header. Because each role's client sends its own token, the same admin/center functions keep working — they just receive whichever role's JWT was issued by the matching client.

## Files Touched

**Edit:**
- `src/integrations/supabase/client.ts` (add 2 clients + named exports; keep default `supabase` export)
- `src/contexts/AuthContext.tsx` (explicitly bind to `supabaseUser` for clarity, otherwise unchanged)
- `src/App.tsx` (wrap admin & service-center route subtrees)
- `src/pages/AdminLogin.tsx`, `Admin2FAChallenge.tsx`, `src/components/admin/AdminLayout.tsx` (use admin client/context)
- `src/pages/ServiceCenterLogin.tsx`, `src/components/ServiceCenterLayout.tsx` (use center client/context)

**Create:**
- `src/contexts/AdminAuthContext.tsx`
- `src/contexts/ServiceCenterAuthContext.tsx`

**Not touched:** every member-facing page, every Admin\*.tsx data page that already uses the generic `supabase` import will continue to work, BUT calls that depend on the *current admin user identity* (RLS-restricted writes done from the admin UI) need to use `supabaseAdmin`. We'll sweep `src/pages/Admin*.tsx` and `src/pages/ServiceCenter*.tsx` in one pass and switch the auth-sensitive imports — read-only queries that work under existing RLS for any authenticated user can stay on `supabase`.

## Verification

1. Open Admin Login in tab A, sign in → `localStorage.admin_auth_token` present.
2. Open User Login in tab B, sign in → `localStorage.user_auth_token` present. Refresh tab A: still admin.
3. Open Service Center Login in tab C, sign in → `localStorage.service_center_auth_token` present. Refresh tabs A and B: both still signed in.
4. Logout from any one tab → only that tab's role token is cleared; the other two roles stay signed in across refreshes.
5. All four combinations (Admin+User, Admin+Center, User+Center, all three) verified via tabs.

## Trade-offs

- Three Supabase clients triple the realtime/auth overhead in a single tab — negligible for this app.
- A user who is *both* an admin and a member must sign in twice (once on each portal). That's the only way to have truly independent sessions in one browser.
- The auto-generated header comment on `client.ts` says "do not edit"; we extend it because there's no other way to get a second storage key. If regeneration overwrites it, re-apply the patch (documented inline).
