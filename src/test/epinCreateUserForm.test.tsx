import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EpinCreateUserForm from "@/components/EpinCreateUserForm";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  invoke: vi.fn(),
  lookupSponsor: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke },
  },
}));
const authUser = { id: "caller-1" };
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: authUser }),
}));
vi.mock("@/lib/registrationSponsor", () => ({
  lookupRegistrationSponsor: mocks.lookupSponsor,
}));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

const basicPackage = {
  id: "3b63e613-a3c3-413c-8e03-0744cca4089b",
  name: "BASIC",
  category: "other",
  image_url: null,
  description: null,
  total_pv: 0,
  total_mrp: 100,
  total_dp: 100,
  invoice_amount: 0,
  active: true,
};
const basicEpin = {
  id: "epin-basic",
  pin_code: "NLPIN-ZERO",
  package_type: "BASIC",
  package_amount: 100,
  status: "transferred",
  locked: false,
  package_id: basicPackage.id,
  package_pv: 0,
};

const renderForm = (source: "service-center" | "user") => render(
  <MemoryRouter>
    <EpinCreateUserForm source={source} />
  </MemoryRouter>,
);

describe("E-PIN registration package assignment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.lookupSponsor.mockResolvedValue({
      id: "sponsor-1",
      name: "Test Sponsor",
      memberCode: "NL123456",
      positions: { left: true, right: true },
    });
    mocks.rpc.mockResolvedValue({ data: { conflicts: [], mobile_count: 0 }, error: null });
    mocks.invoke.mockResolvedValue({
      data: {
        success: true,
        member_code: "NL999999",
        password: "generated-password",
        wa_link: "https://wa.me/919876543210",
      },
      error: null,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "service_centers") {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: { id: "center-1" }, error: null }) }),
          }),
        };
      }
      if (table === "epins") {
        const chain: any = {};
        chain.select = vi.fn(() => chain);
        chain.eq = vi.fn(() => chain);
        chain.neq = vi.fn(() => chain);
        chain.order = vi.fn(async () => ({ data: [basicEpin], error: null }));
        return chain;
      }
      if (table === "packages") {
        const chain: any = {};
        chain.select = vi.fn(() => chain);
        chain.eq = vi.fn(() => chain);
        chain.order = vi.fn(() => chain);
        chain.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve({ data: [basicPackage], error: null }).then(resolve, reject);
        return chain;
      }
      throw new Error(`Unexpected table: ${table}`);
    });
  });

  it("removes the Service Entry selector and submits the E-PIN-matched zero-PV package", async () => {
    renderForm("service-center");

    const pinButton = await screen.findByRole("button", { name: /NLPIN-ZERO/ });
    expect(screen.queryByRole("heading", { name: "Select Package" })).not.toBeInTheDocument();
    fireEvent.click(pinButton);

    await screen.findByText("Package PV matches E-PIN PV");
    expect(screen.queryByText("Choose the matching PV package")).not.toBeInTheDocument();
    expect(screen.queryByText("No active package matches this E-PIN PV")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sponsor ID *"), { target: { value: "NL123456" } });
    await screen.findByText("Test Sponsor");

    const fullNameInput = screen.getByText("Full Name *").nextElementSibling;
    const emailInput = document.querySelector('input[type="email"]');
    if (!(fullNameInput instanceof HTMLInputElement) || !(emailInput instanceof HTMLInputElement)) {
      throw new Error("Registration inputs were not rendered");
    }
    fireEvent.change(fullNameInput, { target: { value: "New Member" } });
    fireEvent.change(screen.getByPlaceholderText("9876543210"), { target: { value: "9876543210" } });
    fireEvent.change(emailInput, { target: { value: "member@example.com" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create Member ID" }));

    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    expect(mocks.invoke).toHaveBeenCalledWith("epin-create-user", {
      body: expect.objectContaining({
        pin_code: "NLPIN-ZERO",
        package_id: basicPackage.id,
        sponsor_id_input: "NL123456",
      }),
    });
    await screen.findByText("User created successfully");
    expect(screen.getByRole("link", { name: "Send Welcome via WhatsApp" })).toBeInTheDocument();
    const credentialLink = screen.getByRole("link", { name: "Send Credentials via WhatsApp" });
    const message = decodeURIComponent(credentialLink.getAttribute("href")?.split("?text=")[1] || "");
    expect(message).toContain("NL999999");
    expect(message).toContain("generated-password");
    expect(message).not.toContain("NL123456");
  });

  it("keeps the separate member-portal package selector", async () => {
    renderForm("user");
    expect(await screen.findByRole("heading", { name: "Select Package" })).toBeInTheDocument();
  });

  it.each(["user", "service-center"] as const)("uses the edited sponsor for a new %s registration", async (source) => {
    mocks.lookupSponsor.mockImplementation(async (token: string) => ({
      id: token === "NL654321" ? "sponsor-2" : "sponsor-1",
      name: token === "NL654321" ? "Chosen Sponsor" : "Test Sponsor",
      memberCode: token,
      positions: { left: true, right: true },
    }));
    renderForm(source);
    fireEvent.click(await screen.findByRole("button", { name: /NLPIN-ZERO/ }));
    const sponsorInput = screen.getByLabelText("Sponsor ID *");
    fireEvent.change(sponsorInput, { target: { value: "NL123456" } });
    await screen.findByText("Test Sponsor");
    fireEvent.change(sponsorInput, { target: { value: "nl654321" } });
    expect(screen.queryByText("Test Sponsor")).not.toBeInTheDocument();
    await screen.findByText("Chosen Sponsor");
    fireEvent.change(screen.getByText("Full Name *").nextElementSibling!, { target: { value: "New Member" } });
    fireEvent.change(screen.getByPlaceholderText("9876543210"), { target: { value: "9876543210" } });
    fireEvent.change(document.querySelector('input[type="email"]')!, { target: { value: "member@example.com" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create Member ID" }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("epin-create-user", {
      body: expect.objectContaining({ sponsor_id_input: "NL654321", pin_code: "NLPIN-ZERO" }),
    }));
  });

  it("clears verified sponsor details when the edited sponsor is invalid", async () => {
    renderForm("user");
    const sponsorInput = screen.getByLabelText("Sponsor ID *");
    fireEvent.change(sponsorInput, { target: { value: "NL123456" } });
    await screen.findByText("Test Sponsor");
    mocks.lookupSponsor.mockResolvedValue(null);
    fireEvent.change(sponsorInput, { target: { value: "NL000000" } });
    expect(screen.queryByText("Test Sponsor")).not.toBeInTheDocument();
    await screen.findByText("Sponsor not found or inactive.");
    fireEvent.click(screen.getByRole("button", { name: "Create Member ID" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});
