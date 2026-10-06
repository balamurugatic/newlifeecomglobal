import { getCaller } from "../_shared/caller.ts";
// Generate PDF receipt and store in payout-receipts bucket
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { PDFDocument, StandardFonts, rgb } from "https://esm.sh/pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  {
    const caller = await getCaller(req);
    if (!caller.internal && !caller.isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  }

  try {
    const { payout_request_id } = await req.json();
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: pr } = await supabase.from("payout_requests").select("*").eq("id", payout_request_id).single();
    if (!pr) throw new Error("Not found");
    const { data: profile } = await supabase.from("profiles").select("full_name, mobile").eq("user_id", pr.user_id).single();
    const { data: company } = await supabase.from("company_settings").select("*").limit(1).single();
    const { data: member } = await supabase.from("mlm_members").select("member_code").eq("user_id", pr.user_id).maybeSingle();

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595, 842]);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const green = rgb(0.05, 0.4, 0.2);
    const gold = rgb(0.85, 0.65, 0.13);
    const dark = rgb(0.1, 0.1, 0.1);
    const muted = rgb(0.4, 0.4, 0.4);

    // Header
    page.drawRectangle({ x: 0, y: 762, width: 595, height: 80, color: green });
    page.drawText(company?.company_name ?? "NEWLIFE GLOBAL E-COMMERCE PVT LTD", { x: 40, y: 805, size: 16, font: bold, color: rgb(1, 1, 1) });
    page.drawText("PAYOUT RECEIPT", { x: 40, y: 782, size: 11, font, color: gold });

    // Title
    page.drawText("Payment Receipt", { x: 40, y: 720, size: 20, font: bold, color: dark });
    page.drawText(`Receipt No: PR-${pr.id.slice(0, 8).toUpperCase()}`, { x: 40, y: 695, size: 10, font, color: muted });
    page.drawText(`Date: ${new Date(pr.paid_at ?? pr.created_at).toLocaleDateString("en-IN")}`, { x: 40, y: 680, size: 10, font, color: muted });

    // Amount box
    page.drawRectangle({ x: 40, y: 595, width: 515, height: 60, color: rgb(0.96, 0.98, 0.96), borderColor: green, borderWidth: 1 });
    page.drawText("AMOUNT PAID", { x: 60, y: 630, size: 10, font, color: muted });
    page.drawText(`Rs. ${Number(pr.amount).toLocaleString("en-IN")}`, { x: 60, y: 608, size: 24, font: bold, color: green });

    // Distributor info
    let y = 555;
    const row = (label: string, val: string) => {
      page.drawText(label, { x: 40, y, size: 10, font, color: muted });
      page.drawText(val || "-", { x: 200, y, size: 10, font: bold, color: dark });
      y -= 22;
    };
    page.drawText("Distributor Details", { x: 40, y, size: 12, font: bold, color: green }); y -= 22;
    row("Name", profile?.full_name ?? "-");
    row("Member ID", member?.member_code ?? "-");
    row("Mobile", profile?.mobile ?? "-");

    y -= 8;
    page.drawText("Payment Details", { x: 40, y, size: 12, font: bold, color: green }); y -= 22;
    row("Transaction ID", pr.transaction_id ?? "-");
    if (pr.upi_id) row("UPI ID", pr.upi_id);
    else { row("Bank", pr.bank_name ?? "-"); row("Account", "****" + (pr.account_number?.slice(-4) ?? "")); row("IFSC", pr.ifsc_code ?? "-"); }
    row("Mode", pr.upi_id ? "UPI" : "IMPS Bank Transfer");
    row("Status", "PAID");

    // Footer
    page.drawLine({ start: { x: 40, y: 80 }, end: { x: 555, y: 80 }, color: muted, thickness: 0.5 });
    page.drawText("Your Growth Is Our Mission", { x: 40, y: 60, size: 9, font, color: gold });
    page.drawText(company?.company_address ?? "", { x: 40, y: 45, size: 8, font, color: muted });
    page.drawText(`GSTIN: ${company?.gstin ?? "-"}`, { x: 40, y: 32, size: 8, font, color: muted });

    const bytes = await pdf.save();
    const path = `${pr.user_id}/payout-${pr.id}.pdf`;
    await supabase.storage.from("payout-receipts").upload(path, bytes, { contentType: "application/pdf", upsert: true });
    await supabase.from("payout_requests").update({ receipt_path: path }).eq("id", pr.id);

    return new Response(JSON.stringify({ success: true, path }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
