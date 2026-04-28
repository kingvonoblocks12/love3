import { useState, useRef, useEffect } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Wallet,
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  CreditCard,
  Image,
  Trash2,
  Edit3,
  Upload,
  X,
  Eye,
  DollarSign,
  Banknote,
  RefreshCw,
  Settings2,
  Save,
  TrendingDown,
  CalendarDays,
  Timer,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const STATUS_MAP: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "Pending", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: Clock },
  approved: { label: "Approved", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", icon: CheckCircle2 },
  rejected: { label: "Rejected", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle },
};

export default function AdminWithdrawPayments() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [reviewDialog, setReviewDialog] = useState<any>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");
  const [adminNote, setAdminNote] = useState("");
  const [proofDialog, setProofDialog] = useState<any>(null);
  const [methodDialog, setMethodDialog] = useState<any>(null);
  const [methodName, setMethodName] = useState("");
  const [methodDesc, setMethodDesc] = useState("");
  const [methodPlaceholder, setMethodPlaceholder] = useState("");
  const [methodCurrency, setMethodCurrency] = useState("USD");
  const [methodImageFile, setMethodImageFile] = useState<File | null>(null);
  const [methodImagePreview, setMethodImagePreview] = useState<string | null>(null);
  const [proofUploadId, setProofUploadId] = useState<string | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);
  const methodImageInputRef = useRef<HTMLInputElement>(null);

  const [minUsdInput, setMinUsdInput] = useState("");
  const [minEgpInput, setMinEgpInput] = useState("");
  const [exchangeRateInput, setExchangeRateInput] = useState("");

  const [windowEnabled, setWindowEnabled] = useState(false);
  const [windowDays, setWindowDays] = useState<number[]>([]);
  const [windowStartHour, setWindowStartHour] = useState(9);
  const [windowStartMinute, setWindowStartMinute] = useState(0);
  const [windowEndHour, setWindowEndHour] = useState(17);
  const [windowEndMinute, setWindowEndMinute] = useState(0);

  const { data: withdrawalsRaw, isLoading: wLoading } = useQuery<any>({ queryKey: ["/api/payment-withdrawals"] });
  const withdrawals = withdrawalsRaw?.withdrawals || [];

  const { data: methods = [], isLoading: mLoading } = useQuery<any[]>({ queryKey: ["/api/payment-methods"] });

  const { data: withdrawalSettings } = useQuery<any>({ queryKey: ["/api/withdrawal-settings"] });

  useEffect(() => {
    if (withdrawalSettings) {
      setMinUsdInput(withdrawalSettings.minWithdrawalUsd || "0");
      setMinEgpInput(withdrawalSettings.minWithdrawalEgp || "0");
      setWindowEnabled(withdrawalSettings.withdrawalWindowEnabled ?? false);
      setWindowDays(
        withdrawalSettings.withdrawalWindowDays
          ? withdrawalSettings.withdrawalWindowDays.split(",").filter(Boolean).map(Number)
          : []
      );
      setWindowStartHour(withdrawalSettings.withdrawalWindowStartHour ?? 9);
      setWindowStartMinute(withdrawalSettings.withdrawalWindowStartMinute ?? 0);
      setWindowEndHour(withdrawalSettings.withdrawalWindowEndHour ?? 17);
      setWindowEndMinute(withdrawalSettings.withdrawalWindowEndMinute ?? 0);
      setExchangeRateInput(withdrawalSettings.customExchangeRate || "");
    }
  }, [withdrawalSettings]);

  const saveSettingsMutation = useMutation({
    mutationFn: (data: { minWithdrawalUsd: string; minWithdrawalEgp: string; customExchangeRate?: string }) =>
      apiRequest("PATCH", "/api/admin/withdrawal-settings", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/withdrawal-settings"] });
      qc.invalidateQueries({ queryKey: ["/api/platform-info"] });
      toast({ title: "Settings saved", description: "Withdrawal limits have been updated." });
    },
    onError: () => toast({ title: "Error", description: "Failed to save settings", variant: "destructive" }),
  });

  const saveWindowMutation = useMutation({
    mutationFn: (data: any) => apiRequest("PATCH", "/api/admin/withdrawal-settings", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/withdrawal-settings"] });
      toast({ title: "Window saved", description: "Withdrawal window settings have been updated." });
    },
    onError: () => toast({ title: "Error", description: "Failed to save window settings", variant: "destructive" }),
  });

  const reviewMutation = useMutation({
    mutationFn: (data: { id: string; status: string; adminNote?: string }) =>
      apiRequest("PATCH", `/api/payment-withdrawals/${data.id}/review`, { status: data.status, adminNote: data.adminNote }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payment-withdrawals"] });
      setReviewDialog(null);
      setAdminNote("");
      toast({ title: "Updated", description: "Withdrawal request has been reviewed." });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const uploadProofMutation = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("proof", file);
      const res = await fetch(`/api/payment-withdrawals/${id}/proof`, { method: "POST", body: form });
      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payment-withdrawals"] });
      setProofUploadId(null);
      setProofFile(null);
      toast({ title: "Proof uploaded", description: "Payment proof has been attached." });
    },
    onError: () => toast({ title: "Error", description: "Failed to upload proof", variant: "destructive" }),
  });

  const createMethodMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await fetch("/api/admin/payment-methods", { method: "POST", body: data });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      setMethodDialog(null);
      resetMethodForm();
      toast({ title: "Method created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create method", variant: "destructive" }),
  });

  const updateMethodMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: FormData }) => {
      const res = await fetch(`/api/admin/payment-methods/${id}`, { method: "PATCH", body: data });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      setMethodDialog(null);
      resetMethodForm();
      toast({ title: "Method updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update method", variant: "destructive" }),
  });

  const deleteMethodMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/admin/payment-methods/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      toast({ title: "Method deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete method", variant: "destructive" }),
  });

  const toggleMethodMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => {
      const form = new FormData();
      form.append("isActive", isActive ? "true" : "false");
      return fetch(`/api/admin/payment-methods/${id}`, { method: "PATCH", body: form }).then(r => r.json());
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/payment-methods"] }),
  });

  const resetMethodForm = () => {
    setMethodName(""); setMethodDesc(""); setMethodPlaceholder(""); setMethodCurrency("USD");
    setMethodImageFile(null); setMethodImagePreview(null);
  };

  const openEditMethod = (m: any) => {
    setMethodName(m.name); setMethodDesc(m.description || ""); setMethodPlaceholder(m.accountPlaceholder || "");
    setMethodCurrency(m.currency || "USD"); setMethodImagePreview(m.imageUrl || null);
    setMethodDialog(m);
  };

  const handleMethodSubmit = () => {
    const form = new FormData();
    form.append("name", methodName);
    form.append("description", methodDesc);
    form.append("accountPlaceholder", methodPlaceholder);
    form.append("currency", methodCurrency);
    if (methodImageFile) form.append("image", methodImageFile);
    if (methodDialog?.id) {
      updateMethodMutation.mutate({ id: methodDialog.id, data: form });
    } else {
      createMethodMutation.mutate(form);
    }
  };

  const pendingCount = withdrawals.filter((w: any) => w.status === "pending").length;

  return (
    <MainLayout>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Wallet className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-foreground">Withdrawal Payments</h1>
            <p className="text-xs text-muted-foreground">Review agent payment requests & manage payment methods</p>
          </div>
          {pendingCount > 0 && (
            <Badge className="bg-amber-500 text-white">{pendingCount} Pending</Badge>
          )}
        </div>

        <Tabs defaultValue="requests">
          <TabsList className="mb-4">
            <TabsTrigger value="requests" className="gap-2">
              <ArrowDownIcon /> Requests {pendingCount > 0 && <span className="ml-1 bg-amber-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{pendingCount}</span>}
            </TabsTrigger>
            <TabsTrigger value="methods" className="gap-2">
              <Settings2 className="h-3.5 w-3.5" /> Payment Methods
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <TrendingDown className="h-3.5 w-3.5" /> Withdrawal Limits
            </TabsTrigger>
          </TabsList>

          <TabsContent value="requests">
            <Card className="border-border/40 shadow-sm">
              <CardContent className="p-0">
                {wLoading ? (
                  <div className="py-10 text-center text-muted-foreground text-sm">Loading...</div>
                ) : withdrawals.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <Wallet className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No withdrawal requests yet</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/30">
                    {withdrawals.map((w: any) => {
                      const status = STATUS_MAP[w.status] || STATUS_MAP.pending;
                      const StatusIcon = status.icon;
                      return (
                        <div key={w.id} className="flex items-center gap-4 px-4 py-3.5 hover:bg-muted/20 transition-colors">
                          <div className={cn("p-2 rounded-lg shrink-0", w.currency === "EGP" ? "bg-orange-100 dark:bg-orange-900/30" : "bg-emerald-100 dark:bg-emerald-900/30")}>
                            {w.currency === "EGP" ? <Banknote className="h-4 w-4 text-orange-600" /> : <DollarSign className="h-4 w-4 text-emerald-600" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-bold">
                                {w.currency === "USD" ? `$${parseFloat(w.amountUsd || "0").toFixed(2)}` : `EGP ${parseFloat(w.amountEgp || "0").toFixed(2)}`}
                              </p>
                              <span className="text-[11px] text-muted-foreground">by {w.agentName || "Agent"}</span>
                              <span className="text-[11px] text-muted-foreground">via {w.methodName || "N/A"}</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground truncate mt-0.5">{w.accountDetails}</p>
                            <p className="text-[11px] text-muted-foreground">{w.createdAt ? format(new Date(w.createdAt), "MMM d, yyyy HH:mm") : "-"}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium", status.color)}>
                              <StatusIcon className="h-3 w-3" />
                              {status.label}
                            </span>
                            {w.status === "pending" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] px-2"
                                onClick={() => { setReviewDialog(w); setReviewStatus("approved"); setAdminNote(""); }}
                                data-testid={`button-review-${w.id}`}
                              >
                                <Eye className="h-3 w-3 mr-1" /> Review
                              </Button>
                            )}
                            {w.status === "approved" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] px-2"
                                onClick={() => { setProofUploadId(w.id); setProofDialog(w.proofImageUrl ? w : null); }}
                                data-testid={`button-upload-proof-${w.id}`}
                              >
                                <Upload className="h-3 w-3 mr-1" />
                                {w.proofImageUrl ? "Update Proof" : "Add Proof"}
                              </Button>
                            )}
                            {w.proofImageUrl && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-[11px] px-2"
                                onClick={() => setProofDialog(w)}
                                data-testid={`button-view-proof-admin-${w.id}`}
                              >
                                <Image className="h-3 w-3 mr-1" /> View
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="methods">
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button
                  onClick={() => { resetMethodForm(); setMethodDialog({}); }}
                  className="gap-2"
                  data-testid="button-add-payment-method"
                >
                  <Plus className="h-4 w-4" /> Add Method
                </Button>
              </div>
              {mLoading ? (
                <div className="py-6 text-center text-muted-foreground text-sm">Loading...</div>
              ) : methods.length === 0 ? (
                <Card className="border-dashed border-2 border-border/50">
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <CreditCard className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No payment methods yet</p>
                    <p className="text-xs mt-1">Add methods that agents can use to receive payments</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {methods.map((m) => (
                    <Card key={m.id} className={cn("border-border/40 shadow-sm transition-all", !m.isActive && "opacity-60")}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3 mb-3">
                          {m.imageUrl ? (
                            <img src={m.imageUrl} alt={m.name} className="w-14 h-14 object-contain rounded-xl bg-muted p-1.5 border border-border/50" />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center border border-border/50">
                              <CreditCard className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm truncate">{m.name}</p>
                            {m.description && <p className="text-[11px] text-muted-foreground truncate">{m.description}</p>}
                            <div className="flex items-center gap-1.5 mt-1">
                              <Badge variant="secondary" className="text-[10px] px-1.5">{m.currency || "USD"}</Badge>
                              <Badge className={cn("text-[10px] px-1.5", m.isActive ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground")}>
                                {m.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </div>
                          </div>
                        </div>
                        {m.accountPlaceholder && (
                          <p className="text-[11px] text-muted-foreground bg-muted/40 rounded-lg p-2 mb-3 line-clamp-2">{m.accountPlaceholder}</p>
                        )}
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-8 text-xs"
                            onClick={() => openEditMethod(m)}
                            data-testid={`button-edit-method-${m.id}`}
                          >
                            <Edit3 className="h-3 w-3 mr-1" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className={cn("h-8 text-xs px-3", m.isActive ? "text-amber-600 border-amber-300" : "text-emerald-600 border-emerald-300")}
                            onClick={() => toggleMethodMutation.mutate({ id: m.id, isActive: !m.isActive })}
                            data-testid={`button-toggle-method-${m.id}`}
                          >
                            {m.isActive ? "Disable" : "Enable"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => { if (confirm("Delete this method?")) deleteMethodMutation.mutate(m.id); }}
                            data-testid={`button-delete-method-${m.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="settings">
            <Card className="border-border/40 shadow-sm max-w-lg">
              <CardHeader className="pb-3 border-b border-border/30">
                <div className="flex items-center gap-2">
                  <TrendingDown className="h-4 w-4 text-primary" />
                  <h2 className="font-semibold text-sm">Minimum Withdrawal Limits</h2>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Set the minimum amount agents must withdraw. Set to 0 to disable the limit.
                </p>
              </CardHeader>
              <CardContent className="p-5 space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                    Minimum USD Withdrawal
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm">$</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={minUsdInput}
                      onChange={(e) => setMinUsdInput(e.target.value)}
                      className="pl-8"
                      placeholder="0.00"
                      data-testid="input-min-withdrawal-usd"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Current: {withdrawalSettings?.minWithdrawalUsd === "0" || !withdrawalSettings?.minWithdrawalUsd ? "No limit" : `$${parseFloat(withdrawalSettings.minWithdrawalUsd).toFixed(2)}`}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <Banknote className="h-3.5 w-3.5 text-orange-500" />
                    Minimum EGP Withdrawal
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs">EGP</span>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={minEgpInput}
                      onChange={(e) => setMinEgpInput(e.target.value)}
                      className="pl-12"
                      placeholder="0"
                      data-testid="input-min-withdrawal-egp"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Current: {withdrawalSettings?.minWithdrawalEgp === "0" || !withdrawalSettings?.minWithdrawalEgp ? "No limit" : `EGP ${parseFloat(withdrawalSettings.minWithdrawalEgp).toFixed(2)}`}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 text-blue-500" />
                    USD / EGP Exchange Rate
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-bold">EGP</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={exchangeRateInput}
                      onChange={(e) => setExchangeRateInput(e.target.value)}
                      className="pl-12"
                      placeholder="e.g. 52.00"
                      data-testid="input-exchange-rate"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {exchangeRateInput
                      ? `Rate: 1 USD = ${parseFloat(exchangeRateInput).toFixed(2)} EGP`
                      : withdrawalSettings?.customExchangeRate
                        ? `Current: 1 USD = ${parseFloat(withdrawalSettings.customExchangeRate).toFixed(2)} EGP`
                        : "Leave empty to use the automatic live rate"}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Agents with a balance below the minimum limit will see a warning and cannot submit a withdrawal request for that amount.
                  </p>
                </div>

                <Button
                  onClick={() => saveSettingsMutation.mutate({ minWithdrawalUsd: minUsdInput || "0", minWithdrawalEgp: minEgpInput || "0", customExchangeRate: exchangeRateInput || "" })}
                  disabled={saveSettingsMutation.isPending}
                  className="w-full gap-2"
                  data-testid="button-save-withdrawal-settings"
                >
                  {saveSettingsMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save Limits</>}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-border/40 shadow-sm max-w-lg mt-5">
              <CardHeader className="pb-3 border-b border-border/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Timer className="h-4 w-4 text-primary" />
                    <h2 className="font-semibold text-sm">Withdrawal Window</h2>
                  </div>
                  <button
                    onClick={() => setWindowEnabled(!windowEnabled)}
                    className="flex items-center gap-1.5 text-xs font-semibold"
                    data-testid="toggle-window-enabled"
                  >
                    {windowEnabled
                      ? <><ToggleRight className="h-5 w-5 text-emerald-500" /><span className="text-emerald-600">Enabled</span></>
                      : <><ToggleLeft className="h-5 w-5 text-muted-foreground" /><span className="text-muted-foreground">Disabled</span></>
                    }
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Restrict withdrawals to specific days and hours. Agents will see a countdown timer when the window is closed.
                </p>
              </CardHeader>
              <CardContent className="p-5 space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <CalendarDays className="h-3.5 w-3.5 text-blue-500" />
                    Allowed Days
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Sun", value: 0 },
                      { label: "Mon", value: 1 },
                      { label: "Tue", value: 2 },
                      { label: "Wed", value: 3 },
                      { label: "Thu", value: 4 },
                      { label: "Fri", value: 5 },
                      { label: "Sat", value: 6 },
                    ].map((day) => {
                      const isSelected = windowDays.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          onClick={() => setWindowDays(isSelected ? windowDays.filter((d) => d !== day.value) : [...windowDays, day.value])}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-semibold border-2 transition-all",
                            isSelected
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border text-muted-foreground hover:border-primary/40"
                          )}
                          data-testid={`toggle-day-${day.label.toLowerCase()}`}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                  {windowDays.length === 0 && windowEnabled && (
                    <p className="text-[11px] text-amber-600">Select at least one day for the window to be effective.</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-emerald-500" />
                      Opens At
                    </label>
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        min={0}
                        max={23}
                        value={windowStartHour}
                        onChange={(e) => setWindowStartHour(Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))}
                        className="text-center w-16 font-mono"
                        placeholder="HH"
                        data-testid="input-window-start-hour"
                      />
                      <span className="text-muted-foreground font-bold">:</span>
                      <Input
                        type="number"
                        min={0}
                        max={59}
                        value={windowStartMinute}
                        onChange={(e) => setWindowStartMinute(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                        className="text-center w-16 font-mono"
                        placeholder="MM"
                        data-testid="input-window-start-minute"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {String(windowStartHour).padStart(2, "0")}:{String(windowStartMinute).padStart(2, "0")}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-red-500" />
                      Closes At
                    </label>
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        min={0}
                        max={23}
                        value={windowEndHour}
                        onChange={(e) => setWindowEndHour(Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))}
                        className="text-center w-16 font-mono"
                        placeholder="HH"
                        data-testid="input-window-end-hour"
                      />
                      <span className="text-muted-foreground font-bold">:</span>
                      <Input
                        type="number"
                        min={0}
                        max={59}
                        value={windowEndMinute}
                        onChange={(e) => setWindowEndMinute(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                        className="text-center w-16 font-mono"
                        placeholder="MM"
                        data-testid="input-window-end-minute"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {String(windowEndHour).padStart(2, "0")}:{String(windowEndMinute).padStart(2, "0")}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/50">
                  <p className="text-xs text-blue-700 dark:text-blue-400">
                    When enabled, agents can only submit withdrawals on the selected days within the specified time range. Outside the window, a countdown timer is shown.
                  </p>
                </div>

                <Button
                  onClick={() => saveWindowMutation.mutate({
                    withdrawalWindowEnabled: windowEnabled,
                    withdrawalWindowDays: windowDays.sort((a, b) => a - b).join(","),
                    withdrawalWindowStartHour: windowStartHour,
                    withdrawalWindowStartMinute: windowStartMinute,
                    withdrawalWindowEndHour: windowEndHour,
                    withdrawalWindowEndMinute: windowEndMinute,
                  })}
                  disabled={saveWindowMutation.isPending}
                  className="w-full gap-2"
                  data-testid="button-save-window-settings"
                >
                  {saveWindowMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save Window</>}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Review Withdrawal Request</DialogTitle>
          </DialogHeader>
          {reviewDialog && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-muted/40 border border-border/50 space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Agent</span><span className="font-semibold">{reviewDialog.agentName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-bold text-primary">{reviewDialog.currency === "USD" ? `$${parseFloat(reviewDialog.amountUsd || "0").toFixed(2)}` : `EGP ${parseFloat(reviewDialog.amountEgp || "0").toFixed(2)}`}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Method</span><span>{reviewDialog.methodName}</span></div>
                <div className="flex justify-between items-start gap-2"><span className="text-muted-foreground shrink-0">Account</span><span className="text-right font-mono text-xs">{reviewDialog.accountDetails}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setReviewStatus("approved")}
                  className={cn("p-3 rounded-xl border-2 text-sm font-semibold transition-all flex items-center justify-center gap-2", reviewStatus === "approved" ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400" : "border-border")}
                  data-testid="button-review-approve"
                >
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </button>
                <button
                  onClick={() => setReviewStatus("rejected")}
                  className={cn("p-3 rounded-xl border-2 text-sm font-semibold transition-all flex items-center justify-center gap-2", reviewStatus === "rejected" ? "border-red-500 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400" : "border-border")}
                  data-testid="button-review-reject"
                >
                  <XCircle className="h-4 w-4" /> Reject
                </button>
              </div>
              <Textarea
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Admin note (optional)..."
                rows={3}
                className="resize-none text-sm"
                data-testid="input-admin-note"
              />
              <Button
                onClick={() => reviewMutation.mutate({ id: reviewDialog.id, status: reviewStatus, adminNote })}
                disabled={reviewMutation.isPending}
                className={cn("w-full", reviewStatus === "approved" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-red-600 hover:bg-red-700 text-white")}
                data-testid="button-confirm-review"
              >
                {reviewMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : `Confirm ${reviewStatus === "approved" ? "Approval" : "Rejection"}`}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!proofUploadId} onOpenChange={() => { setProofUploadId(null); setProofFile(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Upload Payment Proof</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <input ref={proofInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setProofFile(e.target.files?.[0] || null)} />
            <div
              onClick={() => proofInputRef.current?.click()}
              className="border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-all"
            >
              {proofFile ? (
                <div className="space-y-2">
                  <img src={URL.createObjectURL(proofFile)} alt="Preview" className="w-full max-h-40 object-contain rounded-lg mx-auto" />
                  <p className="text-xs text-muted-foreground">{proofFile.name}</p>
                </div>
              ) : (
                <>
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-50" />
                  <p className="text-sm text-muted-foreground">Click to upload proof image</p>
                  <p className="text-xs text-muted-foreground mt-1">JPG, PNG, WEBP — max 5MB</p>
                </>
              )}
            </div>
            <Button
              onClick={() => proofFile && proofUploadId && uploadProofMutation.mutate({ id: proofUploadId, file: proofFile })}
              disabled={!proofFile || uploadProofMutation.isPending}
              className="w-full"
              data-testid="button-confirm-upload-proof"
            >
              {uploadProofMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Upload className="h-4 w-4 mr-2" /> Upload Proof</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!proofDialog} onOpenChange={() => setProofDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Payment Proof — {proofDialog?.agentName}</DialogTitle>
          </DialogHeader>
          {proofDialog?.proofImageUrl && (
            <div className="space-y-3">
              <img src={proofDialog.proofImageUrl} alt="Payment proof" className="w-full rounded-lg border" />
              {proofDialog.adminNote && (
                <div className="p-3 rounded-lg bg-muted/50 text-sm">
                  <p className="font-medium mb-1">Admin Note:</p>
                  <p className="text-muted-foreground">{proofDialog.adminNote}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!methodDialog} onOpenChange={() => { setMethodDialog(null); resetMethodForm(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{methodDialog?.id ? "Edit Payment Method" : "Add Payment Method"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Method Name *</label>
              <Input value={methodName} onChange={(e) => setMethodName(e.target.value)} placeholder="e.g. Bank Transfer, Vodafone Cash" data-testid="input-method-name" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Description</label>
              <Input value={methodDesc} onChange={(e) => setMethodDesc(e.target.value)} placeholder="Short description..." data-testid="input-method-desc" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Account Details Hint</label>
              <Textarea value={methodPlaceholder} onChange={(e) => setMethodPlaceholder(e.target.value)} placeholder="Tell agents what account info to provide..." rows={2} className="resize-none text-sm" data-testid="input-method-placeholder" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Currency</label>
                <select value={methodCurrency} onChange={(e) => setMethodCurrency(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" data-testid="select-method-currency">
                  <option value="USD">USD</option>
                  <option value="EGP">EGP</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Method Image</label>
                <input ref={methodImageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) { setMethodImageFile(f); setMethodImagePreview(URL.createObjectURL(f)); }
                }} />
                <Button variant="outline" size="sm" className="w-full h-9" onClick={() => methodImageInputRef.current?.click()} data-testid="button-upload-method-image">
                  <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                </Button>
              </div>
            </div>
            {methodImagePreview && (
              <div className="relative w-20 h-20">
                <img src={methodImagePreview} alt="Preview" className="w-20 h-20 object-contain rounded-xl border border-border bg-muted p-1" />
                <button
                  onClick={() => { setMethodImageFile(null); setMethodImagePreview(null); }}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center"
                >
                  <X className="h-3 w-3 text-white" />
                </button>
              </div>
            )}
            <Button
              onClick={handleMethodSubmit}
              disabled={!methodName.trim() || createMethodMutation.isPending || updateMethodMutation.isPending}
              className="w-full"
              data-testid="button-save-method"
            >
              {createMethodMutation.isPending || updateMethodMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : methodDialog?.id ? "Save Changes" : "Create Method"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

function ArrowDownIcon() {
  return <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 5v14M5 12l7 7 7-7" /></svg>;
}
