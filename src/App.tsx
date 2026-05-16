import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import Index from "./pages/Index";
import Shop from "./pages/Shop";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderSuccess from "./pages/OrderSuccess";
import Install from "./pages/Install";
import Welcome from "./pages/Welcome";
import ProductCatalogue from "./pages/ProductCatalogue";
import CertificateGenerator from "./pages/CertificateGenerator";
import AdminDashboard from "./pages/AdminDashboard";
import AdminLogin from "./pages/AdminLogin";
import AuthPage from "./pages/AuthPage";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AdminLeads from "./pages/AdminLeads";
import AdminSettings from "./pages/AdminSettings";
import AdminUsers from "./pages/AdminUsers";
import AdminCreateUser from "./pages/AdminCreateUser";
import AdminUserDetail from "./pages/AdminUserDetail";
import AdminUserTrash from "./pages/AdminUserTrash";
import AdminMLMTree from "./pages/AdminMLMTree";
import AdminMLMSettings from "./pages/AdminMLMSettings";
import AdminControlPanel from "./pages/AdminControlPanel";
import AdminPayouts from "./pages/AdminPayouts";
import AdminOrders from "./pages/AdminOrders";
import TrainingHome from "./pages/TrainingHome";
import TrainingLogin from "./pages/TrainingLogin";
import TrainingDashboard from "./pages/TrainingDashboard";
import TrainingCategory from "./pages/TrainingCategory";
import TrainingMaterials from "./pages/TrainingMaterials";
import TrainingQuizzes from "./pages/TrainingQuizzes";
import TrainingAdmin from "./pages/TrainingAdmin";
import BillingDashboard from "./pages/BillingDashboard";
import BillingCustomers from "./pages/BillingCustomers";
import BillingProducts from "./pages/BillingProducts";
import CreateInvoice from "./pages/CreateInvoice";
import InvoiceView from "./pages/InvoiceView";
import InvoiceList from "./pages/InvoiceList";
import SalesReports from "./pages/SalesReports";
import BillingEmployees from "./pages/BillingEmployees";
import Payslips from "./pages/Payslips";
import CrmDashboard from "./pages/CrmDashboard";
import CrmProspects from "./pages/CrmProspects";
import CrmMeetings from "./pages/CrmMeetings";
import CrmFollowUps from "./pages/CrmFollowUps";
import CrmConversions from "./pages/CrmConversions";
import CrmDistributors from "./pages/CrmDistributors";
import CrmCustomers from "./pages/CrmCustomers";
import AdminHomeCMS from "./pages/AdminHomeCMS";
import AdminPageEditor from "./pages/AdminPageEditor";
import AdminGallery from "./pages/AdminGallery";
import AdminTestimonials from "./pages/AdminTestimonials";
import AdminMedia from "./pages/AdminMedia";
import AdminServiceCenters from "./pages/AdminServiceCenters";
import AdminEpins from "./pages/AdminEpins";
import AdminEpinTransfer from "./pages/AdminEpinTransfer";
import AdminEpinLogs from "./pages/AdminEpinLogs";
import ServiceCenterLogin from "./pages/ServiceCenterLogin";
import ServiceCenterDashboard from "./pages/ServiceCenterDashboard";
import ServiceCenterEpins from "./pages/ServiceCenterEpins";
import ServiceCenterHistory from "./pages/ServiceCenterHistory";
import LeadLanding from "./pages/LeadLanding";
import UserDashboard from "./pages/UserDashboard";
import UserProfile from "./pages/UserProfile";
import UserShop from "./pages/UserShop";
import UserOrders from "./pages/UserOrders";
import UserReferrals from "./pages/UserReferrals";
import UserNetwork from "./pages/UserNetwork";
import UserIncome from "./pages/UserIncome";
import UserWallet from "./pages/UserWallet";
import UserSupport from "./pages/UserSupport";
import UserKYC from "./pages/UserKYC";
import UserBank from "./pages/UserBank";
import UserIDCard from "./pages/UserIDCard";
import AdminKYC from "./pages/AdminKYC";
import AdminBankApprovals from "./pages/AdminBankApprovals";
import AdminTraining from "./pages/AdminTraining";
import UserTraining from "./pages/UserTraining";
import UserTrainingCategory from "./pages/UserTrainingCategory";
import UserDocuments from "./pages/UserDocuments";
import AdminDocuments from "./pages/AdminDocuments";
import UserPayouts from "./pages/UserPayouts";
import AdminPayoutManagement from "./pages/AdminPayoutManagement";
import AdminPopups from "./pages/AdminPopups";
import AdminPackages from "./pages/AdminPackages";
import UserDirectWallet from "./pages/UserDirectWallet";
import UserAffiliateTransactions from "./pages/UserAffiliateTransactions";
import UserRepurchaseWallet from "./pages/UserRepurchaseWallet";
import AdminRepurchaseWallet from "./pages/AdminRepurchaseWallet";
import UserReports from "./pages/UserReports";
import AdminDirectReferral from "./pages/AdminDirectReferral";
import AdminReports from "./pages/AdminReports";
import AdminRanks from "./pages/AdminRanks";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import NotFound from "./pages/NotFound";
import SignInQuotePopup from "@/components/popups/SignInQuotePopup";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <CartProvider>
        <Toaster />
        <Sonner />
        <SignInQuotePopup />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/install" element={<Install />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/catalogue" element={<ProductCatalogue />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order-success/:orderNumber" element={<OrderSuccess />} />
            <Route path="/certificate" element={<CertificateGenerator />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/leads" element={<LeadLanding />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            {/* User Dashboard */}
            <Route path="/dashboard" element={<UserDashboard />} />
            <Route path="/dashboard/profile" element={<UserProfile />} />
            <Route path="/dashboard/shop" element={<UserShop />} />
            <Route path="/dashboard/orders" element={<UserOrders />} />
            <Route path="/dashboard/referrals" element={<UserReferrals />} />
            <Route path="/dashboard/network" element={<UserNetwork />} />
            <Route path="/dashboard/income" element={<UserIncome />} />
            <Route path="/dashboard/wallet" element={<UserWallet />} />
            <Route path="/dashboard/support" element={<UserSupport />} />
            <Route path="/dashboard/kyc" element={<UserKYC />} />
            <Route path="/dashboard/bank" element={<UserBank />} />
            <Route path="/dashboard/id-card" element={<UserIDCard />} />
            <Route path="/dashboard/training" element={<UserTraining />} />
            <Route path="/dashboard/training/:category" element={<UserTrainingCategory />} />
            <Route path="/dashboard/documents" element={<UserDocuments />} />
            <Route path="/dashboard/payouts" element={<UserPayouts />} />
            <Route path="/dashboard/direct-wallet" element={<UserDirectWallet />} />
            <Route path="/dashboard/affiliate-transactions" element={<UserAffiliateTransactions />} />
            <Route path="/dashboard/repurchase-wallet" element={<UserRepurchaseWallet />} />
            <Route path="/dashboard/reports" element={<UserReports />} />
            {/* Admin */}
            <Route path="/admin" element={<AdminDashboard />} />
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
            <Route path="/admin/mlm/settings" element={<AdminMLMSettings />} />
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
            <Route path="/admin/popups" element={<AdminPopups />} />
            <Route path="/admin/packages" element={<AdminPackages />} />
            <Route path="/admin/direct-referral" element={<AdminDirectReferral />} />
            <Route path="/admin/repurchase-wallet" element={<AdminRepurchaseWallet />} />
            <Route path="/admin/reports" element={<AdminReports />} />
            <Route path="/admin/ranks" element={<AdminRanks />} />
            {/* Service Center */}
            <Route path="/service-center/login" element={<ServiceCenterLogin />} />
            <Route path="/service-center/dashboard" element={<ServiceCenterDashboard />} />
            <Route path="/service-center/epins" element={<ServiceCenterEpins />} />
            <Route path="/service-center/history" element={<ServiceCenterHistory />} />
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
        </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
