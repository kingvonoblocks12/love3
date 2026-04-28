import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatDateTime } from "@/lib/utils";
import type { HttpEndpoint, HttpIncomingLog, SmsProvider } from "@shared/schema";
import {
  Trash2,
  Copy,
  Eye,
  Globe,
  CheckCircle,
  XCircle,
  Download,
  RefreshCw,
  FileText,
  Wifi,
  Link2,
  Terminal,
  MessageSquare,
  Send,
  Zap,
  ArrowRight,
  Loader2,
} from "lucide-react";

export default function HttpConnectionPage() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const isRtl = language === "ar";
  const [activeTab, setActiveTab] = useState("overview");
  const [showLogDetail, setShowLogDetail] = useState(false);
  const [selectedLog, setSelectedLog] = useState<HttpIncomingLog | null>(null);

  const [logFilters, setLogFilters] = useState({
    endpointId: "",
    status: "",
    ip: "",
    search: "",
    startDate: "",
    endDate: "",
  });

  const [sendForm, setSendForm] = useState({
    providerId: "",
    destination: "",
    message: "",
    senderId: "",
  });

  const { data: endpoints = [], isLoading: endpointsLoading } = useQuery<HttpEndpoint[]>({
    queryKey: ["/api/http-endpoints"],
  });

  const { data: providers = [] } = useQuery<SmsProvider[]>({
    queryKey: ["/api/sms-providers"],
  });

  const { data: smppMessages = [], refetch: refetchSmppMessages } = useQuery<any[]>({
    queryKey: ["/api/http-smpp-messages"],
    refetchInterval: 5000,
  });

  const autoCreateMutation = useMutation({
    mutationFn: async () => {
      const slug = `incoming-${Date.now().toString(36)}`;
      const res = await apiRequest("POST", "/api/http-endpoints", {
        name: `HTTP Incoming Gateway`,
        slug,
        method: "ANY",
        contentType: "application/json",
        authType: "open",
        authToken: "",
        allowedIps: "",
        description: "Auto-generated HTTP incoming endpoint - receives data via msg field",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/http-endpoints"] });
    },
  });

  const hasAutoCreated = useRef(false);
  useEffect(() => {
    if (!endpointsLoading && endpoints.length === 0 && !hasAutoCreated.current && !autoCreateMutation.isPending) {
      hasAutoCreated.current = true;
      autoCreateMutation.mutate();
    }
  }, [endpointsLoading, endpoints.length]);

  const buildLogQueryPath = () => {
    const params = new URLSearchParams();
    if (logFilters.endpointId) params.set("endpointId", logFilters.endpointId);
    if (logFilters.status) params.set("status", logFilters.status);
    if (logFilters.ip) params.set("ip", logFilters.ip);
    if (logFilters.search) params.set("search", logFilters.search);
    if (logFilters.startDate) params.set("startDate", logFilters.startDate);
    if (logFilters.endDate) params.set("endDate", logFilters.endDate);
    const qs = params.toString();
    return `/api/http-incoming-logs${qs ? `?${qs}` : ""}`;
  };

  const logQueryPath = buildLogQueryPath();

  const { data: logs = [], isLoading: logsLoading, refetch: refetchLogs } = useQuery<HttpIncomingLog[]>({
    queryKey: ["/api/http-incoming-logs", logFilters],
    queryFn: async ({ queryKey }) => {
      const res = await fetch(logQueryPath, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    },
    refetchInterval: 5000,
  });

  const clearLogsMutation = useMutation({
    mutationFn: async (endpointId?: string) => {
      const url = endpointId ? `/api/http-incoming-logs?endpointId=${endpointId}` : "/api/http-incoming-logs";
      await apiRequest("DELETE", url);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/http-incoming-logs"] });
      toast({ title: isRtl ? "تم مسح السجلات" : "Logs cleared" });
    },
  });

  const sendSmppMutation = useMutation({
    mutationFn: async (data: { providerId: string; destination: string; message: string; senderId: string }) => {
      const res = await apiRequest("POST", "/api/http-smpp-send", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/http-smpp-messages"] });
      if (data.success) {
        toast({ title: isRtl ? "تم الإرسال بنجاح" : "Message sent successfully" });
        setSendForm(p => ({ ...p, destination: "", message: "" }));
      } else {
        toast({ title: isRtl ? "فشل الإرسال" : "Send failed", description: data.message, variant: "destructive" });
      }
    },
    onError: (err: any) => {
      toast({ title: isRtl ? "خطأ" : "Error", description: err.message, variant: "destructive" });
    },
  });

  const forwardMutation = useMutation({
    mutationFn: async (data: { logId: string; providerId: string; destination: string; senderId: string }) => {
      const res = await apiRequest("POST", "/api/http-smpp-forward", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/http-smpp-messages"] });
      if (data.success) {
        toast({ title: isRtl ? "تم التوجيه بنجاح" : "Forwarded successfully" });
      } else {
        toast({ title: isRtl ? "فشل التوجيه" : "Forward failed", description: data.message, variant: "destructive" });
      }
    },
  });

  const getBaseUrl = () => {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return "";
  };

  const activeEndpoint = endpoints.length > 0 ? endpoints[0] : null;
  const endpointUrl = activeEndpoint ? `${getBaseUrl()}/http/incoming/${activeEndpoint.slug}` : "";

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: isRtl ? "تم النسخ" : "Copied to clipboard" });
  };

  const exportData = (format: "csv" | "json" | "excel", statusFilter?: string) => {
    let filteredLogs = logs;
    if (statusFilter === "SUCCESS") filteredLogs = logs.filter(l => l.status === "SUCCESS");
    if (statusFilter === "FAILED") filteredLogs = logs.filter(l => l.status === "FAILED");

    if (format === "json") {
      const blob = new Blob([JSON.stringify(filteredLogs, null, 2)], { type: "application/json" });
      downloadBlob(blob, `http-logs-${Date.now()}.json`);
    } else if (format === "csv") {
      const headers = ["Time", "IP", "Endpoint", "Method", "Status", "Status Code", "MSG Content", "Error", "User Agent"];
      const rows = filteredLogs.map(l => {
        let msgContent = "";
        try {
          const body = JSON.parse(l.body || "{}");
          msgContent = body.msg || "";
        } catch { msgContent = ""; }
        return [
          new Date(l.createdAt!).toISOString(),
          l.ipAddress,
          l.endpointName,
          l.method,
          l.status,
          l.statusCode,
          msgContent,
          l.errorMessage,
          l.userAgent,
        ];
      });
      const csv = [headers.join(","), ...rows.map(r => r.map(v => `"${String(v || "").replace(/"/g, '""')}"`).join(","))].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, `http-logs-${Date.now()}.csv`);
    } else if (format === "excel") {
      const headers = ["Time", "IP", "Endpoint", "Method", "Status", "Status Code", "MSG Content", "Error"];
      const rows = filteredLogs.map(l => {
        let msgContent = "";
        try {
          const body = JSON.parse(l.body || "{}");
          msgContent = body.msg || "";
        } catch { msgContent = ""; }
        return [
          new Date(l.createdAt!).toISOString(),
          l.ipAddress,
          l.endpointName,
          l.method,
          l.status,
          l.statusCode,
          msgContent,
          l.errorMessage,
        ];
      });
      let html = '<html><head><meta charset="utf-8"></head><body><table><thead><tr>';
      headers.forEach(h => html += `<th>${h}</th>`);
      html += "</tr></thead><tbody>";
      rows.forEach(r => {
        html += "<tr>";
        r.forEach(v => html += `<td>${String(v || "")}</td>`);
        html += "</tr>";
      });
      html += "</tbody></table></body></html>";
      const blob = new Blob([html], { type: "application/vnd.ms-excel" });
      downloadBlob(blob, `http-logs-${Date.now()}.xls`);
    }
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const totalSuccess = endpoints.reduce((sum, e) => sum + (e.totalSuccess || 0), 0);
  const totalFailed = endpoints.reduce((sum, e) => sum + (e.totalFailed || 0), 0);
  const totalRequests = endpoints.reduce((sum, e) => sum + (e.totalRequests || 0), 0);

  const safeParseJson = (str: string) => {
    try { return JSON.parse(str); } catch { return str; }
  };

  const extractMsg = (bodyStr: string, queryStr?: string | null) => {
    try {
      const body = JSON.parse(bodyStr || "{}");
      const query = queryStr ? JSON.parse(queryStr) : {};
      return body.msg || query.msg || body.text || query.text || body.message || query.message || body.content || query.content || body.sms || query.sms || null;
    } catch { return null; }
  };

  const activeProviders = providers.filter(p => p.isActive && p.smppHost && p.systemId);

  const smppSentCount = smppMessages.filter((m: any) => m.smppStatus === "delivered").length;
  const smppFailedCount = smppMessages.filter((m: any) => m.smppStatus === "failed").length;
  const smppPendingCount = smppMessages.filter((m: any) => m.smppStatus === "pending" || m.smppStatus === "sending").length;

  return (
    <MainLayout>
      <div className="p-3 md:p-4 lg:p-6 space-y-4 lg:space-y-6" dir={isRtl ? "rtl" : "ltr"}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <Globe className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold" data-testid="text-page-title">HTTP Connection</h1>
              <p className="text-sm text-muted-foreground">
                {isRtl ? "بوابة استقبال البيانات عبر HTTP وإرسالها عبر SMPP" : "HTTP Incoming Data Gateway with SMPP Forwarding"}
              </p>
            </div>
          </div>
        </div>

        {activeEndpoint && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4 md:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-md bg-primary/10 shrink-0 mt-1">
                  <Link2 className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <h3 className="font-semibold text-base mb-1">
                      {isRtl ? "تم إنشاء رابط HTTP خاص لاستقبال البيانات" : "A dedicated HTTP link has been created to receive data"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {isRtl
                        ? "الرابط يستقبل أي اتصال HTTP (GET أو POST). البيانات لازم تكون داخل خانة باسم msg. يتم توجيه الرسائل تلقائياً عبر SMPP."
                        : "This link accepts any HTTP connection (GET or POST). Data must be sent inside a field named msg. Messages are auto-forwarded via SMPP."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="default" className="shrink-0">
                      <Wifi className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                      {activeEndpoint.isActive ? (isRtl ? "نشط" : "Active") : (isRtl ? "معطل" : "Disabled")}
                    </Badge>
                    <Badge variant="outline" className="shrink-0">{activeEndpoint.method}</Badge>
                    <Badge variant="outline" className="shrink-0">Open Access</Badge>
                    {activeProviders.length > 0 && (
                      <Badge variant="default" className="shrink-0 bg-green-600">
                        <Zap className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                        {isRtl ? `${activeProviders.length} مزود SMPP` : `${activeProviders.length} SMPP Provider${activeProviders.length > 1 ? "s" : ""}`}
                      </Badge>
                    )}
                  </div>

                  <div className="bg-background rounded-md border p-3">
                    <Label className="text-xs text-muted-foreground mb-1 block">
                      {isRtl ? "رابط الاستقبال" : "Endpoint URL"}
                    </Label>
                    <div className="flex items-center gap-2">
                      <code className="text-sm font-mono break-all flex-1 text-primary" data-testid="text-endpoint-url">
                        {endpointUrl}
                      </code>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => copyToClipboard(endpointUrl)}
                        data-testid="button-copy-url"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="bg-background rounded-md border p-3 space-y-3">
                    <div className="flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-muted-foreground" />
                      <Label className="text-xs font-semibold">
                        {isRtl ? "طريقة الإرسال" : "How to Send Data"}
                      </Label>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        {isRtl
                          ? "يتم إرسال البيانات في Body الريكوست. الخانة الأساسية: msg. لإرسال عبر SMPP تلقائياً أضف: to (رقم الوجهة)"
                          : "Send data in the request Body. Required field: msg. For auto SMPP forwarding add: to (destination number)"}
                      </p>
                      <div className="bg-muted rounded-md p-3">
                        <p className="text-[10px] text-muted-foreground mb-1">{isRtl ? "مثال POST مع إرسال SMPP تلقائي:" : "POST Example with auto SMPP forwarding:"}</p>
                        <pre className="text-xs font-mono whitespace-pre-wrap break-all">
{`curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -d '{"msg": "Hello World", "to": "+201234567890"}'`}
                        </pre>
                      </div>
                      <div className="bg-muted rounded-md p-3">
                        <p className="text-[10px] text-muted-foreground mb-1">{isRtl ? "مثال استقبال فقط (بدون SMPP):" : "Receive only (no SMPP):"}</p>
                        <pre className="text-xs font-mono whitespace-pre-wrap break-all">
{`curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -d '{"msg": "Data to store only"}'`}
                        </pre>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 p-2 rounded-md bg-green-500/10 border border-green-500/20">
                      <CheckCircle className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                      <p className="text-xs text-green-700 dark:text-green-400">
                        {isRtl
                          ? "أي بيانات في خانة msg بتوصل مباشرة وبتتسجل. لو فيه خانة to يتم الإرسال عبر SMPP تلقائياً للمزود النشط."
                          : "Any data in msg field is received and logged. If a 'to' field is included, the message is automatically forwarded via SMPP to the active provider."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-background rounded-md border p-3 text-center">
                  <p className="text-xs text-muted-foreground">{isRtl ? "إجمالي الطلبات" : "Total Requests"}</p>
                  <p className="text-xl font-bold" data-testid="text-total-requests">{totalRequests}</p>
                </div>
                <div className="bg-background rounded-md border p-3 text-center">
                  <p className="text-xs text-muted-foreground">{isRtl ? "ناجح" : "Success"}</p>
                  <p className="text-xl font-bold text-green-600" data-testid="text-total-success">{totalSuccess}</p>
                </div>
                <div className="bg-background rounded-md border p-3 text-center">
                  <p className="text-xs text-muted-foreground">{isRtl ? "فاشل" : "Failed"}</p>
                  <p className="text-xl font-bold text-red-600" data-testid="text-total-failed">{totalFailed}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {endpointsLoading && (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              {isRtl ? "جاري إنشاء الرابط..." : "Creating your HTTP link..."}
            </CardContent>
          </Card>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-4 md:w-auto md:inline-flex">
            <TabsTrigger value="overview" className="gap-2" data-testid="tab-overview">
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">{isRtl ? "الرسائل الواردة" : "Incoming"}</span>
            </TabsTrigger>
            <TabsTrigger value="message" className="gap-2" data-testid="tab-message">
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{isRtl ? "الرسائل" : "Message"}</span>
            </TabsTrigger>
            <TabsTrigger value="logs" className="gap-2" data-testid="tab-logs">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">{isRtl ? "السجلات" : "Logs"}</span>
            </TabsTrigger>
            <TabsTrigger value="export" className="gap-2" data-testid="tab-export">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">{isRtl ? "تصدير" : "Export"}</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Incoming Messages */}
          <TabsContent value="overview" className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-lg font-semibold">{isRtl ? "محتوى الرسائل الواردة (msg)" : "Incoming Messages Content (msg)"}</h2>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => refetchLogs()} data-testid="button-refresh-messages">
                  <RefreshCw className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                  {isRtl ? "تحديث" : "Refresh"}
                </Button>
              </div>
            </div>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[160px]">{isRtl ? "الوقت" : "Time"}</TableHead>
                        <TableHead>{isRtl ? "عنوان IP" : "IP"}</TableHead>
                        <TableHead>{isRtl ? "الطريقة" : "Method"}</TableHead>
                        <TableHead className="min-w-[300px]">{isRtl ? "محتوى msg" : "MSG Content"}</TableHead>
                        <TableHead>{isRtl ? "الحالة" : "Status"}</TableHead>
                        <TableHead className="w-[60px]">{isRtl ? "تفاصيل" : "Details"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logsLoading ? (
                        <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{isRtl ? "جاري التحميل..." : "Loading..."}</TableCell></TableRow>
                      ) : logs.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                            <Globe className="h-12 w-12 mx-auto mb-3 opacity-30" />
                            <p className="font-medium">{isRtl ? "لا توجد رسائل واردة بعد" : "No incoming messages yet"}</p>
                            <p className="text-xs mt-1">{isRtl ? "أرسل بيانات على الرابط وستظهر هنا تلقائياً" : "Send data to your endpoint URL and it will appear here automatically"}</p>
                          </TableCell>
                        </TableRow>
                      ) : (
                        logs.map((log) => {
                          const msgContent = extractMsg(log.body || "{}", log.queryParams);
                          return (
                            <TableRow key={log.id} className="cursor-pointer" onClick={() => { setSelectedLog(log); setShowLogDetail(true); }} data-testid={`row-msg-${log.id}`}>
                              <TableCell className="text-xs font-mono">
                                {log.createdAt ? formatDateTime(log.createdAt) : "-"}
                              </TableCell>
                              <TableCell className="text-xs font-mono">{log.ipAddress}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs">{log.method}</Badge>
                              </TableCell>
                              <TableCell className="text-sm">
                                {msgContent ? (
                                  <span className="text-foreground">{msgContent}</span>
                                ) : (
                                  <span className="text-muted-foreground italic text-xs">{isRtl ? "لا يوجد محتوى msg" : "No msg content"}</span>
                                )}
                              </TableCell>
                              <TableCell>
                                {log.status === "SUCCESS" ? (
                                  <Badge variant="default" className="bg-green-600 text-xs">OK</Badge>
                                ) : (
                                  <Badge variant="destructive" className="text-xs">FAIL</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <Button size="icon" variant="ghost" data-testid={`button-view-msg-${log.id}`}>
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
                {logs.length > 0 && (
                  <div className="px-4 py-2 border-t text-xs text-muted-foreground">
                    {isRtl
                      ? `عرض ${logs.length} رسالة (تحديث تلقائي كل 5 ثواني)`
                      : `Showing ${logs.length} messages (auto-refreshing every 5s)`}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 2: Message - SMPP Send & Forward */}
          <TabsContent value="message" className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-lg font-semibold">{isRtl ? "إرسال الرسائل عبر SMPP" : "Send Messages via SMPP"}</h2>
              <Button size="sm" variant="outline" onClick={() => refetchSmppMessages()} data-testid="button-refresh-smpp">
                <RefreshCw className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                {isRtl ? "تحديث" : "Refresh"}
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-background rounded-md border p-3 text-center">
                <p className="text-xs text-muted-foreground">{isRtl ? "تم الإرسال" : "Sent"}</p>
                <p className="text-xl font-bold text-green-600">{smppSentCount}</p>
              </div>
              <div className="bg-background rounded-md border p-3 text-center">
                <p className="text-xs text-muted-foreground">{isRtl ? "فشل" : "Failed"}</p>
                <p className="text-xl font-bold text-red-600">{smppFailedCount}</p>
              </div>
              <div className="bg-background rounded-md border p-3 text-center">
                <p className="text-xs text-muted-foreground">{isRtl ? "قيد الإرسال" : "Pending"}</p>
                <p className="text-xl font-bold text-yellow-600">{smppPendingCount}</p>
              </div>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Send className="h-4 w-4" />
                  {isRtl ? "إرسال رسالة يدوي عبر SMPP" : "Manual SMPP Message Send"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeProviders.length === 0 ? (
                  <div className="flex items-start gap-2 p-3 rounded-md bg-yellow-500/10 border border-yellow-500/20">
                    <XCircle className="h-4 w-4 text-yellow-500 shrink-0 mt-0.5" />
                    <p className="text-sm text-yellow-700 dark:text-yellow-400">
                      {isRtl
                        ? "لا يوجد مزود SMPP نشط. يرجى إضافة وتفعيل مزود SMPP من صفحة المزودين أولاً."
                        : "No active SMPP provider found. Please add and activate an SMPP provider from the Providers page first."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm">{isRtl ? "مزود SMPP" : "SMPP Provider"}</Label>
                      <Select
                        value={sendForm.providerId}
                        onValueChange={(v) => setSendForm(p => ({ ...p, providerId: v }))}
                      >
                        <SelectTrigger data-testid="select-smpp-provider">
                          <SelectValue placeholder={isRtl ? "اختر المزود" : "Select provider"} />
                        </SelectTrigger>
                        <SelectContent>
                          {activeProviders.map(p => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.providerName} ({p.smppHost}:{p.smppPort})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">{isRtl ? "رقم الوجهة" : "Destination Number"}</Label>
                      <Input
                        placeholder={isRtl ? "مثال: +201234567890" : "e.g. +201234567890"}
                        value={sendForm.destination}
                        onChange={(e) => setSendForm(p => ({ ...p, destination: e.target.value }))}
                        data-testid="input-smpp-destination"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">{isRtl ? "معرف المرسل" : "Sender ID"}</Label>
                      <Input
                        placeholder={isRtl ? "اختياري (مثال: MySMS)" : "Optional (e.g. MySMS)"}
                        value={sendForm.senderId}
                        onChange={(e) => setSendForm(p => ({ ...p, senderId: e.target.value }))}
                        data-testid="input-smpp-sender"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label className="text-sm">{isRtl ? "محتوى الرسالة" : "Message Content"}</Label>
                      <Textarea
                        placeholder={isRtl ? "اكتب الرسالة هنا..." : "Type your message here..."}
                        value={sendForm.message}
                        onChange={(e) => setSendForm(p => ({ ...p, message: e.target.value }))}
                        rows={3}
                        data-testid="textarea-smpp-message"
                      />
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{sendForm.message.length} {isRtl ? "حرف" : "chars"}</span>
                        <span>{/[^\x00-\x7f]/.test(sendForm.message) ? "UCS-2" : "GSM"}</span>
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <Button
                        onClick={() => {
                          if (!sendForm.providerId || !sendForm.destination || !sendForm.message) {
                            toast({ title: isRtl ? "يرجى ملء جميع الحقول" : "Please fill all required fields", variant: "destructive" });
                            return;
                          }
                          sendSmppMutation.mutate(sendForm);
                        }}
                        disabled={sendSmppMutation.isPending}
                        data-testid="button-send-smpp"
                      >
                        {sendSmppMutation.isPending ? (
                          <Loader2 className="h-4 w-4 ltr:mr-2 rtl:ml-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                        )}
                        {isRtl ? "إرسال عبر SMPP" : "Send via SMPP"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  {isRtl ? "سجل الرسائل المرسلة عبر SMPP" : "SMPP Sent Messages History"}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[140px]">{isRtl ? "الوقت" : "Time"}</TableHead>
                        <TableHead>{isRtl ? "المزود" : "Provider"}</TableHead>
                        <TableHead>{isRtl ? "المرسل" : "From"}</TableHead>
                        <TableHead>{isRtl ? "الوجهة" : "To"}</TableHead>
                        <TableHead className="min-w-[200px]">{isRtl ? "الرسالة" : "Message"}</TableHead>
                        <TableHead>{isRtl ? "الترميز" : "Encoding"}</TableHead>
                        <TableHead>{isRtl ? "الحالة" : "Status"}</TableHead>
                        <TableHead>{isRtl ? "معرف SMPP" : "SMPP ID"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {smppMessages.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                            <Send className="h-12 w-12 mx-auto mb-3 opacity-30" />
                            <p className="font-medium">{isRtl ? "لا توجد رسائل مرسلة بعد" : "No messages sent yet"}</p>
                            <p className="text-xs mt-1">
                              {isRtl
                                ? "أرسل رسالة من النموذج أعلاه أو عبر HTTP endpoint مع خانة to"
                                : "Send a message from the form above or via HTTP endpoint with a 'to' field"}
                            </p>
                          </TableCell>
                        </TableRow>
                      ) : (
                        smppMessages.map((msg: any) => (
                          <TableRow key={msg.id} data-testid={`row-smpp-${msg.id}`}>
                            <TableCell className="text-xs font-mono">
                              {msg.createdAt ? formatDateTime(msg.createdAt) : "-"}
                            </TableCell>
                            <TableCell className="text-xs">{msg.providerName || "-"}</TableCell>
                            <TableCell className="text-xs font-mono">{msg.sourceAddr || "-"}</TableCell>
                            <TableCell className="text-xs font-mono">{msg.destAddr || "-"}</TableCell>
                            <TableCell className="text-sm max-w-[250px] truncate">{msg.messageContent || "-"}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{msg.encoding || "GSM"}</Badge>
                            </TableCell>
                            <TableCell>
                              {msg.smppStatus === "delivered" ? (
                                <Badge variant="default" className="bg-green-600 text-xs">
                                  <CheckCircle className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                                  {isRtl ? "تم" : "Sent"}
                                </Badge>
                              ) : msg.smppStatus === "failed" ? (
                                <Badge variant="destructive" className="text-xs">
                                  <XCircle className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                                  {isRtl ? "فشل" : "Failed"}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs text-yellow-600">
                                  <Loader2 className="h-3 w-3 ltr:mr-1 rtl:ml-1 animate-spin" />
                                  {isRtl ? "قيد الإرسال" : "Sending"}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-xs font-mono">{msg.smppMessageId || "-"}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                {smppMessages.length > 0 && (
                  <div className="px-4 py-2 border-t text-xs text-muted-foreground">
                    {isRtl
                      ? `عرض ${smppMessages.length} رسالة (تحديث تلقائي كل 5 ثواني)`
                      : `Showing ${smppMessages.length} messages (auto-refreshing every 5s)`}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 3: Live Logs */}
          <TabsContent value="logs" className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-lg font-semibold">{isRtl ? "عارض الطلبات الواردة" : "Incoming Requests Viewer"}</h2>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => refetchLogs()} data-testid="button-refresh-logs">
                  <RefreshCw className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                  {isRtl ? "تحديث" : "Refresh"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { if (confirm(isRtl ? "مسح كل السجلات؟" : "Clear all logs?")) clearLogsMutation.mutate(undefined); }} data-testid="button-clear-logs">
                  <Trash2 className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                  {isRtl ? "مسح" : "Clear"}
                </Button>
              </div>
            </div>

            <Card>
              <CardContent className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div>
                    <Label className="text-xs">{isRtl ? "الحالة" : "Status"}</Label>
                    <Select value={logFilters.status || undefined} onValueChange={(v) => setLogFilters(p => ({ ...p, status: v === "__all__" ? "" : v }))}>
                      <SelectTrigger data-testid="select-filter-status"><SelectValue placeholder={isRtl ? "الكل" : "All"} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">{isRtl ? "الكل" : "All"}</SelectItem>
                        <SelectItem value="SUCCESS">{isRtl ? "ناجح" : "Success"}</SelectItem>
                        <SelectItem value="FAILED">{isRtl ? "فاشل" : "Failed"}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">{isRtl ? "عنوان IP" : "IP Address"}</Label>
                    <Input
                      placeholder={isRtl ? "فلترة بالـ IP" : "Filter by IP"}
                      value={logFilters.ip}
                      onChange={(e) => setLogFilters(p => ({ ...p, ip: e.target.value }))}
                      data-testid="input-filter-ip"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">{isRtl ? "بحث" : "Search"}</Label>
                    <Input
                      placeholder={isRtl ? "بحث..." : "Search..."}
                      value={logFilters.search}
                      onChange={(e) => setLogFilters(p => ({ ...p, search: e.target.value }))}
                      data-testid="input-filter-search"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">{isRtl ? "من" : "From"}</Label>
                    <Input
                      type="date"
                      value={logFilters.startDate}
                      onChange={(e) => setLogFilters(p => ({ ...p, startDate: e.target.value }))}
                      data-testid="input-filter-start"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">{isRtl ? "إلى" : "To"}</Label>
                    <Input
                      type="date"
                      value={logFilters.endDate}
                      onChange={(e) => setLogFilters(p => ({ ...p, endDate: e.target.value }))}
                      data-testid="input-filter-end"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[160px]">{isRtl ? "الوقت" : "Time"}</TableHead>
                        <TableHead>{isRtl ? "عنوان IP" : "IP"}</TableHead>
                        <TableHead>{isRtl ? "الطريقة" : "Method"}</TableHead>
                        <TableHead>{isRtl ? "الحالة" : "Status"}</TableHead>
                        <TableHead>{isRtl ? "الكود" : "Code"}</TableHead>
                        <TableHead>{isRtl ? "محتوى msg" : "MSG"}</TableHead>
                        <TableHead>{isRtl ? "خطأ" : "Error"}</TableHead>
                        <TableHead className="w-[60px]">{isRtl ? "تفاصيل" : "Details"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logsLoading ? (
                        <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{isRtl ? "جاري التحميل..." : "Loading..."}</TableCell></TableRow>
                      ) : logs.length === 0 ? (
                        <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{isRtl ? "لا توجد سجلات" : "No logs found"}</TableCell></TableRow>
                      ) : (
                        logs.map((log) => {
                          const msgContent = extractMsg(log.body || "{}", log.queryParams);
                          return (
                            <TableRow key={log.id} className="cursor-pointer" onClick={() => { setSelectedLog(log); setShowLogDetail(true); }} data-testid={`row-log-${log.id}`}>
                              <TableCell className="text-xs font-mono">
                                {log.createdAt ? formatDateTime(log.createdAt) : "-"}
                              </TableCell>
                              <TableCell className="text-xs font-mono">{log.ipAddress}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs">{log.method}</Badge>
                              </TableCell>
                              <TableCell>
                                {log.status === "SUCCESS" ? (
                                  <Badge variant="default" className="bg-green-600 text-xs">OK</Badge>
                                ) : (
                                  <Badge variant="destructive" className="text-xs">FAIL</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-xs">{log.statusCode}</TableCell>
                              <TableCell className="text-xs max-w-[200px] truncate">
                                {msgContent || <span className="text-muted-foreground">-</span>}
                              </TableCell>
                              <TableCell className="text-xs text-red-500 max-w-[200px] truncate">{log.errorMessage || "-"}</TableCell>
                              <TableCell>
                                <Button size="icon" variant="ghost" data-testid={`button-view-log-${log.id}`}>
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
                {logs.length > 0 && (
                  <div className="px-4 py-2 border-t text-xs text-muted-foreground">
                    {isRtl
                      ? `عرض ${logs.length} سجل (تحديث تلقائي كل 5 ثواني)`
                      : `Showing ${logs.length} log entries (auto-refreshing every 5s)`}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 4: Export */}
          <TabsContent value="export" className="space-y-4">
            <h2 className="text-lg font-semibold">{isRtl ? "تصدير البيانات" : "Export Data"}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{isRtl ? "كل الطلبات" : "All Requests"}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">{logs.length} {isRtl ? "سجل" : "total records"}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => exportData("csv")} data-testid="button-export-csv-all">CSV</Button>
                    <Button size="sm" variant="outline" onClick={() => exportData("json")} data-testid="button-export-json-all">JSON</Button>
                    <Button size="sm" variant="outline" onClick={() => exportData("excel")} data-testid="button-export-excel-all">Excel</Button>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" /> {isRtl ? "الناجح فقط" : "Success Only"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">{logs.filter(l => l.status === "SUCCESS").length} {isRtl ? "سجل" : "records"}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => exportData("csv", "SUCCESS")} data-testid="button-export-csv-success">CSV</Button>
                    <Button size="sm" variant="outline" onClick={() => exportData("json", "SUCCESS")} data-testid="button-export-json-success">JSON</Button>
                    <Button size="sm" variant="outline" onClick={() => exportData("excel", "SUCCESS")} data-testid="button-export-excel-success">Excel</Button>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-red-500" /> {isRtl ? "الفاشل فقط" : "Failed Only"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">{logs.filter(l => l.status === "FAILED").length} {isRtl ? "سجل" : "records"}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => exportData("csv", "FAILED")} data-testid="button-export-csv-failed">CSV</Button>
                    <Button size="sm" variant="outline" onClick={() => exportData("json", "FAILED")} data-testid="button-export-json-failed">JSON</Button>
                    <Button size="sm" variant="outline" onClick={() => exportData("excel", "FAILED")} data-testid="button-export-excel-failed">Excel</Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        <Dialog open={showLogDetail} onOpenChange={setShowLogDetail}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {isRtl ? "تفاصيل الطلب" : "Request Details"}
                {selectedLog?.status === "SUCCESS" ? (
                  <Badge variant="default" className="bg-green-600">OK</Badge>
                ) : (
                  <Badge variant="destructive">FAILED</Badge>
                )}
              </DialogTitle>
            </DialogHeader>
            {selectedLog && (
              <div className="space-y-4">
                {extractMsg(selectedLog.body || "{}", selectedLog.queryParams) && (
                  <div className="p-3 rounded-md bg-primary/10 border border-primary/20">
                    <Label className="text-xs text-primary font-semibold">{isRtl ? "محتوى msg" : "MSG Content"}</Label>
                    <p className="text-sm mt-1 whitespace-pre-wrap break-all">{extractMsg(selectedLog.body || "{}", selectedLog.queryParams)}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <Label className="text-xs text-muted-foreground">{isRtl ? "الوقت" : "Time"}</Label>
                    <p className="font-mono">{selectedLog.createdAt ? formatDateTime(selectedLog.createdAt) : "-"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">{isRtl ? "عنوان IP" : "IP Address"}</Label>
                    <p className="font-mono">{selectedLog.ipAddress}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">{isRtl ? "الطريقة" : "Method"}</Label>
                    <p><Badge variant="outline">{selectedLog.method}</Badge></p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">{isRtl ? "كود الحالة" : "Status Code"}</Label>
                    <p className="font-mono">{selectedLog.statusCode}</p>
                  </div>
                  {selectedLog.errorMessage && (
                    <div className="col-span-2">
                      <Label className="text-xs text-muted-foreground">{isRtl ? "رسالة الخطأ" : "Error Message"}</Label>
                      <p className="text-red-500">{selectedLog.errorMessage}</p>
                    </div>
                  )}
                  <div className="col-span-2">
                    <Label className="text-xs text-muted-foreground">User Agent</Label>
                    <p className="text-xs break-all">{selectedLog.userAgent || "-"}</p>
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground">Headers</Label>
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-48">
                    {JSON.stringify(safeParseJson(selectedLog.headers || "{}"), null, 2)}
                  </pre>
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground">Body / Data</Label>
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-48">
                    {JSON.stringify(safeParseJson(selectedLog.body || "{}"), null, 2)}
                  </pre>
                </div>

                {selectedLog.queryParams && selectedLog.queryParams !== "{}" && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Query Parameters</Label>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-32">
                      {JSON.stringify(safeParseJson(selectedLog.queryParams), null, 2)}
                    </pre>
                  </div>
                )}

                <div>
                  <Label className="text-xs text-muted-foreground">{isRtl ? "الرد" : "Response"}</Label>
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-32">
                    {JSON.stringify(safeParseJson(selectedLog.responseBody || "{}"), null, 2)}
                  </pre>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowLogDetail(false)}>{isRtl ? "إغلاق" : "Close"}</Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (selectedLog) copyToClipboard(JSON.stringify(selectedLog, null, 2));
                }}
              >
                <Copy className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                {isRtl ? "نسخ JSON" : "Copy JSON"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
