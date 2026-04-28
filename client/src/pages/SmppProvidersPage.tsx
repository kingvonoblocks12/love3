import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Plus,
  Trash2,
  Pencil,
  Server,
  Wifi,
  WifiOff,
  Zap,
  Send,
  RotateCcw,
  Shield,
  Activity,
  Settings,
  TestTube,
  Loader2,
  Power,
  PowerOff,
  ScrollText,
  Gauge,
  ArrowUpDown,
  RefreshCw,
  X,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import type { SmsProvider, SmppLog } from "@shared/schema";

const EMPTY_PROVIDER = {
  providerName: "",
  email: "",
  ipAddresses: "",
  esmeUsername: "",
  esmePassword: "",
  numberField: "number",
  cliField: "cli",
  messageField: "message",
  uniqueIdField: "uuid",
  returnValue: "OK-#uuid",
  smppHost: "",
  smppPort: "2775",
  systemId: "",
  smscPassword: "",
  bindMode: "",
  connectionAllowedIp: "",
  bindType: "transceiver",
  systemType: "",
  interfaceVersion: "3.4",
  rateLimit: 100,
  senderIds: "",
  messageType: "OTP",
  encoding: "GSM",
  dlrEnabled: true,
  priority: 1,
  autoReconnect: true,
  ipWhitelist: "",
  failoverOrder: 0,
};

type ProviderForm = typeof EMPTY_PROVIDER;

function getBindStatusColor(status: string | null) {
  switch (status) {
    case "connected": return "default";
    case "connecting": return "secondary";
    case "disconnected": return "destructive";
    default: return "outline";
  }
}

function getEventTypeColor(eventType: string) {
  switch (eventType) {
    case "bind_success": return "default";
    case "test_bind": return "secondary";
    case "test_sms": return "secondary";
    case "activated": return "default";
    case "deactivated": return "destructive";
    case "unbind": return "destructive";
    default: return "outline";
  }
}

export default function SmppProvidersPage() {
  const { t, isRTL } = useLanguage();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<SmsProvider | null>(null);
  const [form, setForm] = useState<ProviderForm>(EMPTY_PROVIDER);
  const [activeTab, setActiveTab] = useState("providers");
  const [testSmsDialog, setTestSmsDialog] = useState<SmsProvider | null>(null);
  const [testSmsForm, setTestSmsForm] = useState({ destination: "", message: "", senderId: "" });
  const [logsFilter, setLogsFilter] = useState<string>("");

  const { data: providers = [], isLoading } = useQuery<SmsProvider[]>({
    queryKey: ["/api/sms-providers"],
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<SmppLog[]>({
    queryKey: ["/api/smpp-logs", logsFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (logsFilter !== "") params.append("providerId", logsFilter);
      params.append("limit", "200");
      const res = await fetch(`/api/smpp-logs?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: ProviderForm) => {
      const res = await apiRequest("POST", "/api/sms-providers", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      closeDialog();
      toast({ title: "Provider created successfully" });
    },
    onError: () => toast({ title: "Failed to create provider", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ProviderForm> }) => {
      const res = await apiRequest("PATCH", `/api/sms-providers/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      closeDialog();
      toast({ title: "Provider updated successfully" });
    },
    onError: () => toast({ title: "Failed to update provider", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/sms-providers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ title: "Provider deleted successfully" });
    },
    onError: () => toast({ title: "Failed to delete provider", variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/toggle`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
    },
    onError: () => toast({ title: "Failed to toggle provider", variant: "destructive" }),
  });

  const testBindMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/test-bind`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ 
        title: data.success ? "Bind Test Initiated" : "Bind Test Failed",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: () => toast({ title: "Failed to test bind", variant: "destructive" }),
  });

  const disconnectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/disconnect`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ title: "Provider disconnected" });
    },
    onError: () => toast({ title: "Failed to disconnect", variant: "destructive" }),
  });

  const testSmsMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof testSmsForm }) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/test-sms`, data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      setTestSmsDialog(null);
      setTestSmsForm({ destination: "", message: "", senderId: "" });
      toast({ title: "Test SMS Sent", description: data.message });
    },
    onError: () => toast({ title: "Failed to send test SMS", variant: "destructive" }),
  });

  const clearLogsMutation = useMutation({
    mutationFn: async () => {
      const params = logsFilter !== "" ? `?providerId=${logsFilter}` : "";
      await apiRequest("DELETE", `/api/smpp-logs${params}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ title: "Logs cleared" });
    },
  });

  function closeDialog() {
    setIsDialogOpen(false);
    setEditingProvider(null);
    setForm(EMPTY_PROVIDER);
  }

  function openEdit(provider: SmsProvider) {
    setEditingProvider(provider);
    setForm({
      providerName: provider.providerName || "",
      email: provider.email || "",
      ipAddresses: provider.ipAddresses || "",
      esmeUsername: provider.esmeUsername || "",
      esmePassword: provider.esmePassword || "",
      numberField: provider.numberField || "number",
      cliField: provider.cliField || "cli",
      messageField: provider.messageField || "message",
      uniqueIdField: provider.uniqueIdField || "uuid",
      returnValue: provider.returnValue || "OK-#uuid",
      smppHost: provider.smppHost || "",
      smppPort: provider.smppPort || "2775",
      systemId: provider.systemId || "",
      smscPassword: provider.smscPassword || "",
      bindMode: provider.bindMode || "",
      connectionAllowedIp: provider.connectionAllowedIp || "",
      bindType: provider.bindType || "transceiver",
      systemType: provider.systemType || "",
      interfaceVersion: provider.interfaceVersion || "3.4",
      rateLimit: provider.rateLimit || 100,
      senderIds: provider.senderIds || "",
      messageType: provider.messageType || "OTP",
      encoding: provider.encoding || "GSM",
      dlrEnabled: provider.dlrEnabled ?? true,
      priority: provider.priority || 1,
      autoReconnect: provider.autoReconnect ?? true,
      ipWhitelist: provider.ipWhitelist || "",
      failoverOrder: provider.failoverOrder || 0,
    });
    setIsDialogOpen(true);
  }

  function handleSubmit() {
    if (!form.providerName.trim()) {
      toast({ title: "Provider name is required", variant: "destructive" });
      return;
    }
    if (editingProvider) {
      updateMutation.mutate({ id: editingProvider.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  const activeProviders = providers.filter(p => p.isActive);
  const connectedProviders = providers.filter(p => p.bindStatus === "connected");

  return (
    <MainLayout>
      <div className="space-y-4" dir={isRTL ? "rtl" : "ltr"}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Server className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold" data-testid="text-page-title">Providers SMPP</h1>
              <p className="text-xs text-muted-foreground">Manage SMPP provider connections, binds, and messaging</p>
            </div>
          </div>
          <Button
            onClick={() => { setForm(EMPTY_PROVIDER); setEditingProvider(null); setIsDialogOpen(true); }}
            data-testid="button-add-provider"
          >
            <Plus className="h-4 w-4" />
            Add Provider
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Server className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Providers</p>
                  <p className="text-2xl font-bold" data-testid="text-total-providers">{providers.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <Power className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Active</p>
                  <p className="text-2xl font-bold" data-testid="text-active-providers">{activeProviders.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <Wifi className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Connected</p>
                  <p className="text-2xl font-bold" data-testid="text-connected-providers">{connectedProviders.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="p-2 rounded-lg bg-orange-500/10">
                  <Activity className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total SMS</p>
                  <p className="text-2xl font-bold" data-testid="text-total-sms">
                    {providers.reduce((sum, p) => sum + (p.totalSent || 0), 0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList data-testid="tabs-smpp">
            <TabsTrigger value="providers" data-testid="tab-providers">
              <Server className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> Providers
            </TabsTrigger>
            <TabsTrigger value="testing" data-testid="tab-testing">
              <TestTube className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> Testing
            </TabsTrigger>
            <TabsTrigger value="logs" data-testid="tab-logs">
              <ScrollText className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> Live Logs
            </TabsTrigger>
            <TabsTrigger value="security" data-testid="tab-security">
              <Shield className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> Security
            </TabsTrigger>
          </TabsList>

          <TabsContent value="providers" className="space-y-4 mt-4">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full" />)}
              </div>
            ) : providers.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <Server className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No SMPP Providers</h3>
                  <p className="text-muted-foreground mb-4">Add your first SMPP provider to start sending and receiving messages.</p>
                  <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-first-provider">
                    <Plus className="h-4 w-4" /> Add Provider
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {providers.map((provider) => (
                  <Card key={provider.id} data-testid={`card-provider-${provider.id}`}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-2">
                            <h3 className="text-lg font-semibold" data-testid={`text-provider-name-${provider.id}`}>
                              {provider.providerName}
                            </h3>
                            <Badge variant={getBindStatusColor(provider.bindStatus)} data-testid={`badge-status-${provider.id}`}>
                              {provider.bindStatus === "connected" && <Wifi className="h-3 w-3 ltr:mr-1 rtl:ml-1" />}
                              {provider.bindStatus === "connecting" && <Loader2 className="h-3 w-3 ltr:mr-1 rtl:ml-1 animate-spin" />}
                              {provider.bindStatus === "disconnected" && <WifiOff className="h-3 w-3 ltr:mr-1 rtl:ml-1" />}
                              {provider.bindStatus || "disconnected"}
                            </Badge>
                            <Badge variant={provider.isActive ? "default" : "destructive"} data-testid={`badge-active-${provider.id}`}>
                              {provider.isActive ? "Active" : "Inactive"}
                            </Badge>
                            {provider.bindType && (
                              <Badge variant="outline" data-testid={`badge-bind-type-${provider.id}`}>
                                {provider.bindType}
                              </Badge>
                            )}
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-1 text-sm">
                            <div>
                              <span className="text-muted-foreground">Host: </span>
                              <span className="font-mono">{provider.smppHost || "—"}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Port: </span>
                              <span className="font-mono">{provider.smppPort || "2775"}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">System ID: </span>
                              <span className="font-mono">{provider.systemId || "—"}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Rate: </span>
                              <span>{provider.rateLimit || 100} TPS</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Priority: </span>
                              <span>{provider.priority || 1}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Encoding: </span>
                              <span>{provider.encoding || "GSM"}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
                            <span>Sent: <strong className="text-foreground">{provider.totalSent || 0}</strong></span>
                            <span>Delivered: <strong className="text-green-500">{provider.totalDelivered || 0}</strong></span>
                            <span>Failed: <strong className="text-destructive">{provider.totalFailed || 0}</strong></span>
                            {provider.senderIds && (
                              <span>Sender IDs: <strong className="text-foreground">{provider.senderIds}</strong></span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 flex-wrap">
                          <Switch
                            checked={provider.isActive ?? false}
                            onCheckedChange={() => toggleMutation.mutate(provider.id)}
                            data-testid={`switch-active-${provider.id}`}
                          />
                          {provider.bindStatus === "connected" ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => disconnectMutation.mutate(provider.id)}
                              data-testid={`button-disconnect-${provider.id}`}
                              title="Disconnect"
                            >
                              <PowerOff className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => testBindMutation.mutate(provider.id)}
                              disabled={testBindMutation.isPending}
                              data-testid={`button-bind-${provider.id}`}
                              title="Test Bind"
                            >
                              {testBindMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Zap className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setTestSmsDialog(provider);
                              setTestSmsForm({ destination: "", message: "Test SMS from " + provider.providerName, senderId: provider.senderIds?.split(",")[0] || "" });
                            }}
                            data-testid={`button-test-sms-${provider.id}`}
                            title="Send Test SMS"
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(provider)}
                            data-testid={`button-edit-${provider.id}`}
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="icon" variant="ghost" data-testid={`button-delete-${provider.id}`} title="Delete">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Provider</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete "{provider.providerName}"? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteMutation.mutate(provider.id)}
                                  data-testid="button-confirm-delete"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="testing" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <TestTube className="h-5 w-5" />
                  SMPP Testing Tools
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {providers.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">Add a provider first to use testing tools.</p>
                ) : (
                  <div className="space-y-3">
                    {providers.map((provider) => (
                      <div key={provider.id} className="flex items-center justify-between gap-4 p-3 rounded-lg border flex-wrap" data-testid={`test-row-${provider.id}`}>
                        <div className="flex items-center gap-3 flex-wrap">
                          <Server className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="font-medium">{provider.providerName}</p>
                            <p className="text-sm text-muted-foreground">
                              {provider.smppHost || "No host"}:{provider.smppPort || "2775"} | {provider.bindType || "transceiver"}
                            </p>
                          </div>
                          <Badge variant={getBindStatusColor(provider.bindStatus)} className="text-xs">
                            {provider.bindStatus || "disconnected"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => testBindMutation.mutate(provider.id)}
                            disabled={testBindMutation.isPending}
                            data-testid={`button-test-bind-${provider.id}`}
                          >
                            {testBindMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin ltr:mr-1 rtl:ml-1" /> : <Zap className="h-4 w-4 ltr:mr-1 rtl:ml-1" />}
                            Test Bind
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setTestSmsDialog(provider);
                              setTestSmsForm({ destination: "", message: "Test SMS", senderId: provider.senderIds?.split(",")[0] || "" });
                            }}
                            data-testid={`button-test-send-${provider.id}`}
                          >
                            <Send className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                            Test SMS
                          </Button>
                          {provider.bindStatus === "connected" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => disconnectMutation.mutate(provider.id)}
                              data-testid={`button-test-disconnect-${provider.id}`}
                            >
                              <PowerOff className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                              Disconnect
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t pt-4 mt-4">
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <Gauge className="h-4 w-4" />
                    Test Results
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {providers.map((p) => (
                      <div key={p.id} className="p-3 rounded-lg border">
                        <p className="font-medium text-sm">{p.providerName}</p>
                        <div className="grid grid-cols-3 gap-2 mt-2 text-center text-xs">
                          <div>
                            <p className="font-bold text-lg">{p.totalSent || 0}</p>
                            <p className="text-muted-foreground">Sent</p>
                          </div>
                          <div>
                            <p className="font-bold text-lg text-green-500">{p.totalDelivered || 0}</p>
                            <p className="text-muted-foreground">Delivered</p>
                          </div>
                          <div>
                            <p className="font-bold text-lg text-destructive">{p.totalFailed || 0}</p>
                            <p className="text-muted-foreground">Failed</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="logs" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <CardTitle className="flex items-center gap-2 flex-wrap">
                    <ScrollText className="h-5 w-5" />
                    Live Messages / Logs
                  </CardTitle>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Select value={logsFilter || undefined} onValueChange={(v) => setLogsFilter(v === "__all__" ? "" : v)}>
                      <SelectTrigger className="w-[200px]" data-testid="select-logs-filter">
                        <SelectValue placeholder="All Providers" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">All Providers</SelectItem>
                        {providers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.providerName}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] })}
                      data-testid="button-refresh-logs"
                      title="Refresh"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => clearLogsMutation.mutate()}
                      disabled={clearLogsMutation.isPending}
                      data-testid="button-clear-logs"
                    >
                      <Trash2 className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
                      Clear
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {logsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
                  </div>
                ) : logs.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No logs yet. Perform a test bind or send a test SMS to see activity.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Time</TableHead>
                          <TableHead>Provider</TableHead>
                          <TableHead>Event</TableHead>
                          <TableHead>Direction</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead>Destination</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.map((log) => {
                          const provider = providers.find(p => p.id === log.providerId);
                          return (
                            <TableRow key={log.id} data-testid={`row-log-${log.id}`}>
                              <TableCell className="text-xs font-mono whitespace-nowrap">
                                {log.createdAt ? formatDateTime(log.createdAt) : "—"}
                              </TableCell>
                              <TableCell className="text-sm">{provider?.providerName || "—"}</TableCell>
                              <TableCell>
                                <Badge variant={getEventTypeColor(log.eventType)} className="text-xs">
                                  {log.eventType}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs">{log.direction || "—"}</TableCell>
                              <TableCell className="text-xs font-mono">{log.sourceAddr || "—"}</TableCell>
                              <TableCell className="text-xs font-mono">{log.destAddr || "—"}</TableCell>
                              <TableCell className="text-xs">{log.status || "—"}</TableCell>
                              <TableCell className="text-xs max-w-[200px] truncate">{log.details || "—"}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <Shield className="h-5 w-5" />
                  Security Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {providers.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">Add a provider first to configure security settings.</p>
                ) : (
                  providers.map((provider) => (
                    <div key={provider.id} className="p-4 rounded-lg border space-y-4" data-testid={`security-card-${provider.id}`}>
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Server className="h-5 w-5" />
                          <h4 className="font-semibold">{provider.providerName}</h4>
                          <Badge variant={provider.isActive ? "default" : "destructive"}>
                            {provider.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">IP Whitelisting</span>
                            <Badge variant={provider.ipWhitelist ? "default" : "outline"}>
                              {provider.ipWhitelist ? "Configured" : "Not Set"}
                            </Badge>
                          </div>
                          <p className="font-mono text-xs bg-muted p-2 rounded">
                            {provider.ipWhitelist || "No IP restrictions (all IPs allowed)"}
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">Connection Allowed IP</span>
                            <Badge variant={provider.connectionAllowedIp ? "default" : "outline"}>
                              {provider.connectionAllowedIp ? "Configured" : "Not Set"}
                            </Badge>
                          </div>
                          <p className="font-mono text-xs bg-muted p-2 rounded">
                            {provider.connectionAllowedIp || "No connection restrictions"}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Rate Limit (TPS)</span>
                          <span className="font-bold">{provider.rateLimit || 100}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Auto Reconnect</span>
                          <Badge variant={provider.autoReconnect ? "default" : "outline"}>
                            {provider.autoReconnect ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">DLR Reports</span>
                          <Badge variant={provider.dlrEnabled ? "default" : "outline"}>
                            {provider.dlrEnabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Credentials Encrypted</span>
                          <Badge variant="default">Yes</Badge>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <Button size="sm" variant="outline" onClick={() => openEdit(provider)} data-testid={`button-edit-security-${provider.id}`}>
                          <Settings className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> Edit Settings
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); }}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle data-testid="text-dialog-title">
                {editingProvider ? `Edit: ${editingProvider.providerName}` : "Add SMPP Provider"}
              </DialogTitle>
            </DialogHeader>

            <Tabs defaultValue="bind" className="w-full">
              <TabsList className="w-full justify-start flex-wrap">
                <TabsTrigger value="bind" data-testid="tab-form-bind">SMPP Bind</TabsTrigger>
                <TabsTrigger value="messaging" data-testid="tab-form-messaging">Messaging</TabsTrigger>
                <TabsTrigger value="advanced" data-testid="tab-form-advanced">Advanced</TabsTrigger>
              </TabsList>

              <TabsContent value="bind" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Provider Name *</Label>
                    <Input
                      value={form.providerName}
                      onChange={(e) => setForm({ ...form, providerName: e.target.value })}
                      placeholder="My SMPP Provider"
                      data-testid="input-provider-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="provider@example.com"
                      data-testid="input-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>SMPP Host / IP *</Label>
                    <Input
                      value={form.smppHost}
                      onChange={(e) => setForm({ ...form, smppHost: e.target.value })}
                      placeholder="smpp.provider.com"
                      data-testid="input-smpp-host"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Port</Label>
                    <Input
                      value={form.smppPort}
                      onChange={(e) => setForm({ ...form, smppPort: e.target.value })}
                      placeholder="2775"
                      data-testid="input-smpp-port"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>System ID (Username) *</Label>
                    <Input
                      value={form.systemId}
                      onChange={(e) => setForm({ ...form, systemId: e.target.value })}
                      placeholder="system_id"
                      data-testid="input-system-id"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Password</Label>
                    <Input
                      type="password"
                      value={form.smscPassword}
                      onChange={(e) => setForm({ ...form, smscPassword: e.target.value })}
                      placeholder="********"
                      data-testid="input-smsc-password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Bind Type</Label>
                    <Select value={form.bindType} onValueChange={(v) => setForm({ ...form, bindType: v })}>
                      <SelectTrigger data-testid="select-bind-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="transmitter">Transmitter</SelectItem>
                        <SelectItem value="receiver">Receiver</SelectItem>
                        <SelectItem value="transceiver">Transceiver</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>System Type (optional)</Label>
                    <Input
                      value={form.systemType}
                      onChange={(e) => setForm({ ...form, systemType: e.target.value })}
                      placeholder="e.g. VMA, WAP"
                      data-testid="input-system-type"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Interface Version</Label>
                    <Select value={form.interfaceVersion} onValueChange={(v) => setForm({ ...form, interfaceVersion: v })}>
                      <SelectTrigger data-testid="select-interface-version">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3.3">3.3</SelectItem>
                        <SelectItem value="3.4">3.4</SelectItem>
                        <SelectItem value="5.0">5.0</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Bind Mode</Label>
                    <Input
                      value={form.bindMode}
                      onChange={(e) => setForm({ ...form, bindMode: e.target.value })}
                      placeholder="Optional bind mode"
                      data-testid="input-bind-mode"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-6 pt-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={form.autoReconnect}
                      onCheckedChange={(v) => setForm({ ...form, autoReconnect: v })}
                      data-testid="switch-auto-reconnect"
                    />
                    <Label className="text-sm">Auto Reconnect</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={form.dlrEnabled}
                      onCheckedChange={(v) => setForm({ ...form, dlrEnabled: v })}
                      data-testid="switch-dlr-enabled"
                    />
                    <Label className="text-sm">DLR Reports</Label>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="messaging" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Sender IDs (comma-separated)</Label>
                    <Input
                      value={form.senderIds}
                      onChange={(e) => setForm({ ...form, senderIds: e.target.value })}
                      placeholder="BRAND1, BRAND2, +1234567890"
                      data-testid="input-sender-ids"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Message Type</Label>
                    <Select value={form.messageType} onValueChange={(v) => setForm({ ...form, messageType: v })}>
                      <SelectTrigger data-testid="select-message-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="OTP">OTP</SelectItem>
                        <SelectItem value="Transactional">Transactional</SelectItem>
                        <SelectItem value="Promotional">Promotional</SelectItem>
                        <SelectItem value="All">All Types</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Encoding</Label>
                    <Select value={form.encoding} onValueChange={(v) => setForm({ ...form, encoding: v })}>
                      <SelectTrigger data-testid="select-encoding">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GSM">GSM (7-bit)</SelectItem>
                        <SelectItem value="Unicode">Unicode (Arabic/UTF-16)</SelectItem>
                        <SelectItem value="Latin1">Latin-1 (8-bit)</SelectItem>
                        <SelectItem value="Auto">Auto Detect</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Rate Limit (TPS)</Label>
                    <Input
                      type="number"
                      value={form.rateLimit}
                      onChange={(e) => setForm({ ...form, rateLimit: parseInt(e.target.value) || 100 })}
                      placeholder="100"
                      data-testid="input-rate-limit"
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="advanced" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Priority</Label>
                    <Input
                      type="number"
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value) || 1 })}
                      min={1}
                      max={10}
                      data-testid="input-priority"
                    />
                    <p className="text-xs text-muted-foreground">1 = highest priority, 10 = lowest</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Failover Order</Label>
                    <Input
                      type="number"
                      value={form.failoverOrder}
                      onChange={(e) => setForm({ ...form, failoverOrder: parseInt(e.target.value) || 0 })}
                      min={0}
                      data-testid="input-failover-order"
                    />
                    <p className="text-xs text-muted-foreground">Order for automatic failover routing (0 = primary)</p>
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <Label>IP Whitelist (one per line)</Label>
                    <Textarea
                      value={form.ipWhitelist}
                      onChange={(e) => setForm({ ...form, ipWhitelist: e.target.value })}
                      placeholder="192.168.1.0/24&#10;10.0.0.1"
                      rows={3}
                      data-testid="input-ip-whitelist"
                    />
                    <p className="text-xs text-muted-foreground">Only allow connections from these IPs. Leave empty to allow all.</p>
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <Label>Connection Allowed IP</Label>
                    <Input
                      value={form.connectionAllowedIp}
                      onChange={(e) => setForm({ ...form, connectionAllowedIp: e.target.value })}
                      placeholder="IP address allowed for SMPP connection"
                      data-testid="input-connection-allowed-ip"
                    />
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={closeDialog} data-testid="button-cancel">
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={isPending} data-testid="button-submit-provider">
                {isPending && <Loader2 className="h-4 w-4 ltr:mr-1 rtl:ml-1 animate-spin" />}
                {editingProvider ? "Update Provider" : "Add Provider"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!testSmsDialog} onOpenChange={(open) => { if (!open) setTestSmsDialog(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle data-testid="text-test-sms-title">
                Send Test SMS via {testSmsDialog?.providerName}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Sender ID</Label>
                <Input
                  value={testSmsForm.senderId}
                  onChange={(e) => setTestSmsForm({ ...testSmsForm, senderId: e.target.value })}
                  placeholder="BRAND or number"
                  data-testid="input-test-sender-id"
                />
              </div>
              <div className="space-y-2">
                <Label>Destination Number *</Label>
                <Input
                  value={testSmsForm.destination}
                  onChange={(e) => setTestSmsForm({ ...testSmsForm, destination: e.target.value })}
                  placeholder="+1234567890"
                  data-testid="input-test-destination"
                />
              </div>
              <div className="space-y-2">
                <Label>Message *</Label>
                <Textarea
                  value={testSmsForm.message}
                  onChange={(e) => setTestSmsForm({ ...testSmsForm, message: e.target.value })}
                  placeholder="Enter test message"
                  data-testid="input-test-message"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setTestSmsDialog(null)} data-testid="button-cancel-test-sms">
                Cancel
              </Button>
              <Button
                onClick={() => testSmsDialog && testSmsMutation.mutate({ id: testSmsDialog.id, data: testSmsForm })}
                disabled={testSmsMutation.isPending || !testSmsForm.destination}
                data-testid="button-send-test-sms"
              >
                {testSmsMutation.isPending && <Loader2 className="h-4 w-4 ltr:mr-1 rtl:ml-1 animate-spin" />}
                <Send className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> Send Test
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}