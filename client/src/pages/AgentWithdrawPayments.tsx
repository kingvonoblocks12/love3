import { useState, useEffect } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Wallet,
  DollarSign,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  XCircle,
  CreditCard,
  Banknote,
  ChevronRight,
  Image,
  RefreshCw,
  Send,
  Timer,
  LockKeyhole,
  UnlockKeyhole,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STATUS_MAP: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "Under Review", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: Clock },
  approved: { label: "Approved", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", icon: CheckCircle2 },
  rejected: { label: "Rejected", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle },
};

export default function AgentWithdrawPayments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [step, setStep] = useState<"amount" | "method" | "details" | "confirm">("amount");
  const [currency, setCurrency] = useState<"USD" | "EGP">("USD");
  const [amount, setAmount] = useState("");
  const [selectedMethod, setSelectedMethod] = useState<any>(null);
  const [accountDetails, setAccountDetails] = useState("");
  const [proofOpen, setProofOpen] = useState<any>(null);

  const { data: statsRaw } = useQuery<any>({ queryKey: ["/api/stats"] });
  const balance = parseFloat((statsRaw as any)?.monthPayment ?? 0);

  const { data: platformInfo } = useQuery<any>({ queryKey: ["/api/platform-info"] });
  const exchangeRate = parseFloat(platformInfo?.exchangeRate || "52");

  const { data: withdrawalSettings } = useQuery<any>({ queryKey: ["/api/withdrawal-settings"] });
  const minWithdrawalUsd = parseFloat(withdrawalSettings?.minWithdrawalUsd || "0");
  const minWithdrawalEgp = parseFloat(withdrawalSettings?.minWithdrawalEgp || "0");

  const [countdown, setCountdown] = useState<{ text: string; isOpen: boolean } | null>(null);

  useEffect(() => {
    if (!withdrawalSettings?.withdrawalWindowEnabled) {
      setCountdown(null);
      return;
    }

    const allowedDays: number[] = withdrawalSettings.withdrawalWindowDays
      ? withdrawalSettings.withdrawalWindowDays.split(",").filter(Boolean).map(Number)
      : [];
    const startH: number = withdrawalSettings.withdrawalWindowStartHour ?? 9;
    const startM: number = withdrawalSettings.withdrawalWindowStartMinute ?? 0;
    const endH: number = withdrawalSettings.withdrawalWindowEndHour ?? 17;
    const endM: number = withdrawalSettings.withdrawalWindowEndMinute ?? 0;

    const tick = () => {
      const now = new Date();
      const dayOfWeek = now.getDay();
      const currentMins = now.getHours() * 60 + now.getMinutes();
      const startMins = startH * 60 + startM;
      const endMins = endH * 60 + endM;

      const todayAllowed = allowedDays.includes(dayOfWeek);
      const inTimeRange = currentMins >= startMins && currentMins < endMins;
      const isOpen = todayAllowed && inTimeRange;

      if (isOpen) {
        const secsUntilClose = (endMins - currentMins) * 60 - now.getSeconds();
        const h = Math.floor(secsUntilClose / 3600);
        const m = Math.floor((secsUntilClose % 3600) / 60);
        const s = secsUntilClose % 60;
        const pad = (n: number) => String(n).padStart(2, "0");
        setCountdown({ isOpen: true, text: `Closes in ${h > 0 ? `${h}h ` : ""}${pad(m)}m ${pad(s)}s` });
        return;
      }

      let nextOpenMs = Infinity;
      for (let di = 0; di < 7; di++) {
        const targetDay = (dayOfWeek + di) % 7;
        if (!allowedDays.includes(targetDay)) continue;
        if (di === 0 && currentMins >= endMins) continue;
        const startOfDay = new Date(now);
        startOfDay.setDate(startOfDay.getDate() + di);
        startOfDay.setHours(startH, startM, 0, 0);
        const diffMs = startOfDay.getTime() - now.getTime();
        if (diffMs > 0 && diffMs < nextOpenMs) nextOpenMs = diffMs;
      }

      if (nextOpenMs === Infinity || allowedDays.length === 0) {
        setCountdown({ isOpen: false, text: "No withdrawal window scheduled" });
        return;
      }

      const totalSecs = Math.floor(nextOpenMs / 1000);
      const d = Math.floor(totalSecs / 86400);
      const h = Math.floor((totalSecs % 86400) / 3600);
      const m = Math.floor((totalSecs % 3600) / 60);
      const s = totalSecs % 60;
      const pad = (n: number) => String(n).padStart(2, "0");
      const parts = [];
      if (d > 0) parts.push(`${d}d`);
      if (h > 0 || d > 0) parts.push(`${h}h`);
      parts.push(`${pad(m)}m`);
      parts.push(`${pad(s)}s`);
      setCountdown({ isOpen: false, text: `Opens in ${parts.join(" ")}` });
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [withdrawalSettings]);

  const withdrawalWindowBlocked = withdrawalSettings?.withdrawalWindowEnabled && countdown !== null && !countdown.isOpen;

  const { data: methodsRaw = [] } = useQuery<any[]>({ queryKey: ["/api/payment-methods"] });
  const activeMethods = methodsRaw.filter((m) => m.isActive && m.currency === currency);

  const { data: historyRaw } = useQuery<any>({
    queryKey: ["/api/payment-withdrawals"],
  });
  const history = historyRaw?.withdrawals || [];

  const submitMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/payment-withdrawals", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payment-withdrawals"] });
      setStep("amount");
      setAmount("");
      setSelectedMethod(null);
      setAccountDetails("");
      toast({ title: "Request submitted", description: "Your withdrawal request is under review." });
    },
    onError: (e: any) => {
      toast({ title: "Error", description: e.message || "Failed to submit", variant: "destructive" });
    },
  });

  const amountUsd = currency === "USD" ? parseFloat(amount || "0") : parseFloat(amount || "0") / exchangeRate;
  const amountEgp = currency === "EGP" ? parseFloat(amount || "0") : parseFloat(amount || "0") * exchangeRate;

  const minForCurrency = currency === "USD" ? minWithdrawalUsd : minWithdrawalEgp;
  const enteredAmount = parseFloat(amount || "0");
  const isBelowMin = minForCurrency > 0 && enteredAmount > 0 && enteredAmount < minForCurrency;
  const isAboveBalance = amountUsd > balance + 0.05 && enteredAmount > 0;

  const handleSubmit = () => {
    submitMutation.mutate({
      amountUsd: amountUsd.toString(),
      amountEgp: amountEgp.toString(),
      currency,
      exchangeRate: exchangeRate.toString(),
      methodId: selectedMethod?.id,
      methodName: selectedMethod?.name,
      accountDetails,
    });
  };

  return (
    <MainLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Wallet className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">Withdraw Payments</h1>
            <p className="text-xs text-muted-foreground">Request a payout from your earnings</p>
          </div>
        </div>

        {countdown !== null && (
          <div className={cn(
            "rounded-xl border p-4 flex items-center gap-4",
            countdown.isOpen
              ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50"
              : "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/50"
          )} data-testid="banner-withdrawal-window">
            <div className={cn("p-2.5 rounded-xl shrink-0", countdown.isOpen ? "bg-emerald-100 dark:bg-emerald-900/40" : "bg-amber-100 dark:bg-amber-900/40")}>
              {countdown.isOpen
                ? <UnlockKeyhole className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                : <LockKeyhole className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              }
            </div>
            <div className="flex-1">
              <p className={cn("text-sm font-bold", countdown.isOpen ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300")}>
                {countdown.isOpen ? "Withdrawal window is open" : "Withdrawal window is closed"}
              </p>
              <p className={cn("text-xs mt-0.5", countdown.isOpen ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                {countdown.text}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Timer className={cn("h-4 w-4", countdown.isOpen ? "text-emerald-500" : "text-amber-500")} />
              <span className={cn("text-base font-mono font-bold tabular-nums", countdown.isOpen ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300")}>
                {countdown.text.replace(/^(Opens|Closes) in /, "")}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <Card className="border-0 shadow-lg overflow-hidden" style={{ background: "linear-gradient(135deg, #16a34a, #15803d, #166534)" }}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-xs text-white/70 font-medium uppercase tracking-wide">Available Balance</p>
                    <p className="text-3xl font-bold text-white mt-1">${balance.toFixed(2)}</p>
                    <p className="text-xs text-white/60 mt-0.5">≈ EGP {(balance * exchangeRate).toFixed(2)}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/20">
                    <DollarSign className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="border-t border-white/20 pt-3 mt-2">
                  <p className="text-[11px] text-white/60">Last 6 days earnings</p>
                  <p className="text-xs text-white/80 mt-0.5">Rate: 1 USD = {exchangeRate.toFixed(2)} EGP</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/40 shadow-sm mt-4">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <ArrowDownToLine className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">Quick Stats</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Total Requests</span>
                    <span className="font-bold">{history.length}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Pending</span>
                    <span className="font-bold text-amber-600">{history.filter((h: any) => h.status === "pending").length}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Approved</span>
                    <span className="font-bold text-emerald-600">{history.filter((h: any) => h.status === "approved").length}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-2">
            <Card className="border-border/40 shadow-sm">
              <CardHeader className="pb-3 border-b border-border/30">
                <div className="flex items-center gap-3">
                  {["amount", "method", "details", "confirm"].map((s, i) => (
                    <div key={s} className="flex items-center gap-1.5">
                      <div className={cn(
                        "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all",
                        step === s ? "bg-primary text-primary-foreground shadow-md" :
                          ["amount", "method", "details", "confirm"].indexOf(step) > i ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                      )}>
                        {["amount", "method", "details", "confirm"].indexOf(step) > i ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                      </div>
                      {i < 3 && <div className={cn("w-8 h-0.5 rounded-full", ["amount", "method", "details", "confirm"].indexOf(step) > i ? "bg-emerald-500" : "bg-muted")} />}
                    </div>
                  ))}
                </div>
                <div className="mt-2">
                  <p className="text-xs text-muted-foreground">
                    {step === "amount" && "Select currency and enter amount"}
                    {step === "method" && "Choose withdrawal method"}
                    {step === "details" && "Enter your account details"}
                    {step === "confirm" && "Confirm your withdrawal request"}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="p-5">
                {step === "amount" && (
                  <div className="space-y-5">
                    <div>
                      <p className="text-sm font-semibold mb-3">Select Currency</p>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => { setCurrency("USD"); setSelectedMethod(null); }}
                          className={cn(
                            "p-4 rounded-xl border-2 flex items-center gap-3 transition-all",
                            currency === "USD" ? "border-primary bg-primary/5 shadow-sm" : "border-border hover:border-primary/40"
                          )}
                        >
                          <div className={cn("p-2 rounded-lg", currency === "USD" ? "bg-primary/15" : "bg-muted")}>
                            <DollarSign className={cn("h-5 w-5", currency === "USD" ? "text-primary" : "text-muted-foreground")} />
                          </div>
                          <div className="text-left">
                            <p className={cn("text-sm font-bold", currency === "USD" ? "text-primary" : "text-foreground")}>USD</p>
                            <p className="text-[11px] text-muted-foreground">US Dollar</p>
                          </div>
                          {currency === "USD" && <CheckCircle2 className="h-4 w-4 text-primary ml-auto" />}
                        </button>
                        <button
                          onClick={() => { setCurrency("EGP"); setSelectedMethod(null); }}
                          className={cn(
                            "p-4 rounded-xl border-2 flex items-center gap-3 transition-all",
                            currency === "EGP" ? "border-primary bg-primary/5 shadow-sm" : "border-border hover:border-primary/40"
                          )}
                        >
                          <div className={cn("p-2 rounded-lg", currency === "EGP" ? "bg-primary/15" : "bg-muted")}>
                            <Banknote className={cn("h-5 w-5", currency === "EGP" ? "text-primary" : "text-muted-foreground")} />
                          </div>
                          <div className="text-left">
                            <p className={cn("text-sm font-bold", currency === "EGP" ? "text-primary" : "text-foreground")}>EGP</p>
                            <p className="text-[11px] text-muted-foreground">Egyptian Pound</p>
                          </div>
                          {currency === "EGP" && <CheckCircle2 className="h-4 w-4 text-primary ml-auto" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-semibold">Withdrawal Amount</p>
                        <button
                          type="button"
                          onClick={() => setAmount(currency === "USD" ? balance.toFixed(2) : (balance * exchangeRate).toFixed(2))}
                          className="text-[11px] font-semibold text-primary hover:underline"
                          data-testid="button-max-amount"
                        >
                          Max: {currency === "USD" ? `$${balance.toFixed(2)}` : `EGP ${(balance * exchangeRate).toFixed(2)}`}
                        </button>
                      </div>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm">
                          {currency === "USD" ? "$" : "EGP"}
                        </span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className={cn("pl-12 h-12 text-lg font-bold", (isAboveBalance || isBelowMin) ? "border-red-400 focus-visible:ring-red-400" : "")}
                          placeholder="0.00"
                          data-testid="input-withdrawal-amount"
                        />
                      </div>
                      {minForCurrency > 0 && (
                        <p className="text-[11px] text-muted-foreground mt-1.5">
                          Minimum withdrawal: {currency === "USD" ? `$${minWithdrawalUsd.toFixed(2)}` : `EGP ${minWithdrawalEgp.toFixed(2)}`}
                        </p>
                      )}
                      {enteredAmount > 0 && (
                        <>
                          {isAboveBalance ? (
                            <p className="text-xs text-red-500 font-medium mt-1.5 flex items-center gap-1">
                              ⚠ This amount is not in your account. Max: {currency === "USD" ? `$${balance.toFixed(2)}` : `EGP ${(balance * exchangeRate).toFixed(2)}`}
                            </p>
                          ) : isBelowMin ? (
                            <p className="text-xs text-red-500 font-medium mt-1.5 flex items-center gap-1">
                              ⚠ Below minimum withdrawal limit. Min: {currency === "USD" ? `$${minWithdrawalUsd.toFixed(2)}` : `EGP ${minWithdrawalEgp.toFixed(2)}`}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground mt-1.5">
                              ≈ {currency === "USD" ? `EGP ${(enteredAmount * exchangeRate).toFixed(2)}` : `$${(enteredAmount / exchangeRate).toFixed(2)}`}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    {withdrawalWindowBlocked && (
                      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 flex items-center gap-2">
                        <LockKeyhole className="h-4 w-4 text-amber-600 shrink-0" />
                        <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                          Withdrawals are not available right now. {countdown?.text}
                        </p>
                      </div>
                    )}
                    <Button
                      onClick={() => setStep("method")}
                      disabled={!amount || enteredAmount <= 0 || isAboveBalance || isBelowMin || !!withdrawalWindowBlocked}
                      className="w-full h-11"
                      data-testid="button-next-method"
                    >
                      Continue <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                )}

                {step === "method" && (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold">Choose Withdrawal Method</p>
                    {activeMethods.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <CreditCard className="h-10 w-10 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">No {currency} payment methods available</p>
                        <p className="text-xs mt-1 text-muted-foreground/70">Try selecting a different currency</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3">
                        {activeMethods.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setSelectedMethod(m)}
                            className={cn(
                              "p-4 rounded-xl border-2 flex items-center gap-4 transition-all text-left w-full",
                              selectedMethod?.id === m.id ? "border-primary bg-primary/5 shadow-sm" : "border-border hover:border-primary/40"
                            )}
                            data-testid={`button-method-${m.id}`}
                          >
                            {m.imageUrl ? (
                              <img src={m.imageUrl} alt={m.name} className="w-12 h-12 object-contain rounded-lg bg-muted p-1" />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                                <CreditCard className="h-6 w-6 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex-1">
                              <p className="font-semibold text-sm">{m.name}</p>
                              {m.description && <p className="text-[11px] text-muted-foreground">{m.description}</p>}
                              <p className="text-[11px] text-muted-foreground mt-0.5">Currency: {m.currency || "USD"}</p>
                            </div>
                            {selectedMethod?.id === m.id && <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setStep("amount")} className="flex-1" data-testid="button-back-amount">Back</Button>
                      <Button onClick={() => setStep("details")} disabled={!selectedMethod} className="flex-1" data-testid="button-next-details">
                        Continue <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                )}

                {step === "details" && (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold">Account Details for "{selectedMethod?.name}"</p>
                    <div className="p-3 rounded-lg bg-muted/40 border border-border/50 text-xs text-muted-foreground">
                      {selectedMethod?.accountPlaceholder || "Enter your account number, wallet address, or account name."}
                    </div>
                    <Textarea
                      value={accountDetails}
                      onChange={(e) => setAccountDetails(e.target.value)}
                      placeholder={selectedMethod?.accountPlaceholder || "Enter account details..."}
                      rows={4}
                      className="resize-none"
                      data-testid="input-account-details"
                    />
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setStep("method")} className="flex-1" data-testid="button-back-method">Back</Button>
                      <Button onClick={() => setStep("confirm")} disabled={!accountDetails.trim()} className="flex-1" data-testid="button-next-confirm">
                        Review <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                )}

                {step === "confirm" && (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold">Confirm Withdrawal Request</p>
                    <div className="space-y-3 rounded-xl border border-border/50 p-4 bg-muted/20">
                      <div className="flex justify-between items-center py-1.5 border-b border-border/30">
                        <span className="text-xs text-muted-foreground">Amount</span>
                        <span className="font-bold text-sm text-primary">
                          {currency === "USD" ? `$${parseFloat(amount).toFixed(2)}` : `EGP ${parseFloat(amount).toFixed(2)}`}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 border-b border-border/30">
                        <span className="text-xs text-muted-foreground">Equivalent</span>
                        <span className="text-xs text-muted-foreground">
                          {currency === "USD" ? `EGP ${amountEgp.toFixed(2)}` : `$${amountUsd.toFixed(2)}`}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 border-b border-border/30">
                        <span className="text-xs text-muted-foreground">Method</span>
                        <span className="font-semibold text-xs">{selectedMethod?.name}</span>
                      </div>
                      <div className="flex justify-between items-start py-1.5">
                        <span className="text-xs text-muted-foreground">Account</span>
                        <span className="text-xs text-right max-w-[180px] font-mono">{accountDetails}</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                      <p className="text-xs text-amber-700 dark:text-amber-400">Your request will be reviewed by the admin. You'll be notified once it's processed.</p>
                    </div>
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setStep("details")} className="flex-1" data-testid="button-back-details">Back</Button>
                      <Button
                        onClick={handleSubmit}
                        disabled={submitMutation.isPending}
                        className="flex-1 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white"
                        data-testid="button-submit-withdrawal"
                      >
                        {submitMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4 mr-1" /> Submit Request</>}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/30">
            <div className="flex items-center gap-2">
              <ArrowDownToLine className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm">Withdrawal History</h2>
              <Badge variant="secondary" className="text-[11px]">{history.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {history.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <Wallet className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No withdrawal requests yet</p>
              </div>
            ) : (
              <div className="divide-y divide-border/30">
                {history.map((w: any) => {
                  const status = STATUS_MAP[w.status] || STATUS_MAP.pending;
                  const StatusIcon = status.icon;
                  return (
                    <div key={w.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/20 transition-colors">
                      <div className={cn("p-2 rounded-lg", w.currency === "EGP" ? "bg-orange-100 dark:bg-orange-900/30" : "bg-emerald-100 dark:bg-emerald-900/30")}>
                        {w.currency === "EGP" ? <Banknote className="h-4 w-4 text-orange-600 dark:text-orange-400" /> : <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">
                            {w.currency === "USD" ? `$${parseFloat(w.amountUsd).toFixed(2)}` : `EGP ${parseFloat(w.amountEgp || "0").toFixed(2)}`}
                          </p>
                          <span className="text-[11px] text-muted-foreground">via {w.methodName || "N/A"}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{w.accountDetails}</p>
                        <p className="text-[11px] text-muted-foreground">{w.createdAt ? format(new Date(w.createdAt), "MMM d, yyyy HH:mm") : "-"}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium", status.color)}>
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </span>
                        {w.status === "approved" && w.proofImageUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] px-2"
                            onClick={() => setProofOpen(w)}
                            data-testid={`button-view-proof-${w.id}`}
                          >
                            <Image className="h-3 w-3 mr-1" /> Proof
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
      </div>

      <Dialog open={!!proofOpen} onOpenChange={() => setProofOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Payment Proof</DialogTitle>
          </DialogHeader>
          {proofOpen?.proofImageUrl && (
            <div className="space-y-3">
              <img src={proofOpen.proofImageUrl} alt="Payment proof" className="w-full rounded-lg border" />
              {proofOpen.adminNote && (
                <div className="p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground mb-1">Admin Note:</p>
                  {proofOpen.adminNote}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
