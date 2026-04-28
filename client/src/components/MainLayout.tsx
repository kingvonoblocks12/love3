import { ReactNode, useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SupportChatWidget } from "@/components/SupportChatWidget";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useNotifications, SmsMessage } from "@/hooks/useNotifications";
import { cn, formatDateTime } from "@/lib/utils";
import {
  MessageSquare,
  LogOut,
  ChevronDown,
  LayoutDashboard,
  Globe,
  Users,
  BarChart3,
  Phone,
  TestTube,
  UserCheck,
  PhoneCall,
  FileText,
  TrendingUp,
  CreditCard,
  Settings,
  Menu,
  X,
  UsersRound,
  FileBarChart,
  LineChart,
  Layers,
  Newspaper,
  AppWindow,
  MonitorSmartphone,
  Headphones,
  User,
  CheckCircle,
  Bell,
  Maximize,
  Bot,
  Mail,
  Wifi,
  UserCog,
  ArrowLeft,
  ArrowRight,
  Send,
  PieChart,
  ChevronRight,
  Wallet,
  Megaphone,
  Inbox,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { Footer } from "@/components/Footer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface MainLayoutProps {
  children: ReactNode;
}

const adminTopModules = [
  { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { key: "smsRanges", icon: Globe, path: "/admin/sms-ranges" },
  { key: "smsNumbers", icon: PhoneCall, path: "/admin/my-numbers" },
  { key: "agents", icon: Users, path: "/users" },
  { key: "statistics", icon: BarChart3, path: "/statistics" },
];

const agentTopModules = [
  { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { key: "smsNumbers", icon: PhoneCall, path: "/agent/sms-numbers" },
  { key: "smsRanges", icon: Globe, path: "/agent/sms-ranges" },
  { key: "clients", icon: UserCheck, path: "/clients" },
  { key: "smsStats", icon: LineChart, path: "/sms-stats" },
];

const clientTopModules = [
  { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { key: "myNumbers", icon: Phone, path: "/my-numbers" },
  { key: "smsReport", icon: FileBarChart, path: "/sms-cdr" },
  { key: "smsTest", icon: TestTube, path: "/sms-test" },
];

export function MainLayout({ children }: MainLayoutProps) {
  const { t, isRTL, setLanguage, language } = useLanguage();
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isClient = user?.role === "client";
  const isTester = user?.role === "tester";
  const isSubAdmin = user?.role === "sub_admin";
  const isAgent = !isAdmin && !isClient && !isTester && !isSubAdmin;
  const [expandedSections, setExpandedSections] = useState<string[]>([]);
  const [liveClock, setLiveClock] = useState(new Date());
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const { unread, breakdown, recentSmsMessages, permission, notificationsEnabledForCurrentUser, requestPermission, disableNotifications, dismiss, refresh } = useNotifications();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const { data: platformInfoData } = useQuery<any>({
    queryKey: ["/api/platform-info"],
  });

  useEffect(() => {
    const timer = setInterval(() => setLiveClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setExpandedSections([]);
  }, [isAdmin]);

  // --- 5-Minute Inactivity Logout (for Non-Admins) ---
  useEffect(() => {
    if (isAdmin) return; // Admins are excluded from the 5-minute rule

    let timeoutId: NodeJS.Timeout;
    const FIVE_MINUTES = 5 * 60 * 1000;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (logout) logout();
      }, FIVE_MINUTES);
    };

    // Listen to user interactions
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(e => document.addEventListener(e, resetTimer, true));

    // Initialize timer
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach(e => document.removeEventListener(e, resetTimer, true));
    };
  }, [isAdmin, logout]);
  // --------------------------------------------------

  const getInitials = () => {
    if (!user) return "U";
    return `${user.firstName?.charAt(0) || ""}${user.secondName?.charAt(0) || ""}`.toUpperCase() || "U";
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev =>
      prev.includes(section)
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  const standaloneItems = isSubAdmin ? [
    { key: "supportConversations", icon: Headphones, path: "/admin/support-conversations" },
    { key: "smsRanges", icon: Layers, path: "/agent/sms-ranges" },
  ] : isTester ? [
    { key: "dashboard", icon: LayoutDashboard, path: "/tester-dashboard" },
    { key: "smsTest", icon: TestTube, path: "/sms-test" },
  ] : isClient ? [
    { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { key: "myNumbers", icon: PhoneCall, path: "/my-numbers" },
    { key: "smsReport", icon: FileBarChart, path: "/sms-cdr" },
    { key: "smsTest", icon: TestTube, path: "/sms-test" },
  ] : isAdmin ? [
    { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { key: "smsTest", icon: TestTube, path: "/sms-test" },
    { key: "supportConversations", icon: Headphones, path: "/admin/support-conversations" },
  ] : [
    { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { key: "smsTest", icon: TestTube, path: "/sms-test" },
  ];

  const bottomStandaloneItems: { key: string; icon: any; path: string }[] = [];

  const topModules = isSubAdmin ? [] : isTester ? [] : isAdmin ? adminTopModules : isClient ? clientTopModules : agentTopModules;

  const menuSections = isSubAdmin ? [] : (isTester) ? [] : isAdmin ? [
    {
      key: "core",
      icon: Send,
      items: [
        { key: "incomingMessagesUser", icon: Mail, path: "/incoming-messages", adminOnly: false },
        { key: "smsNumbers", icon: PhoneCall, path: "/admin/my-numbers", adminOnly: false },
        { key: "smsRanges", icon: Globe, path: "/admin/sms-ranges", adminOnly: true },
        { key: "smppProviders", icon: Globe, path: "/admin/smpp-providers", adminOnly: true },
        { key: "smppGateway", icon: Globe, path: "/admin/smpp-gateway", adminOnly: true },
      ],
    },
    {
      key: "management",
      icon: Users,
      items: [
        { key: "agents", icon: Users, path: "/users", adminOnly: true },
        { key: "systemAccounts", icon: UserCog, path: "/admin/system-accounts", adminOnly: true },
        { key: "withdrawPayments", icon: Wallet, path: "/admin/withdraw-payments", adminOnly: true },
      ],
    },
    {
      key: "analytics",
      icon: PieChart,
      items: [
        { key: "statistics", icon: BarChart3, path: "/statistics", adminOnly: false },
        { key: "reports", icon: FileText, path: "/reports", adminOnly: true },
      ],
    },
    {
      key: "system",
      icon: Settings,
      items: [
        { key: "announcements", icon: Megaphone, path: "/admin/announcements", adminOnly: true },
        { key: "newsManagement", icon: Newspaper, path: "/admin/news", adminOnly: true },
        { key: "telegramBotSettings", icon: Bot, path: "/telegram-bot-settings", adminOnly: true },
        { key: "platformInformation", icon: Globe, path: "/admin/platform-info", adminOnly: true },
        { key: "http", icon: Globe, path: "/admin/http", adminOnly: true },
        { key: "httpConnection", icon: Wifi, path: "/admin/http-connection", adminOnly: true },
        { key: "apiConnections", icon: Globe, path: "/admin/api-connections", adminOnly: true },
        { key: "httpIncoming", icon: Wifi, path: "/admin/http-incoming", adminOnly: true },
        { key: "incomingMessagesAdmin", icon: Inbox, path: "/admin/incoming-messages", adminOnly: true },
      ],
    },
  ] : isClient ? [] : [
    {
      key: "management",
      icon: Users,
      items: [
        { key: "smsNumbers", icon: PhoneCall, path: "/agent/sms-numbers", adminOnly: false },
        { key: "smsRanges", icon: Layers, path: "/agent/sms-ranges", adminOnly: false },
        { key: "clients", icon: UserCheck, path: "/clients", adminOnly: false },
        { key: "withdrawPayments", icon: Wallet, path: "/agent/withdraw-payments", adminOnly: false },
      ],
    },
    {
      key: "statisticsSection",
      icon: BarChart3,
      items: [
        { key: "smsCdr", icon: FileBarChart, path: "/sms-cdr", adminOnly: false },
        { key: "smsStats", icon: LineChart, path: "/sms-stats", adminOnly: false },
      ],
    },
  ];

  const currentDateTime = formatDateTime(new Date(), language === "ar" ? "ar" : "en");

  const renderSidebarItem = (item: { key: string; icon: any; path: string }, idx?: number) => {
    const isActive = location === item.path;
    return (
      <Link key={item.key} href={item.path}>
        <div
          className={cn(
            "nav-item relative flex items-center rounded-lg cursor-pointer transition-all duration-200 group",
            sidebarOpen ? "gap-3 px-3 py-2.5 mx-2" : "justify-center h-10 w-10 mx-auto my-0.5",
            isActive
              ? "bg-sidebar-primary/20 text-sidebar-primary"
              : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          )}
          data-testid={`menu-${item.key}`}
          data-active={isActive}
        >
          {isActive && sidebarOpen && (
            <span className={cn(
              "absolute top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full bg-sidebar-primary",
              isRTL ? "right-0" : "left-0"
            )} style={{ boxShadow: "0 0 8px hsl(var(--sidebar-primary) / 0.6)" }} />
          )}
          {isActive && !sidebarOpen && (
            <span className="absolute inset-0 rounded-lg bg-sidebar-primary/15" />
          )}
          <item.icon className={cn(
            "shrink-0 transition-all duration-200",
            isActive ? "text-sidebar-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground",
          )} style={{ width: 17, height: 17, strokeWidth: 1.8 }} />
          {sidebarOpen && (
            <span className={cn(
              "text-[0.8rem] font-medium truncate transition-colors",
              isActive ? "text-sidebar-primary" : ""
            )}>
              {t(item.key)}
            </span>
          )}
        </div>
      </Link>
    );
  };

  const renderSidebar = () => (
    <aside
      className={cn(
        "fixed top-0 h-screen flex flex-col z-40 transition-all duration-300 overflow-hidden",
        "border-r",
        sidebarOpen ? "w-60" : "w-[3.5rem]",
        isRTL ? "right-0 border-l border-r-0" : "left-0",
        "bg-sidebar border-sidebar-border"
      )}
    >
      {/* Sidebar Header / Logo */}
      <div className={cn(
        "flex items-center shrink-0 border-b border-sidebar-border/50",
        sidebarOpen ? "gap-2.5 px-4 h-14" : "justify-center h-14"
      )}>
        <img
          src="/express-logo.png"
          alt="Express sms"
          className={`object-contain shrink-0 ${sidebarOpen ? "h-16 w-auto" : "h-10 w-auto"}`}
        />
      </div>

      {/* Scrollable nav content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 space-y-0.5">
        {sidebarOpen && (
          <p className="px-4 pb-1 text-[10px] font-bold uppercase tracking-widest text-sidebar-foreground/30">
            {t("navigationMenu") || "Navigation"}
          </p>
        )}

        {standaloneItems.map((item) => renderSidebarItem(item))}

        {menuSections.map((section) => {
          const filteredItems = section.items.filter(
            (item) => !item.adminOnly || isAdmin
          );
          if (filteredItems.length === 0) return null;

          return (
            <Collapsible
              key={section.key}
              open={expandedSections.includes(section.key)}
              onOpenChange={() => toggleSection(section.key)}
            >
              {sidebarOpen ? (
                <>
                  <CollapsibleTrigger asChild>
                    <div
                      className="nav-item flex items-center justify-between gap-2 px-3 py-2.5 mx-2 rounded-lg cursor-pointer transition-all duration-200 hover:bg-sidebar-accent group"
                      data-testid={`section-${section.key}`}
                    >
                      <div className="flex items-center gap-3">
                        <section.icon className="text-sidebar-foreground/45 group-hover:text-sidebar-foreground/70" style={{ width: 17, height: 17, strokeWidth: 1.8 }} />
                        <span className="text-[0.8rem] font-medium text-sidebar-foreground/60 group-hover:text-sidebar-foreground/80 uppercase tracking-wide">
                          {t(section.key)}
                        </span>
                      </div>
                      <ChevronRight
                        className={cn(
                          "h-3.5 w-3.5 text-sidebar-foreground/30 transition-transform duration-200",
                          expandedSections.includes(section.key) && "rotate-90"
                        )}
                      />
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-0.5 space-y-0.5 ltr:pl-2 rtl:pr-2">
                      {filteredItems.map((item) => {
                        const isActive = location === item.path;
                        return (
                          <Link key={item.key} href={item.path}>
                            <div
                              className={cn(
                                "nav-item relative flex items-center gap-3 px-3 py-2 mx-2 rounded-lg cursor-pointer transition-all duration-200 group",
                                isActive
                                  ? "bg-sidebar-primary/18 text-sidebar-primary"
                                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                              )}
                              data-testid={`menu-${item.key}`}
                              data-active={isActive}
                            >
                              {isActive && (
                                <span className={cn(
                                  "absolute top-1/2 -translate-y-1/2 w-0.5 h-4 rounded-full bg-sidebar-primary",
                                  isRTL ? "right-0" : "left-0"
                                )} />
                              )}
                              <item.icon className={cn(
                                "shrink-0 transition-colors",
                                isActive ? "text-sidebar-primary" : "text-sidebar-foreground/40 group-hover:text-sidebar-foreground/60"
                              )} style={{ width: 15, height: 15, strokeWidth: 1.8 }} />
                              <span className={cn(
                                "text-[0.78rem] font-medium truncate",
                                isActive ? "text-sidebar-primary" : ""
                              )}>
                                {t(item.key)}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </>
              ) : (
                filteredItems.map((item) => renderSidebarItem(item))
              )}
            </Collapsible>
          );
        })}

        {!isAdmin && bottomStandaloneItems.length > 0 && (
          bottomStandaloneItems.map((item) => renderSidebarItem(item))
        )}
      </div>


      {/* User profile at bottom */}
      <div className={cn(
        "shrink-0 border-t border-sidebar-border/50 p-3",
        sidebarOpen ? "flex items-center gap-3" : "flex justify-center"
      )}>
        <div className="relative shrink-0">
          <Avatar className="h-8 w-8">
            <AvatarFallback
              className="text-xs font-bold text-white"
              style={{ background: "linear-gradient(135deg, hsl(var(--sidebar-primary)), hsl(var(--sidebar-primary) / 0.6))" }}
            >
              {getInitials()}
            </AvatarFallback>
          </Avatar>
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-sidebar" />
        </div>
        {sidebarOpen && (
          <div className="flex-1 min-w-0">
            <p className="text-[0.8rem] font-semibold text-sidebar-foreground truncate">
              {user?.username || `${user?.firstName} ${user?.secondName}`}
            </p>
            <p className="text-[0.68rem] text-sidebar-foreground/40 capitalize truncate">{user?.role}</p>
          </div>
        )}
      </div>
    </aside>
  );

  const allNavItems = [
    ...standaloneItems,
    ...menuSections.flatMap(section => section.items.filter(item => !item.adminOnly || isAdmin)),
    ...bottomStandaloneItems,
  ];

  return (
    <div className={cn("min-h-screen bg-background", isRTL && "rtl")}>
      {/* Sidebar */}
      <div className="hidden lg:block">
        {renderSidebar()}
      </div>

      {/* Main content wrapper */}
      <div className={cn(
        "flex flex-col min-h-screen transition-all duration-300",
        "lg:block",
        sidebarOpen
          ? isRTL ? "lg:mr-60" : "lg:ml-60"
          : isRTL ? "lg:mr-14" : "lg:ml-14"
      )}>
        {/* Header */}
        <motion.header
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className={cn(
            "sticky top-0 z-30 h-12 flex items-center border-b",
            "bg-background/90 backdrop-blur-xl border-border/50"
          )}
        >
          <div className="flex items-center flex-1 px-3 gap-2 h-full">
            {/* Mobile logo */}
            <div className="flex items-center gap-2 lg:hidden">
              <img src="/express-logo.png" alt="Express sms" className="h-14 w-auto object-contain" />
            </div>

            {/* Desktop: sidebar toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="hidden lg:flex h-8 w-8 rounded-lg hover:bg-muted/80"
              data-testid="button-toggle-sidebar"
            >
              <Menu className="h-4 w-4" />
            </Button>

            {/* Back button */}
            {location !== "/dashboard" && location !== "/tester-dashboard" && (
              <Link href={isTester ? "/tester-dashboard" : "/dashboard"}>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-muted/80" data-testid="button-back-home">
                  {isRTL ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
                </Button>
              </Link>
            )}

            {/* Clock */}
            <div className="hidden sm:flex items-center gap-1.5 text-[0.7rem] font-mono text-muted-foreground/70 ml-1" data-testid="text-header-clock">
              <span>{(() => {
                const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                const d = liveClock;
                const day = days[d.getDay()];
                const yyyy = d.getFullYear();
                const mm = String(d.getMonth() + 1).padStart(2, "0");
                const dd = String(d.getDate()).padStart(2, "0");
                const hh = String(d.getHours()).padStart(2, "0");
                const min = String(d.getMinutes()).padStart(2, "0");
                const ss = String(d.getSeconds()).padStart(2, "0");
                return `${day} ${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
              })()}</span>
            </div>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-1.5 px-3">
            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg hover:bg-muted/80 relative"
                onClick={async () => {
                  if (permission !== "granted") {
                    await requestPermission();
                  }
                  setNotifOpen((o) => !o);
                  refresh();
                }}
                data-testid="button-notifications-bell"
                title={notificationsEnabledForCurrentUser ? "الإشعارات مفعّلة لحسابك" : "تفعيل الإشعارات لهذا الحساب"}
              >
                <Bell className={`h-4 w-4 ${notificationsEnabledForCurrentUser ? "text-green-500" : ""}`} />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5 shadow-sm">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
                {!notificationsEnabledForCurrentUser && permission !== "denied" && (
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 bg-amber-400 rounded-full border border-background shadow-sm" title="اضغط لتفعيل الإشعارات" />
                )}
              </Button>

              {/* Dropdown panel */}
              {notifOpen && (
                <div className="absolute top-12 right-0 z-[100] w-80 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-fade-in-up">
                  <div className="flex items-center justify-between px-4 py-3.5 border-b border-border bg-muted/30">
                    <span className="text-sm font-semibold flex items-center gap-2">
                      <Bell className="h-4 w-4 text-primary" />
                      الإشعارات
                    </span>
                    {unread > 0 && (
                      <button
                        onClick={() => { dismiss(); setNotifOpen(false); }}
                        className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        تصفير الكل
                      </button>
                    )}
                  </div>

                  {/* Permission status */}
                  {notificationsEnabledForCurrentUser ? (
                    <div className="px-4 py-3 bg-green-500/10 border-b border-green-200/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-green-500 text-base leading-none">🔔</span>
                        <p className="text-xs font-medium text-green-700 dark:text-green-400">الإشعارات مفعّلة لحسابك</p>
                      </div>
                      <button
                        onClick={() => { disableNotifications(); setNotifOpen(false); }}
                        className="text-[11px] text-muted-foreground hover:text-destructive transition-colors border border-border/50 px-2 py-0.5 rounded-md"
                      >
                        تعطيل
                      </button>
                    </div>
                  ) : permission === "granted" ? (
                    <div className="px-4 py-3 bg-blue-500/10 border-b border-blue-200/30 flex items-start gap-2.5">
                      <span className="text-blue-500 text-lg leading-none mt-0.5">ℹ️</span>
                      <div>
                        <p className="text-xs font-medium text-blue-700 dark:text-blue-400">الإشعارات غير مفعّلة لهذا الحساب</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">المتصفح يسمح بالإشعارات لكن لم تفعّلها لهذا الحساب</p>
                        <button
                          onClick={() => requestPermission()}
                          className="mt-1.5 text-[11px] bg-primary text-white px-2.5 py-1 rounded-md font-medium hover:bg-primary/90 transition-colors"
                        >
                          تفعيل لهذا الحساب
                        </button>
                      </div>
                    </div>
                  ) : permission === "denied" ? (
                    <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-200/30 flex items-start gap-2.5">
                      <span className="text-amber-500 text-lg leading-none mt-0.5">⚠️</span>
                      <div>
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">الإشعارات محظورة</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">ادخل على إعدادات المتصفح وأذن بالإشعارات</p>
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-200/30 flex items-start gap-2.5">
                      <span className="text-amber-500 text-lg leading-none mt-0.5">⚠️</span>
                      <div>
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">الإشعارات غير مفعّلة</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">اضغط هنا لتفعيل إشعارات المتصفح لهذا الحساب</p>
                        <button
                          onClick={() => requestPermission()}
                          className="mt-1.5 text-[11px] bg-primary text-white px-2.5 py-1 rounded-md font-medium hover:bg-primary/90 transition-colors"
                        >
                          تفعيل الإشعارات
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Breakdown */}
                  <div className="divide-y divide-border/50">
                    {Object.keys(breakdown).length === 0 ? (
                      <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                        <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
                        لا توجد إشعارات جديدة
                      </div>
                    ) : (
                      <>
                        {breakdown.smsCdr !== undefined && breakdown.smsCdr > 0 && (
                          <div>
                            <div className="flex items-center justify-between px-4 py-2 bg-primary/5 border-b border-border/40">
                              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                                <span>📩</span>
                                <span>رسائل SMS واردة (آخر 24 ساعة)</span>
                              </div>
                              <span className="bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full">
                                {breakdown.smsCdr}
                              </span>
                            </div>
                            {recentSmsMessages.slice(0, 3).map((m: SmsMessage) => (
                              <div key={m.id} className="px-4 py-2.5 border-b border-border/20 hover:bg-muted/40 cursor-default">
                                <div className="flex items-center justify-between mb-1">
                                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                                    <span className="font-semibold text-foreground">{m.cllr || "—"}</span>
                                    <span>←</span>
                                    <span>{m.number || "—"}</span>
                                  </div>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${m.cause === "Success" ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-900/30 text-red-600"}`}>
                                    {m.cause === "Success" ? "✓ نجح" : "✗ فشل"}
                                  </span>
                                </div>
                                <p className="text-xs text-foreground leading-relaxed break-all" dir="auto">
                                  {m.content ? (m.content.length > 80 ? m.content.substring(0, 80) + "…" : m.content) : <span className="italic text-muted-foreground">لا يوجد محتوى</span>}
                                </p>
                                {m.time && (
                                  <p className="text-[10px] text-muted-foreground mt-1">
                                    {new Date(m.time).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                                  </p>
                                )}
                              </div>
                            ))}
                            {breakdown.smsCdr > 3 && (
                              <div className="px-4 py-1.5 text-xs text-muted-foreground text-center">
                                وأيضاً {breakdown.smsCdr - 3} رسالة أخرى
                              </div>
                            )}
                          </div>
                        )}
                        {breakdown.supportChat !== undefined && breakdown.supportChat > 0 && (
                          <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/40">
                            <div className="flex items-center gap-2.5 text-sm">
                              <span className="text-lg">💬</span>
                              <span>رسائل الدعم الفني</span>
                            </div>
                            <span className="bg-violet-100 dark:bg-violet-900/30 text-violet-600 text-xs font-bold px-2 py-0.5 rounded-full">
                              {breakdown.supportChat}
                            </span>
                          </div>
                        )}
                        {breakdown.creditRequests !== undefined && breakdown.creditRequests > 0 && (
                          <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/40">
                            <div className="flex items-center gap-2.5 text-sm">
                              <span className="text-lg">💳</span>
                              <span>طلبات الرصيد</span>
                            </div>
                            <span className="bg-red-100 dark:bg-red-900/30 text-red-600 text-xs font-bold px-2 py-0.5 rounded-full">
                              {breakdown.creditRequests}
                            </span>
                          </div>
                        )}
                        {breakdown.httpIncoming !== undefined && breakdown.httpIncoming > 0 && (
                          <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/40">
                            <div className="flex items-center gap-2.5 text-sm">
                              <span className="text-lg">📨</span>
                              <span>رسائل HTTP واردة</span>
                            </div>
                            <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-600 text-xs font-bold px-2 py-0.5 rounded-full">
                              {breakdown.httpIncoming}
                            </span>
                          </div>
                        )}
                        {breakdown.inactivity !== undefined && breakdown.inactivity > 0 && (
                          <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/40">
                            <div className="flex items-center gap-2.5 text-sm">
                              <span className="text-lg">🔔</span>
                              <span>إشعارات النشاط</span>
                            </div>
                            <span className="bg-amber-100 dark:bg-amber-900/30 text-amber-600 text-xs font-bold px-2 py-0.5 rounded-full">
                              {breakdown.inactivity}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                    <Link href="/incoming-messages" onClick={() => setNotifOpen(false)}>
                      <div className="px-4 py-2 text-center text-[11px] font-medium text-primary hover:bg-primary/5 transition-colors cursor-pointer border-t border-border/50">
                        {isRTL ? "عرض كافة الإشعارات" : "View All Notifications"}
                      </div>
                    </Link>
                  </div>

                  {permission === "granted" && (
                    <div className="px-4 py-2 border-t border-border bg-muted/30 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                      <span className="text-[11px] text-muted-foreground">الإشعارات مفعّلة — تتحدث كل 30 ثانية</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg hover:bg-muted/80"
              onClick={() => {
                if (!document.fullscreenElement) document.documentElement.requestFullscreen();
                else document.exitFullscreen?.();
              }}
            >
              <Maximize className="h-4 w-4" />
            </Button>

            {/* User dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 px-2 h-9 rounded-lg hover:bg-muted/80" data-testid="button-user-menu">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback
                      className="text-[11px] font-bold text-white"
                      style={{ background: "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.6))" }}
                    >
                      {getInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden md:flex flex-col items-start">
                    <span className="text-[0.78rem] font-semibold leading-tight">{user?.username || `${user?.firstName}`}</span>
                    <span className="text-[0.65rem] text-muted-foreground capitalize leading-tight">{user?.role}</span>
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-xl p-1 bg-card shadow-2xl border-border/50">
                <div className="px-3 py-2.5 mb-1 rounded-lg" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.12), hsl(var(--primary) / 0.05))" }}>
                  <p className="text-sm font-bold">{user?.username || `${user?.firstName} ${user?.secondName}`}</p>
                  <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
                </div>
                {!isTester && (
                  <Link href="/my-profile">
                    <DropdownMenuItem className="rounded-lg" data-testid="menu-my-profile">
                      <User className="h-3.5 w-3.5 ltr:mr-2 rtl:ml-2" />
                      {t("myProfile") || "Profile"}
                    </DropdownMenuItem>
                  </Link>
                )}
                {!isTester && (
                  <Link href="/my-activity">
                    <DropdownMenuItem className="rounded-lg" data-testid="menu-my-activity">
                      <Settings className="h-3.5 w-3.5 ltr:mr-2 rtl:ml-2" />
                      {t("myActivity") || "My Activity"}
                    </DropdownMenuItem>
                  </Link>
                )}
                {isAdmin && (
                  <Link href="/users-activity">
                    <DropdownMenuItem className="rounded-lg" data-testid="menu-users-activity">
                      <UsersRound className="h-3.5 w-3.5 ltr:mr-2 rtl:ml-2" />
                      {t("usersActivity") || "Users Activity"}
                    </DropdownMenuItem>
                  </Link>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive rounded-lg" data-testid="menu-logout">
                  <LogOut className="h-3.5 w-3.5 ltr:mr-2 rtl:ml-2" />
                  {isRTL ? "تسجيل خروج" : "Logout"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden h-8 w-8 rounded-lg"
              data-testid="button-mobile-menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </motion.header>

        {/* Admin top nav bar */}
        {isAdmin && topModules.length > 0 && (
          <div className="hidden lg:flex items-center justify-center gap-1 border-b border-border/40 bg-background/60 backdrop-blur-sm px-4 py-1.5">
            {topModules.map((module) => {
              const isActive = location === module.path;
              return (
                <Link key={module.key} href={module.path}>
                  <div
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer transition-all duration-200 text-[0.72rem] font-medium",
                      isActive
                        ? "bg-primary/12 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    )}
                    data-active={isActive}
                  >
                    <module.icon className={cn("shrink-0", isActive ? "text-primary" : "text-muted-foreground")} style={{ width: 14, height: 14, strokeWidth: 1.8 }} />
                    <span>{t(module.key)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Mobile menu overlay */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, x: isRTL ? 280 : -280 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isRTL ? 280 : -280 }}
              className="fixed inset-0 top-12 z-40 bg-sidebar lg:hidden overflow-y-auto"
            >
              <div className="p-4 space-y-1">
                {/* User card */}
                <div className="flex items-center gap-3 p-3 rounded-xl mb-3"
                  style={{ background: "linear-gradient(135deg, hsl(var(--sidebar-primary) / 0.15), hsl(var(--sidebar-primary) / 0.05))", border: "1px solid hsl(var(--sidebar-primary) / 0.2)" }}>
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, hsl(var(--sidebar-primary)), hsl(var(--sidebar-primary) / 0.6))" }}>
                      {getInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-semibold text-sidebar-foreground">{user?.username || `${user?.firstName}`}</p>
                    <p className="text-xs text-sidebar-foreground/50 capitalize">{user?.role}</p>
                  </div>
                </div>

                {allNavItems.map((item) => {
                  const isActive = location === item.path;
                  return (
                    <Link key={item.key} href={item.path}>
                      <div
                        className={cn(
                          "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all",
                          isActive
                            ? "bg-sidebar-primary/20 text-sidebar-primary"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent"
                        )}
                        onClick={() => setMobileMenuOpen(false)}
                        data-testid={`mobile-menu-${item.key}`}
                      >
                        <item.icon style={{ width: 17, height: 17, strokeWidth: 1.8, color: isActive ? "hsl(var(--sidebar-primary))" : "hsl(var(--sidebar-foreground) / 0.5)" }} />
                        <span className="text-[0.85rem] font-medium">{t(item.key)}</span>
                      </div>
                    </Link>
                  );
                })}

                <div className="pt-3 border-t border-sidebar-border/50 mt-3">
                  <button
                    onClick={() => { logout(); setMobileMenuOpen(false); }}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg w-full text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut style={{ width: 17, height: 17, strokeWidth: 1.8 }} />
                    <span className="text-[0.85rem] font-medium">{isRTL ? "تسجيل خروج" : "Logout"}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-5">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <AnnouncementBanner />
            {children}
          </motion.div>

          <div className="mt-8">
            <Footer />
          </div>
        </main>
      </div>
      {isAgent && <SupportChatWidget />}
    </div>
  );
}
