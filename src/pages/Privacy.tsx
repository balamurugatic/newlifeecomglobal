import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TopBar from "@/components/TopBar";
import SEO from "@/components/SEO";

const Privacy = () => (
  <div className="min-h-screen flex flex-col">
    <SEO
      title="Privacy Policy | NEWLIFE GLOBAL E-Commerce"
      description="How NEWLIFE collects, uses and protects your personal data, KYC documents and financial details in compliance with Indian data protection laws."
      path="/privacy"
    />
    <TopBar />
    <Navbar />
    <main className="flex-1 max-w-4xl mx-auto px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-foreground mb-2">Privacy Policy</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

      <div className="prose prose-sm max-w-none space-y-6 text-foreground/90">
        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">1. Introduction</h2>
          <p><strong>NEWLIFE GLOBAL E-COMMERCE PVT LTD</strong> ("we", "us", "Company") respects your privacy and is committed to protecting the personal data you share with us. This policy explains how we collect, use, store and safeguard your information in compliance with the Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000 of India.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">2. Information We Collect</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Identity & Contact:</strong> Name, mobile number, email, address, date of birth.</li>
            <li><strong>KYC Documents:</strong> PAN card, Aadhaar (front + back), photograph.</li>
            <li><strong>Financial Data:</strong> Bank account number, IFSC, UPI ID — collected solely for payout disbursement.</li>
            <li><strong>Transaction Data:</strong> Orders, wallet activity, payouts, referral & MLM tree placement.</li>
            <li><strong>Technical Data:</strong> IP address, device information, browser logs.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">3. How We Use Your Data</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>To verify identity and process KYC.</li>
            <li>To calculate commissions and disburse weekly payouts via Razorpay X.</li>
            <li>To send transactional notifications via Email (Resend) and WhatsApp.</li>
            <li>To comply with statutory obligations (income tax, GST, anti-money laundering).</li>
            <li>To detect fraud and prevent abuse of the platform.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">4. Sharing of Data</h2>
          <p>We do not sell your data. We share limited data only with:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Razorpay</strong> — for payout processing.</li>
            <li><strong>Resend</strong> — for transactional emails.</li>
            <li><strong>Government & regulatory authorities</strong> — when required by law.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">5. Data Storage & Security</h2>
          <p>All data is stored on secure cloud infrastructure (Asia Pacific region) with encryption at rest and in transit. Bank details and KYC documents are stored in private buckets accessible only to authorised admins. We retain your data for as long as your account is active and for up to 8 years thereafter as required by Indian tax law.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">6. Your Rights</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Access, correct or update your personal data from your dashboard.</li>
            <li>Request deletion of your account (subject to statutory retention requirements).</li>
            <li>Withdraw consent for non-essential communications.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">7. Cookies</h2>
          <p>We use essential cookies for session management and authentication. We do not use third-party advertising cookies.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">8. Children's Privacy</h2>
          <p>Our services are not directed to anyone below 18 years of age. We do not knowingly collect data from minors.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">9. Changes to this Policy</h2>
          <p>We may update this policy from time to time. The revised date will be reflected at the top.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold mt-6 mb-2">10. Grievance Officer</h2>
          <p>For any privacy-related queries or grievances:<br />
          <strong>JFM. B. Balamurugan</strong> — Founder & Managing Director<br />
          NEWLIFE GLOBAL E-COMMERCE PVT LTD<br />
          No. 2/104, Othakadai Main Road, North Ariyavoor, Trichy - 620009, Tamil Nadu, India<br />
          Email: contactus@newlifeecom.com • Phone: 0431-30890446</p>
        </section>
      </div>
    </main>
    <Footer />
  </div>
);

export default Privacy;
