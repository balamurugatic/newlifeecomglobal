import logo from "@/assets/logo.png";
import { amountInWords } from "@/lib/amountInWords";
import { PvStatement, VoucherData, fmtMoney, fmtPv, fmtVoucherDate, summarizeVoucher, voucherLines } from "@/lib/weeklyVoucher";
import type { VoucherCompany } from "@/lib/weeklyVoucherPdf";

function PvTable({ title, statement, tone }: { title: string; statement: PvStatement; tone: "blue" | "green" }) {
  return (
    <section aria-label={title}>
      <h3 className={`voucher-section voucher-section-${tone}`}>{title}</h3>
      <table className={`voucher-table voucher-table-${tone}`}>
        <thead><tr><th scope="col">Placement</th><th scope="col">B/F PV</th><th scope="col">Current PV</th><th scope="col">C/F PV</th></tr></thead>
        <tbody>
          {(["left", "right"] as const).map(side => (
            <tr key={side}>
              <th scope="row">{side.toUpperCase()}</th>
              <td>{fmtPv(statement[side].bf)}</td><td>{fmtPv(statement[side].current)}</td><td>{fmtPv(statement[side].cf)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function WeeklyVoucherDocument({ voucher, company }: { voucher: VoucherData; company: VoucherCompany }) {
  const { netPayable } = summarizeVoucher(voucher.income);
  const details: [string, string][] = [
    ["Voucher No.", voucher.voucher_no],
    ["Voucher Date", fmtVoucherDate(voucher.voucher_date)],
    ["Member ID", voucher.member.code],
    ["Member Name", voucher.member.name],
    ["Week No.", `${voucher.week.number} / ${voucher.week.year}`],
    ["Week Period", `${fmtVoucherDate(voucher.week.start)} to ${fmtVoucherDate(voucher.week.end)}`],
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
        <h2 className="voucher-title">Weekly Income Voucher / Statement</h2>

        <dl className="voucher-details">
          {details.map(([k, val]) => (<div key={k}><dt>{k}</dt><dd>{val}</dd></div>))}
        </dl>

        <PvTable title="Placement PV Statement" statement={voucher.placement} tone="blue" />
        <PvTable title="Repurchase PV Statement" statement={voucher.repurchase} tone="green" />

        <section aria-label="Income & Deduction Summary">
          <h3 className="voucher-section voucher-section-blue">Income &amp; Deduction Summary</h3>
          <table className="voucher-table voucher-table-blue voucher-income">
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
