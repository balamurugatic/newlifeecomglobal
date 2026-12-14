import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";

const authState = vi.hoisted(() => ({
  user: null as null | { id: string; app_metadata: { must_change_password?: boolean } },
  loading: false,
  signOut: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => authState,
}));

const renderAtDashboard = () => render(
  <MemoryRouter initialEntries={["/dashboard"]}>
    <Routes>
      <Route path="/dashboard" element={<UserDashboardLayout><div>Member dashboard content</div></UserDashboardLayout>} />
      <Route path="/change-password" element={<div>Choose a New Password</div>} />
    </Routes>
  </MemoryRouter>,
);

describe("temporary password first-login requirement", () => {
  it("redirects a temporary-password user away from every dashboard layout", () => {
    authState.user = { id: "member-1", app_metadata: { must_change_password: true } };
    renderAtDashboard();
    expect(screen.getByText("Choose a New Password")).toBeInTheDocument();
    expect(screen.queryByText("Member dashboard content")).not.toBeInTheDocument();
  });

  it("allows the dashboard after the required password change", () => {
    authState.user = { id: "member-1", app_metadata: { must_change_password: false } };
    renderAtDashboard();
    expect(screen.getByText("Member dashboard content")).toBeInTheDocument();
    expect(screen.queryByText("Choose a New Password")).not.toBeInTheDocument();
  });
});
