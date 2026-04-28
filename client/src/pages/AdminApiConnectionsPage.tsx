import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  Trash2,
  Loader2,
  Pencil,
  Globe,
  CheckCircle2,
  XCircle,
  Clock,
  Wifi,
  WifiOff,
  Search,
  Download,
  ToggleLeft,
  ToggleRight,
  Key,
  Link2,
  AlertTriangle,
  Shield,
  Zap,
  FileJson,
  Activity,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { formatDateTime, formatTime } from "@/lib/utils";
import type { ApiConnection } from "@shared/schema";

interface TestResult {
  status: string;
  message?: string;
  connection?: ApiConnection;
  diagnostics?: {
    urlValid: boolean;
    tokenValid: boolean;
    dnsResolved: boolean;
    httpReachable: boolean;
    responseTime: number;
    statusCode: number;
    contentType: string;
    responseSize: number;
    headers: Record<string, string>;
    sslValid?: boolean;
    serverInfo?: string;
  };
}

interface FetchResult {
  success: boolean;
  message: string;
  recordsAdded: number;
  totalInResponse?: number;
  httpStatus?: number;
  contentType?: string;
  responseType?: string;
  rawPreview?: any;
  dataStructure?: {
    responseType: string;
    recordsSource?: string;
    totalRecords?: number;
    fields?: { name: string; types: string[] }[];
    totalFields?: number;
    sampleRecords?: any[];
  };
}

export default function AdminApiConnectionsPage() {
  const { t, isRTL } = useLanguage();
  const isRtl = isRTL;
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingConnection, setEditingConnection] = useState<ApiConnection | null>(null);
  const [formName, setFormName] = useState("");
  const [formToken, setFormToken] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [testResults, setTestResults] = useState<Record<string, TestResult>>({});
  const [fetchResults, setFetchResults] = useState<Record<string, FetchResult>>({});
  const [testingIds, setTestingIds] = useState<Record<string, boolean>>({});
  const [fetchingIds, setFetchingIds] = useState<Record<string, boolean>>({});
  const [restartingIds, setRestartingIds] = useState<Record<string, boolean>>({});
  const [sendingBatchIds, setSendingBatchIds] = useState<Record<string, boolean>>({});
  const [batchResults, setBatchResults] = useState<Record<string, { sent: number; failed: number; provider: string }>>({});
  const [batchCount, setBatchCount] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: connections = [], isLoading } = useQuery<ApiConnection[]>({
    queryKey: ["/api/api-connections"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; apiToken: string; apiUrl: string }) => {
      const res = await apiRequest("POST", "/api/api-connections", data);
      return res.json();
    },
    onSuccess: (newConn: ApiConnection) => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
      setIsAddDialogOpen(false);
      resetForm();
      toast({ title: isRtl ? "تم بنجاح" : "Success", description: isRtl ? "تم إضافة الاتصال بنجاح" : "API connection added successfully" });
      if (newConn?.id) {
        setTimeout(() => handleTest(newConn.id), 500);
      }
    },
    onError: () => {
      toast({ title: isRtl ? "خطأ" : "Error", description: isRtl ? "فشل إضافة الاتصال" : "Failed to add API connection", variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/api-connections/${id}/toggle`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name: string; apiToken: string; apiUrl: string } }) => {
      const res = await apiRequest("PATCH", `/api/api-connections/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
      setIsAddDialogOpen(false);
      resetForm();
      toast({ title: isRtl ? "تم بنجاح" : "Success", description: isRtl ? "تم تحديث الاتصال بنجاح" : "API connection updated successfully" });
    },
    onError: () => {
      toast({ title: isRtl ? "خطأ" : "Error", description: isRtl ? "فشل تحديث الاتصال" : "Failed to update API connection", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/api-connections/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
      toast({ title: isRtl ? "تم بنجاح" : "Success", description: isRtl ? "تم الحذف بنجاح" : "API connection deleted" });
    },
  });

  const resetForm = () => {
    setFormName("");
    setFormToken("");
    setFormUrl("");
    setEditingConnection(null);
  };

  const handleSubmit = () => {
    if (!formName.trim() || !formToken.trim() || !formUrl.trim()) {
      toast({ title: isRtl ? "خطأ" : "Error", description: isRtl ? "جميع الحقول مطلوبة" : "All fields are required", variant: "destructive" });
      return;
    }
    if (editingConnection) {
      updateMutation.mutate({ id: editingConnection.id, data: { name: formName, apiToken: formToken, apiUrl: formUrl } });
    } else {
      createMutation.mutate({ name: formName, apiToken: formToken, apiUrl: formUrl });
    }
  };

  const handleTest = async (id: string) => {
    setTestingIds(prev => ({ ...prev, [id]: true }));
    setExpandedId(id);
    try {
      const res = await apiRequest("POST", `/api/api-connections/${id}/test`);
      const result: TestResult = await res.json();
      setTestResults(prev => ({ ...prev, [id]: result }));
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
      if (result.status === "online") {
        toast({ title: isRtl ? "متصل" : "Connected", description: isRtl ? "الاتصال بالـ API ناجح" : "API connection successful" });
      } else {
        toast({ title: isRtl ? "فشل" : "Failed", description: result.message || (isRtl ? "فشل الاتصال" : "Connection failed"), variant: "destructive" });
      }
    } catch (err: any) {
      setTestResults(prev => ({ ...prev, [id]: { status: "error", message: err.message } }));
      toast({ title: isRtl ? "خطأ" : "Error", description: isRtl ? "فشل فحص الاتصال" : "Connection test failed", variant: "destructive" });
    } finally {
      setTestingIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleFetchData = async (id: string) => {
    setFetchingIds(prev => ({ ...prev, [id]: true }));
    setExpandedId(id);
    try {
      const res = await apiRequest("POST", `/api/api-connections/${id}/fetch-data`);
      const result: FetchResult = await res.json();
      setFetchResults(prev => ({ ...prev, [id]: result }));
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/messages/with-users"] });
      if (result.success) {
        toast({ title: isRtl ? "تم بنجاح" : "Success", description: result.message });
      } else {
        toast({ title: isRtl ? "فشل" : "Failed", description: result.message, variant: "destructive" });
      }
    } catch (err: any) {
      setFetchResults(prev => ({ ...prev, [id]: { success: false, message: err.message, recordsAdded: 0 } }));
      toast({ title: isRtl ? "خطأ" : "Error", description: isRtl ? "فشل جلب البيانات" : "Failed to fetch data", variant: "destructive" });
    } finally {
      setFetchingIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleRestartAutoFetch = async (id: string) => {
    setRestartingIds(prev => ({ ...prev, [id]: true }));
    try {
      await apiRequest("POST", `/api/api-connections/${id}/restart-auto-fetch`);
      queryClient.invalidateQueries({ queryKey: ["/api/api-connections"] });
      toast({ title: isRtl ? "تم إعادة التشغيل" : "Restarted", description: isRtl ? "تم إعادة تشغيل المزامنة التلقائية بنجاح" : "Auto-sync restarted successfully" });
    } catch (err: any) {
      toast({ title: isRtl ? "خطأ" : "Error", description: isRtl ? "فشل إعادة تشغيل المزامنة" : "Failed to restart auto-sync", variant: "destructive" });
    } finally {
      setRestartingIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleSendTestBatch = async (id: string) => {
    const count = parseInt(batchCount[id] || "500", 10);
    setSendingBatchIds(prev => ({ ...prev, [id]: true }));
    setExpandedId(id);
    try {
      const res = await apiRequest("POST", `/api/api-connections/${id}/send-test-batch`, { count });
      const result = await res.json();
      if (result.success) {
        setBatchResults(prev => ({ ...prev, [id]: { sent: result.sent, failed: result.failed, provider: result.provider } }));
        queryClient.invalidateQueries({ queryKey: ["/api/admin/http-incoming-messages"] });
        toast({ title: isRtl ? "تم إرسال الرسائل" : "Test Batch Sent", description: isRtl ? `تم إرسال ${result.sent} رسالة اختبار بنجاح` : `Successfully sent ${result.sent} test messages` });
      } else {
        toast({ title: isRtl ? "فشل" : "Failed", description: result.message, variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: isRtl ? "خطأ" : "Error", description: err.message, variant: "destructive" });
    } finally {
      setSendingBatchIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleEdit = (conn: ApiConnection) => {
    setEditingConnection(conn);
    setFormName(conn.name);
    setFormToken(conn.apiToken);
    setFormUrl(conn.apiUrl);
    setIsAddDialogOpen(true);
  };

  const getStatusBadge = (conn: ApiConnection) => {
    const status = conn.status || "offline";
    if (status === "online") {
      return (
        <Badge variant="default" className="bg-green-600 text-white" data-testid={`badge-status-${conn.id}`}>
          <Wifi className="h-3 w-3 mr-1" /> {isRtl ? "متصل" : "Online"}
        </Badge>
      );
    } else if (status === "error") {
      return (
        <Badge variant="destructive" data-testid={`badge-status-${conn.id}`}>
          <XCircle className="h-3 w-3 mr-1" /> {isRtl ? "خطأ" : "Error"}
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" data-testid={`badge-status-${conn.id}`}>
        <WifiOff className="h-3 w-3 mr-1" /> {isRtl ? "غير متصل" : "Offline"}
      </Badge>
    );
  };

  return (
    <MainLayout>
      <div className="space-y-4" dir={isRtl ? "rtl" : "ltr"}>
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Globe className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">API Connections</h1>
              <p className="text-xs text-muted-foreground">
                {isRtl ? "إدارة اتصالات API الخارجية" : "Manage external API connections"}
              </p>
            </div>
          </div>
          <Button
            onClick={() => { resetForm(); setIsAddDialogOpen(true); }}
            data-testid="button-add-api"
          >
            <Plus className="h-4 w-4 mr-2" />
            {isRtl ? "إضافة API" : "Add API"}
          </Button>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-blue-500/10">
                  <Activity className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="text-total-apis">{connections.length}</p>
                  <p className="text-xs text-muted-foreground">{isRtl ? "إجمالي الاتصالات" : "Total Connections"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-green-500/10">
                  <Wifi className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-green-600" data-testid="text-online-apis">
                    {connections.filter(c => c.status === "online").length}
                  </p>
                  <p className="text-xs text-muted-foreground">{isRtl ? "متصل" : "Online"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-red-500/10">
                  <WifiOff className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-600" data-testid="text-offline-apis">
                    {connections.filter(c => c.status !== "online").length}
                  </p>
                  <p className="text-xs text-muted-foreground">{isRtl ? "غير متصل" : "Offline/Error"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                {isRtl ? "اتصالات API" : "API Connections"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : connections.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="font-medium">{isRtl ? "لا توجد اتصالات API" : "No API Connections"}</p>
                  <p className="text-sm mt-1">{isRtl ? 'اضغط "إضافة API" لإضافة اتصال جديد' : 'Click "Add API" to add your first connection'}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {connections.map((conn) => {
                    const isTesting = testingIds[conn.id];
                    const isFetching = fetchingIds[conn.id];
                    const isRestarting = restartingIds[conn.id];
                    const testResult = testResults[conn.id];
                    const fetchResult = fetchResults[conn.id];
                    const isExpanded = expandedId === conn.id;

                    return (
                      <motion.div
                        key={conn.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        <Card className="overflow-visible" data-testid={`card-api-${conn.id}`}>
                          <CardContent className="pt-4 pb-4">
                            <div className="flex flex-col gap-3">
                              <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <div className={`p-2 rounded-md shrink-0 ${conn.status === "online" ? "bg-green-500/10" : "bg-muted"}`}>
                                    {conn.status === "online" ? (
                                      <Wifi className="h-5 w-5 text-green-500" />
                                    ) : (
                                      <WifiOff className="h-5 w-5 text-muted-foreground" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h3 className="font-semibold text-base" data-testid={`text-api-name-${conn.id}`}>{conn.name}</h3>
                                      {getStatusBadge(conn)}
                                      {conn.isActive ? (
                                        <Badge variant="outline" className="text-green-600 border-green-600/30">
                                          {isRtl ? "مفعل" : "Active"}
                                        </Badge>
                                      ) : (
                                        <Badge variant="outline" className="text-muted-foreground">
                                          {isRtl ? "معطل" : "Disabled"}
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                                      <Link2 className="h-3 w-3 shrink-0" />
                                      <span className="truncate font-mono text-xs" data-testid={`text-api-url-${conn.id}`}>{conn.apiUrl}</span>
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5 text-sm text-muted-foreground">
                                      <Key className="h-3 w-3 shrink-0" />
                                      <span className="font-mono text-xs">
                                        {conn.apiToken ? `${conn.apiToken.substring(0, Math.min(8, conn.apiToken.length))}${"*".repeat(Math.max(0, Math.min(20, conn.apiToken.length - 8)))}` : "---"}
                                      </span>
                                    </div>
                                    {conn.lastCheckedAt && (
                                      <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                                        <Clock className="h-3 w-3" />
                                        {isRtl ? "آخر فحص: " : "Last checked: "}
                                        {formatDateTime(conn.lastCheckedAt)}
                                      </div>
                                    )}
                                    {conn.lastError && (
                                      <div className="flex items-center gap-1 mt-1 text-xs text-destructive">
                                        <AlertTriangle className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{conn.lastError}</span>
                                      </div>
                                    )}
                                    {conn.isActive && conn.autoFetch && (
                                      <div className="flex items-center gap-3 mt-2 p-2 rounded-md bg-muted/30 flex-wrap">
                                        <div className="flex items-center gap-2">
                                          <RefreshCw className="h-3 w-3 text-green-500 animate-spin" style={{ animationDuration: '3s' }} />
                                          <span className="text-xs font-medium text-green-600 dark:text-green-400">
                                            {isRtl ? "جلب تلقائي نشط" : "Auto-syncing"}
                                          </span>
                                        </div>
                                        {conn.totalFetched !== null && conn.totalFetched !== undefined && (
                                          <Badge variant="secondary" className="text-xs">
                                            {conn.totalFetched} {isRtl ? "مستخرج" : "fetched"}
                                          </Badge>
                                        )}
                                        {conn.lastFetchedAt && (
                                          <span className="text-xs text-muted-foreground">
                                            {isRtl ? "آخر جلب: " : "Last: "}
                                            {formatTime(conn.lastFetchedAt)}
                                          </span>
                                        )}
                                        <button
                                          onClick={() => handleRestartAutoFetch(conn.id)}
                                          disabled={isRestarting}
                                          title={isRtl ? "إعادة تشغيل المزامنة التلقائية" : "Restart Auto-sync"}
                                          className="ml-auto flex items-center gap-1 text-xs px-2 py-0.5 rounded border border-primary/30 text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
                                          data-testid={`button-restart-autosync-${conn.id}`}
                                        >
                                          {isRestarting
                                            ? <Loader2 className="h-3 w-3 animate-spin" />
                                            : <RefreshCw className="h-3 w-3" />
                                          }
                                          {isRtl ? "إعادة تشغيل" : "Restart"}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0 flex-wrap">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleTest(conn.id)}
                                    disabled={isTesting}
                                    title={isRtl ? "فحص الاتصال" : "Test Connection"}
                                    data-testid={`button-test-${conn.id}`}
                                  >
                                    {isTesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleFetchData(conn.id)}
                                    disabled={isFetching || conn.status !== "online"}
                                    title={isRtl ? "جلب البيانات" : "Fetch Data"}
                                    data-testid={`button-fetch-${conn.id}`}
                                  >
                                    {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => toggleMutation.mutate({ id: conn.id, isActive: !conn.isActive })}
                                    title={conn.isActive ? (isRtl ? "تعطيل" : "Disable") : (isRtl ? "تفعيل" : "Enable")}
                                    data-testid={`button-toggle-${conn.id}`}
                                  >
                                    {conn.isActive ? <ToggleRight className="h-4 w-4 text-green-600" /> : <ToggleLeft className="h-4 w-4" />}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEdit(conn)}
                                    data-testid={`button-edit-${conn.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button variant="ghost" size="icon" data-testid={`button-delete-${conn.id}`}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>{isRtl ? "تأكيد الحذف" : "Confirm Delete"}</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          {isRtl ? "هل أنت متأكد من حذف هذا الاتصال؟ لا يمكن التراجع عن هذا الإجراء." : "Are you sure you want to delete this API connection? This action cannot be undone."}
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>{isRtl ? "إلغاء" : "Cancel"}</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => deleteMutation.mutate(conn.id)}>
                                          {isRtl ? "حذف" : "Delete"}
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </div>

                              {/* ── Send Test Batch ── */}
                              <div className="pt-3 border-t mt-3">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                    <Zap className="h-3 w-3" />
                                    {isRtl ? "إرسال رسائل اختبار:" : "Send test messages:"}
                                  </span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={1000}
                                    value={batchCount[conn.id] ?? "500"}
                                    onChange={e => setBatchCount(prev => ({ ...prev, [conn.id]: e.target.value }))}
                                    className="w-20 text-xs border rounded px-2 py-1 bg-background"
                                    data-testid={`input-batch-count-${conn.id}`}
                                  />
                                  <button
                                    onClick={() => handleSendTestBatch(conn.id)}
                                    disabled={sendingBatchIds[conn.id]}
                                    className="flex items-center gap-1 text-xs px-3 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                                    data-testid={`button-send-batch-${conn.id}`}
                                  >
                                    {sendingBatchIds[conn.id]
                                      ? <><Loader2 className="h-3 w-3 animate-spin" /> {isRtl ? "جاري الإرسال..." : "Sending..."}</>
                                      : <><Zap className="h-3 w-3" /> {isRtl ? "إرسال" : "Send"}</>
                                    }
                                  </button>
                                  {batchResults[conn.id] && (
                                    <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                                      <CheckCircle2 className="h-3 w-3" />
                                      {isRtl
                                        ? `تم: ${batchResults[conn.id].sent} رسالة ✓`
                                        : `Done: ${batchResults[conn.id].sent} sent ✓`
                                      }
                                      {batchResults[conn.id].failed > 0 && (
                                        <span className="text-destructive ml-1">
                                          ({batchResults[conn.id].failed} {isRtl ? "فشل" : "failed"})
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <AnimatePresence>
                                {isExpanded && (testResult || fetchResult) && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="overflow-hidden"
                                  >
                                    <div className="space-y-3 pt-3 border-t">
                                      {testResult && (
                                        <div className={`p-4 rounded-md ${testResult.status === "online" ? "bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800" : "bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800"}`}>
                                          <div className="flex items-center gap-2 mb-3">
                                            {testResult.status === "online" ? (
                                              <CheckCircle2 className="h-5 w-5 text-green-600" />
                                            ) : (
                                              <XCircle className="h-5 w-5 text-destructive" />
                                            )}
                                            <span className="font-semibold text-sm">
                                              {isRtl ? "نتيجة الفحص" : "Test Result"}
                                            </span>
                                            <Badge variant={testResult.status === "online" ? "default" : "destructive"} className={testResult.status === "online" ? "bg-green-600 text-white" : ""}>
                                              {testResult.status === "online" ? (isRtl ? "ناجح" : "PASSED") : (isRtl ? "فاشل" : "FAILED")}
                                            </Badge>
                                          </div>

                                          {testResult.message && (
                                            <p className="text-sm mb-3 text-muted-foreground">{testResult.message}</p>
                                          )}

                                          {testResult.diagnostics && (
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                              <DiagnosticItem
                                                label={isRtl ? "رابط صالح" : "URL Valid"}
                                                value={testResult.diagnostics.urlValid}
                                                isRtl={isRtl}
                                              />
                                              <DiagnosticItem
                                                label={isRtl ? "التوكن صالح" : "Token Valid"}
                                                value={testResult.diagnostics.tokenValid}
                                                isRtl={isRtl}
                                              />
                                              <DiagnosticItem
                                                label={isRtl ? "DNS محلول" : "DNS Resolved"}
                                                value={testResult.diagnostics.dnsResolved}
                                                isRtl={isRtl}
                                              />
                                              <DiagnosticItem
                                                label={isRtl ? "HTTP متاح" : "HTTP Reachable"}
                                                value={testResult.diagnostics.httpReachable}
                                                isRtl={isRtl}
                                              />
                                              {testResult.diagnostics.responseTime > 0 && (
                                                <div className="space-y-1">
                                                  <p className="text-xs text-muted-foreground">{isRtl ? "وقت الاستجابة" : "Response Time"}</p>
                                                  <p className="text-sm font-mono font-medium">{testResult.diagnostics.responseTime}ms</p>
                                                </div>
                                              )}
                                              {testResult.diagnostics.statusCode > 0 && (
                                                <div className="space-y-1">
                                                  <p className="text-xs text-muted-foreground">{isRtl ? "كود الحالة" : "Status Code"}</p>
                                                  <p className={`text-sm font-mono font-medium ${testResult.diagnostics.statusCode >= 200 && testResult.diagnostics.statusCode < 300 ? "text-green-600" : "text-destructive"}`}>
                                                    {testResult.diagnostics.statusCode}
                                                  </p>
                                                </div>
                                              )}
                                              {testResult.diagnostics.contentType && (
                                                <div className="space-y-1">
                                                  <p className="text-xs text-muted-foreground">{isRtl ? "نوع المحتوى" : "Content Type"}</p>
                                                  <p className="text-sm font-mono">{testResult.diagnostics.contentType}</p>
                                                </div>
                                              )}
                                              {testResult.diagnostics.responseSize > 0 && (
                                                <div className="space-y-1">
                                                  <p className="text-xs text-muted-foreground">{isRtl ? "حجم الاستجابة" : "Response Size"}</p>
                                                  <p className="text-sm font-mono">{formatBytes(testResult.diagnostics.responseSize)}</p>
                                                </div>
                                              )}
                                              {testResult.diagnostics.serverInfo && (
                                                <div className="space-y-1 col-span-2">
                                                  <p className="text-xs text-muted-foreground">{isRtl ? "معلومات السيرفر" : "Server Info"}</p>
                                                  <p className="text-sm font-mono">{testResult.diagnostics.serverInfo}</p>
                                                </div>
                                              )}
                                            </div>
                                          )}

                                          {testResult.diagnostics?.headers && Object.keys(testResult.diagnostics.headers).length > 0 && (
                                            <div className="mt-3">
                                              <p className="text-xs font-semibold text-muted-foreground mb-2">{isRtl ? "هيدرات الاستجابة" : "Response Headers"}</p>
                                              <div className="bg-background/50 rounded-md p-2 max-h-32 overflow-y-auto">
                                                {Object.entries(testResult.diagnostics.headers).map(([key, val]) => (
                                                  <div key={key} className="flex gap-2 text-xs font-mono py-0.5">
                                                    <span className="text-muted-foreground">{key}:</span>
                                                    <span className="break-all">{val}</span>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      )}

                                      {fetchResult && (
                                        <div className={`p-4 rounded-md ${fetchResult.success ? "bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800" : "bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800"}`}>
                                          <div className="flex items-center gap-2 mb-3">
                                            <FileJson className="h-5 w-5 text-blue-500" />
                                            <span className="font-semibold text-sm">
                                              {isRtl ? "بيانات API" : "API Data"}
                                            </span>
                                            {fetchResult.httpStatus && (
                                              <Badge variant={fetchResult.httpStatus >= 200 && fetchResult.httpStatus < 300 ? "default" : "destructive"}>
                                                HTTP {fetchResult.httpStatus}
                                              </Badge>
                                            )}
                                          </div>
                                          <p className="text-sm text-muted-foreground mb-3">{fetchResult.message}</p>

                                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                                            {fetchResult.totalInResponse !== undefined && (
                                              <div className="space-y-1">
                                                <p className="text-xs text-muted-foreground">{isRtl ? "إجمالي السجلات" : "Total Records"}</p>
                                                <p className="text-sm font-bold">{fetchResult.totalInResponse}</p>
                                              </div>
                                            )}
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">{isRtl ? "سجلات مضافة" : "Records Added"}</p>
                                              <p className="text-sm font-bold">{fetchResult.recordsAdded}</p>
                                            </div>
                                            {fetchResult.contentType && (
                                              <div className="space-y-1">
                                                <p className="text-xs text-muted-foreground">{isRtl ? "نوع المحتوى" : "Content Type"}</p>
                                                <p className="text-xs font-mono truncate">{fetchResult.contentType.split(';')[0]}</p>
                                              </div>
                                            )}
                                            {fetchResult.dataStructure?.recordsSource && (
                                              <div className="space-y-1">
                                                <p className="text-xs text-muted-foreground">{isRtl ? "مصدر البيانات" : "Data Source"}</p>
                                                <p className="text-xs font-mono">{fetchResult.dataStructure.recordsSource}</p>
                                              </div>
                                            )}
                                          </div>

                                          {fetchResult.dataStructure && (
                                            <div className="mt-3">
                                              <p className="text-xs font-semibold text-muted-foreground mb-2">{isRtl ? "هيكل البيانات" : "Data Structure"}</p>
                                              <div className="bg-background/50 rounded-md p-3">
                                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                                  <Badge variant="outline">{fetchResult.dataStructure.responseType}</Badge>
                                                  {fetchResult.dataStructure.totalFields !== undefined && fetchResult.dataStructure.totalFields > 0 && (
                                                    <span className="text-xs text-muted-foreground">{fetchResult.dataStructure.totalFields} {isRtl ? "حقل" : "fields"}</span>
                                                  )}
                                                  {fetchResult.dataStructure.totalRecords !== undefined && (
                                                    <span className="text-xs text-muted-foreground">{fetchResult.dataStructure.totalRecords} {isRtl ? "سجل" : "records"}</span>
                                                  )}
                                                </div>
                                                {fetchResult.dataStructure.fields && fetchResult.dataStructure.fields.length > 0 && (
                                                  <div className="mb-3">
                                                    <p className="text-xs text-muted-foreground mb-1">{isRtl ? "الحقول المكتشفة" : "Detected Fields"}</p>
                                                    <div className="flex flex-wrap gap-1">
                                                      {fetchResult.dataStructure.fields.map(f => (
                                                        <Badge key={f.name} variant="secondary" className="text-xs font-mono">
                                                          {f.name} <span className="opacity-60 ml-1">({f.types.join('/')})</span>
                                                        </Badge>
                                                      ))}
                                                    </div>
                                                  </div>
                                                )}
                                                {fetchResult.dataStructure.sampleRecords && fetchResult.dataStructure.sampleRecords.length > 0 && (
                                                  <div className="mt-2">
                                                    <p className="text-xs text-muted-foreground mb-1">
                                                      {isRtl ? `عينة بيانات (${fetchResult.dataStructure.sampleRecords.length} سجل)` : `Sample Records (${fetchResult.dataStructure.sampleRecords.length})`}
                                                    </p>
                                                    <div className="overflow-x-auto">
                                                      <table className="w-full text-xs font-mono border-collapse">
                                                        <thead>
                                                          <tr>
                                                            {fetchResult.dataStructure.fields?.map(f => (
                                                              <th key={f.name} className="text-left p-1.5 border-b border-border font-semibold bg-muted/30">{f.name}</th>
                                                            ))}
                                                          </tr>
                                                        </thead>
                                                        <tbody>
                                                          {fetchResult.dataStructure.sampleRecords.map((rec, idx) => (
                                                            <tr key={idx} className="border-b border-border/50">
                                                              {fetchResult.dataStructure?.fields?.map(f => (
                                                                <td key={f.name} className="p-1.5 max-w-[200px] truncate">
                                                                  {rec[f.name] !== undefined && rec[f.name] !== null ? String(rec[f.name]) : '-'}
                                                                </td>
                                                              ))}
                                                            </tr>
                                                          ))}
                                                        </tbody>
                                                      </table>
                                                    </div>
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          )}

                                          {fetchResult.rawPreview && (
                                            <div className="mt-3">
                                              <p className="text-xs font-semibold text-muted-foreground mb-2">{isRtl ? "الاستجابة الكاملة" : "Full Response"}</p>
                                              <pre className="text-xs font-mono bg-background/50 p-3 rounded-md overflow-x-auto max-h-64 border whitespace-pre-wrap break-words">
                                                {typeof fetchResult.rawPreview === "string" ? fetchResult.rawPreview : JSON.stringify(fetchResult.rawPreview, null, 2)}
                                              </pre>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <Dialog open={isAddDialogOpen} onOpenChange={(open) => { setIsAddDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingConnection ? (isRtl ? "تعديل اتصال API" : "Edit API Connection") : (isRtl ? "إضافة اتصال API جديد" : "Add New API Connection")}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{isRtl ? "اسم الاتصال" : "Connection Name"}</Label>
                <Input
                  placeholder={isRtl ? "مثال: API الرسائل" : "e.g. SMS Gateway API"}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  data-testid="input-api-name"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  API Token
                </Label>
                <Input
                  type="password"
                  placeholder={isRtl ? "أدخل توكن API" : "Enter API Token"}
                  value={formToken}
                  onChange={(e) => setFormToken(e.target.value)}
                  data-testid="input-api-token"
                />
                <p className="text-xs text-muted-foreground">
                  {isRtl ? "سيتم إرسال التوكن كـ Bearer Token في هيدر Authorization" : "Token will be sent as Bearer Token in Authorization header"}
                </p>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Link2 className="h-4 w-4" />
                  API URL
                </Label>
                <Input
                  placeholder="https://api.example.com/v1/sms"
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  data-testid="input-api-url"
                />
                <p className="text-xs text-muted-foreground">
                  {isRtl ? "رابط API الكامل (يجب أن يبدأ بـ http:// أو https://)" : "Full API URL (must start with http:// or https://)"}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsAddDialogOpen(false); resetForm(); }}>
                {isRtl ? "إلغاء" : "Cancel"}
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-submit-api"
              >
                {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {editingConnection ? (isRtl ? "تحديث" : "Update") : (isRtl ? "إضافة" : "Add")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}

function DiagnosticItem({ label, value, isRtl }: { label: string; value: boolean; isRtl: boolean }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex items-center gap-1">
        {value ? (
          <CheckCircle2 className="h-4 w-4 text-green-600" />
        ) : (
          <XCircle className="h-4 w-4 text-destructive" />
        )}
        <span className={`text-sm font-medium ${value ? "text-green-600" : "text-destructive"}`}>
          {value ? (isRtl ? "نعم" : "Yes") : (isRtl ? "لا" : "No")}
        </span>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}
