import React from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/Login";
import { SendSmsPage, NotificationsPage, LogsPage, RangeStatsPage } from "@/pages/PlaceholderPage";

const DashboardPage = React.lazy(() => import("@/pages/Dashboard"));
const NumbersPage = React.lazy(() => import("@/pages/Numbers"));
const RequestNumbersPage = React.lazy(() => import("@/pages/RequestNumbers"));
const IncomingMessagesPage = React.lazy(() => import("@/pages/IncomingMessages"));
const UsersPage = React.lazy(() => import("@/pages/Users"));
const AdminDashboard = React.lazy(() => import("@/pages/AdminDashboard"));
const AdminCountries = React.lazy(() => import("@/pages/AdminCountries"));
const AdminApiIntegration = React.lazy(() => import("@/pages/AdminApiIntegration"));
const AdminApiKeys = React.lazy(() => import("@/pages/AdminApiKeys"));
const AdminActivationCodes = React.lazy(() => import("@/pages/AdminActivationCodes"));
const AdminMyNumbers = React.lazy(() => import("@/pages/AdminMyNumbers"));
const AdminSmsRanges = React.lazy(() => import("@/pages/AdminSmsRanges"));
const AdminAgentRequests = React.lazy(() => import("@/pages/AdminAgentRequests"));
const MyActivityPage = React.lazy(() => import("@/pages/MyActivityPage"));
const UsersActivityPage = React.lazy(() => import("@/pages/UsersActivityPage"));
const ReportsPage = React.lazy(() => import("@/pages/ReportsPage"));
const SmsStatsPage = React.lazy(() => import("@/pages/SmsStatsPage"));
const StatisticsPage = React.lazy(() => import("@/pages/StatisticsPage"));
const CreditBillingPage = React.lazy(() => import("@/pages/CreditBillingPage"));
const CurrentProgramsPage = React.lazy(() => import("@/pages/CurrentProgramsPage"));
const CurrentWebsitesPage = React.lazy(() => import("@/pages/CurrentWebsitesPage"));
const AdminNewsManagement = React.lazy(() => import("@/pages/AdminNewsManagement"));
const AdminAnnouncements = React.lazy(() => import("@/pages/AdminAnnouncements"));
const SmsTestPage = React.lazy(() => import("@/pages/SmsTestPage"));
const PrivacyPolicyPage = React.lazy(() => import("@/pages/PrivacyPolicyPage"));
const TermsPage = React.lazy(() => import("@/pages/TermsPage"));
const SmsCdrPage = React.lazy(() => import("@/pages/SmsCdrPage"));
const ClientsPage = React.lazy(() => import("@/pages/Clients"));
const TechnicalSupportPage = React.lazy(() => import("@/pages/TechnicalSupportPage"));
const AdminSupportConversations = React.lazy(() => import("@/pages/AdminSupportConversations"));
const MyProfilePage = React.lazy(() => import("@/pages/MyProfilePage"));
const ApiManagementPage = React.lazy(() => import("@/pages/ApiManagementPage"));
const TelegramBotSettingsPage = React.lazy(() => import("@/pages/TelegramBotSettingsPage"));
const AgentNumberRequests = React.lazy(() => import("@/pages/AgentNumberRequests"));
const TransactionHistoryPage = React.lazy(() => import("@/pages/TransactionHistoryPage"));
const SmppProvidersPage = React.lazy(() => import("@/pages/SmppProvidersPage"));
const SmppGatewayPage = React.lazy(() => import("@/pages/SmppGatewayPage"));
const PlatformInfoPage = React.lazy(() => import("@/pages/PlatformInfoPage"));
const TesterDashboard = React.lazy(() => import("@/pages/TesterDashboard"));
const HttpConnectionPage = React.lazy(() => import("@/pages/HttpConnectionPage"));
const HttpForwardingPage = React.lazy(() => import("@/pages/admin/HttpForwardingPage"));
const AdminHttpPage = React.lazy(() => import("@/pages/admin/AdminHttpPage"));
const AdminApiConnectionsPage = React.lazy(() => import("@/pages/AdminApiConnectionsPage"));
const AdminHttpIncomingPage = React.lazy(() => import("@/pages/AdminHttpIncomingPage"));
const PrivacyPolicy = React.lazy(() => import("@/pages/PrivacyPolicy"));
const TermsOfService = React.lazy(() => import("@/pages/TermsOfService"));
const AdminDlrMessagesPage = React.lazy(() => import("@/pages/AdminDlrMessagesPage"));
const AdminIncomingMessagesPage = React.lazy(() => import("@/pages/AdminIncomingMessagesPage"));
const TimeSettingPage = React.lazy(() => import("@/pages/TimeSettingPage"));
const SystemAccountsPage = React.lazy(() => import("@/pages/SystemAccountsPage"));
const ClientMyNumbers = React.lazy(() => import("@/pages/ClientMyNumbers"));
const AgentSmsNumbers = React.lazy(() => import("@/pages/AgentSmsNumbers"));
const AgentSmsRanges = React.lazy(() => import("@/pages/AgentSmsRanges"));
const ExternalDatabasePage = React.lazy(() => import("@/pages/ExternalDatabasePage"));
const AgentWithdrawPayments = React.lazy(() => import("@/pages/AgentWithdrawPayments"));
const AdminWithdrawPayments = React.lazy(() => import("@/pages/AdminWithdrawPayments"));
const AgentLatestSources = React.lazy(() => import("@/pages/AgentLatestSources"));
const AdminLatestSources = React.lazy(() => import("@/pages/AdminLatestSources"));
const AgentDashboardPage = React.lazy(() => import("@/pages/AgentDashboardPage"));
const DataCenter = React.lazy(() => import("@/pages/DataCenter"));

const CLIENT_ALLOWED_PATHS = ["/dashboard", "/my-numbers", "/incoming-messages", "/sms-cdr", "/sms-test", "/my-profile"];
const TESTER_ALLOWED_PATHS = ["/sms-test", "/tester-dashboard"];
const SUB_ADMIN_ALLOWED_PATHS = ["/admin/support-conversations", "/admin/agent-requests", "/agent/sms-ranges"];

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, isClient, isTester, isSubAdmin } = useAuth();
  const [location] = useLocation();
  if (!isAuthenticated) return <Redirect to="/login" />;
  if (isTester && !TESTER_ALLOWED_PATHS.includes(location)) return <Redirect to="/sms-test" />;
  if (isSubAdmin && !SUB_ADMIN_ALLOWED_PATHS.includes(location)) return <Redirect to="/admin/support-conversations" />;
  if (isClient && !CLIENT_ALLOWED_PATHS.includes(location)) return <Redirect to="/dashboard" />;
  return <Component />;
}

function PublicRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, isTester, isSubAdmin } = useAuth();
  if (isAuthenticated) {
    if (isTester) return <Redirect to="/sms-test" />;
    if (isSubAdmin) return <Redirect to="/admin/support-conversations" />;
    return <Redirect to="/dashboard" />;
  }
  return <Component />;
}

function ClientMyNumbersRoute() {
  const { isClient } = useAuth();
  if (isClient) return <ClientMyNumbers />;
  return <AdminMyNumbers />;
}

function Router() {
  return (
    <React.Suspense fallback={<div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>}>
      <Switch>
        <Route path="/"><PublicRoute component={LoginPage} /></Route>
        <Route path="/login"><PublicRoute component={LoginPage} /></Route>
        <Route path="/privacy"><PublicRoute component={PrivacyPolicyPage} /></Route>
        <Route path="/terms"><PublicRoute component={TermsPage} /></Route>
        <Route path="/dashboard"><ProtectedRoute component={DashboardPage} /></Route>
        <Route path="/numbers"><ProtectedRoute component={NumbersPage} /></Route>
        <Route path="/request-numbers"><ProtectedRoute component={RequestNumbersPage} /></Route>
        <Route path="/incoming-messages"><ProtectedRoute component={IncomingMessagesPage} /></Route>
        <Route path="/users"><ProtectedRoute component={UsersPage} /></Route>
        <Route path="/admin"><ProtectedRoute component={AdminDashboard} /></Route>
        <Route path="/admin/countries"><ProtectedRoute component={AdminCountries} /></Route>
        <Route path="/admin/api-integration"><ProtectedRoute component={AdminApiIntegration} /></Route>
        <Route path="/admin/api-keys"><ProtectedRoute component={AdminApiKeys} /></Route>
        <Route path="/admin/activation-codes"><ProtectedRoute component={AdminActivationCodes} /></Route>
        <Route path="/admin/my-numbers"><ProtectedRoute component={AdminMyNumbers} /></Route>
        <Route path="/my-numbers"><ProtectedRoute component={ClientMyNumbersRoute} /></Route>
        <Route path="/agent/sms-numbers"><ProtectedRoute component={AgentSmsNumbers} /></Route>
        <Route path="/agent/sms-ranges"><ProtectedRoute component={AgentSmsRanges} /></Route>
        <Route path="/agent/withdraw-payments"><ProtectedRoute component={AgentWithdrawPayments} /></Route>
        <Route path="/admin/withdraw-payments"><ProtectedRoute component={AdminWithdrawPayments} /></Route>
        <Route path="/admin/sms-ranges"><ProtectedRoute component={AdminSmsRanges} /></Route>
        <Route path="/admin/agent-requests"><ProtectedRoute component={AdminAgentRequests} /></Route>
        <Route path="/send-sms"><ProtectedRoute component={SendSmsPage} /></Route>
        <Route path="/sms-test"><ProtectedRoute component={SmsTestPage} /></Route>
        <Route path="/tester-dashboard"><ProtectedRoute component={TesterDashboard} /></Route>
        <Route path="/clients"><ProtectedRoute component={ClientsPage} /></Route>
        <Route path="/requests"><ProtectedRoute component={AgentNumberRequests} /></Route>
        <Route path="/statistics"><ProtectedRoute component={StatisticsPage} /></Route>
        <Route path="/reports"><ProtectedRoute component={ReportsPage} /></Route>
        <Route path="/credit-billing"><ProtectedRoute component={CreditBillingPage} /></Route>
        <Route path="/telegram-bot-settings"><ProtectedRoute component={TelegramBotSettingsPage} /></Route>
        <Route path="/transaction-history"><ProtectedRoute component={TransactionHistoryPage} /></Route>
        <Route path="/notifications"><ProtectedRoute component={NotificationsPage} /></Route>
        <Route path="/logs"><ProtectedRoute component={LogsPage} /></Route>
        <Route path="/my-activity"><ProtectedRoute component={MyActivityPage} /></Route>
        <Route path="/my-profile"><ProtectedRoute component={MyProfilePage} /></Route>
        <Route path="/users-activity"><ProtectedRoute component={UsersActivityPage} /></Route>
        <Route path="/sms-cdr"><ProtectedRoute component={SmsCdrPage} /></Route>
        <Route path="/agentdashboard"><ProtectedRoute component={AgentDashboardPage} /></Route>
        <Route path="/sms-stats"><ProtectedRoute component={SmsStatsPage} /></Route>
        <Route path="/range-stats"><ProtectedRoute component={RangeStatsPage} /></Route>
        <Route path="/current-programs"><ProtectedRoute component={CurrentProgramsPage} /></Route>
        <Route path="/current-websites"><ProtectedRoute component={CurrentWebsitesPage} /></Route>
        <Route path="/support"><ProtectedRoute component={TechnicalSupportPage} /></Route>
        <Route path="/admin/support-conversations"><ProtectedRoute component={AdminSupportConversations} /></Route>
        <Route path="/admin/api-management"><ProtectedRoute component={ApiManagementPage} /></Route>
        <Route path="/admin/announcements"><ProtectedRoute component={AdminAnnouncements} /></Route>
        <Route path="/admin/news"><ProtectedRoute component={AdminNewsManagement} /></Route>
        <Route path="/admin/smpp-providers"><ProtectedRoute component={SmppProvidersPage} /></Route>
        <Route path="/admin/smpp-gateway"><ProtectedRoute component={SmppGatewayPage} /></Route>
        <Route path="/admin/platform-info"><ProtectedRoute component={PlatformInfoPage} /></Route>
        <Route path="/admin/http-connection"><ProtectedRoute component={HttpConnectionPage} /></Route>
        <Route path="/admin/http-forwarding"><ProtectedRoute component={HttpForwardingPage} /></Route>
        <Route path="/admin/http"><ProtectedRoute component={AdminHttpPage} /></Route>
        <Route path="/admin/api-connections"><ProtectedRoute component={AdminApiConnectionsPage} /></Route>
        <Route path="/admin/http-incoming"><ProtectedRoute component={AdminHttpIncomingPage} /></Route>
        <Route path="/admin/dlr-messages"><ProtectedRoute component={AdminDlrMessagesPage} /></Route>
        <Route path="/admin/incoming-messages"><ProtectedRoute component={AdminIncomingMessagesPage} /></Route>
        <Route path="/admin/time-settings"><ProtectedRoute component={TimeSettingPage} /></Route>
        <Route path="/admin/system-accounts"><ProtectedRoute component={SystemAccountsPage} /></Route>
        <Route path="/admin/external-database"><ProtectedRoute component={ExternalDatabasePage} /></Route>
        <Route path="/agent/latest-sources"><ProtectedRoute component={AgentLatestSources} /></Route>
        <Route path="/admin/latest-sources"><ProtectedRoute component={AdminLatestSources} /></Route>
        <Route path="/data-center"><ProtectedRoute component={DataCenter} /></Route>
        <Route path="/privacy"><PrivacyPolicy /></Route>
        <Route path="/terms"><TermsOfService /></Route>
        <Route component={NotFound} />
      </Switch>
    </React.Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <TooltipProvider>
              <ErrorBoundary>
                <Toaster />
                <Router />
              </ErrorBoundary>
            </TooltipProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
