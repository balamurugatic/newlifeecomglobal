import logo from "@/assets/logo.png";
import { amountInWords } from "@/lib/amountInWords";
import { VoucherData, fmtMoney, fmtPv, fmtVoucherDate, summarizeVoucher, voucherLines } from "@/lib/weeklyVoucher";
import type { VoucherCompany } from "@/lib/weeklyVoucherPdf";

export default function WeeklyVoucherDocument({ voucher, company }: { voucher: VoucherData; company: VoucherCompany }) {
  const { netPayable } = summarizeVoucher(voucher.income);
  const details: [string, string][] = [
    ["Voucher Number", voucher.voucher_no],
    ["Voucher Date", fmtVoucherDate(voucher.voucher_date)],
    ["Member Name", voucher.member.name],
    ["Member ID", voucher.member.code],
    ["Week Number", String(voucher.week.number)],
    ["Year", String(voucher.week.year)],
    ["Week Period", `${fmtVoucherDate(voucher.week.start)} – ${fmtVoucherDate(voucher.week.end)}`],
    ["Member Address", voucher.member.address || "—"],
  ];
  return (
    <article className="voucher-doc" data-testid="weekly-voucher">
      <header className="voucher-head">
        <img src={logo} alt="NEWLIFE company logo" className="voucher-logo" />
        <div className="min-w-0">
          <p className="voucher-company">{company.name}</p>
          {company.address && <p className="voucher-sub">{company.address}</p>}
          <p className="voucher-sub">
            {company.gstin && <span>GSTIN: {company.gstin}</span>}
            {company.phone && <span> · Phone: +{company.phone}</span>}
          </p>
        </div>
      </header>
      <div className="voucher-body">
        <h2 className="voucher-title">Weekly Income Voucher</h2>

        <dl className="voucher-details">
          {details.map(([k, val]) => (<div key={k}><dt>{k}</dt><dd>{val}</dd></div>))}
        </dl>

        <section aria-label="PV Statement">
          <h3 className="voucher-section voucher-section-blue">PV Statement</h3>
          <table className="voucher-table voucher-table-blue">
            <thead><tr><th scope="col">Placement</th><th scope="col">Actual PV</th><th scope="col">Matched PV</th><th scope="col">Carry Forward PV</th></tr></thead>
            <tbody>
              {(["left", "right"] as const).map(side => (
                <tr key={side}>
                  <th scope="row">{side === "left" ? "Left" : "Right"}</th>
                  <td>{fmtPv(voucher.placement[side].actual)}</td>
                  <td>{fmtPv(voucher.placement[side].matched)}</td>
                  <td>{fmtPv(voucher.placement[side].cf)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-label="Weekly Income Summary">
          <h3 className="voucher-section voucher-section-green">Weekly Income Summary</h3>
          <table className="voucher-table voucher-table-green voucher-income">
            <thead><tr><th scope="col">Particulars</th><th scope="col">Amount (₹)</th></tr></thead>
            <tbody>
              {voucherLines(voucher).map(l => (
                <tr key={l.label} className={l.kind === "total" ? "voucher-total" : undefined}>
                  <th scope="row">{l.label}</th>
                  <td>{l.kind === "less" ? "− " : ""}{fmtMoney(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="voucher-net">
          <span>NET PAYABLE</span>
          <strong data-testid="voucher-net-payable">₹{fmtMoney(netPayable)}</strong>
        </div>
        <p className="voucher-words"><strong>Amount in words:</strong> {amountInWords(netPayable)}</p>
        <p className="voucher-foot">This is a computer-generated voucher and does not require a signature.</p>
      </div>
    </article>
  );
}
