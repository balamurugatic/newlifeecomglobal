import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import PrivateRouteNoindex from "@/components/PrivateRouteNoindex";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
const GrowthLanding = lazy(() => import("./pages/GrowthLanding"));
import SignInQuotePopup from "@/components/popups/SignInQuotePopup";

// Route-level code splitting: every non-landing page is lazy-loaded so
// first-paint of "/" stays minimal. Each chunk loads on demand + is cached.
const Shop = lazy(() => import("./pages/Shop"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const TrackOrder = lazy(() => import("./pages/TrackOrder"));
const Install = lazy(() => import("./pages/Install"));
const Welcome = lazy(() => import("./pages/Welcome"));
const WelcomeActivation = lazy(() => import("./pages/WelcomeActivation"));
const ProductCatalogue = lazy(() => import("./pages/ProductCatalogue"));
const CertificateGenerator = lazy(() => import("./pages/CertificateGenerator"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminGate = lazy(() => import("./pages/gates/AdminGate"));
const ServiceGate = lazy(() => import("./pages/gates/ServiceGate"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const AdminLeads = lazy(() => import("./pages/AdminLeads"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminCreateUser = lazy(() => import("./pages/AdminCreateUser"));
const AdminUserDetail = lazy(() => import("./pages/AdminUserDetail"));
const AdminUserTrash = lazy(() => import("./pages/AdminUserTrash"));
const AdminMLMTree = lazy(() => import("./pages/AdminMLMTree"));

const AdminControlPanel = lazy(() => import("./pages/AdminControlPanel"));
const AdminPayouts = lazy(() => import("./pages/AdminPayouts"));
const AdminOrders = lazy(() => import("./pages/AdminOrders"));
const TrainingHome = lazy(() => import("./pages/TrainingHome"));
const TrainingLogin = lazy(() => import("./pages/TrainingLogin"));
const TrainingDashboard = lazy(() => import("./pages/TrainingDashboard"));
const TrainingCategory = lazy(() => import("./pages/TrainingCategory"));
const TrainingMaterials = lazy(() => import("./pages/TrainingMaterials"));
const TrainingQuizzes = lazy(() => import("./pages/TrainingQuizzes"));
const TrainingAdmin = lazy(() => import("./pages/TrainingAdmin"));
const BillingDashboard = lazy(() => import("./pages/BillingDashboard"));
const BillingCustomers = lazy(() => import("./pages/BillingCustomers"));
const BillingProducts = lazy(() => import("./pages/BillingProducts"));
const CreateInvoice = lazy(() => import("./pages/CreateInvoice"));
const InvoiceView = lazy(() => import("./pages/InvoiceView"));
const InvoiceList = lazy(() => import("./pages/InvoiceList"));
const SalesReports = lazy(() => import("./pages/SalesReports"));
const BillingEmployees = lazy(() => import("./pages/BillingEmployees"));
const Payslips = lazy(() => import("./pages/Payslips"));
const CrmDashboard = lazy(() => import("./pages/CrmDashboard"));
const CrmProspects = lazy(() => import("./pages/CrmProspects"));
const CrmMeetings = lazy(() => import("./pages/CrmMeetings"));
const CrmFollowUps = lazy(() => import("./pages/CrmFollowUps"));
const CrmConversions = lazy(() => import("./pages/CrmConversions"));
const CrmDistributors = lazy(() => import("./pages/CrmDistributors"));
const CrmCustomers = lazy(() => import("./pages/CrmCustomers"));
const AdminHomeCMS = lazy(() => import("./pages/AdminHomeCMS"));
const AdminPageEditor = lazy(() => import("./pages/AdminPageEditor"));
const AdminGallery = lazy(() => import("./pages/AdminGallery"));
const AdminTestimonials = lazy(() => import("./pages/AdminTestimonials"));
const AdminMedia = lazy(() => import("./pages/AdminMedia"));
const AdminServiceCenters = lazy(() => import("./pages/AdminServiceCenters"));
const AdminEpins = lazy(() => import("./pages/AdminEpins"));
const AdminEpinTransfer = lazy(() => import("./pages/AdminEpinTransfer"));
const AdminEpinLogs = lazy(() => import("./pages/AdminEpinLogs"));
const ServiceCenterLogin = lazy(() => import("./pages/ServiceCenterLogin"));
const ServiceCenterDashboard = lazy(() => import("./pages/ServiceCenterDashboard"));
const ServiceCenterEpins = lazy(() => import("./pages/ServiceCenterEpins"));
const ServiceCenterHistory = lazy(() => import("./pages/ServiceCenterHistory"));
const ServiceCenterCreateUser = lazy(() => import("./pages/ServiceCenterCreateUser"));
const ServiceCenterWallet = lazy(() => import("./pages/ServiceCenterWallet"));
const ServiceCenterBank = lazy(() => import("./pages/ServiceCenterBank"));
const ServiceCenterWithdrawals = lazy(() => import("./pages/ServiceCenterWithdrawals"));
const ServiceCenterChangePassword = lazy(() => import("./pages/ServiceCenterChangePassword"));
const AdminServiceCenterWallets = lazy(() => import("./pages/AdminServiceCenterWallets"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const UserCreateMember = lazy(() => import("./pages/UserCreateMember"));
const LeadLanding = lazy(() => import("./pages/LeadLanding"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const UserShop = lazy(() => import("./pages/UserShop"));
const UserOrders = lazy(() => import("./pages/UserOrders"));
const UserReferrals = lazy(() => import("./pages/UserReferrals"));
const UserNetwork = lazy(() => import("./pages/UserNetwork"));
const UserDownlines = lazy(() => import("./pages/UserDownlines"));
const UserIncome = lazy(() => import("./pages/UserIncome"));
const UserWallet = lazy(() => import("./pages/UserWallet"));
const UserSupport = lazy(() => import("./pages/UserSupport"));
const UserAIAssistant = lazy(() => import("./pages/UserAIAssistant"));
const UserKYC = lazy(() => import("./pages/UserKYC"));
const UserBank = lazy(() => import("./pages/UserBank"));
const UserIDCard = lazy(() => import("./pages/UserIDCard"));
const AdminKYC = lazy(() => import("./pages/AdminKYC"));
const AdminBankApprovals = lazy(() => import("./pages/AdminBankApprovals"));
const AdminTraining = lazy(() => import("./pages/AdminTraining"));
const UserTraining = lazy(() => import("./pages/UserTraining"));
const UserTrainingCategory = lazy(() => import("./pages/UserTrainingCategory"));
const UserDocuments = lazy(() => import("./pages/UserDocuments"));
const UserBills = lazy(() => import("./pages/UserBills"));
const AdminDocuments = lazy(() => import("./pages/AdminDocuments"));
const UserPayouts = lazy(() => import("./pages/UserPayouts"));
const AdminPayoutManagement = lazy(() => import("./pages/AdminPayoutManagement"));
const AdminPopups = lazy(() => import("./pages/AdminPopups"));
const AdminPackages = lazy(() => import("./pages/AdminPackages"));
const AdminPackageMaster = lazy(() => import("./pages/AdminPackageMaster"));
const UserDirectWallet = lazy(() => import("./pages/UserDirectWallet"));
const UserAffiliateTransactions = lazy(() => import("./pages/UserAffiliateTransactions"));
const UserRepurchaseWallet = lazy(() => import("./pages/UserRepurchaseWallet"));
const UserRepurchaseShop = lazy(() => import("./pages/UserRepurchaseShop"));
const AdminRepurchaseWallet = lazy(() => import("./pages/AdminRepurchaseWallet"));
const UserReports = lazy(() => import("./pages/UserReports"));
const UserPVHistory = lazy(() => import("./pages/UserPVHistory"));
const AdminDirectReferral = lazy(() => import("./pages/AdminDirectReferral"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const AdminWeeklyBusiness = lazy(() => import("./pages/AdminWeeklyBusiness"));
const AdminWeeklyCommission = lazy(() => import("./pages/AdminWeeklyCommission"));
const AdminWeeklyPayments = lazy(() => import("./pages/AdminWeeklyPayments"));
const AdminWithdrawalReport = lazy(() => import("./pages/AdminWithdrawalReport"));
const AdminWithdrawalRequests = lazy(() => import("./pages/AdminWithdrawalRequests"));
const AdminReconciliation = lazy(() => import("./pages/AdminReconciliation"));
const AdminStatementSettings = lazy(() => import("./pages/AdminStatementSettings"));
const AdminNotifications = lazy(() => import("./pages/AdminNotifications"));
const UserWeeklyTeamReport = lazy(() => import("./pages/UserWeeklyTeamReport"));

const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const UserAgreement = lazy(() => import("./pages/UserAgreement"));
const LegalIndex = lazy(() => import("./pages/LegalIndex"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const Grievance = lazy(() => import("./pages/Grievance"));
const AdminLegalPages = lazy(() => import("./pages/AdminLegalPages"));
const AdminCompliance = lazy(() => import("./pages/AdminCompliance"));
const Webinars = lazy(() => import("./pages/Webinars"));
const WebinarRegister = lazy(() => import("./pages/WebinarRegister"));
const AdminWebinars = lazy(() => import("./pages/AdminWebinars"));
const AdminPVHistory = lazy(() => import("./pages/AdminPVHistory"));
const AdminPVDashboard = lazy(() => import("./pages/AdminPVDashboard"));
const AdminBinaryPVReport = lazy(() => import("./pages/AdminBinaryPVReport"));
const AdminMlmPackages = lazy(() => import("./pages/AdminMlmPackages"));
const AdminMlmPositions = lazy(() => import("./pages/AdminMlmPositions"));
const AdminMlmSlabs = lazy(() => import("./pages/AdminMlmSlabs"));
const AdminMlmCommission = lazy(() => import("./pages/AdminMlmCommission"));
const AdminMlmReports = lazy(() => import("./pages/AdminMlmReports"));
const AdminBinaryDashboard = lazy(() => import("./pages/AdminBinaryDashboard"));
const AdminPairReports = lazy(() => import("./pages/AdminPairReports"));
const AdminPairMatchingReport = lazy(() => import("./pages/AdminPairMatchingReport"));
const AdminStarBonusReport = lazy(() => import("./pages/AdminStarBonusReport"));
const AdminWeeklyRankSettings = lazy(() => import("./pages/AdminWeeklyRankSettings"));
const AdminWeeklyRankReport = lazy(() => import("./pages/AdminWeeklyRankReport"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const UserAffiliateWallet = lazy(() => import("./pages/UserAffiliateWallet"));
const UserAffiliateHistory = lazy(() => import("./pages/UserAffiliateHistory"));
const AdminAffiliateSettings = lazy(() => import("./pages/AdminAffiliateSettings"));
const AdminCrmLeads = lazy(() => import("./pages/AdminCrmLeads"));
const AdminCrmFollowups = lazy(() => import("./pages/AdminCrmFollowups"));
const AdminSecurity2FA = lazy(() => import("./pages/AdminSecurity2FA"));
const AdminSecurityAudit = lazy(() => import("./pages/AdminSecurityAudit"));
const AdminVerificationAudit = lazy(() => import("./pages/AdminVerificationAudit"));
const AdminSecurityIpAllowlist = lazy(() => import("./pages/AdminSecurityIpAllowlist"));
const AdminRegistrationPolicy = lazy(() => import("./pages/AdminRegistrationPolicy"));
const AdminBusinessReset = lazy(() => import("./pages/AdminBusinessReset"));
const AdminRegistrationAudit = lazy(() => import("./pages/AdminRegistrationAudit"));
const Admin2FAChallenge = lazy(() => import("./pages/Admin2FAChallenge"));
const AdminProducts = lazy(() => import("./pages/AdminProducts"));
const AdminPVSettings = lazy(() => import("./pages/AdminPVSettings"));
const AdminIncomePlans = lazy(() => import("./pages/AdminIncomePlans"));

// Tuned cache: avoid refetching on every focus/mount; keep data warm 5 min.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
        <Toaster />
        <Sonner />
        <SignInQuotePopup />
        <PrivateRouteNoindex />
          <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/growth" element={<GrowthLanding />} />
            <Route path="/install" element={<Install />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/welcome-activated" element={<WelcomeActivation />} />
            <Route path="/catalogue" element={<ProductCatalogue />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/shop/p/:id" element={<ProductDetail />} />
            <Route path="/dashboard/affiliate-wallet" element={<UserAffiliateWallet />} />
            <Route path="/dashboard/affiliate-history" element={<UserAffiliateHistory />} />
            <Route path="/admin/affiliate-settings" element={<AdminAffiliateSettings />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order-success/:orderNumber" element={<OrderSuccess />} />
            <Route path="/track" element={<TrackOrder />} />
            <Route path="/track/:orderNumber" element={<TrackOrder />} />
            <Route path="/certificate" element={<CertificateGenerator />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/leads" element={<LeadLanding />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/change-password" element={<ChangePassword />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/legal" element={<LegalIndex />} />
            <Route path="/legal/:slug" element={<LegalPage />} />
            <Route path="/grievance" element={<Grievance />} />
            <Route path="/webinars" element={<Webinars />} />
            <Route path="/webinars/:id" element={<WebinarRegister />} />
            <Route path="/admin/webinars" element={<AdminWebinars />} />
            <Route path="/admin/pv-history" element={<AdminPVHistory />} />
            <Route path="/admin/pv-dashboard" element={<AdminPVDashboard />} />
            <Route path="/admin/pv-report" element={<AdminBinaryPVReport />} />
            {/* User Dashboard */}
            <Route path="/dashboard" element={<UserDashboard />} />
            <Route path="/dashboard/profile" element={<UserProfile />} />
            <Route path="/dashboard/shop" element={<UserShop />} />
            <Route path="/dashboard/orders" element={<UserOrders />} />
            <Route path="/dashboard/referrals" element={<UserReferrals />} />
            <Route path="/dashboard/network" element={<UserNetwork />} />
            <Route path="/dashboard/downlines" element={<UserDownlines />} />
            <Route path="/dashboard/income" element={<UserIncome />} />
            <Route path="/dashboard/wallet" element={<UserWallet />} />
            <Route path="/dashboard/support" element={<UserSupport />} />
            <Route path="/dashboard/ai-assistant" element={<UserAIAssistant />} />
            <Route path="/dashboard/kyc" element={<UserKYC />} />
            <Route path="/dashboard/agreement" element={<UserAgreement />} />
            <Route path="/dashboard/bank" element={<UserBank />} />
            <Route path="/dashboard/id-card" element={<UserIDCard />} />
            <Route path="/dashboard/training" element={<UserTraining />} />
            <Route path="/dashboard/training/:category" element={<UserTrainingCategory />} />
            <Route path="/dashboard/documents" element={<UserDocuments />} />
            <Route path="/dashboard/bills" element={<UserBills />} />
            <Route path="/dashboard/payouts" element={<UserPayouts />} />
            <Route path="/dashboard/direct-wallet" element={<UserDirectWallet />} />
            <Route path="/dashboard/affiliate-transactions" element={<UserAffiliateTransactions />} />
            <Route path="/dashboard/repurchase-wallet" element={<UserRepurchaseWallet />} />
            <Route path="/dashboard/repurchase-shop" element={<UserRepurchaseShop />} />
            <Route path="/dashboard/reports" element={<UserReports />} />
            <Route path="/dashboard/weekly-team-report" element={<UserWeeklyTeamReport />} />
            <Route path="/dashboard/pv-history" element={<UserPVHistory />} />
            {/* Admin */}
            <Route path="/admin" element={<AdminGate />} />
            <Route path="/admin/products" element={<AdminProducts />} />
            <Route path="/admin/pv-settings" element={<AdminPVSettings />} />
            <Route path="/admin/income-plans" element={<AdminIncomePlans />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/leads" element={<AdminLeads />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/users/new" element={<AdminCreateUser />} />
            <Route path="/admin/users/trash" element={<AdminUserTrash />} />
            <Route path="/admin/users/:userId" element={<AdminUserDetail />} />
            <Route path="/admin/kyc" element={<AdminKYC />} />
            <Route path="/admin/bank-approvals" element={<AdminBankApprovals />} />
            <Route path="/admin/mlm/tree" element={<AdminMLMTree />} />
            
            <Route path="/admin/control-panel" element={<AdminControlPanel />} />
            <Route path="/admin/orders" element={<AdminOrders />} />
            <Route path="/admin/payouts" element={<AdminPayouts />} />
            <Route path="/admin/payout-management" element={<AdminPayoutManagement />} />
            <Route path="/admin/cms/home" element={<AdminHomeCMS />} />
            <Route path="/admin/cms/pages" element={<AdminPageEditor />} />
            <Route path="/admin/cms/gallery" element={<AdminGallery />} />
            <Route path="/admin/cms/testimonials" element={<AdminTestimonials />} />
            <Route path="/admin/cms/media" element={<AdminMedia />} />
            <Route path="/admin/service-centers" element={<AdminServiceCenters />} />
            <Route path="/admin/epins" element={<AdminEpins />} />
            <Route path="/admin/epins/transfer" element={<AdminEpinTransfer />} />
            <Route path="/admin/epins/logs" element={<AdminEpinLogs />} />
            <Route path="/admin/training" element={<AdminTraining />} />
            <Route path="/admin/documents" element={<AdminDocuments />} />
            <Route path="/admin/legal-pages" element={<AdminLegalPages />} />
            <Route path="/admin/compliance" element={<AdminCompliance />} />
            <Route path="/admin/popups" element={<AdminPopups />} />
            <Route path="/admin/packages" element={<AdminPackageMaster />} />
            <Route path="/admin/packages/legacy" element={<AdminPackages />} />
            <Route path="/admin/package-master" element={<AdminPackageMaster />} />
            <Route path="/admin/direct-referral" element={<AdminDirectReferral />} />
            <Route path="/admin/repurchase-wallet" element={<AdminRepurchaseWallet />} />
            <Route path="/admin/reports" element={<AdminReports />} />
            <Route path="/admin/reports/business" element={<AdminWeeklyBusiness />} />
            <Route path="/admin/reports/commission" element={<AdminWeeklyCommission />} />
            <Route path="/admin/reports/payments" element={<AdminWeeklyPayments />} />
            <Route path="/admin/reports/withdrawals" element={<AdminWithdrawalReport />} />
            <Route path="/admin/reports/reconciliation" element={<AdminReconciliation />} />
            <Route path="/admin/withdrawals" element={<AdminWithdrawalRequests />} />
            <Route path="/admin/statement-settings" element={<AdminStatementSettings />} />
            <Route path="/admin/notifications" element={<AdminNotifications />} />
            
            <Route path="/admin/mlm/packages" element={<AdminPackageMaster />} />
            <Route path="/admin/mlm/packages/legacy" element={<AdminMlmPackages />} />
            <Route path="/admin/mlm/positions" element={<AdminMlmPositions />} />
            <Route path="/admin/mlm/slabs" element={<AdminMlmSlabs />} />
            <Route path="/admin/mlm/commission" element={<AdminMlmCommission />} />
            <Route path="/admin/mlm/reports" element={<AdminMlmReports />} />
            <Route path="/admin/mlm/binary-dashboard" element={<AdminBinaryDashboard />} />
            <Route path="/admin/mlm/pair-reports" element={<AdminPairReports />} />
            <Route path="/admin/mlm/pair-matching" element={<AdminPairMatchingReport />} />
            <Route path="/admin/mlm/star-bonus" element={<AdminStarBonusReport />} />
            <Route path="/admin/mlm/weekly-ranks" element={<AdminWeeklyRankSettings />} />
            <Route path="/admin/mlm/weekly-rank-report" element={<AdminWeeklyRankReport />} />
            {/* CRM (admin) */}
            <Route path="/admin/crm/leads" element={<AdminCrmLeads />} />
            <Route path="/admin/crm/followups" element={<AdminCrmFollowups />} />
            {/* Admin Security */}
            <Route path="/admin/security/2fa" element={<AdminSecurity2FA />} />
            <Route path="/admin/security/audit" element={<AdminSecurityAudit />} />
            <Route path="/admin/verification-audit" element={<AdminVerificationAudit />} />
            <Route path="/admin/security/ip-allowlist" element={<AdminSecurityIpAllowlist />} />
            <Route path="/admin/registration-policy" element={<AdminRegistrationPolicy />} />
            <Route path="/admin/business-reset" element={<AdminBusinessReset />} />
            <Route path="/admin/registration-audit" element={<AdminRegistrationAudit />} />
            <Route path="/admin/2fa-challenge" element={<Admin2FAChallenge />} />
            {/* Service Center */}
            <Route path="/service" element={<ServiceGate />} />
            <Route path="/service-center" element={<Navigate to="/service" replace />} />
            <Route path="/service-center/login" element={<ServiceCenterLogin />} />
            <Route path="/service-center/dashboard" element={<ServiceCenterDashboard />} />
            <Route path="/service-center/epins" element={<ServiceCenterEpins />} />
            <Route path="/service-center/create-user" element={<ServiceCenterCreateUser />} />
            <Route path="/service-center/history" element={<ServiceCenterHistory />} />
            <Route path="/service-center/wallet" element={<ServiceCenterWallet />} />
            <Route path="/service-center/bank" element={<ServiceCenterBank />} />
            <Route path="/service-center/withdrawals" element={<ServiceCenterWithdrawals />} />
            <Route path="/service-center/change-password" element={<ServiceCenterChangePassword />} />
            <Route path="/admin/service-center-wallets" element={<AdminServiceCenterWallets />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/dashboard/create-member" element={<UserCreateMember />} />
            {/* Training */}
            <Route path="/training" element={<TrainingHome />} />
            <Route path="/training/login" element={<TrainingLogin />} />
            <Route path="/training/dashboard" element={<TrainingDashboard />} />
            <Route path="/training/category/:category" element={<TrainingCategory />} />
            <Route path="/training/materials" element={<TrainingMaterials />} />
            <Route path="/training/quizzes" element={<TrainingQuizzes />} />
            <Route path="/training/admin" element={<TrainingAdmin />} />
            {/* Billing */}
            <Route path="/billing" element={<BillingDashboard />} />
            <Route path="/billing/customers" element={<BillingCustomers />} />
            <Route path="/billing/products" element={<BillingProducts />} />
            <Route path="/billing/invoice/new" element={<CreateInvoice />} />
            <Route path="/billing/invoice/:id" element={<InvoiceView />} />
            <Route path="/billing/invoices" element={<InvoiceList />} />
            <Route path="/billing/reports" element={<SalesReports />} />
            <Route path="/billing/employees" element={<BillingEmployees />} />
            <Route path="/billing/payslips" element={<Payslips />} />
            {/* CRM */}
            <Route path="/crm" element={<CrmDashboard />} />
            <Route path="/crm/prospects" element={<CrmProspects />} />
            <Route path="/crm/meetings" element={<CrmMeetings />} />
            <Route path="/crm/follow-ups" element={<CrmFollowUps />} />
            <Route path="/crm/conversions" element={<CrmConversions />} />
            <Route path="/crm/distributors" element={<CrmDistributors />} />
            <Route path="/crm/customers" element={<CrmCustomers />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
