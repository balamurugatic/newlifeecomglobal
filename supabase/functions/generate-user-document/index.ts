import { getCaller } from "../_shared/caller.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";
import { companyLogoBase64 } from "../_shared/company-logo.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { user_id, document_type, package_id, package_name, amount } = await req.json();
    const caller = await getCaller(req);
    if (!caller.internal && !caller.isAdmin && (!caller.userId || caller.userId !== user_id)) {
      return json({ error: "Forbidden" }, 403);
    }
    if (!user_id || !document_type) {
      return json({ error: "user_id and document_type required" }, 400);
    }
    if (!["welcome_letter", "gst_invoice"].includes(document_type)) {
      return json({ error: "invalid document_type" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch context
    const [{ data: profile }, { data: member }, { data: settings }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user_id).maybeSingle(),
      supabase.from("mlm_members").select("*").eq("user_id", user_id).maybeSingle(),
      supabase.from("company_settings").select("*").limit(1).maybeSingle(),
    ]);

    if (!profile) return json({ error: "profile not found" }, 404);

    // Members acting for themselves: suspended or trashed accounts get no new
    // documents, and only published packages can be invoiced.
    const selfService = !caller.internal && !caller.isAdmin;
    if (selfService && (profile.suspended_at || profile.deleted_at)) {
      return json({ error: "This account is suspended" }, 403);
    }
    if (selfService && package_id) {
      const { data: activePk, error: pkErr } = await supabase
        .from("packages").select("id").eq("id", package_id).eq("active", true).maybeSingle();
      if (pkErr || !activePk) return json({ error: "Package not available" }, 403);
    }

    const company = settings || {
      company_name: "NEWLIFE GLOBAL E-COMMERCE PVT LTD",
      gstin: "33ALCN1841Q1Z1",
      company_address: "Tamil Nadu, India",
      whatsapp_number: "919087843077",
      welcome_template: "Welcome aboard!",
    };

    // Build PDF
    let sponsorCode = "";
    if (member?.sponsor_id) {
      const { data: sp } = await supabase.from("mlm_members").select("member_code").eq("id", member.sponsor_id).maybeSingle();
      sponsorCode = sp?.member_code || "";
    }
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 842]);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const charcoal = rgb(11 / 255, 31 / 255, 58 / 255); // navy
    const gold = rgb(255 / 255, 176 / 255, 32 / 255); // vibrant amber
    const rose = rgb(160 / 255, 214 / 255, 255 / 255); // sky
    const royal = rgb(20 / 255, 86 / 255, 217 / 255);
    const cyan = rgb(0, 168 / 255, 1);
    const magenta = rgb(219 / 255, 39 / 255, 119 / 255);
    const green = royal; // Preserve existing drawing calls; presentation only.
    const dark = charcoal;
    const gray = rgb(0.45, 0.45, 0.45);

    const drawText = (t: string, x: number, y: number, size = 11, f = font, c = dark) =>
      page.drawText(t, { x, y, size, font: f, color: c });

    // Branded letterhead shared by letters and invoices. No financial changes.
    const logoBytes = Uint8Array.from(atob(companyLogoBase64), c => c.charCodeAt(0));
    const logo = await pdfDoc.embedPng(logoBytes);
    page.drawRectangle({ x: 0, y: 766, width: 595, height: 76, color: charcoal });
    page.drawRectangle({ x: 30, y: 780, width: 58, height: 48, color: rgb(1, 1, 1) });
    const logoSize = logo.scaleToFit(52, 42);
    page.drawImage(logo, { x: 33 + (52 - logoSize.width) / 2, y: 783 + (42 - logoSize.height) / 2, ...logoSize });
    const companyName = company.company_name || "NEWLIFE GLOBAL E-COMMERCE PVT LTD";
    let nameSize = 13;
    while (bold.widthOfTextAtSize(companyName, nameSize) > 475 && nameSize > 8) nameSize -= 0.5;
    drawText(companyName, 104, 813, nameSize, bold, gold);
    drawText(`GSTIN: ${company.gstin || "Not configured"}`, 104, 794, 9, font, rgb(1, 1, 1));
    drawText(`Phone: +${company.whatsapp_number || ""}`, 350, 794, 9, font, rgb(1, 1, 1));
    const companyAddress = company.company_address || "";
    const addressLines = wrapText(companyAddress, 90);
    addressLines.slice(0, 2).forEach((line, i) => drawText(line, 104, 780 - i * 9, 7.5, font, rose));
    page.drawRectangle({ x: 0, y: 762, width: 200, height: 4, color: cyan });
    page.drawRectangle({ x: 200, y: 762, width: 200, height: 4, color: gold });
    page.drawRectangle({ x: 400, y: 762, width: 195, height: 4, color: magenta });

    let docNumber = "";
    let metadata: Record<string, any> = {};

    if (document_type === "welcome_letter") {
      docNumber = `WL-${Date.now().toString().slice(-8)}`;

      drawText("WELCOME LETTER", 30, 740, 22, bold, green);
      drawText(`Date: ${new Date().toLocaleDateString("en-IN")}`, 30, 718, 10, font, gray);
      drawText(`Doc #: ${docNumber}`, 450, 718, 10, font, gray);

      drawText(`Dear ${profile.full_name},`, 30, 680, 13, bold, dark);

      const msg = company.welcome_template ||
        "Welcome to NEWLIFE GLOBAL! Your journey begins today.";
      const lines = wrapText(msg, 75);
      let y = 650;
      for (const line of lines) {
        drawText(line, 30, y, 11, font, dark);
        y -= 18;
      }

      // Member details box
      y -= 20;
      page.drawRectangle({ x: 30, y: y - 126, width: 535, height: 126, borderColor: royal, borderWidth: 1.2, color: rgb(0.95, 0.97, 1) });
      page.drawRectangle({ x: 30, y: y - 126, width: 5, height: 126, color: gold });
      drawText("Your Account Details", 45, y - 20, 12, bold, green);
      drawText(`Name:`, 45, y - 42, 10, bold);
      drawText(profile.full_name, 130, y - 42, 10);
      drawText(`Member ID:`, 45, y - 60, 10, bold);
      drawText(member?.member_code || "Pending", 130, y - 60, 10);
      drawText(`Mobile:`, 45, y - 78, 10, bold);
      drawText(profile.mobile || "—", 130, y - 78, 10);
      drawText(`Package:`, 320, y - 60, 10, bold);
      drawText(member?.join_package || "Pending", 400, y - 60, 10);
      drawText(`Email:`, 320, y - 42, 10, bold);
      drawText((profile.email || "—").slice(0, 30), 400, y - 42, 10);
      drawText(`Sponsor ID:`, 320, y - 78, 10, bold);
      drawText(sponsorCode || "Not Assigned", 400, y - 78, 10);
      drawText(`Joined:`, 45, y - 96, 10, bold);
      drawText(member?.created_at ? new Date(member.created_at).toLocaleDateString("en-IN") : "—", 130, y - 96, 10);
      drawText(`Status:`, 320, y - 96, 10, bold);
      drawText(String(member?.status || "pending").toUpperCase(), 400, y - 96, 10, bold, member?.status === "active" ? royal : magenta);
      drawText(`Position:`, 45, y - 114, 10, bold);
      drawText(String(member?.position || "—").toUpperCase(), 130, y - 114, 10);

      // Slogan
      drawText('"Your Growth Is Our Mission"', 30, 200, 16, bold, gold);
      drawText("Together we build a brighter, healthier future.", 30, 178, 11, font, gray);

      drawText("With warm regards,", 30, 130, 11, font, dark);
      drawText("NEWLIFE GLOBAL Team", 30, 112, 12, bold, green);

      metadata = { member_code: member?.member_code, package: member?.join_package };
    } else {
      // GST Invoice — itemized from unified packages table when package_id given
      docNumber = `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
      let pkgLabel = package_name || member?.join_package || "Standard";
      let totalAmt = Number(amount || 0);
      let gstPercent = 18;
      let items: Array<{ name: string; hsn: string; qty: number; mrp: number; dp: number; gstP: number; lineTotal: number }> = [];

      if (package_id) {
        const [{ data: pk }, { data: pkItems }] = await Promise.all([
          supabase.from("packages").select("id,name,gst_percent,invoice_amount,total_dp").eq("id", package_id).maybeSingle(),
          supabase.from("package_items").select("product_name,hsn_code,quantity,unit_mrp,unit_dp,gst_percent,line_total,sort_order").eq("package_id", package_id).order("sort_order"),
        ]);
        if (pk) {
          pkgLabel = pk.name;
          gstPercent = Number(pk.gst_percent) || 18;
          totalAmt = Number(pk.invoice_amount || pk.total_dp) || totalAmt;
        }
        items = ((pkItems as any[]) || []).map((r) => ({
          name: r.product_name, hsn: r.hsn_code || "9971",
          qty: Number(r.quantity) || 1, mrp: Number(r.unit_mrp) || 0,
          dp: Number(r.unit_dp) || 0, gstP: Number(r.gst_percent) || gstPercent,
          lineTotal: Number(r.line_total) || 0,
        }));
      }

      if (items.length === 0) {
        // Fallback: single-line legacy invoice
        if (!totalAmt) totalAmt = pkgLabel === "Gold" || pkgLabel === "9999" ? 9999 : 4999;
        items = [{ name: `${pkgLabel} Package - Joining Kit`, hsn: "9971", qty: 1, mrp: totalAmt, dp: totalAmt, gstP: gstPercent, lineTotal: totalAmt }];
      }

      // GST is charged ONLY on product prices (line_total is GST-inclusive per item).
      // Any difference between package invoice_amount and product total is treated as
      // a non-taxable admin / package charge.
      const productsTotal = +items.reduce((s, i) => s + (i.lineTotal || 0), 0).toFixed(2);
      let taxable = 0;
      let gst = 0;
      for (const it of items) {
        const rate = it.gstP || gstPercent;
        const itemTaxable = +(it.lineTotal / (1 + rate / 100)).toFixed(2);
        taxable += itemTaxable;
        gst += +(it.lineTotal - itemTaxable).toFixed(2);
      }
      taxable = +taxable.toFixed(2);
      gst = +gst.toFixed(2);
      const cgst = +(gst / 2).toFixed(2);
      const sgst = +(gst / 2).toFixed(2);
      const packageTotal = totalAmt && totalAmt > 0 ? +Number(totalAmt).toFixed(2) : productsTotal;
      const adminCharge = +(packageTotal - productsTotal).toFixed(2);
      const grandTotal = packageTotal;

      drawText("TAX INVOICE", 30, 740, 22, bold, green);
      drawText(`Invoice #: ${docNumber}`, 30, 718, 10, font, gray);
      drawText(`Date: ${new Date().toLocaleDateString("en-IN")}`, 400, 718, 10, font, gray);

      // Bill to / From
      page.drawRectangle({ x: 30, y: 604, width: 260, height: 96, borderColor: gray, borderWidth: 0.5 });
      drawText("BILL TO", 40, 685, 9, bold, gray);
      drawText(profile.full_name, 40, 668, 11, bold);
      drawText(`Member ID: ${member?.member_code || "—"}   Sponsor: ${sponsorCode || "—"}`, 40, 652, 9, bold, royal);
      drawText(`Mobile: ${profile.mobile || "—"}`, 40, 638, 9);
      const custAddrLines = wrapText(profile.address || "Address not provided", 42);
      let cy = 624;
      for (const l of custAddrLines.slice(0, 2)) { drawText(l, 40, cy, 8, font, gray); cy -= 10; }

      page.drawRectangle({ x: 305, y: 604, width: 260, height: 96, borderColor: gray, borderWidth: 0.5 });
      drawText("FROM", 315, 685, 9, bold, gray);
      wrapText(companyName, 40).slice(0, 2).forEach((line, i) => drawText(line, 315, 670 - i * 11, 8, bold));
      drawText(`GSTIN: ${company.gstin}`, 315, 652, 9);
      const addrLines = wrapText(company.company_address || "", 42);
      let fy = 638;
      for (const l of addrLines.slice(0, 3)) { drawText(l, 315, fy, 8, font, gray); fy -= 10; }

      drawText(`Package: ${pkgLabel}`, 30, 590, 10, bold, green);
      drawText("GST applied on product prices only.", 30, 576, 8, font, gray);

      // Item table header
      const headerY = 564;
      page.drawRectangle({ x: 30, y: headerY - 20, width: 535, height: 24, color: green });
      const cols = [
        { x: 34,  label: "Item" },
        { x: 235, label: "HSN" },
        { x: 275, label: "Qty" },
        { x: 305, label: "MRP" },
        { x: 345, label: "Taxable" },
        { x: 388, label: "Taxable" },
        { x: 438, label: "GST%" },
        { x: 470, label: "GST" },
        { x: 515, label: "Amount" },
      ];
      cols.forEach(c => drawText(c.label, c.x, headerY - 12, 9, bold, rgb(1, 1, 1)));

      let ry = headerY - 40;
      for (const it of items) {
        const rate = it.gstP || gstPercent;
        const itemTaxable = +(it.lineTotal / (1 + rate / 100)).toFixed(2);
        const itemGst = +(it.lineTotal - itemTaxable).toFixed(2);
        const nm = it.name.length > 32 ? it.name.slice(0, 30) + "…" : it.name;
        drawText(nm, 34, ry, 8);
        drawText(it.hsn, 235, ry, 8);
        drawText(String(it.qty), 275, ry, 8);
        drawText(it.mrp.toFixed(0), 305, ry, 8);
        drawText((it.qty > 0 ? itemTaxable / it.qty : 0).toFixed(2), 345, ry, 8);
        drawText(itemTaxable.toFixed(2), 388, ry, 8);
        drawText(rate.toFixed(0), 438, ry, 8);
        drawText(itemGst.toFixed(2), 470, ry, 8);
        drawText(it.lineTotal.toFixed(2), 515, ry, 8);
        ry -= 14;
        if (ry < 220) break;
      }

      // Totals — GST scoped to products only
      let ty = Math.max(ry - 20, 190);
      const drawRow = (label: string, val: string, bold_ = false) => {
        drawText(label, 340, ty, 10, bold_ ? bold : font);
        drawText(val, 490, ty, 10, bold_ ? bold : font);
        ty -= 16;
      };
      drawRow("Taxable Value:", `Rs.${taxable.toFixed(2)}`);
      drawRow("CGST:", `Rs.${cgst.toFixed(2)}`);
      drawRow("SGST:", `Rs.${sgst.toFixed(2)}`);
      drawRow("Products Total (incl GST):", `Rs.${productsTotal.toFixed(2)}`);
      if (adminCharge > 0.5) {
        drawRow("Package / Admin Charge (No GST):", `Rs.${adminCharge.toFixed(2)}`);
      }
      page.drawLine({ start: { x: 340, y: ty + 8 }, end: { x: 565, y: ty + 8 }, color: dark, thickness: 1 });
      drawRow("GRAND TOTAL:", `Rs.${grandTotal.toFixed(2)}`, true);

      // Authorized signature block
      page.drawLine({ start: { x: 400, y: 130 }, end: { x: 560, y: 130 }, color: dark, thickness: 0.8 });
      drawText("Authorized Signatory", 420, 116, 10, bold, dark);
      drawText(`for ${company.company_name}`, 400, 102, 8, font, gray);

      drawText("Thank you for your business!", 30, 100, 11, bold, green);
      drawText("This is a computer-generated invoice, valid for GST filing.", 30, 82, 8, font, gray);

      metadata = {
        amount: grandTotal, package: pkgLabel, package_id: package_id || null,
        products_total: productsTotal, taxable, gst, admin_charge: adminCharge,
        items: items.length,
      };
    }

    // Footer
    page.drawRectangle({ x: 0, y: 0, width: 595, height: 30, color: charcoal });
    page.drawRectangle({ x: 0, y: 30, width: 595, height: 3, color: gold });
    drawText(`${company.company_name} • GSTIN: ${company.gstin}`, 30, 11, 8, font, rgb(1, 1, 1));

    const pdfBytes = await pdfDoc.save();
    const filePath = `${user_id}/${document_type}-${docNumber}.pdf`;

    const { error: upErr } = await supabase.storage
      .from("user-documents")
      .upload(filePath, pdfBytes, { contentType: "application/pdf", upsert: true });
    if (upErr) throw upErr;

    const { data: signed } = await supabase.storage
      .from("user-documents")
      .createSignedUrl(filePath, 60 * 60 * 24 * 365);

    const { data: doc, error: dbErr } = await supabase
      .from("user_documents")
      .insert({
        user_id,
        document_type,
        document_number: docNumber,
        file_path: filePath,
        file_url: signed?.signedUrl,
        metadata,
      })
      .select()
      .single();
    if (dbErr) throw dbErr;

    return json({ success: true, document: doc });
  } catch (e: any) {
    console.error("generate-user-document error:", e);
    return json({ error: e.message || String(e) }, 500);
  }
});

function json(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars) {
      lines.push(line.trim());
      line = w;
    } else {
      line = (line + " " + w).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}
