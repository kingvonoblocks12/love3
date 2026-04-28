import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Shield, Search, Download, FileSpreadsheet, FileText, AlertTriangle, Activity, RefreshCw, Clock, Globe, Monitor, User,
} from "lucide-react";

type WithdrawLog = {
  id: string;
  userId: string | null;
  username: string | null;
  role: string | null;
  clientId: string | null;
  clientName: string | null;
  rangeId: string | null;
  rangeName: string | null;
  action: string;
  status: string;
  failureReason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  details: string | null;
  createdAt: string;
};

type FailedLoginLog = {
  id: string;
  usernameAttempted: string;
  userId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  failureReason: string;
  attemptsCount: number;
  isBlocked: boolean;
  createdAt: string;
};

function formatDate(dateStr: string) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function getDeviceFromUA(ua: string | null) {
  if (!ua) return "-";
  if (/mobile/i.test(ua)) return "Mobile";
  if (/tablet/i.test(ua)) return "Tablet";
  return "Desktop";
}

function getBrowserFromUA(ua: string | null) {
  if (!ua) return "-";
  const match = ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/);
  return match ? match[0] : "Unknown";
}

export default function SystemLogs() {
  const { t, language } = useLanguage();
  const isRTL = language === "ar";

  const [activeTab, setActiveTab] = useState("withdraw");
  const [searchTerm, setSearchTerm] = useState("");
  const [ipFilter, setIpFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const withdrawQuery = useQuery<WithdrawLog[]>({
    queryKey: ["/api/admin/logs/withdraw", searchTerm, ipFilter, dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.set("search", searchTerm);
      if (ipFilter) params.set("ip", ipFilter);
      if (dateFrom) params.set("startDate", dateFrom);
      if (dateTo) params.set("endDate", dateTo);
      const res = await fetch(`/api/admin/logs/withdraw?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const failedLoginQuery = useQuery<FailedLoginLog[]>({
    queryKey: ["/api/admin/logs/failed-logins", searchTerm, ipFilter, dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.set("search", searchTerm);
      if (ipFilter) params.set("ip", ipFilter);
      if (dateFrom) params.set("startDate", dateFrom);
      if (dateTo) params.set("endDate", dateTo);
      const res = await fetch(`/api/admin/logs/failed-logins?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const exportCSV = (data: any[], filename: string) => {
    if (!data.length) return;
    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(","),
      ...data.map(row => headers.map(h => `"${(row[h] ?? "").toString().replace(/"/g, '""')}"`).join(","))
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async (data: any[], filename: string) => {
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Logs");
      XLSX.writeFile(wb, `${filename}.xlsx`);
    } catch (e) {
      exportCSV(data, filename);
    }
  };

  const exportPDF = async (data: any[], filename: string) => {
    try {
      const { default: jsPDF } = await import("jspdf");
      const doc = new jsPDF({ orientation: "landscape" });
      doc.setFontSize(14);
      doc.text(filename, 14, 15);
      doc.setFontSize(8);
      if (data.length > 0) {
        const headers = Object.keys(data[0]);
        const colWidth = 270 / headers.length;
        let y = 25;
        headers.forEach((h, i) => {
          doc.text(h, 14 + i * colWidth, y);
        });
        y += 5;
        data.slice(0, 50).forEach((row) => {
          if (y > 190) {
            doc.addPage();
            y = 15;
          }
          headers.forEach((h, i) => {
            doc.text(String(row[h] ?? "").substring(0, 25), 14 + i * colWidth, y);
          });
          y += 4;
        });
      }
      doc.save(`${filename}.pdf`);
    } catch (e) {
      exportCSV(data, filename);
    }
  };

  const getWithdrawExportData = () => {
    return (withdrawQuery.data || []).map(log => ({
      Username: log.username || "-",
      Role: log.role || "-",
      Range: log.rangeName || "-",
      Client: log.clientName || "-",
      IP: log.ipAddress || "-",
      Device: getDeviceFromUA(log.userAgent),
      Action: log.action,
      Status: log.status,
      Details: log.details || "-",
      Date: formatDate(log.createdAt),
    }));
  };

  const getFailedLoginExportData = () => {
    return (failedLoginQuery.data || []).map(log => ({
      Username: log.usernameAttempted,
      IP: log.ipAddress || "-",
      Device: getDeviceFromUA(log.userAgent),
      Browser: getBrowserFromUA(log.userAgent),
      Reason: log.failureReason,
      Attempts: log.attemptsCount,
      Blocked: log.isBlocked ? "Yes" : "No",
      Date: formatDate(log.createdAt),
    }));
  };

  const filteredWithdraw = (withdrawQuery.data || []).filter(log => {
    if (statusFilter !== "all" && log.status !== statusFilter) return false;
    return true;
  });

  const filteredFailedLogin = (failedLoginQuery.data || []).filter(log => {
    if (statusFilter !== "all") {
      if (statusFilter === "blocked" && !log.isBlocked) return false;
      if (statusFilter === "unblocked" && log.isBlocked) return false;
    }
    return true;
  });

  const totalWithdraw = withdrawQuery.data?.length || 0;
  const totalFailed = failedLoginQuery.data?.length || 0;
  const blockedIPs = (failedLoginQuery.data || []).filter(l => l.isBlocked).length;

  return (
    <div className={`space-y-4 ${isRTL ? "rtl" : "ltr"}`} dir={isRTL ? "rtl" : "ltr"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Shield className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold" data-testid="text-system-logs-title">
              {isRTL ? "سجلات النظام" : "System Logs"}
            </h1>
            <p className="text-xs text-muted-foreground">Security logs, withdrawals &amp; system events</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-md bg-primary/10">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{isRTL ? "عمليات السحب" : "Withdraw Operations"}</p>
              <p className="text-xl font-bold" data-testid="text-total-withdraw">{totalWithdraw}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-md bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{isRTL ? "محاولات فاشلة" : "Failed Logins"}</p>
              <p className="text-xl font-bold" data-testid="text-total-failed">{totalFailed}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-md bg-orange-500/10">
              <Shield className="h-5 w-5 text-orange-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{isRTL ? "IP محظورة" : "Blocked IPs"}</p>
              <p className="text-xl font-bold" data-testid="text-blocked-ips">{blockedIPs}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={isRTL ? "بحث..." : "Search..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                data-testid="input-log-search"
              />
            </div>
            <Input
              placeholder={isRTL ? "تصفية حسب IP" : "Filter by IP"}
              value={ipFilter}
              onChange={(e) => setIpFilter(e.target.value)}
              className="w-[160px]"
              data-testid="input-ip-filter"
            />
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-[150px]"
              data-testid="input-date-from"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-[150px]"
              data-testid="input-date-to"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
                <SelectValue placeholder={isRTL ? "الحالة" : "Status"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isRTL ? "الكل" : "All"}</SelectItem>
                <SelectItem value="success">{isRTL ? "نجاح" : "Success"}</SelectItem>
                <SelectItem value="failed">{isRTL ? "فشل" : "Failed"}</SelectItem>
                <SelectItem value="blocked">{isRTL ? "محظور" : "Blocked"}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                withdrawQuery.refetch();
                failedLoginQuery.refetch();
              }}
              data-testid="button-refresh-logs"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList>
                <TabsTrigger value="withdraw" data-testid="tab-withdraw-logs">
                  <Activity className="h-4 w-4 mr-1" />
                  {isRTL ? "سجلات السحب" : "Withdraw Logs"}
                </TabsTrigger>
                <TabsTrigger value="failed-login" data-testid="tab-failed-login-logs">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  {isRTL ? "تسجيل دخول فاشل" : "Failed Login Logs"}
                </TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const data = activeTab === "withdraw" ? getWithdrawExportData() : getFailedLoginExportData();
                    exportCSV(data, `${activeTab}-logs`);
                  }}
                  data-testid="button-export-csv"
                >
                  <Download className="h-4 w-4 mr-1" />
                  CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const data = activeTab === "withdraw" ? getWithdrawExportData() : getFailedLoginExportData();
                    exportExcel(data, `${activeTab}-logs`);
                  }}
                  data-testid="button-export-excel"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-1" />
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const data = activeTab === "withdraw" ? getWithdrawExportData() : getFailedLoginExportData();
                    exportPDF(data, `${activeTab}-logs`);
                  }}
                  data-testid="button-export-pdf"
                >
                  <FileText className="h-4 w-4 mr-1" />
                  PDF
                </Button>
              </div>
            </div>

            <TabsContent value="withdraw" className="mt-4">
              {withdrawQuery.isLoading ? (
                <div className="flex items-center justify-center p-8 text-muted-foreground">
                  <RefreshCw className="h-5 w-5 animate-spin mr-2" />
                  {isRTL ? "جاري التحميل..." : "Loading..."}
                </div>
              ) : filteredWithdraw.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-muted-foreground">
                  <Activity className="h-10 w-10 mb-2 opacity-50" />
                  <p>{isRTL ? "لا توجد سجلات سحب" : "No withdraw logs found"}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead><User className="h-4 w-4 inline mr-1" />{isRTL ? "المستخدم" : "Username"}</TableHead>
                        <TableHead>{isRTL ? "الدور" : "Role"}</TableHead>
                        <TableHead>{isRTL ? "الرينج" : "Range"}</TableHead>
                        <TableHead>{isRTL ? "العميل" : "Client"}</TableHead>
                        <TableHead><Globe className="h-4 w-4 inline mr-1" />IP</TableHead>
                        <TableHead><Monitor className="h-4 w-4 inline mr-1" />{isRTL ? "الجهاز" : "Device"}</TableHead>
                        <TableHead>{isRTL ? "العملية" : "Action"}</TableHead>
                        <TableHead>{isRTL ? "الحالة" : "Status"}</TableHead>
                        <TableHead>{isRTL ? "التفاصيل" : "Details"}</TableHead>
                        <TableHead><Clock className="h-4 w-4 inline mr-1" />{isRTL ? "التاريخ" : "Date & Time"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredWithdraw.map((log) => (
                        <TableRow key={log.id} data-testid={`row-withdraw-log-${log.id}`}>
                          <TableCell className="font-medium">{log.username || "-"}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-xs">{log.role || "-"}</Badge>
                          </TableCell>
                          <TableCell>{log.rangeName || "-"}</TableCell>
                          <TableCell>{log.clientName || "-"}</TableCell>
                          <TableCell className="font-mono text-xs">{log.ipAddress || "-"}</TableCell>
                          <TableCell>{getDeviceFromUA(log.userAgent)}</TableCell>
                          <TableCell>{log.action}</TableCell>
                          <TableCell>
                            <Badge
                              variant={log.status === "success" ? "default" : "destructive"}
                              className="text-xs"
                            >
                              {log.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate text-xs">{log.details || "-"}</TableCell>
                          <TableCell className="text-xs whitespace-nowrap">{formatDate(log.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="failed-login" className="mt-4">
              {failedLoginQuery.isLoading ? (
                <div className="flex items-center justify-center p-8 text-muted-foreground">
                  <RefreshCw className="h-5 w-5 animate-spin mr-2" />
                  {isRTL ? "جاري التحميل..." : "Loading..."}
                </div>
              ) : filteredFailedLogin.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-muted-foreground">
                  <AlertTriangle className="h-10 w-10 mb-2 opacity-50" />
                  <p>{isRTL ? "لا توجد محاولات فاشلة" : "No failed login attempts found"}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead><User className="h-4 w-4 inline mr-1" />{isRTL ? "اسم المستخدم" : "Username Attempted"}</TableHead>
                        <TableHead><Globe className="h-4 w-4 inline mr-1" />IP</TableHead>
                        <TableHead><Monitor className="h-4 w-4 inline mr-1" />{isRTL ? "الجهاز" : "Device"}</TableHead>
                        <TableHead>{isRTL ? "المتصفح" : "Browser"}</TableHead>
                        <TableHead>{isRTL ? "سبب الفشل" : "Failure Reason"}</TableHead>
                        <TableHead>{isRTL ? "عدد المحاولات" : "Attempts"}</TableHead>
                        <TableHead>{isRTL ? "الحالة" : "Status"}</TableHead>
                        <TableHead><Clock className="h-4 w-4 inline mr-1" />{isRTL ? "التاريخ" : "Date & Time"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredFailedLogin.map((log) => (
                        <TableRow key={log.id} data-testid={`row-failed-login-${log.id}`}>
                          <TableCell className="font-medium">{log.usernameAttempted}</TableCell>
                          <TableCell className="font-mono text-xs">{log.ipAddress || "-"}</TableCell>
                          <TableCell>{getDeviceFromUA(log.userAgent)}</TableCell>
                          <TableCell>{getBrowserFromUA(log.userAgent)}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                log.failureReason.includes("Blocked") ? "destructive" :
                                log.failureReason.includes("Not Found") ? "secondary" : "outline"
                              }
                              className="text-xs"
                            >
                              {log.failureReason}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-mono">{log.attemptsCount}</TableCell>
                          <TableCell>
                            {log.isBlocked ? (
                              <Badge variant="destructive" className="text-xs">
                                {isRTL ? "محظور" : "Blocked"}
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                {isRTL ? "نشط" : "Active"}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">{formatDate(log.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}