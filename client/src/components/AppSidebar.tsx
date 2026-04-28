import { useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import mgsLogo from "@assets/ChatGPT_Image_Feb_16,_2026,_09_35_01_PM_1771270532771.png";
import {
  LayoutDashboard,
  Phone,
  FileText,
  Mail,
  LogOut,
  Users,
  Globe,
  Key,
  Shield,
  Link as LinkIcon,
  PlusCircle,
  List,
  Radio,
  CheckCircle,
  ChevronRight,
  Server,
  UserCircle,
  UserCheck,
  UserCog,
  Clock,
  Newspaper,
  Bot,
  CreditCard,
  Headphones,
  Wifi,
  Settings,
  Database,
  Smartphone,
  Webhook,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

function NewsTicker({ items }: { items: string[] }) {
  const [visible, setVisible] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    if (items.length <= 1) return;
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setVisible(v => (v + 1) % items.length);
        setFade(true);
      }, 350);
    }, 4000);
    return () => clearInterval(interval);
  }, [items.length]);

  if (!items.length) return null;
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 border-t border-sidebar-border/40 min-h-[38px]">
      <Newspaper className="h-3 w-3 text-primary shrink-0" />
      <p
        className="text-[11px] text-sidebar-foreground/80 font-medium leading-tight truncate transition-opacity duration-300"
        style={{ opacity: fade ? 1 : 0 }}
      >
        {items[visible]}
      </p>
    </div>
  );
}

export function AppSidebar() {
  const { t } = useLanguage();
  const { logout, user } = useAuth();
  const [location] = useLocation();
  const [addNumbersOpen, setAddNumbersOpen] = useState(false);

  const { data: platformInfo } = useQuery<any>({ queryKey: ["/api/platform-info"] });
  const tickerEnabled = platformInfo?.sidebarTickerEnabled;
  const tickerItems: string[] = tickerEnabled && platformInfo?.sidebarTickerText
    ? platformInfo.sidebarTickerText.split("\n").map((s: string) => s.trim()).filter(Boolean)
    : [];

  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isAgent = user?.role === "agent";
  const isClient = user?.role === "client";
  const isSubAdmin = user?.role === "sub_admin";

  const navItems = isSubAdmin
    ? [
        { href: "/admin/support-conversations", icon: Headphones, label: t("supportConversations") },
        { href: "/admin/agent-requests", icon: CheckCircle, label: t("agentRequests") },
      ]
    : isAdmin 
    ? [
        { href: "/dashboard", icon: LayoutDashboard, label: t("dashboard") },
        { href: "/numbers", icon: Phone, label: t("numbers") },
        { href: "/incoming-messages", icon: Mail, label: t("incomingMessages") },
      ]
    : isAgent
    ? [
        { href: "/dashboard", icon: LayoutDashboard, label: t("dashboard") },
        { href: "/clients", icon: UserCheck, label: t("manageClients") },
        { href: "/numbers", icon: Phone, label: t("numbers") },
        { href: "/agent/sms-ranges", icon: Radio, label: t("smsRanges") },
        { href: "/incoming-messages", icon: Mail, label: t("incomingMessages") },
        { href: "/request-numbers", icon: FileText, label: t("requestNumbers") },
        { href: "/agent/latest-sources", icon: Smartphone, label: "Latest Sources" },
        { href: "/agentdashboard", icon: Webhook, label: "API & Webhook" },
        { href: "/my-profile", icon: UserCircle, label: t("myProfile") },
      ]
    : [
        { href: "/dashboard", icon: LayoutDashboard, label: t("dashboard") },
        { href: "/my-numbers", icon: Phone, label: t("myNumbers") },
        { href: "/incoming-messages", icon: Mail, label: t("incomingMessages") },
        { href: "/my-profile", icon: UserCircle, label: t("myProfile") },
      ];

  const adminCoreItems = isAdmin ? [
    { href: "/admin", icon: Shield, label: t("dashboard") },
    { href: "/admin/countries", icon: Globe, label: t("addCountries") },
  ] : [];

  const addNumbersSubItems = [
    { href: "/admin/my-numbers", icon: List, label: t("myNumbers") },
    { href: "/admin/sms-ranges", icon: Radio, label: t("smsRanges") },
  ];

  const managementItems = isAdmin ? [
    { href: "/admin/agent-requests", icon: CheckCircle, label: t("agentRequests") },
    { href: "/users", icon: Users, label: t("users") },
    { href: "/admin/system-accounts", icon: UserCog, label: t("systemAccounts") || "حسابات النظام" },
    { href: "/admin/news", icon: Newspaper, label: t("news") },
    { href: "/admin/activation-codes", icon: Key, label: t("createActivationCode") },
    { href: "/credit-billing", icon: CreditCard, label: t("creditBilling") },
    { href: "/telegram-bot-settings", icon: Bot, label: t("telegramBotSettings") },
    { href: "/admin/support-conversations", icon: Headphones, label: t("supportConversations") },
    { href: "/admin/latest-sources", icon: Smartphone, label: "Latest Sources" },
    { href: "/agentdashboard", icon: Webhook, label: "API & Webhook" },
    { href: "/admin/http", icon: Globe, label: "HTTP" },
  ] : [];

  const systemItems = isAdmin ? [
    { href: "/admin/smpp-gateway", icon: Server, label: "SMPP Gateway" },
    { href: "/admin/smpp-providers", icon: Server, label: "Providers SMPP" },
    { href: "/admin/api-integration", icon: LinkIcon, label: t("apiIntegration") },
    { href: "/admin/api-keys", icon: Key, label: t("apiKeyManagement") },
    { href: "/admin/api-connections", icon: LinkIcon, label: t("apiConnections") },
    { href: "/admin/http-connection", icon: Wifi, label: t("httpConnection") },
    { href: "/admin/http-forwarding", icon: Globe, label: "HTTPS Forwarding" },
    { href: "/admin/time-settings", icon: Clock, label: t("timeSettings") },
    { href: "/admin/platform-info", icon: Settings, label: t("platformInformation") || "Platform Information" },
    { href: "/admin/external-database", icon: Database, label: t("externalDatabase") || "External Database" },
  ] : [];

  const renderMenuItems = (items: typeof navItems, testIdPrefix = "nav") => (
    items.map((item) => {
      const isActive = location === item.href;
      return (
        <SidebarMenuItem key={item.href} className="nav-item" data-active={isActive}>
          <SidebarMenuButton
            asChild
            isActive={isActive}
            data-testid={`${testIdPrefix}-${item.href.replace(/\//g, "-").slice(1)}`}
          >
            <a href={item.href}>
              <item.icon className="nav-icon" />
              <span>{item.label}</span>
            </a>
          </SidebarMenuButton>
        </SidebarMenuItem>
      );
    })
  );

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-sidebar-border/50">
        <div className="flex items-center justify-center">
          <img src="/express-logo.png" alt="Express sms" className="h-16 w-auto object-contain" />
        </div>
      </SidebarHeader>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("navigation")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {renderMenuItems(navItems)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        
        {isAdmin && (
          <>
            <SidebarGroup>
              <SidebarGroupLabel>{t("admin")}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {renderMenuItems(adminCoreItems)}

                  <Collapsible
                    open={addNumbersOpen}
                    onOpenChange={setAddNumbersOpen}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem className="nav-item">
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton data-testid="nav-add-numbers">
                          <PlusCircle className="nav-icon" />
                          <span>{t("addNumbers")}</span>
                          <ChevronRight className="ml-auto h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {addNumbersSubItems.map((subItem) => {
                            const isActive = location === subItem.href;
                            return (
                              <SidebarMenuSubItem key={subItem.href} className="nav-item" data-active={isActive}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={isActive}
                                  data-testid={`nav-${subItem.href.replace("/admin/", "")}`}
                                >
                                  <a href={subItem.href}>
                                    <subItem.icon className="nav-icon" />
                                    <span>{subItem.label}</span>
                                  </a>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>{t("management")}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {renderMenuItems(managementItems)}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>{t("system")}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {renderMenuItems(systemItems)}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      {tickerItems.length > 0 && <NewsTicker items={tickerItems} />}

      <SidebarFooter className="p-4 border-t border-sidebar-border/50">
        {user && (
          <div className="mb-3 p-3 rounded-lg bg-sidebar-accent/50 border border-sidebar-border/30">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground shrink-0">
                {(user.firstName?.[0] || "").toUpperCase()}{(user.secondName?.[0] || "").toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{user.firstName} {user.secondName}</p>
                <p className="text-[10px] text-sidebar-foreground/50 truncate">{user.email}</p>
              </div>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-sidebar-foreground/50"
          onClick={logout}
          data-testid="button-logout"
        >
          <LogOut className="nav-icon" />
          {t("logout")}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
