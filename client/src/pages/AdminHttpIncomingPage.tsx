import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Plus, Pencil, Trash2, Loader2, Copy, CheckCircle2,
  Wifi, WifiOff, RefreshCw, Globe, Activity, Shield, Server, Code2,
  AlertTriangle, CheckCircle, XCircle, Clock, MessageSquareText,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface HttpIncomingProvider {
  id: string;
  name: string;
  slug: string;
  token: string;
  ipAddresses: string;
  cliField: string;
  messageField: string;
  uniqueIdField: string;
  isActive: boolean;
  totalReceived: number;
  lastIp: string;
  lastReceivedAt: string | null;
  createdAt: string;
}

interface HttpIncomingMessage {
  id: string;
  providerId: string;
  providerName: string;
  senderIp: string;
  cli: string;
  messageContent: string;
  uniqueId: string;
  isDuplicate: boolean;
  rawBody: string;
  createdAt: string;
}

interface HttpIncomingLog {
  id: string;
  endpointName: string;
  ipAddress: string;
  method: string;
  status: string;
  statusCode: number;
  errorMessage: string;
  body: string;
  responseBody: string;
  userAgent: string;
  createdAt: string;
}

interface CheckIpResult {
  hasTraffic: boolean;
  lastIp: string | null;
  lastReceivedAt: string | null;
  totalReceived: number;
  lastMessageContent: string | null;
  lastMessageCli: string | null;
  recentLogs: { status: string; ip: string; time: string; error: string }[];
}

interface DlrMessage {
  id: string;
  msgid: string;
  number: string;
  message: string;
  status: string;
  rawStatus: string;
  time: string;
  senderIp: string;
  createdAt: string;
}

function DlrStatusBadge({ status }: { status: string }) {
  if (status === "delivered") {
    return (
      <Badge className="gap-1 text-[11px] bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-800">
        <CheckCircle className="h-3 w-3" />Delivered
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge className="gap-1 text-[11px] bg-red-500/10 text-red-600 border-red-200 dark:border-red-800">
        <XCircle className="h-3 w-3" />Failed
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 text-[11px] text-amber-600 border-amber-300">
      <Clock className="h-3 w-3" />Pending
    </Badge>
  );
}

const defaultForm = {
  name: "",
  token: "",
  ipAddresses: "",
  cliField: "cli",
  messageField: "message",
  uniqueIdField: "uuid",
};

function getUnifiedUrl(
  providerId: string,
  token: string,
  cliField = "cli",
  messageField = "message",
  uniqueIdField = "uuid",
) {
  const base = `${window.location.origin}/incoming`;
  const params = new URLSearchParams({ providerId });
  if (token) params.set("token", token);
  // Add field placeholders so the URL is ready to use
  params.set(cliField, "{SENDER}");
  params.set(messageField, "{MESSAGE}");
  params.set(uniqueIdField, "{UNIQUE_ID}");
  return `${base}?${params.toString()}`;
}


function getHttpUrl(slug: string) {
  return `${window.location.origin}/api/incoming/${slug}`;
}

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString();
}

function StatusBadge({ status, code }: { status: string; code?: number }) {
  if (status === "SUCCESS") {
    return (
      <Badge className="text-[10px] gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-800">
        <CheckCircle className="h-3 w-3" />200 OK
      </Badge>
    );
  }
  if (status === "DUPLICATE") {
    return (
      <Badge variant="outline" className="text-[10px] gap-1 text-amber-600 border-amber-300">
        <Clock className="h-3 w-3" />Duplicate
      </Badge>
    );
  }
  const color =
    code === 403 ? "text-red-600 border-red-300 dark:border-red-800" :
    code === 400 ? "text-orange-600 border-orange-300 dark:border-orange-800" :
    code === 404 ? "text-slate-500 border-slate-300" :
    "text-destructive border-destructive/30";
  return (
    <Badge variant="outline" className={cn("text-[10px] gap-1", color)}>
      <XCircle className="h-3 w-3" />{code || "ERR"}
    </Badge>
  );
}

export default function AdminHttpIncomingPage() {
  const { t, isRTL } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState<"providers" | "messages" | "logs" | "dlr">("providers");
  const [form, setForm] = useState(defaultForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [checkIpResult, setCheckIpResult] = useState<CheckIpResult | null>(null);
  const [checkIpProvider, setCheckIpProvider] = useState<HttpIncomingProvider | null>(null);
  const [isCheckIpOpen, setIsCheckIpOpen] = useState(false);
  const [isCheckingIp, setIsCheckingIp] = useState(false);
  const [filterProvider, setFilterProvider] = useState<string>("all");
  const [filterLogProvider, setFilterLogProvider] = useState<string>("all");
  const [filterLogStatus, setFilterLogStatus] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rawBodyMsg, setRawBodyMsg] = useState<HttpIncomingMessage | null>(null);
  const [rawBodyLog, setRawBodyLog] = useState<HttpIncomingLog | null>(null);

  const { data: providers = [], isLoading: loadingProviders } = useQuery<HttpIncomingProvider[]>({
    queryKey: ["/api/admin/http-incoming-providers"],
    refetchInterval: 30000,
  });

  const { data: messages = [], isLoading: loadingMessages } = useQuery<HttpIncomingMessage[]>({
    queryKey: ["/api/admin/http-incoming-messages", filterProvider],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterProvider !== "all") params.set("providerId", filterProvider);
      const res = await fetch(`/api/admin/http-incoming-messages?${params}`, { credentials: "include" });
      return res.json();
    },
    refetchInterval: 5000,
  });

  const selectedLogProvider = providers.find((p) => p.id === filterLogProvider);

  const { data: logs = [], isLoading: loadingLogs, refetch: refetchLogs } = useQuery<HttpIncomingLog[]>({
    queryKey: ["/api/http-incoming-logs", filterLogProvider, filterLogStatus],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterLogProvider !== "all" && selectedLogProvider) {
        params.set("endpointName", selectedLogProvider.name);
      }
      if (filterLogStatus !== "all") params.set("status", filterLogStatus);
      const res = await fetch(`/api/http-incoming-logs?${params}`, { credentials: "include" });
      return res.json();
    },
    enabled: tab === "logs",
    refetchInterval: 10000,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await apiRequest("POST", "/api/admin/http-incoming-providers", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-incoming-providers"] });
      toast({ title: "Provider created successfully" });
      setIsFormOpen(false);
      setForm(defaultForm);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof form> }) => {
      const res = await apiRequest("PUT", `/api/admin/http-incoming-providers/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-incoming-providers"] });
      toast({ title: "Provider updated successfully" });
      setIsFormOpen(false);
      setEditId(null);
      setForm(defaultForm);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/admin/http-incoming-providers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-incoming-providers"] });
      toast({ title: "Provider deleted" });
    },
    onError: () => toast({ title: "Failed to delete provider", variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiRequest("PUT", `/api/admin/http-incoming-providers/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/http-incoming-providers"] }),
  });

  const openAdd = () => {
    setEditId(null);
    setForm(defaultForm);
    setIsFormOpen(true);
  };

  const openEdit = (p: HttpIncomingProvider) => {
    setEditId(p.id);
    setForm({ name: p.name, token: p.token || "", ipAddresses: p.ipAddresses || "", cliField: p.cliField || "cli", messageField: p.messageField || "message", uniqueIdField: p.uniqueIdField || "uuid" });
    setIsFormOpen(true);
  };

  const handleSave = () => {
    if (editId) updateMutation.mutate({ id: editId, data: form });
    else createMutation.mutate(form);
  };

  const handleCheckIp = async (p: HttpIncomingProvider) => {
    setCheckIpProvider(p);
    setIsCheckIpOpen(true);
    setIsCheckingIp(true);
    setCheckIpResult(null);
    try {
      const res = await fetch(`/api/admin/http-incoming-providers/${p.id}/check-ip`, { credentials: "include" });
      const data = await res.json();
      setCheckIpResult(data);
    } catch {
      setCheckIpResult(null);
    } finally {
      setIsCheckingIp(false);
    }
  };

  const [testResults, setTestResults] = useState<Record<string, { status: "connected" | "disconnected" | "error" | null; loading: boolean }>>({});

  const handleTestConnection = async (p: HttpIncomingProvider) => {
    setTestResults(prev => ({ ...prev, [p.id]: { status: null, loading: true } }));
    try {
      const res = await fetch(`/api/admin/http-incoming-providers/${p.id}/test-connection`, { credentials: "include" });
      const data = await res.json();
      setTestResults(prev => ({ ...prev, [p.id]: { status: data.status, loading: false } }));
    } catch {
      setTestResults(prev => ({ ...prev, [p.id]: { status: "error", loading: false } }));
    }
  };

  const copyUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: "HTTP Connection URL copied!" });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const [filterDlrStatus, setFilterDlrStatus] = useState<string>("all");

  const { data: dlrMessages = [], isLoading: loadingDlr, refetch: refetchDlr, isFetching: fetchingDlr } = useQuery<DlrMessage[]>({
    queryKey: ["/api/admin/dlr-messages", filterDlrStatus],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterDlrStatus !== "all") params.set("status", filterDlrStatus);
      const res = await fetch(`/api/admin/dlr-messages?${params}`, { credentials: "include" });
      return res.json();
    },
    enabled: tab === "dlr",
    refetchInterval: tab === "dlr" ? 10000 : false,
  });

  const { data: allDlrMessages = [] } = useQuery<DlrMessage[]>({
    queryKey: ["/api/admin/dlr-messages", "all"],
    queryFn: async () => {
      const res = await fetch("/api/admin/dlr-messages", { credentials: "include" });
      return res.json();
    },
    enabled: tab === "dlr",
    refetchInterval: tab === "dlr" ? 10000 : false,
  });

  const clearDlrMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/admin/dlr-messages");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/dlr-messages"] });
      toast({ title: "All DLR messages cleared" });
    },
    onError: () => toast({ title: "Failed to clear DLR messages", variant: "destructive" }),
  });

  const [pullUrl, setPullUrl] = useState("");
  const [pullMethod, setPullMethod] = useState<"GET" | "POST">("GET");
  const [pullResult, setPullResult] = useState<{
    imported: number; total: number; httpStatus: number; rawPreview: string; errors: string[];
  } | null>(null);

  const pullUrlMutation = useMutation({
    mutationFn: async ({ url, method }: { url: string; method: string }) => {
      const res = await apiRequest("POST", "/api/admin/dlr-messages/pull-url", { url, method });
      return res.json();
    },
    onSuccess: (data) => {
      setPullResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/dlr-messages"] });
      toast({ title: `Imported ${data.imported} of ${data.total} DLR records` });
    },
    onError: (err: any) => toast({ title: err?.message || "Failed to pull from URL", variant: "destructive" }),
  });

  const dlrTotal = allDlrMessages.length;
  const dlrDelivered = allDlrMessages.filter((m) => m.status === "delivered").length;
  const dlrFailed = allDlrMessages.filter((m) => m.status === "failed").length;
  const dlrPending = allDlrMessages.filter((m) => m.status === "pending").length;

  const failedLogs = logs.filter((l) => l.status === "FAILED");
  const rejectedCount = failedLogs.length;

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              HTTP Incoming Providers
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage HTTP providers and monitor incoming SMS messages linked to admin account
            </p>
          </div>
          <div className="flex items-center gap-2">
            {tab === "providers" && (
              <Button onClick={openAdd} className="gap-2">
                <Plus className="h-4 w-4" />
                Add Provider
              </Button>
            )}
            {tab === "logs" && (
              <Button variant="outline" size="sm" className="gap-2" onClick={() => refetchLogs()}>
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            )}
          </div>
        </div>

        {/* Unified endpoint info banner */}
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 flex items-start gap-3">
          <Globe className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-primary">Unified Incoming Endpoint</p>
            <code className="block text-[11px] bg-background/60 px-2 py-1 rounded font-mono text-foreground">
              POST/GET {window.location.origin}/incoming
            </code>
            <p className="text-muted-foreground">Send <code className="bg-muted px-1 rounded">providerId</code> + <code className="bg-muted px-1 rounded">token</code> + <code className="bg-muted px-1 rounded">from</code> + <code className="bg-muted px-1 rounded">text</code> in body or query params. All providers share this single URL.</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border/50">
          {[
            { key: "providers", label: "Providers", icon: Server },
            { key: "messages", label: "Live Monitor", icon: Activity },
            { key: "logs", label: "Request Logs", icon: AlertTriangle },
            { key: "dlr", label: "DLR Reports", icon: MessageSquareText },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key as any)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px",
                tab === key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
              {key === "messages" && messages.length > 0 && (
                <Badge className="text-[10px] px-1.5 py-0 h-4 bg-primary/15 text-primary border-0">
                  {messages.length}
                </Badge>
              )}
              {key === "logs" && tab === "logs" && rejectedCount > 0 && (
                <Badge className="text-[10px] px-1.5 py-0 h-4 bg-red-500/15 text-red-600 border-0">
                  {rejectedCount} rejected
                </Badge>
              )}
              {key === "dlr" && dlrTotal > 0 && (
                <Badge className="text-[10px] px-1.5 py-0 h-4 bg-primary/15 text-primary border-0">
                  {dlrTotal}
                </Badge>
              )}
            </button>
          ))}
        </div>

        {/* Providers Tab */}
        {tab === "providers" && (
          <div className="rounded-xl border border-border/50 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead>Provider Name</TableHead>
                  <TableHead>IP Whitelist</TableHead>
                  <TableHead>Fields</TableHead>
                  <TableHead>HTTP Endpoint</TableHead>
                  <TableHead>Traffic</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingProviders ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}><div className="h-4 bg-muted/50 rounded animate-pulse w-20" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : providers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      <Globe className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p>No providers yet. Click "Add Provider" to get started.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  providers.map((p) => {
                    const unifiedUrl = getUnifiedUrl(p.id, p.token || "", p.cliField || "cli", p.messageField || "message", p.uniqueIdField || "uuid");
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>
                          {p.ipAddresses ? (
                            <div className="flex flex-col gap-0.5">
                              {p.ipAddresses.split(/[\n,]/).filter(Boolean).slice(0, 3).map((ip, i) => (
                                <code key={i} className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">{ip.trim()}</code>
                              ))}
                              {p.ipAddresses.split(/[\n,]/).filter(Boolean).length > 3 && (
                                <span className="text-[10px] text-muted-foreground">+{p.ipAddresses.split(/[\n,]/).filter(Boolean).length - 3} more</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-amber-600 text-xs flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />Any IP
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5 text-[11px]">
                            <div><span className="text-muted-foreground">CLI:</span> <code className="bg-muted px-1 rounded">{p.cliField}</code></div>
                            <div><span className="text-muted-foreground">Msg:</span> <code className="bg-muted px-1 rounded">{p.messageField}</code></div>
                            <div><span className="text-muted-foreground">ID:</span> <code className="bg-muted px-1 rounded">{p.uniqueIdField}</code></div>
                            {p.token && <div><span className="text-muted-foreground">Token:</span> <code className="bg-muted px-1 rounded text-primary">••••••</code></div>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-1">
                              <span className="text-[9px] font-semibold text-primary uppercase tracking-wide">Unified</span>
                              <Badge variant="outline" className="text-[9px] h-4 px-1 text-green-600 border-green-600/40">NEW</Badge>
                            </div>
                            <div className="flex items-center gap-1.5 max-w-[240px]">
                              <code className="text-[9px] bg-primary/10 text-primary px-2 py-1 rounded break-all flex-1 leading-tight">{unifiedUrl}</code>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 shrink-0"
                                onClick={() => copyUrl(unifiedUrl, p.id)}
                              >
                                {copiedId === p.id ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                              </Button>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs space-y-0.5">
                            <div className="font-medium">{p.totalReceived || 0} msgs</div>
                            {p.lastIp && <div className="text-muted-foreground font-mono text-[10px]">{p.lastIp}</div>}
                            {p.lastReceivedAt && <div className="text-muted-foreground text-[10px]">{formatDate(p.lastReceivedAt)}</div>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1.5">
                            <button
                              onClick={() => toggleMutation.mutate({ id: p.id, isActive: !p.isActive })}
                              className="focus:outline-none w-fit"
                            >
                              {p.isActive ? (
                                <Badge className="gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-500/20 cursor-pointer">
                                  <Wifi className="h-3 w-3" />Active
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="gap-1 text-muted-foreground hover:bg-muted cursor-pointer">
                                  <WifiOff className="h-3 w-3" />Inactive
                                </Badge>
                              )}
                            </button>
                            {testResults[p.id] && (
                              testResults[p.id].loading ? (
                                <Badge variant="outline" className="gap-1 text-muted-foreground w-fit">
                                  <Loader2 className="h-3 w-3 animate-spin" />Testing…
                                </Badge>
                              ) : testResults[p.id].status === "connected" ? (
                                <Badge className="gap-1 bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-800 w-fit">
                                  <CheckCircle className="h-3 w-3" />Connected
                                </Badge>
                              ) : testResults[p.id].status === "disconnected" ? (
                                <Badge variant="outline" className="gap-1 text-amber-600 border-amber-300 dark:border-amber-700 w-fit">
                                  <XCircle className="h-3 w-3" />Disconnected
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="gap-1 text-red-600 border-red-300 dark:border-red-800 w-fit">
                                  <AlertTriangle className="h-3 w-3" />Error
                                </Badge>
                              )
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs gap-1"
                              onClick={() => handleTestConnection(p)}
                              disabled={testResults[p.id]?.loading}
                            >
                              {testResults[p.id]?.loading
                                ? <Loader2 className="h-3 w-3 animate-spin" />
                                : <Activity className="h-3 w-3" />}
                              Test
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1" onClick={() => handleCheckIp(p)}>
                              <Shield className="h-3 w-3" />Check IP
                            </Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(p)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Provider</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will delete <strong>{p.name}</strong> and all its messages. This cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive hover:bg-destructive/90"
                                    onClick={() => deleteMutation.mutate(p.id)}
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Messages Tab */}
        {tab === "messages" && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={filterProvider}
                onChange={(e) => setFilterProvider(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Providers</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Auto-refreshing every 5 seconds
              </div>
              {loadingMessages && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>

            <div className="rounded-xl border border-border/50 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Time</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>From (CLI)</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Unique ID</TableHead>
                    <TableHead>Sender IP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                        <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        <p>No messages received yet. Waiting for incoming data...</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    messages.map((msg) => (
                      <TableRow key={msg.id} className={msg.isDuplicate ? "opacity-60" : ""}>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(msg.createdAt)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{msg.providerName}</Badge>
                        </TableCell>
                        <TableCell>
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{msg.cli || "—"}</code>
                        </TableCell>
                        <TableCell className="max-w-[200px]">
                          <p className="text-sm truncate" title={msg.messageContent}>{msg.messageContent || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <code className="text-[11px] text-muted-foreground">{msg.uniqueId || "—"}</code>
                        </TableCell>
                        <TableCell>
                          <code className="text-[11px] font-mono">{msg.senderIp}</code>
                        </TableCell>
                        <TableCell>
                          {msg.isDuplicate ? (
                            <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">Duplicate</Badge>
                          ) : (
                            <Badge className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-800">New</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {msg.rawBody && (
                            <Button size="icon" variant="ghost" className="h-6 w-6" title="View raw body" onClick={() => setRawBodyMsg(msg)}>
                              <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Request Logs Tab */}
        {tab === "logs" && (
          <div className="space-y-3">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Total Requests", value: logs.length, color: "text-foreground", icon: Activity },
                { label: "Accepted", value: logs.filter(l => l.status === "SUCCESS" || l.status === "DUPLICATE").length, color: "text-emerald-600", icon: CheckCircle },
                { label: "Rejected", value: rejectedCount, color: "text-red-600", icon: XCircle },
                { label: "IP Blocked (403)", value: logs.filter(l => l.statusCode === 403).length, color: "text-red-700", icon: Shield },
              ].map(({ label, value, color, icon: Icon }) => (
                <div key={label} className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-1">
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1"><Icon className="h-3 w-3" />{label}</p>
                  <p className={cn("text-xl font-bold", color)}>{value}</p>
                </div>
              ))}
            </div>

            {/* Filters */}
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={filterLogProvider}
                onChange={(e) => setFilterLogProvider(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Providers</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={filterLogStatus}
                onChange={(e) => setFilterLogStatus(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="SUCCESS">Accepted (200)</option>
                <option value="DUPLICATE">Duplicate</option>
                <option value="FAILED">Rejected</option>
              </select>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                Auto-refreshing every 10 seconds
              </div>
              {loadingLogs && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>

            <div className="rounded-xl border border-border/50 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Time</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Sender IP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                        <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        <p>No request logs yet. Logs appear after requests are received.</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow
                        key={log.id}
                        className={cn(
                          log.status === "FAILED" ? "bg-red-500/5 hover:bg-red-500/10" :
                          log.status === "DUPLICATE" ? "opacity-70" : ""
                        )}
                      >
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(log.createdAt)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{log.endpointName || "—"}</Badge>
                        </TableCell>
                        <TableCell>
                          <code className="text-[11px] font-mono">{log.ipAddress || "—"}</code>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={log.status} code={log.statusCode} />
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          {log.errorMessage ? (
                            <p className="text-xs text-muted-foreground truncate" title={log.errorMessage}>{log.errorMessage}</p>
                          ) : (
                            <span className="text-xs text-emerald-600">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button size="icon" variant="ghost" className="h-6 w-6" title="View request details" onClick={() => setRawBodyLog(log)}>
                            <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
        {/* DLR Reports Tab */}
        {tab === "dlr" && (
          <div className="space-y-4">
            {/* DLR Endpoint banner */}
            <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 flex items-start gap-3">
              <MessageSquareText className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-primary">DLR Endpoint — No Auth Required</p>
                <code className="block text-[11px] bg-background/60 px-2 py-1 rounded font-mono text-foreground break-all">
                  GET/POST {window.location.origin}/dlr?msgid=X&status=DELIVRD&to=Y&message=Z&time=T
                </code>
                <p className="text-muted-foreground">
                  Maps: <code className="bg-muted px-1 rounded">DELIVRD</code> → delivered · <code className="bg-muted px-1 rounded">UNDELIV / FAILED / REJECTD</code> → failed · anything else → pending
                </p>
              </div>
            </div>

            {/* Pull from External URL */}
            <div className="rounded-xl border border-border/50 bg-muted/10 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Pull DLR from External URL</h3>
                <span className="text-xs text-muted-foreground">— enter the endpoint your provider uses to serve DLR data</span>
              </div>
              <div className="flex gap-2 flex-wrap">
                <select
                  value={pullMethod}
                  onChange={(e) => setPullMethod(e.target.value as "GET" | "POST")}
                  className="h-9 rounded-lg border border-input bg-background px-3 text-sm w-20 shrink-0"
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                </select>
                <Input
                  value={pullUrl}
                  onChange={(e) => { setPullUrl(e.target.value); setPullResult(null); }}
                  placeholder="https://provider.example.com/dlr/fetch"
                  className="flex-1 min-w-[260px] font-mono text-sm h-9"
                  data-testid="input-pull-url"
                />
                <Button
                  size="sm"
                  className="gap-2 h-9 shrink-0"
                  disabled={!pullUrl.trim() || pullUrlMutation.isPending}
                  onClick={() => pullUrlMutation.mutate({ url: pullUrl.trim(), method: pullMethod })}
                  data-testid="button-pull-dlr"
                >
                  {pullUrlMutation.isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin" />Pulling…</>
                    : <><RefreshCw className="h-4 w-4" />Pull Messages</>}
                </Button>
              </div>

              {pullResult && (
                <div className={cn(
                  "rounded-lg border px-3 py-2 text-xs space-y-1",
                  pullResult.imported > 0
                    ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-400"
                )}>
                  <p className="font-semibold">
                    {pullResult.imported > 0
                      ? `✓ Imported ${pullResult.imported} of ${pullResult.total} records`
                      : `⚠ No records imported (HTTP ${pullResult.httpStatus})`}
                  </p>
                  {pullResult.rawPreview && (
                    <p className="font-mono opacity-70 break-all line-clamp-2">{pullResult.rawPreview}</p>
                  )}
                  {pullResult.errors?.length > 0 && (
                    <p className="text-destructive">Errors: {pullResult.errors.join(" | ")}</p>
                  )}
                </div>
              )}
            </div>

            {/* Stat cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Total", value: dlrTotal, color: "text-foreground" },
                { label: "Delivered", value: dlrDelivered, color: "text-emerald-600" },
                { label: "Failed", value: dlrFailed, color: "text-red-600" },
                { label: "Pending", value: dlrPending, color: "text-amber-600" },
              ].map(({ label, value, color }) => (
                <div key={label} className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-1">
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                  <p className={cn("text-xl font-bold", color)}>{value}</p>
                </div>
              ))}
            </div>

            {/* Filters + actions */}
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={filterDlrStatus}
                onChange={(e) => setFilterDlrStatus(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="delivered">Delivered</option>
                <option value="failed">Failed</option>
                <option value="pending">Pending</option>
              </select>
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => refetchDlr()}
                disabled={fetchingDlr}
              >
                {fetchingDlr ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Refresh
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10">
                    <Trash2 className="h-4 w-4" />Clear All
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Clear All DLR Messages</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete all {dlrTotal} DLR records. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive hover:bg-destructive/90"
                      onClick={() => clearDlrMutation.mutate()}
                    >
                      Clear All
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground ml-auto">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Auto-refreshing every 10 seconds
              </div>
              {loadingDlr && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>

            {/* DLR Table */}
            <div className="rounded-xl border border-border/50 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Received At</TableHead>
                    <TableHead>Message ID</TableHead>
                    <TableHead>Number</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Raw Status</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Sender IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingDlr ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 8 }).map((_, j) => (
                          <TableCell key={j}><div className="h-4 bg-muted/50 rounded animate-pulse w-20" /></TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : dlrMessages.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-14 text-muted-foreground">
                        <MessageSquareText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        <p>No DLR messages yet.</p>
                        <p className="text-xs mt-1 font-mono opacity-60">
                          POST {window.location.origin}/dlr?msgid=X&status=DELIVRD&to=Y
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    dlrMessages.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(m.createdAt)}
                        </TableCell>
                        <TableCell>
                          <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">{m.msgid || "—"}</code>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{m.number || "—"}</TableCell>
                        <TableCell className="max-w-[180px]">
                          <p className="text-sm truncate" title={m.message}>{m.message || <span className="text-muted-foreground italic">—</span>}</p>
                        </TableCell>
                        <TableCell><DlrStatusBadge status={m.status} /></TableCell>
                        <TableCell>
                          <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">{m.rawStatus || "—"}</code>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">{m.time || "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">{m.senderIp || "—"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Provider Dialog */}
      <Dialog open={isFormOpen} onOpenChange={(o) => { if (!o) { setIsFormOpen(false); setEditId(null); setForm(defaultForm); } else setIsFormOpen(true); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Provider" : "Add HTTP Incoming Provider"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Provider Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. TelecomX"
                className="mt-1"
              />
            </div>
            <div>
              <Label className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-primary" />
                Auth Token
              </Label>
              <Input
                value={form.token}
                onChange={(e) => setForm((f) => ({ ...f, token: e.target.value }))}
                placeholder="e.g. 701020316d09 (leave empty to skip token check)"
                className="mt-1 font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Sent via <code className="bg-muted px-1 rounded">token</code> field in every request to <code className="bg-muted px-1 rounded">/incoming</code>
              </p>
            </div>
            <div>
              <Label>IP Whitelist</Label>
              <Textarea
                value={form.ipAddresses}
                onChange={(e) => setForm((f) => ({ ...f, ipAddresses: e.target.value }))}
                placeholder={"One IP / CIDR per line or comma separated:\n192.168.1.1\n10.0.0.0/8\n173.212.228.0/24\n* (allow all)"}
                className="mt-1 font-mono text-sm min-h-[90px]"
              />
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 text-amber-500" />
                Supports exact IPs, CIDR ranges, and <code className="bg-muted px-1 rounded">*</code> for any IP
              </p>
            </div>
            <div className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground mb-2">Required Fields — exact names expected in every POST request:</p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">CLI Field *</Label>
                  <Input
                    value={form.cliField}
                    onChange={(e) => setForm((f) => ({ ...f, cliField: e.target.value }))}
                    placeholder="cli"
                    className="mt-1 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs">Message Field *</Label>
                  <Input
                    value={form.messageField}
                    onChange={(e) => setForm((f) => ({ ...f, messageField: e.target.value }))}
                    placeholder="message"
                    className="mt-1 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs">Unique ID Field *</Label>
                  <Input
                    value={form.uniqueIdField}
                    onChange={(e) => setForm((f) => ({ ...f, uniqueIdField: e.target.value }))}
                    placeholder="uuid"
                    className="mt-1 font-mono text-sm"
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-2">
                Any POST missing these exact fields will be rejected with HTTP 400.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsFormOpen(false); setEditId(null); setForm(defaultForm); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={isPending || !form.name.trim()}>
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editId ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Check IP Dialog */}
      <Dialog open={isCheckIpOpen} onOpenChange={setIsCheckIpOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" /> IP & Traffic Check — {checkIpProvider?.name}
            </DialogTitle>
          </DialogHeader>
          {isCheckingIp ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : checkIpResult ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-muted/30 border border-border/50 p-3 space-y-1">
                  <p className="text-[11px] text-muted-foreground">Total Received</p>
                  <p className="text-lg font-bold">{checkIpResult.totalReceived}</p>
                </div>
                <div className="rounded-lg bg-muted/30 border border-border/50 p-3 space-y-1">
                  <p className="text-[11px] text-muted-foreground">Last IP</p>
                  <code className="text-sm font-mono">{checkIpResult.lastIp || "—"}</code>
                </div>
              </div>
              {checkIpResult.lastReceivedAt && (
                <p className="text-xs text-muted-foreground">Last received: {formatDate(checkIpResult.lastReceivedAt)}</p>
              )}
              {checkIpResult.lastMessageContent && (
                <div className="rounded-lg bg-muted/20 border border-border/50 p-3">
                  <p className="text-[11px] text-muted-foreground mb-1">Last Message</p>
                  <p className="text-sm truncate">{checkIpResult.lastMessageContent}</p>
                </div>
              )}
              {checkIpResult.recentLogs.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Recent Attempts</p>
                  <div className="space-y-1.5">
                    {checkIpResult.recentLogs.map((l, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs rounded-lg bg-muted/20 px-2.5 py-1.5">
                        {l.status === "SUCCESS" ? <CheckCircle className="h-3 w-3 text-emerald-500 shrink-0" /> : <XCircle className="h-3 w-3 text-destructive shrink-0" />}
                        <code className="font-mono text-muted-foreground">{l.ip}</code>
                        <span className="text-muted-foreground ml-auto">{formatDate(l.time)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-6 text-sm">No data available</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => handleCheckIp(checkIpProvider!)}>
              <RefreshCw className="h-4 w-4 mr-2" />Refresh
            </Button>
            <Button onClick={() => setIsCheckIpOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Raw Body Viewer Dialog (Messages) */}
      <Dialog open={!!rawBodyMsg} onOpenChange={(o) => { if (!o) setRawBodyMsg(null); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Code2 className="h-4 w-4" /> Raw Request Body
            </DialogTitle>
          </DialogHeader>
          {rawBodyMsg && (
            <div className="space-y-3">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>Provider: <strong className="text-foreground">{rawBodyMsg.providerName}</strong></span>
                <span>IP: <code className="font-mono">{rawBodyMsg.senderIp}</code></span>
              </div>
              {rawBodyMsg.messageContent ? (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 p-3">
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mb-1">✓ Message Content Extracted</p>
                  <p className="text-sm break-all">{rawBodyMsg.messageContent}</p>
                </div>
              ) : (
                <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 p-3">
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">✗ No message content extracted — check field names in provider settings</p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground mb-1.5 font-medium">All received fields (raw):</p>
                <pre className="text-[11px] bg-muted rounded-lg p-3 overflow-auto max-h-60 whitespace-pre-wrap break-all font-mono">
                  {(() => { try { return JSON.stringify(JSON.parse(rawBodyMsg.rawBody), null, 2); } catch { return rawBodyMsg.rawBody; } })()}
                </pre>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setRawBodyMsg(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Log Details Dialog */}
      <Dialog open={!!rawBodyLog} onOpenChange={(o) => { if (!o) setRawBodyLog(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Code2 className="h-4 w-4" /> Request Details
            </DialogTitle>
          </DialogHeader>
          {rawBodyLog && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-muted/30 p-2.5">
                  <p className="text-muted-foreground mb-0.5">Provider</p>
                  <p className="font-medium">{rawBodyLog.endpointName || "—"}</p>
                </div>
                <div className="rounded-lg bg-muted/30 p-2.5">
                  <p className="text-muted-foreground mb-0.5">Sender IP</p>
                  <code className="font-mono">{rawBodyLog.ipAddress || "—"}</code>
                </div>
                <div className="rounded-lg bg-muted/30 p-2.5">
                  <p className="text-muted-foreground mb-0.5">Status</p>
                  <StatusBadge status={rawBodyLog.status} code={rawBodyLog.statusCode} />
                </div>
              </div>
              {rawBodyLog.errorMessage && (
                <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 p-3">
                  <p className="text-xs text-red-600 font-medium mb-1">Rejection Reason</p>
                  <p className="text-sm">{rawBodyLog.errorMessage}</p>
                </div>
              )}
              {rawBodyLog.responseBody && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5 font-medium">Response Sent to Provider:</p>
                  <pre className="text-[11px] bg-muted rounded-lg p-3 overflow-auto max-h-40 whitespace-pre-wrap font-mono">
                    {(() => { try { return JSON.stringify(JSON.parse(rawBodyLog.responseBody), null, 2); } catch { return rawBodyLog.responseBody; } })()}
                  </pre>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground mb-1.5 font-medium">Received Body:</p>
                <pre className="text-[11px] bg-muted rounded-lg p-3 overflow-auto max-h-48 whitespace-pre-wrap break-all font-mono">
                  {(() => { try { return JSON.stringify(JSON.parse(rawBodyLog.body), null, 2); } catch { return rawBodyLog.body || "—"; } })()}
                </pre>
              </div>
              <p className="text-[11px] text-muted-foreground">{formatDate(rawBodyLog.createdAt)}</p>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setRawBodyLog(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
