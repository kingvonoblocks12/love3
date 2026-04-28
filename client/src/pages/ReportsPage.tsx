import { useState } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import {
  Copy,
  Printer,
  FileDown,
  FileSpreadsheet,
  FileText,
  Calendar,
  Shield,
  Users,
  Activity,
  Monitor,
  Download,
  CalendarDays,
  Wallet,
  Mail,
  Globe,
  LogIn,
  Smartphone,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDateTime } from "@/lib/utils";

function formatDate(date: string | Date | null | undefined) {
  if (!date) return "-";
  return formatDateTime(date);
}

function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function ReportsPage() {
  const { isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInputValue(d);
  });
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [activeTab, setActiveTab] = useState("login-history");

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ["/api/admin/reports/overview", startDate, endDate],
    queryFn: async () => {
      const startISO = new Date(startDate).toISOString();
      const endISO = new Date(`${endDate}T23:59:59.999`).toISOString();
      const res = await fetch(`/api/admin/reports/overview?startDate=${startISO}&endDate=${endISO}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: agents = [], isLoading: agentsLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/reports/agents"],
  });

  const { data: loginLogs = [], isLoading: loginLoading } = useQuery({
    queryKey: ["/api/admin/reports/login-history", startDate, endDate],
    queryFn: async () => {
      const startISO = new Date(startDate).toISOString();
      const endISO = new Date(`${endDate}T23:59:59.999`).toISOString();
      const res = await fetch(`/api/admin/reports/login-history?startDate=${startISO}&endDate=${endISO}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ["/api/admin/reports/activity", startDate, endDate],
    queryFn: async () => {
      const startISO = new Date(startDate).toISOString();
      const endISO = new Date(`${endDate}T23:59:59.999`).toISOString();
      const res = await fetch(`/api/admin/reports/activity?startDate=${startISO}&endDate=${endISO}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: adminStats, isLoading: adminStatsLoading } = useQuery<{
    smsToday: number;
    yesterdaySms: number;
    smsThisWeek: number;
    paymentThisMonth: number;
    weeklyReports: { weekLabel: string; smsCount: number; payment: number }[];
  }>({
    queryKey: ["/api/admin-dashboard-stats"],
    refetchInterval: 30000,
  });

  const getTableData = () => {
    if (activeTab === "overview" && overview) {
      return {
        headers: ["Metric", "Value"],
        rows: [
          ["Total Users", overview.totalUsers],
          ["Total Agents", overview.totalAgents],
          ["Active Agents", overview.activeAgents],
          ["Total Clients", overview.totalClients],
          ["Active Clients", overview.activeClients],
          ["Total Messages", overview.totalMessages],
          ["Total Numbers", overview.totalNumbers],
          ["Total Ranges", overview.totalRanges],
          ["Total Providers", overview.totalProviders],
          ["Login Count", overview.loginCount],
        ],
      };
    }
    if (activeTab === "agents") {
      return {
        headers: ["Username", "Name", "Email", "Active", "USD Balance", "EUR Balance", "Numbers", "Clients", "Last Login"],
        rows: agents.map((a: any) => [
          a.username, a.name, a.email, a.isActive ? "Yes" : "No",
          a.usdBalance, a.eurBalance, a.numbersCount, a.clientsCount,
          formatDate(a.lastLogin),
        ]),
      };
    }
    if (activeTab === "login-history") {
      return {
        headers: ["Username", "Role", "IP Address", "Device", "Browser", "OS", "Status", "Date"],
        rows: loginLogs.map((l: any) => [
          l.username, l.role, l.ipAddress, l.device, l.browser, l.os, l.status,
          formatDate(l.createdAt),
        ]),
      };
    }
    if (activeTab === "weekly-reports") {
      return {
        headers: ["Week", "SMS Count", "Payment ($)"],
        rows: (adminStats?.weeklyReports ?? []).map((r) => [
          r.weekLabel, r.smsCount.toString(), `$${r.payment.toFixed(2)}`,
        ]),
      };
    }
    if (activeTab === "activity" && activityData) {
      return {
        headers: ["Metric", "Value"],
        rows: [
          ["New Users", activityData.newUsers],
          ["New Agents", activityData.newAgents],
          ["Messages in Period", activityData.messagesInPeriod],
          ["Logins in Period", activityData.loginsInPeriod],
          ["Unique Logins", activityData.uniqueLoginsInPeriod],
          ["Active Ranges", activityData.activeRanges],
          ["Total Numbers", activityData.totalNumbers],
        ],
      };
    }
    return { headers: [], rows: [] };
  };

  const handleCopy = () => {
    const { headers, rows } = getTableData();
    const text = [headers.join("\t"), ...rows.map((r: any[]) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: isRTL ? "تم النسخ" : "Copied", description: isRTL ? "تم نسخ البيانات" : "Data copied to clipboard" });
  };

  const handlePrint = () => window.print();

  const handleCSV = () => {
    const { headers, rows } = getTableData();
    const csv = [headers.join(","), ...rows.map((r: any[]) => r.map((c: any) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `report_${activeTab}_${startDate}_${endDate}.csv`;
    link.click();
  };

  const handleExcel = () => {
    const { headers, rows } = getTableData();
    const tsv = [headers.join("\t"), ...rows.map((r: any[]) => r.join("\t"))].join("\n");
    const blob = new Blob(["\uFEFF" + tsv], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `report_${activeTab}_${startDate}_${endDate}.xls`;
    link.click();
  };

  const handlePDF = () => window.print();

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin": return "default";
      case "sub_admin": return "default";
      case "agent": return "secondary";
      case "client": return "outline";
      default: return "secondary";
    }
  };

  const getRoleLabel = (role: string) => {
    if (isRTL) {
      switch (role) {
        case "admin": return "مدير";
        case "sub_admin": return "مدير فرعي";
        case "agent": return "وكيل";
        case "client": return "عميل";
        default: return role || "-";
      }
    }
    return role || "-";
  };

  return (
    <MainLayout>
      <div className="space-y-4" dir={isRTL ? "rtl" : "ltr"}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold" data-testid="text-reports-title">
                {isRTL ? "التقارير" : "Reports"}
              </h1>
              <p className="text-xs text-muted-foreground">Financial &amp; transaction reports</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-36"
                data-testid="input-start-date"
              />
              <span className="text-muted-foreground text-sm">{isRTL ? "إلى" : "to"}</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-36"
                data-testid="input-end-date"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          <Button size="sm" variant="outline" onClick={handleCopy} data-testid="button-copy">
            <Copy className="h-4 w-4 me-1" />
            {isRTL ? "نسخ" : "Copy"}
          </Button>
          <Button size="sm" variant="outline" onClick={handlePrint} data-testid="button-print">
            <Printer className="h-4 w-4 me-1" />
            {isRTL ? "طباعة" : "Print"}
          </Button>
          <Button size="sm" variant="outline" onClick={handlePDF} data-testid="button-pdf">
            <FileDown className="h-4 w-4 me-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={handleExcel} data-testid="button-excel">
            <FileSpreadsheet className="h-4 w-4 me-1" />
            Excel
          </Button>
          <Button size="sm" variant="outline" onClick={handleCSV} data-testid="button-csv">
            <Download className="h-4 w-4 me-1" />
            CSV
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto gap-1 p-1" data-testid="tabs-reports">
            <TabsTrigger value="login-history" className="gap-1" data-testid="tab-login-history">
              <LogIn className="h-4 w-4" />
              {isRTL ? "سجل الدخول" : "Login History"}
            </TabsTrigger>
            <TabsTrigger value="weekly-reports" className="gap-1" data-testid="tab-weekly-reports">
              <CalendarDays className="h-4 w-4" />
              {isRTL ? "التقارير الأسبوعية" : "Weekly Reports"}
            </TabsTrigger>
            <TabsTrigger value="overview" className="gap-1" data-testid="tab-overview">
              <Shield className="h-4 w-4" />
              {isRTL ? "نظرة عامة" : "Overview"}
            </TabsTrigger>
            <TabsTrigger value="agents" className="gap-1" data-testid="tab-agents">
              <Users className="h-4 w-4" />
              {isRTL ? "الوكلاء" : "Agents"}
            </TabsTrigger>
            <TabsTrigger value="activity" className="gap-1" data-testid="tab-activity">
              <Activity className="h-4 w-4" />
              {isRTL ? "النشاط" : "Activity"}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="login-history" className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Monitor className="h-5 w-5 text-muted-foreground" />
                  {isRTL ? "سجل تسجيل الدخول والأجهزة" : "Login History & Devices"}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {isRTL ? "تتبع عمليات تسجيل الدخول مع عناوين IP والأجهزة" : "Track login attempts with IP addresses and devices"}
                </p>
              </CardHeader>
              <CardContent>
                {loginLoading ? (
                  <div className="space-y-3">
                    {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                  </div>
                ) : loginLogs.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <LogIn className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p>{isRTL ? "لا توجد سجلات دخول" : "No login records found"}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead className="font-semibold">{isRTL ? "اسم المستخدم" : "Username"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الدور" : "Role"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "عنوان IP" : "IP Address"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الجهاز" : "Device"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "المتصفح" : "Browser"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "نظام التشغيل" : "OS"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الحالة" : "Status"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "التاريخ" : "Date"}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loginLogs.map((log: any, idx: number) => (
                          <TableRow key={log.id || idx} data-testid={`row-login-${idx}`}>
                            <TableCell className="font-medium">{log.username || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={getRoleBadgeVariant(log.role)}>
                                {getRoleLabel(log.role)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                                {log.ipAddress || "-"}
                              </code>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
                                <span className="text-sm">{log.device || "-"}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                                <span className="text-sm">{log.browser || "-"}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{log.os || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={log.status === "success" ? "default" : "destructive"} className={log.status === "success" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" : ""}>
                                {log.status === "success" ? (isRTL ? "ناجح" : "Success") : (isRTL ? "فشل" : "Failed")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{formatDate(log.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="weekly-reports" className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarDays className="h-5 w-5 text-muted-foreground" />
                  {isRTL ? "التقارير الأسبوعية (الجمعة - الخميس)" : "Weekly Reports (Friday - Thursday)"}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {isRTL ? "عدد الرسائل والمدفوعات لكل أسبوع" : "SMS count and payment for each week"}
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                  <div className="rounded-md p-3 bg-gradient-to-br from-amber-600 to-yellow-700 text-white">
                    <div className="flex items-center gap-2 mb-1">
                      <Mail className="h-4 w-4 opacity-80" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-90">
                        {isRTL ? "رسائل اليوم" : "SMS TODAY"}
                      </span>
                    </div>
                    {adminStatsLoading ? (
                      <Skeleton className="h-7 w-16 bg-white/20" />
                    ) : (
                      <p className="text-xl font-bold">{(adminStats?.smsToday ?? 0).toLocaleString()}</p>
                    )}
                  </div>
                  <div className="rounded-md p-3 bg-gradient-to-br from-yellow-600 to-amber-700 text-white">
                    <div className="flex items-center gap-2 mb-1">
                      <CalendarDays className="h-4 w-4 opacity-80" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-90">
                        {isRTL ? "رسائل الأسبوع" : "THIS WEEK"}
                      </span>
                    </div>
                    {adminStatsLoading ? (
                      <Skeleton className="h-7 w-16 bg-white/20" />
                    ) : (
                      <p className="text-xl font-bold">{(adminStats?.smsThisWeek ?? 0).toLocaleString()}</p>
                    )}
                  </div>
                  <div className="rounded-md p-3 bg-gradient-to-br from-violet-500 to-purple-600 text-white">
                    <div className="flex items-center gap-2 mb-1">
                      <Wallet className="h-4 w-4 opacity-80" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-90">
                        {isRTL ? "الدفع الشهري" : "MONTHLY PAY"}
                      </span>
                    </div>
                    {adminStatsLoading ? (
                      <Skeleton className="h-7 w-16 bg-white/20" />
                    ) : (
                      <p className="text-xl font-bold">${(adminStats?.paymentThisMonth ?? 0).toFixed(2)}</p>
                    )}
                  </div>
                  <div className="rounded-md p-3 bg-gradient-to-br from-amber-500 to-orange-600 text-white">
                    <div className="flex items-center gap-2 mb-1">
                      <CalendarDays className="h-4 w-4 opacity-80" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-90">
                        {isRTL ? "رسائل أمس" : "YESTERDAY"}
                      </span>
                    </div>
                    {adminStatsLoading ? (
                      <Skeleton className="h-7 w-16 bg-white/20" />
                    ) : (
                      <p className="text-xl font-bold">{(adminStats?.yesterdaySms ?? 0).toLocaleString()}</p>
                    )}
                  </div>
                </div>

                {adminStatsLoading ? (
                  <div className="space-y-3">
                    {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                  </div>
                ) : (adminStats?.weeklyReports ?? []).length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p>{isRTL ? "لا توجد بيانات" : "No data available"}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead className="font-semibold">#</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الأسبوع" : "Week"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "عدد الرسائل" : "SMS Count"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "المدفوعات" : "Payment"}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(adminStats?.weeklyReports ?? []).map((report, idx) => (
                          <TableRow key={idx} data-testid={`row-weekly-report-${idx}`}>
                            <TableCell className="text-muted-foreground font-mono text-sm">{idx + 1}</TableCell>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2">
                                <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
                                {report.weekLabel}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="font-mono">
                                {report.smsCount.toLocaleString()}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                ${report.payment.toFixed(2)}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="overview" className="mt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {overviewLoading ? (
                <div className="col-span-full space-y-3">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
                </div>
              ) : overview ? (
                <>
                  {[
                    { label: isRTL ? "إجمالي المستخدمين" : "Total Users", value: overview.totalUsers, icon: Users },
                    { label: isRTL ? "إجمالي الوكلاء" : "Total Agents", value: overview.totalAgents, icon: Users },
                    { label: isRTL ? "الوكلاء النشطون" : "Active Agents", value: overview.activeAgents, icon: Activity },
                    { label: isRTL ? "إجمالي العملاء" : "Total Clients", value: overview.totalClients, icon: Users },
                    { label: isRTL ? "العملاء النشطون" : "Active Clients", value: overview.activeClients, icon: Activity },
                    { label: isRTL ? "إجمالي الرسائل" : "Total Messages", value: overview.totalMessages, icon: Mail },
                    { label: isRTL ? "إجمالي الأرقام" : "Total Numbers", value: overview.totalNumbers, icon: Smartphone },
                    { label: isRTL ? "إجمالي النطاقات" : "Total Ranges", value: overview.totalRanges, icon: Globe },
                    { label: isRTL ? "إجمالي المزودين" : "Total Providers", value: overview.totalProviders, icon: Shield },
                    { label: isRTL ? "عدد تسجيلات الدخول" : "Login Count", value: overview.loginCount, icon: LogIn },
                  ].map((item, i) => (
                    <Card key={i}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <item.icon className="h-4 w-4 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">{item.label}</p>
                        </div>
                        <p className="text-2xl font-bold">{item.value?.toLocaleString() ?? 0}</p>
                      </CardContent>
                    </Card>
                  ))}
                </>
              ) : null}
            </div>
          </TabsContent>

          <TabsContent value="agents" className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-5 w-5 text-muted-foreground" />
                  {isRTL ? "تقارير الوكلاء" : "Agent Reports"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {agentsLoading ? (
                  <div className="space-y-3">
                    {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                  </div>
                ) : agents.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p>{isRTL ? "لا يوجد وكلاء" : "No agents found"}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead className="font-semibold">{isRTL ? "اسم المستخدم" : "Username"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الاسم" : "Name"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "البريد" : "Email"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الحالة" : "Status"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "رصيد USD" : "USD Balance"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "رصيد EUR" : "EUR Balance"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "الأرقام" : "Numbers"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "العملاء" : "Clients"}</TableHead>
                          <TableHead className="font-semibold">{isRTL ? "آخر دخول" : "Last Login"}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {agents.map((agent: any, idx: number) => (
                          <TableRow key={agent.id || idx} data-testid={`row-agent-${idx}`}>
                            <TableCell className="font-medium">{agent.username || "-"}</TableCell>
                            <TableCell>{agent.name || "-"}</TableCell>
                            <TableCell className="text-sm">{agent.email || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={agent.isActive ? "default" : "secondary"} className={agent.isActive ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" : ""}>
                                {agent.isActive ? (isRTL ? "نشط" : "Active") : (isRTL ? "غير نشط" : "Inactive")}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-sm">${agent.usdBalance}</TableCell>
                            <TableCell className="font-mono text-sm">{agent.eurBalance}</TableCell>
                            <TableCell>{agent.numbersCount}</TableCell>
                            <TableCell>{agent.clientsCount}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{formatDate(agent.lastLogin)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity" className="mt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {activityLoading ? (
                <div className="col-span-full space-y-3">
                  {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
                </div>
              ) : activityData ? (
                <>
                  {[
                    { label: isRTL ? "مستخدمون جدد" : "New Users", value: activityData.newUsers, color: "text-blue-500" },
                    { label: isRTL ? "وكلاء جدد" : "New Agents", value: activityData.newAgents, color: "text-emerald-500" },
                    { label: isRTL ? "الرسائل في الفترة" : "Messages in Period", value: activityData.messagesInPeriod, color: "text-violet-500" },
                    { label: isRTL ? "تسجيلات الدخول" : "Logins in Period", value: activityData.loginsInPeriod, color: "text-amber-500" },
                    { label: isRTL ? "تسجيلات فريدة" : "Unique Logins", value: activityData.uniqueLoginsInPeriod, color: "text-amber-500" },
                    { label: isRTL ? "النطاقات النشطة" : "Active Ranges", value: activityData.activeRanges, color: "text-amber-600" },
                    { label: isRTL ? "إجمالي الأرقام" : "Total Numbers", value: activityData.totalNumbers, color: "text-rose-500" },
                  ].map((item, i) => (
                    <Card key={i}>
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground mb-2">{item.label}</p>
                        <p className={`text-2xl font-bold ${item.color}`}>{item.value?.toLocaleString() ?? 0}</p>
                      </CardContent>
                    </Card>
                  ))}
                </>
              ) : null}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
