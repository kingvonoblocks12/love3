import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Link2,
  Loader2,
  Pencil,
  Server,
  Plug,
  Unplug,
  CheckCircle2,
  XCircle,
  Clock,
  Wifi,
  WifiOff,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { SmsProvider } from "@shared/schema";

interface BindResult {
  success: boolean;
  status: string;
  message: string;
  details: {
    host?: string;
    port?: number;
    systemId?: string;
    bindType?: string;
    connectTime?: number;
    bindTime?: number;
    serverSystemId?: string;
    scInterfaceVersion?: string;
    errorCode?: number;
    errorMessage?: string;
  };
}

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
};

export default function ApiManagementPage() {
  const { t, isRTL } = useLanguage();
  const { toast } = useToast();
  const [isProviderDialogOpen, setIsProviderDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<SmsProvider | null>(null);
  const [providerForm, setProviderForm] = useState(EMPTY_PROVIDER);
  const [bindResults, setBindResults] = useState<Record<string, BindResult>>({});
  const [testingProviders, setTestingProviders] = useState<Record<string, boolean>>({});
  const [expandedProviders, setExpandedProviders] = useState<Record<string, boolean>>({});

  const { data: providers = [], isLoading: providersLoading } = useQuery<SmsProvider[]>({
    queryKey: ["/api/sms-providers"],
  });

  const handleTestBind = async (providerId: string) => {
    setTestingProviders(prev => ({ ...prev, [providerId]: true }));
    try {
      const res = await apiRequest("POST", `/api/sms-providers/${providerId}/test-bind`);
      const result: BindResult = await res.json();
      setBindResults(prev => ({ ...prev, [providerId]: result }));
      setExpandedProviders(prev => ({ ...prev, [providerId]: true }));
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      if (result.success) {
        toast({ title: t("success"), description: result.message });
      } else {
        toast({ title: t("error"), description: result.message, variant: "destructive" });
      }
    } catch (err: any) {
      const errorResult: BindResult = {
        success: false,
        status: "error",
        message: err.message || "Connection test failed",
        details: { errorMessage: err.message },
      };
      setBindResults(prev => ({ ...prev, [providerId]: errorResult }));
      toast({ title: t("error"), description: "Connection test failed", variant: "destructive" });
    } finally {
      setTestingProviders(prev => ({ ...prev, [providerId]: false }));
    }
  };

  const handleDisconnect = async (providerId: string) => {
    try {
      await apiRequest("POST", `/api/sms-providers/${providerId}/disconnect`);
      setBindResults(prev => {
        const next = { ...prev };
        delete next[providerId];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      toast({ title: t("success"), description: "Provider disconnected" });
    } catch {
      toast({ title: t("error"), description: "Failed to disconnect", variant: "destructive" });
    }
  };

  const createProviderMutation = useMutation({
    mutationFn: async (data: typeof EMPTY_PROVIDER) => {
      const res = await apiRequest("POST", "/api/sms-providers", data);
      return res.json();
    },
    onSuccess: (newProvider: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      setIsProviderDialogOpen(false);
      setEditingProvider(null);
      setProviderForm(EMPTY_PROVIDER);
      toast({ title: t("success"), description: "SMS Provider added successfully" });
      if (newProvider?.id && newProvider.smppHost && newProvider.systemId) {
        setTimeout(() => handleTestBind(newProvider.id), 500);
      }
    },
    onError: () => {
      toast({ title: t("error"), description: "Failed to add SMS Provider", variant: "destructive" });
    },
  });

  const updateProviderMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof EMPTY_PROVIDER }) => {
      const res = await apiRequest("PATCH", `/api/sms-providers/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      setIsProviderDialogOpen(false);
      setEditingProvider(null);
      setProviderForm(EMPTY_PROVIDER);
      toast({ title: t("success"), description: "SMS Provider updated successfully" });
    },
    onError: () => {
      toast({ title: t("error"), description: "Failed to update SMS Provider", variant: "destructive" });
    },
  });

  const deleteProviderMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/sms-providers/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      toast({ title: t("success"), description: "SMS Provider deleted successfully" });
    },
  });

  const handleProviderSubmit = () => {
    if (!providerForm.providerName.trim()) {
      toast({ title: t("error"), description: "Provider name is required", variant: "destructive" });
      return;
    }
    if (editingProvider) {
      updateProviderMutation.mutate({ id: editingProvider.id, data: providerForm });
    } else {
      createProviderMutation.mutate(providerForm);
    }
  };

  const handleEditProvider = (provider: SmsProvider) => {
    setEditingProvider(provider);
    setProviderForm({
      providerName: provider.providerName,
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
    });
    setIsProviderDialogOpen(true);
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Link2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">{t("apiManagement")}</h1>
              <p className="text-xs text-muted-foreground">HTTP API endpoints &amp; client credentials</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setEditingProvider(null);
                setProviderForm(EMPTY_PROVIDER);
                setIsProviderDialogOpen(true);
              }}
              data-testid="button-add-provider"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add API
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <Server className="h-5 w-5" />
                SMS Providers
              </CardTitle>
            </CardHeader>
            <CardContent>
              {providersLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : providers.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Server className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No SMS Providers configured</p>
                  <p className="text-sm">Click "Add API" to add your first SMS provider</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Provider Name</TableHead>
                        <TableHead>SMPP Host</TableHead>
                        <TableHead>Port</TableHead>
                        <TableHead>System ID</TableHead>
                        <TableHead>Bind Mode</TableHead>
                        <TableHead>Connection</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {providers.map((provider) => {
                        const bindResult = bindResults[provider.id];
                        const isTesting = testingProviders[provider.id];
                        const isExpanded = expandedProviders[provider.id];
                        const bindStatus = provider.bindStatus || "disconnected";

                        return (
                          <>
                            <TableRow key={provider.id} data-testid={`row-provider-${provider.id}`}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{provider.providerName}</span>
                                  {provider.email && <span className="text-xs text-muted-foreground">({provider.email})</span>}
                                </div>
                              </TableCell>
                              <TableCell className="font-mono text-sm">{provider.smppHost || "-"}</TableCell>
                              <TableCell className="font-mono text-sm">{provider.smppPort || "2775"}</TableCell>
                              <TableCell className="font-mono text-sm">{provider.systemId || "-"}</TableCell>
                              <TableCell>{provider.bindMode || provider.bindType || "-"}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {bindStatus === "connected" ? (
                                    <Badge variant="default" className="bg-green-600 text-white" data-testid={`badge-status-${provider.id}`}>
                                      <Wifi className="h-3 w-3 mr-1" /> Connected
                                    </Badge>
                                  ) : bindStatus === "connecting" ? (
                                    <Badge variant="secondary" data-testid={`badge-status-${provider.id}`}>
                                      <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Connecting
                                    </Badge>
                                  ) : bindStatus === "failed" ? (
                                    <Badge variant="destructive" data-testid={`badge-status-${provider.id}`}>
                                      <XCircle className="h-3 w-3 mr-1" /> Failed
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" data-testid={`badge-status-${provider.id}`}>
                                      <WifiOff className="h-3 w-3 mr-1" /> Disconnected
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleTestBind(provider.id)}
                                    disabled={isTesting || !provider.smppHost || !provider.systemId}
                                    title="Test SMPP Bind"
                                    data-testid={`button-test-bind-${provider.id}`}
                                  >
                                    {isTesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />}
                                  </Button>
                                  {bindStatus === "connected" && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleDisconnect(provider.id)}
                                      title="Disconnect"
                                      data-testid={`button-disconnect-${provider.id}`}
                                    >
                                      <Unplug className="h-4 w-4" />
                                    </Button>
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditProvider(provider)}
                                    data-testid={`button-edit-provider-${provider.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  {bindResult && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => setExpandedProviders(prev => ({ ...prev, [provider.id]: !prev[provider.id] }))}
                                      data-testid={`button-expand-${provider.id}`}
                                    >
                                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                    </Button>
                                  )}
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        data-testid={`button-delete-provider-${provider.id}`}
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>{t("confirmDelete")}</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Are you sure you want to delete this SMS provider? This action cannot be undone.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => deleteProviderMutation.mutate(provider.id)}>
                                          {t("delete")}
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </TableCell>
                            </TableRow>
                            {bindResult && isExpanded && (
                              <TableRow key={`${provider.id}-details`}>
                                <TableCell colSpan={7} className="p-0">
                                  <div className={`p-4 border-t ${bindResult.success ? 'bg-green-50 dark:bg-green-950/20' : 'bg-red-50 dark:bg-red-950/20'}`}>
                                    <div className="flex items-start gap-3">
                                      {bindResult.success ? (
                                        <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
                                      ) : (
                                        <XCircle className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
                                      )}
                                      <div className="flex-1 space-y-3">
                                        <p className="font-medium text-sm">{bindResult.message}</p>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                          {bindResult.details.host && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">Host</p>
                                              <p className="text-sm font-mono">{bindResult.details.host}:{bindResult.details.port}</p>
                                            </div>
                                          )}
                                          {bindResult.details.bindType && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">Bind Type</p>
                                              <p className="text-sm">{bindResult.details.bindType}</p>
                                            </div>
                                          )}
                                          {bindResult.details.connectTime !== undefined && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">Connect Time</p>
                                              <p className="text-sm">{bindResult.details.connectTime}ms</p>
                                            </div>
                                          )}
                                          {bindResult.details.bindTime !== undefined && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">Bind Time</p>
                                              <p className="text-sm">{bindResult.details.bindTime}ms</p>
                                            </div>
                                          )}
                                          {bindResult.details.serverSystemId && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">Server System ID</p>
                                              <p className="text-sm font-mono">{bindResult.details.serverSystemId}</p>
                                            </div>
                                          )}
                                          {bindResult.details.scInterfaceVersion && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">SMPP Version</p>
                                              <p className="text-sm">{bindResult.details.scInterfaceVersion}</p>
                                            </div>
                                          )}
                                          {bindResult.details.errorCode !== undefined && (
                                            <div className="space-y-1">
                                              <p className="text-xs text-muted-foreground">Error Code</p>
                                              <p className="text-sm font-mono text-destructive">0x{bindResult.details.errorCode.toString(16).padStart(8, '0')}</p>
                                            </div>
                                          )}
                                          {bindResult.details.errorMessage && !bindResult.success && (
                                            <div className="space-y-1 col-span-2">
                                              <p className="text-xs text-muted-foreground">Error Details</p>
                                              <p className="text-sm text-destructive">{bindResult.details.errorMessage}</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <Dialog open={isProviderDialogOpen} onOpenChange={(open) => { setIsProviderDialogOpen(open); if (!open) { setEditingProvider(null); setProviderForm(EMPTY_PROVIDER); } }}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProvider ? "Edit SMS Provider" : "Add New SMS Provider"}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-6 py-4">
              <div className="space-y-4">
                <h3 className="font-semibold text-sm border-b pb-2">Provider Details</h3>
                <div className="space-y-2">
                  <Label>Provider Name</Label>
                  <Input
                    value={providerForm.providerName}
                    onChange={(e) => setProviderForm({ ...providerForm, providerName: e.target.value })}
                    placeholder="Dummy Name"
                    data-testid="input-provider-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email Address</Label>
                  <Input
                    value={providerForm.email}
                    onChange={(e) => setProviderForm({ ...providerForm, email: e.target.value })}
                    placeholder="abc@xyz.com"
                    data-testid="input-provider-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>IP Addresses (One IP Each Line)</Label>
                  <Textarea
                    value={providerForm.ipAddresses}
                    onChange={(e) => setProviderForm({ ...providerForm, ipAddresses: e.target.value })}
                    placeholder="1.1.1.1"
                    rows={3}
                    data-testid="input-provider-ips"
                  />
                </div>
                <div className="space-y-2">
                  <Label>ESME Username</Label>
                  <Input
                    value={providerForm.esmeUsername}
                    onChange={(e) => setProviderForm({ ...providerForm, esmeUsername: e.target.value })}
                    placeholder="Username 8 Chars max"
                    maxLength={8}
                    data-testid="input-provider-esme-user"
                  />
                </div>
                <div className="space-y-2">
                  <Label>ESME Password</Label>
                  <Input
                    type="password"
                    value={providerForm.esmePassword}
                    onChange={(e) => setProviderForm({ ...providerForm, esmePassword: e.target.value })}
                    placeholder="Password"
                    data-testid="input-provider-esme-pass"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-sm border-b pb-2">HTTP Bind Details</h3>
                <div className="space-y-2">
                  <Label>Number/Destination Field</Label>
                  <Input
                    value={providerForm.numberField}
                    onChange={(e) => setProviderForm({ ...providerForm, numberField: e.target.value })}
                    placeholder="number"
                    data-testid="input-provider-number-field"
                  />
                </div>
                <div className="space-y-2">
                  <Label>CLI/From Field</Label>
                  <Input
                    value={providerForm.cliField}
                    onChange={(e) => setProviderForm({ ...providerForm, cliField: e.target.value })}
                    placeholder="cli"
                    data-testid="input-provider-cli-field"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Message Field</Label>
                  <Input
                    value={providerForm.messageField}
                    onChange={(e) => setProviderForm({ ...providerForm, messageField: e.target.value })}
                    placeholder="message"
                    data-testid="input-provider-message-field"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Unique ID Field</Label>
                  <Input
                    value={providerForm.uniqueIdField}
                    onChange={(e) => setProviderForm({ ...providerForm, uniqueIdField: e.target.value })}
                    placeholder="uuid"
                    data-testid="input-provider-uid-field"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Return Value</Label>
                  <p className="text-xs text-muted-foreground">Dynamic Values #uuid : Return UUID, #true : Return True, #dt : Return Timestamp</p>
                  <Input
                    value={providerForm.returnValue}
                    onChange={(e) => setProviderForm({ ...providerForm, returnValue: e.target.value })}
                    placeholder="OK-#uuid"
                    data-testid="input-provider-return-value"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-sm border-b pb-2">SMPP Bind Details</h3>
                <div className="space-y-2">
                  <Label>SMPP Host</Label>
                  <Input
                    value={providerForm.smppHost}
                    onChange={(e) => setProviderForm({ ...providerForm, smppHost: e.target.value })}
                    placeholder="gateway1.smpp.com"
                    data-testid="input-provider-smpp-host"
                  />
                </div>
                <div className="space-y-2">
                  <Label>SMPP Port</Label>
                  <Input
                    value={providerForm.smppPort}
                    onChange={(e) => setProviderForm({ ...providerForm, smppPort: e.target.value })}
                    placeholder="2775"
                    data-testid="input-provider-smpp-port"
                  />
                </div>
                <div className="space-y-2">
                  <Label>System ID/Username</Label>
                  <Input
                    value={providerForm.systemId}
                    onChange={(e) => setProviderForm({ ...providerForm, systemId: e.target.value })}
                    placeholder="username"
                    data-testid="input-provider-system-id"
                  />
                </div>
                <div className="space-y-2">
                  <Label>SMSC Password</Label>
                  <Input
                    type="password"
                    value={providerForm.smscPassword}
                    onChange={(e) => setProviderForm({ ...providerForm, smscPassword: e.target.value })}
                    placeholder="password"
                    data-testid="input-provider-smsc-pass"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Bind Mode</Label>
                  <Select value={providerForm.bindMode} onValueChange={(val) => setProviderForm({ ...providerForm, bindMode: val })}>
                    <SelectTrigger data-testid="select-provider-bind-mode">
                      <SelectValue placeholder="Please Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="transmitter">Transmitter</SelectItem>
                      <SelectItem value="receiver">Receiver</SelectItem>
                      <SelectItem value="transceiver">Transceiver</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Connection Allowed IP</Label>
                  <Input
                    value={providerForm.connectionAllowedIp}
                    onChange={(e) => setProviderForm({ ...providerForm, connectionAllowedIp: e.target.value })}
                    placeholder="*****"
                    data-testid="input-provider-allowed-ip"
                  />
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => { setIsProviderDialogOpen(false); setEditingProvider(null); setProviderForm(EMPTY_PROVIDER); }} data-testid="button-close-provider">
                Close
              </Button>
              <Button
                onClick={handleProviderSubmit}
                disabled={createProviderMutation.isPending || updateProviderMutation.isPending}
                data-testid="button-submit-provider"
              >
                {(createProviderMutation.isPending || updateProviderMutation.isPending) ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : null}
                {editingProvider ? "Update" : "Add"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
