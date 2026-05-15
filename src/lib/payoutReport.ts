import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/integrations/supabase/client";

const inr = (n: any) => "Rs. " + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const dt = (s: any) => (s ? new Date(s).toLocaleString("en-IN") : "—");

export async function generatePayoutPdfForUser(userId: string) {
  // Fetch everything in parallel
  const [
    { data: profile },
    { data: member },
    { data: kyc },
    { data: bank },
    { data: wallet },
    { data: payouts },
    { data: incomes },
    { data: company },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("mlm_members").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("user_kyc").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("user_bank_details").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("wallets").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("payout_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("mlm_income").select("type, amount").eq("user_id", userId),
    supabase.from("company_settings").select("*").limit(1).maybeSingle(),
  ]);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  let y = 40;

  // Header
  doc.setFillColor(15, 76, 50);
  doc.rect(0, 0, W, 70, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(company?.company_name || "NEWLIFE GLOBAL E-COMMERCE PVT LTD", 40, 30);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Payout & Member Statement", 40, 48);
  doc.text(`Generated: ${new Date().toLocaleString("en-IN")}`, 40, 62);
  doc.setTextColor(0, 0, 0);
  y = 90;

  // Profile / KYC header
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Member Profile", 40, y); y += 6;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [15, 76, 50] },
    head: [["Field", "Value"]],
    body: [
      ["Member Code", member?.member_code || "—"],
      ["Full Name", profile?.full_name || "—"],
      ["Mobile", profile?.mobile || "—"],
      ["Date of Birth", profile?.date_of_birth || "—"],
      ["Address", profile?.address || "—"],
      ["Package", member?.join_package || "—"],
      ["Rank", member?.rank || "—"],
      ["Status", member?.status || "—"],
      ["KYC Status", kyc?.status || "not submitted"],
      ["PAN", kyc?.pan_number || "—"],
      ["Aadhaar", kyc?.aadhaar_number ? "XXXX-XXXX-" + String(kyc.aadhaar_number).slice(-4) : "—"],
      ["Joined", dt(member?.created_at || profile?.created_at)],
    ],
  });
  y = (doc as any).lastAutoTable.finalY + 18;

  // Bank details
  doc.setFont("helvetica", "bold");
  doc.text("Bank Details", 40, y); y += 6;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [15, 76, 50] },
    head: [["Field", "Value"]],
    body: [
      ["Account Holder", bank?.account_holder_name || "—"],
      ["Bank Name", bank?.bank_name || "—"],
      ["Account Number", bank?.account_number || "—"],
      ["IFSC Code", bank?.ifsc_code || "—"],
      ["UPI ID", bank?.upi_id || "—"],
      ["Bank Status", bank?.status || "not submitted"],
    ],
  });
  y = (doc as any).lastAutoTable.finalY + 18;

  // Income summary
  const totals: Record<string, number> = {};
  (incomes || []).forEach((r: any) => {
    totals[r.type] = (totals[r.type] || 0) + Number(r.amount || 0);
  });
  const grand = Object.values(totals).reduce((a, b) => a + b, 0);

  doc.setFont("helvetica", "bold");
  doc.text("Income Summary by Type", 40, y); y += 6;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [15, 76, 50] },
    head: [["Income Type", "Total Earned"]],
    body: [
      ...Object.entries(totals).map(([k, v]) => [k.replace(/_/g, " "), inr(v)]),
      ["TOTAL EARNED", inr(grand)],
      ["Wallet Balance", inr(wallet?.balance)],
      ["Total Withdrawn", inr(wallet?.total_withdrawn)],
    ],
  });
  y = (doc as any).lastAutoTable.finalY + 18;

  // Payout requests
  doc.setFont("helvetica", "bold");
  doc.text("Payout Requests History", 40, y); y += 6;
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [15, 76, 50] },
    head: [["Week", "Amount", "Status", "Txn ID", "Paid On", "Requested"]],
    body: (payouts || []).map((p: any) => [
      p.week_tag || "—",
      inr(p.amount),
      p.status,
      p.transaction_id || "—",
      dt(p.paid_at),
      dt(p.created_at),
    ]),
  });

  // Footer page numbers
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`Page ${i} of ${pages}`, W - 80, doc.internal.pageSize.getHeight() - 20);
  }

  const safeName = (profile?.full_name || "user").replace(/[^a-z0-9]+/gi, "_");
  doc.save(`payout_${member?.member_code || safeName}.pdf`);
}
