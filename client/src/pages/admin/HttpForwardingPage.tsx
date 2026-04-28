import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Globe, Plus, Trash2, ToggleLeft, ToggleRight, Send, Search,
  ChevronDown, RefreshCw, Activity, Link as LinkIcon, User, Zap
} from "lucide-react";

const HTTP_METHODS = ["POST", "GET", "PUT", "PATCH", "DELETE"];

interface ForwardingRule {
  id: string;
  agentId: string | null;
  agentName: string | null;
  url: string;
  method: string;
  headers: string;
  active: boolean;
  description: string | null;
  createdAt: string;
}

interface Message {
  id: string;
  number: string;
  cllr: string;
  content: string;
  time: string;
  range: string;
  agentName: string;
  currency: string;
  cause: string;
}

interface User {
  id: string;
  firstName: string;
  secondName: string;
  username: string;
  role: string;
}

export default function HttpForwardingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"rules" | "manual">("rules");

  // ─── Add Rule State ───────────────────────────────────────────────────────
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRule, setNewRule] = useState({ agentId: "", url: "", method: "POST", headers: "{}", description: "" });
  const [agentSearch, setAgentSearch] = useState("");
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);

  // ─── Manual Send State ───────────────────────────────────────────────────
  const [cdrSearch, setCdrSearch] = useState("");
  const [selectedRuleId, setSelectedRuleId] = useState("");
  const [sendingIds, setSendingIds] = useState<Set<string>>(new Set());
  const [sendResults, setSendResults] = useState<Record<string, { status: number; ok: boolean }>>({});
  const [urlSearch, setUrlSearch] = useState("");
  const [showUrlDropdown, setShowUrlDropdown] = useState(false);

  // ─── Queries ─────────────────────────────────────────────────────────────
  const { data: rules = [], isLoading: rulesLoading } = useQuery<ForwardingRule[]>({
    queryKey: ["/api/admin/http-forwarding"],
    queryFn: async () => {
      const res = await fetch("/api/admin/http-forwarding", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/admin/all-users", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/all-users?adminId=${user?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: cdrData, isLoading: cdrLoading } = useQuery<{ messages: Message[] }>({
    queryKey: ["/api/messages/cdr", { limit: 200 }],
    queryFn: async () => {
      const res = await fetch("/api/messages/cdr?limit=200", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: activeTab === "manual",
  });

  // ─── Derived Data ─────────────────────────────────────────────────────────
  const agents = useMemo(() => allUsers.filter((u) => u.role === "agent" || u.role === "tester"), [allUsers]);

  const filteredAgents = useMemo(() =>
    agents.filter((a) => {
      const name = `${a.firstName} ${a.secondName} ${a.username}`.toLowerCase();
      return name.includes(agentSearch.toLowerCase());
    }),
    [agents, agentSearch]
  );

  const cdrMessages: Message[] = useMemo(() => {
    const msgs = cdrData?.messages ?? (Array.isArray(cdrData) ? (cdrData as any) : []);
    if (!cdrSearch.trim()) return msgs;
    const q = cdrSearch.toLowerCase();
    return msgs.filter((m: Message) =>
      m.number?.toLowerCase().includes(q) ||
      m.cllr?.toLowerCase().includes(q) ||
      m.content?.toLowerCase().includes(q) ||
      m.agentName?.toLowerCase().includes(q) ||
      m.range?.toLowerCase().includes(q)
    );
  }, [cdrData, cdrSearch]);

  const activeRules = useMemo(() => rules.filter((r) => r.active), [rules]);

  const filteredRulesForUrl = useMemo(() =>
    activeRules.filter((r) => {
      const label = `${r.agentName ?? "الكل"} — ${r.url}`.toLowerCase();
      return label.includes(urlSearch.toLowerCase());
    }),
    [activeRules, urlSearch]
  );

  const selectedRule = useMemo(() => rules.find((r) => r.id === selectedRuleId), [rules, selectedRuleId]);

  // ─── Mutations ────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: async (data: typeof newRule) => apiRequest("POST", "/api/admin/http-forwarding", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-forwarding"] });
      setShowAddForm(false);
      setNewRule({ agentId: "", url: "", method: "POST", headers: "{}", description: "" });
      setAgentSearch("");
      toast({ title: "تم إضافة قاعدة التوجيه" });
    },
    onError: () => toast({ title: "فشل في الإضافة", variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) =>
      apiRequest("PATCH", `/api/admin/http-forwarding/${id}`, { active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/http-forwarding"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("DELETE", `/api/admin/http-forwarding/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-forwarding"] });
      toast({ title: "تم حذف القاعدة" });
    },
  });

  // ─── Manual Send ─────────────────────────────────────────────────────────
  const handleSendMessage = async (message: Message) => {
    if (!selectedRule) return;
    setSendingIds((prev) => new Set(prev).add(message.id));
    try {
      const payload = {
        event: "manual_forward",
        timestamp: new Date().toISOString(),
        data: {
          message_id: message.id,
          number: message.number,
          cli: message.cllr,
          content: message.content,
          received_at: message.time,
          range: message.range,
          agent: message.agentName,
          currency: message.currency,
        },
      };
      let extraHeaders: Record<string, string> = {};
      try { extraHeaders = JSON.parse(selectedRule.headers || "{}"); } catch {}

      const res = await apiRequest("POST", "/api/admin/http-forwarding/send-message", {
        url: selectedRule.url,
        method: selectedRule.method,
        headers: extraHeaders,
        payload,
      }) as any;

      const data = res.json ? await res.json() : res;
      setSendResults((prev) => ({ ...prev, [message.id]: { status: data.status ?? 200, ok: (data.status ?? 200) < 400 } }));
    } catch {
      setSendResults((prev) => ({ ...prev, [message.id]: { status: 500, ok: false } }));
    } finally {
      setSendingIds((prev) => { const s = new Set(prev); s.delete(message.id); return s; });
    }
  };

  const handleSendAll = async () => {
    for (const msg of cdrMessages.slice(0, 50)) {
      await handleSendMessage(msg);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 p-1">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Globe className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">HTTP Forwarding</h1>
            <p className="text-sm text-muted-foreground">توجيه بيانات SMS-CDR إلى URLs خارجية</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 text-green-600 border-green-200 bg-green-50 dark:bg-green-950/30">
            <Activity className="h-3 w-3" />
            {activeRules.length} نشطة
          </Badge>
          <Badge variant="outline" className="gap-1.5">
            <LinkIcon className="h-3 w-3" />
            {rules.length} قواعد
          </Badge>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/40 p-1 rounded-lg w-fit border border-border/50">
        {[
          { key: "rules", label: "قواعد التوجيه", icon: Globe },
          { key: "manual", label: "إرسال يدوي", icon: Send },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as any)}
            className={`px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 transition-all ${activeTab === key ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ═══════════════════ Tab 1: Forwarding Rules ════════════════════════ */}
      {activeTab === "rules" && (
        <div className="space-y-4">
          {/* Add Button */}
          <div className="flex justify-end">
            <Button onClick={() => setShowAddForm((v) => !v)} className="gap-2" data-testid="button-add-rule">
              <Plus className="h-4 w-4" />
              إضافة قاعدة جديدة
            </Button>
          </div>

          {/* Add Form */}
          {showAddForm && (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-sm">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" />
                إضافة قاعدة توجيه HTTP
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Agent Selector */}
                <div className="space-y-1.5 relative">
                  <Label className="text-xs">الحساب (Agent)</Label>
                  <div
                    className="flex items-center gap-2 border border-border rounded-lg px-3 py-2 cursor-pointer bg-background hover:bg-muted/40 transition-colors"
                    onClick={() => setShowAgentDropdown((v) => !v)}
                    data-testid="select-agent-forwarding"
                  >
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="flex-1 text-sm">
                      {newRule.agentId
                        ? agents.find((a) => a.id === newRule.agentId)
                          ? `${agents.find((a) => a.id === newRule.agentId)!.firstName} ${agents.find((a) => a.id === newRule.agentId)!.secondName}`
                          : "مختار"
                        : "اختر حساب Agent..."}
                    </span>
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${showAgentDropdown ? "rotate-180" : ""}`} />
                  </div>
                  {showAgentDropdown && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 rounded-xl border border-border bg-popover shadow-xl overflow-hidden">
                      <div className="p-2 border-b border-border">
                        <div className="flex items-center gap-2 px-2">
                          <Search className="h-3.5 w-3.5 text-muted-foreground" />
                          <input
                            className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
                            placeholder="بحث في الحسابات..."
                            value={agentSearch}
                            onChange={(e) => setAgentSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            autoFocus
                            data-testid="input-agent-search"
                          />
                        </div>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        <div
                          className="px-4 py-2.5 text-sm cursor-pointer hover:bg-muted/60 text-muted-foreground italic"
                          onClick={() => { setNewRule((r) => ({ ...r, agentId: "", agentName: "" })); setShowAgentDropdown(false); }}
                        >
                          — بدون تحديد (كل الحسابات) —
                        </div>
                        {filteredAgents.map((a) => (
                          <div
                            key={a.id}
                            className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-muted/60 flex items-center justify-between ${newRule.agentId === a.id ? "bg-primary/10 text-primary font-medium" : ""}`}
                            onClick={() => {
                              setNewRule((r) => ({ ...r, agentId: a.id, agentName: `${a.firstName} ${a.secondName}` } as any));
                              setShowAgentDropdown(false);
                              setAgentSearch("");
                            }}
                          >
                            <span>{a.firstName} {a.secondName}</span>
                            <span className="text-xs text-muted-foreground">{a.username}</span>
                          </div>
                        ))}
                        {filteredAgents.length === 0 && (
                          <div className="px-4 py-4 text-center text-sm text-muted-foreground">لا توجد نتائج</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Method */}
                <div className="space-y-1.5">
                  <Label className="text-xs">HTTP Method</Label>
                  <Select value={newRule.method} onValueChange={(v) => setNewRule((r) => ({ ...r, method: v }))}>
                    <SelectTrigger data-testid="select-http-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {HTTP_METHODS.map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* URL */}
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs">Target URL</Label>
                  <Input
                    placeholder="https://example.com/webhook"
                    value={newRule.url}
                    onChange={(e) => setNewRule((r) => ({ ...r, url: e.target.value }))}
                    data-testid="input-forwarding-url"
                  />
                </div>

                {/* Headers */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Headers (JSON)</Label>
                  <Input
                    placeholder='{"Authorization": "Bearer token"}'
                    value={newRule.headers}
                    onChange={(e) => setNewRule((r) => ({ ...r, headers: e.target.value }))}
                    data-testid="input-forwarding-headers"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <Label className="text-xs">وصف (اختياري)</Label>
                  <Input
                    placeholder="وصف القاعدة..."
                    value={newRule.description}
                    onChange={(e) => setNewRule((r) => ({ ...r, description: e.target.value }))}
                    data-testid="input-forwarding-description"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  onClick={() => createMutation.mutate(newRule)}
                  disabled={!newRule.url || createMutation.isPending}
                  className="gap-2"
                  data-testid="button-save-rule"
                >
                  {createMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  حفظ القاعدة
                </Button>
                <Button variant="ghost" onClick={() => setShowAddForm(false)}>إلغاء</Button>
              </div>
            </div>
          )}

          {/* Rules Table */}
          {rulesLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <RefreshCw className="h-5 w-5 animate-spin mr-2" />
              جاري التحميل...
            </div>
          ) : rules.length === 0 ? (
            <div className="text-center py-16 rounded-xl border border-dashed border-border">
              <Globe className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p className="text-sm text-muted-foreground">لا توجد قواعد توجيه بعد</p>
              <p className="text-xs text-muted-foreground mt-1">اضغط "إضافة قاعدة جديدة" للبدء</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border">
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs">الحساب</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs">Target URL</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs">Method</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs">الوصف</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs">الحالة</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((rule) => (
                      <tr key={rule.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors" data-testid={`row-rule-${rule.id}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center">
                              <User className="h-3.5 w-3.5 text-primary" />
                            </div>
                            <span className="font-medium">{rule.agentName || "كل الحسابات"}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-[240px]">
                          <a
                            href={rule.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline truncate block text-xs font-mono"
                          >
                            {rule.url}
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-xs font-mono">{rule.method}</Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{rule.description || "—"}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleMutation.mutate({ id: rule.id, active: !rule.active })}
                            className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${rule.active ? "text-green-600" : "text-muted-foreground"}`}
                            data-testid={`toggle-rule-${rule.id}`}
                          >
                            {rule.active ? <ToggleRight className="h-5 w-5" /> : <ToggleLeft className="h-5 w-5" />}
                            {rule.active ? "نشطة" : "متوقفة"}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            onClick={() => deleteMutation.mutate(rule.id)}
                            data-testid={`button-delete-rule-${rule.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════ Tab 2: Manual Send ════════════════════════════ */}
      {activeTab === "manual" && (
        <div className="space-y-4">
          {/* URL Selector (small search) + Send All */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Send className="h-4 w-4 text-primary" />
              اختر URL للإرسال
            </h3>

            <div className="relative">
              <div
                className="flex items-center gap-2 border border-border rounded-lg px-3 py-2.5 cursor-pointer bg-background hover:bg-muted/40 transition-colors"
                onClick={() => setShowUrlDropdown((v) => !v)}
                data-testid="select-target-url"
              >
                <LinkIcon className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1 text-sm truncate">
                  {selectedRule ? `${selectedRule.agentName ?? "الكل"} — ${selectedRule.url}` : "اختر قاعدة توجيه..."}
                </span>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${showUrlDropdown ? "rotate-180" : ""}`} />
              </div>

              {showUrlDropdown && (
                <div className="absolute z-50 top-full left-0 right-0 mt-1 rounded-xl border border-border bg-popover shadow-xl overflow-hidden">
                  <div className="p-2 border-b border-border">
                    <div className="flex items-center gap-2 px-2">
                      <Search className="h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
                        placeholder="بحث في URLs..."
                        value={urlSearch}
                        onChange={(e) => setUrlSearch(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        autoFocus
                        data-testid="input-url-search"
                      />
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filteredRulesForUrl.length === 0 ? (
                      <div className="px-4 py-4 text-center text-sm text-muted-foreground">لا توجد قواعد نشطة</div>
                    ) : (
                      filteredRulesForUrl.map((r) => (
                        <div
                          key={r.id}
                          className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-muted/60 flex items-center justify-between ${selectedRuleId === r.id ? "bg-primary/10 text-primary" : ""}`}
                          onClick={() => { setSelectedRuleId(r.id); setShowUrlDropdown(false); setUrlSearch(""); }}
                          data-testid={`option-rule-${r.id}`}
                        >
                          <div>
                            <span className="font-medium">{r.agentName || "كل الحسابات"}</span>
                            <span className="text-muted-foreground text-xs block truncate max-w-[300px]">{r.url}</span>
                          </div>
                          <Badge variant="outline" className="text-xs">{r.method}</Badge>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {selectedRule && (
              <div className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <LinkIcon className="h-3.5 w-3.5 text-primary" />
                  <span className="font-mono">{selectedRule.url}</span>
                  <Badge variant="outline" className="text-[10px]">{selectedRule.method}</Badge>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs h-7"
                  onClick={handleSendAll}
                  disabled={cdrMessages.length === 0 || !selectedRule}
                  data-testid="button-send-all"
                >
                  <Send className="h-3 w-3" />
                  إرسال الكل ({Math.min(cdrMessages.length, 50)})
                </Button>
              </div>
            )}
          </div>

          {/* Large CDR Search */}
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
            <Input
              className="pr-10 h-11 text-sm"
              placeholder="بحث في سجلات SMS-CDR (رقم، محتوى، Agent، Range)..."
              value={cdrSearch}
              onChange={(e) => setCdrSearch(e.target.value)}
              data-testid="input-cdr-search"
            />
          </div>

          {/* CDR Messages List */}
          {cdrLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <RefreshCw className="h-5 w-5 animate-spin mr-2" />
              جاري تحميل السجلات...
            </div>
          ) : cdrMessages.length === 0 ? (
            <div className="text-center py-12 rounded-xl border border-dashed border-border">
              <Search className="h-8 w-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm text-muted-foreground">لا توجد سجلات مطابقة</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="bg-muted/40 border-b border-border px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {cdrMessages.length} سجل SMS-CDR
                </span>
                {!selectedRule && (
                  <span className="text-xs text-amber-600">اختر URL أولاً لتفعيل الإرسال</span>
                )}
              </div>
              <div className="divide-y divide-border/50 max-h-[600px] overflow-y-auto">
                {cdrMessages.map((msg) => {
                  const result = sendResults[msg.id];
                  const isSending = sendingIds.has(msg.id);
                  return (
                    <div key={msg.id} className="px-4 py-3 hover:bg-muted/20 transition-colors flex items-center gap-4" data-testid={`row-cdr-${msg.id}`}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-medium">{msg.number}</span>
                          {msg.cllr && <span className="text-xs text-muted-foreground">CLI: {msg.cllr}</span>}
                          {msg.range && <Badge variant="outline" className="text-[10px]">{msg.range}</Badge>}
                          {msg.agentName && <span className="text-xs text-primary">{msg.agentName}</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{msg.content || "—"}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                          {msg.time ? new Date(msg.time).toLocaleString("ar-EG") : ""}
                        </p>
                      </div>

                      {result && (
                        <Badge
                          className={`text-[10px] shrink-0 ${result.ok ? "bg-green-500/10 text-green-600 border-green-200" : "bg-red-500/10 text-red-600 border-red-200"}`}
                          variant="outline"
                        >
                          {result.status}
                        </Badge>
                      )}

                      <Button
                        size="sm"
                        variant={result?.ok ? "outline" : "default"}
                        className="gap-1.5 text-xs h-7 shrink-0"
                        onClick={() => handleSendMessage(msg)}
                        disabled={!selectedRule || isSending}
                        data-testid={`button-send-msg-${msg.id}`}
                      >
                        {isSending ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        {isSending ? "..." : "إرسال"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
