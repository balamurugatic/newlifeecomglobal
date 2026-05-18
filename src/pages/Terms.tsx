import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TopBar from "@/components/TopBar";
import SEO from "@/components/SEO";

const Terms = () => (
  <div className="min-h-screen flex flex-col">
    <SEO
      title="Terms & Conditions | NEWLIFE GLOBAL E-Commerce"
      description="Distributor terms, payout rules, refunds, KYC requirements and code of conduct for NEWLIFE GLOBAL E-COMMERCE PVT LTD."
      path="/terms"
    />
    <TopBar />
    <Navbar />
    <main className="flex-1 max-w-4xl mx-auto px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-foreground mb-2">Terms & Conditions</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

      <div className="prose prose-sm max-w-none space-y-6 text-foreground/90">
        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">1. Acceptance of Terms</h2>
          <p>By registering, accessing or using the platform operated by <strong>NEWLIFE GLOBAL E-COMMERCE PVT LTD</strong> ("Company", "we", "us"), you ("Distributor", "User") agree to be bound by these Terms & Conditions and all applicable laws of India.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">2. Eligibility</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>You must be at least 18 years old and a resident of India.</li>
            <li>You must complete KYC verification (PAN + Aadhaar + Bank account) before withdrawing any earnings.</li>
            <li>One person — one ID rule applies. Multiple accounts will be blocked and earnings forfeited.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">3. Distributor Income & Payouts</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Income is generated through genuine product sales, repurchase and team building activities — not from recruitment alone.</li>
            <li><strong>Minimum payout:</strong> ₹1,000.</li>
            <li><strong>Payout day:</strong> Every Sunday at 10:00 AM IST.</li>
            <li>The first 2 payouts of every distributor are subject to <strong>manual admin approval</strong>. Subsequent payouts are processed automatically via Razorpay X to the verified bank account / UPI on file.</li>
            <li>TDS, GST and other statutory deductions (where applicable) will be deducted at source as per Indian tax laws.</li>
            <li>The Company reserves the right to hold, delay or reverse any payout in case of suspected fraud, chargeback, refund, or violation of these Terms.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">4. Refunds & Returns</h2>
          <p>Products may be returned within 7 days of delivery if unopened and in original packaging. Commissions earned on returned products will be reversed from the upline distributors' wallets.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">5. Code of Conduct</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Do not make false income claims or unverified product claims.</li>
            <li>Do not misrepresent the Company, its products, or the compensation plan.</li>
            <li>Spam, fraud, fake KYC, or impersonation will lead to permanent termination and forfeiture of wallet balance.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">6. Termination</h2>
          <p>The Company may suspend or terminate your distributorship at any time for breach of these Terms. Upon termination, any pending payout may be withheld pending review.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">7. Limitation of Liability</h2>
          <p>The Company is not liable for indirect, incidental or consequential losses including loss of expected income. Income depends entirely on the distributor's effort and is not guaranteed.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">8. Governing Law & Jurisdiction</h2>
          <p>These Terms are governed by the laws of India. All disputes are subject to the exclusive jurisdiction of the courts at <strong>Trichy, Tamil Nadu</strong>.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">9. Contact</h2>
          <p>NEWLIFE GLOBAL E-COMMERCE PVT LTD<br />
          No. 2/104, Othakadai Main Road, North Ariyavoor, Trichy - 620009, Tamil Nadu, India<br />
          Email: contactus@newlifeecom.com • Phone: 0431-30890446</p>
        </section>
      </div>
    </main>
    <Footer />
  </div>
);

export default Terms;
