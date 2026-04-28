import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { MainLayout } from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Globe, Plus, Trash2, Loader2, Search, CheckCircle, XCircle,
  Send, RefreshCw, Wifi, WifiOff, Activity, Link2, User,
  ChevronDown, ToggleLeft, ToggleRight, Zap
} from "lucide-react";
import { cn } from "@/lib/utils";

const PROTOCOLS = [
  { value: "HTTP_POST", label: "HTTP POST", desc: "Send data in request body (JSON)" },
  { value: "HTTP_URL",  label: "HTTP URL",  desc: "Send data as URL query params" },
  { value: "HTTP_GET",  label: "HTTP GET",  desc: "GET request with query params" },
  { value: "HTTP_API",  label: "HTTP API",  desc: "API endpoint with auth headers" },
];

interface HttpRule {
  id: string;
  agentId: string | null;
  agentName: string | null;
  url: string;
  receiverUrl: string | null;
  protocol: string;
  method: string;
  active: boolean;
  description: string | null;
  messageCount: number;
  createdAt: string;
}

interface AgentUser {
  id: string;
  firstName: string;
  secondName: string;
  username: string | null;
  role: string;
}

function ProtocolBadge({ protocol }: { protocol: string }) {
  const colors: Record<string, string> = {
    HTTP_POST: "bg-blue-500/10 text-blue-600 border-blue-300 dark:border-blue-700",
    HTTP_URL:  "bg-purple-500/10 text-purple-600 border-purple-300 dark:border-purple-700",
    HTTP_GET:  "bg-emerald-500/10 text-emerald-600 border-emerald-300 dark:border-emerald-700",
    HTTP_API:  "bg-amber-500/10 text-amber-600 border-amber-300 dark:border-amber-700",
  };
  const label = PROTOCOLS.find(p => p.value === protocol)?.label || protocol;
  return (
    <Badge variant="outline" className={cn("text-[11px] font-mono", colors[protocol] || "")}>
      {label}
    </Badge>
  );
}

function ConnectionStatus({ active }: { active: boolean }) {
  return active ? (
    <span className="flex items-center gap-1 text-emerald-600 text-xs font-medium">
      <Wifi className="h-3.5 w-3.5" />Active
    </span>
  ) : (
    <span className="flex items-center gap-1 text-muted-foreground text-xs">
      <WifiOff className="h-3.5 w-3.5" />Inactive
    </span>
  );
}

export default function AdminHttpPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [selectedRule, setSelectedRule] = useState<HttpRule | null>(null);

  const [form, setForm] = useState({
    agentId: "",
    agentName: "",
    protocol: "HTTP_POST",
    url: "",
    receiverUrl: "",
    description: "",
  });
  const [agentSearch, setAgentSearch] = useState("");
  const [showAgentDrop, setShowAgentDrop] = useState(false);
  const agentDropRef = useRef<HTMLDivElement>(null);

  const [testResult, setTestResult] = useState<{
    success: boolean; status: number; statusText: string; latency: number; error?: string;
  } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const [testUrl, setTestUrl] = useState("");
  const [testProtocol, setTestProtocol] = useState("HTTP_POST");
  const [testMsg, setTestMsg] = useState("Hello from Express sms - Test Message");
  const [testCount, setTestCount] = useState(1);
  const [sendResult, setSendResult] = useState<{
    sent: number; successCount: number; failCount: number; avgLatency: number;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (agentDropRef.current && !agentDropRef.current.contains(e.target as Node)) {
        setShowAgentDrop(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const { data: rules = [], isLoading } = useQuery<HttpRule[]>({
    queryKey: ["/api/admin/http-forwarding"],
    queryFn: async () => {
      const res = await fetch("/api/admin/http-forwarding", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: 15000,
  });

  const { data: agents = [] } = useQuery<AgentUser[]>({
    queryKey: ["/api/admin/all-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin/all-users", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const filtered = rules.filter(r => {
    const q = search.toLowerCase();
    return (
      !q ||
      r.agentName?.toLowerCase().includes(q) ||
      r.url.toLowerCase().includes(q) ||
      r.receiverUrl?.toLowerCase().includes(q) ||
      r.protocol.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q)
    );
  });

  const filteredAgents = agents.filter(a => {
    const q = agentSearch.toLowerCase();
    return (
      !q ||
      a.firstName.toLowerCase().includes(q) ||
      a.secondName.toLowerCase().includes(q) ||
      (a.username || "").toLowerCase().includes(q)
    );
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/admin/http-forwarding", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-forwarding"] });
      toast({ title: "HTTP connection added successfully" });
      setShowAdd(false);
      resetForm();
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/admin/http-forwarding/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/http-forwarding"] });
      toast({ title: "HTTP connection deleted" });
    },
    onError: () => toast({ title: "Failed to delete", variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/http-forwarding/${id}`, { active });
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/http-forwarding"] }),
  });

  const resetForm = () => {
    setForm({ agentId: "", agentName: "", protocol: "HTTP_POST", url: "", receiverUrl: "", description: "" });
    setAgentSearch("");
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    if (!form.receiverUrl) {
      toast({ title: "Enter receiver URL first", variant: "destructive" });
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/http-forwarding/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url: form.receiverUrl, protocol: form.protocol }),
      });
      const data = await res.json();
      setTestResult(data);
    } catch {
      setTestResult({ success: false, status: 0, statusText: "Connection Failed", latency: 0, error: "Network error" });
    } finally {
      setIsTesting(false);
    }
  };

  const handleAdd = async () => {
    if (!form.agentId) { toast({ title: "Select an agent", variant: "destructive" }); return; }
    if (!form.url) { toast({ title: "Enter URL", variant: "destructive" }); return; }

    if (form.receiverUrl && !testResult) {
      toast({ title: "Please test the receiver URL connection first", variant: "destructive" });
      return;
    }

    const methodMap: Record<string, string> = {
      HTTP_POST: "POST",
      HTTP_URL: "GET",
      HTTP_GET: "GET",
      HTTP_API: "POST",
    };

    createMutation.mutate({
      agentId: form.agentId,
      agentName: form.agentName,
      url: form.url,
      receiverUrl: form.receiverUrl || null,
      protocol: form.protocol,
      method: methodMap[form.protocol] || "POST",
      description: form.description || null,
      active: true,
    });
  };

  const handleSendTest = async () => {
    if (!testUrl) { toast({ title: "Enter a URL", variant: "destructive" }); return; }
    setIsSending(true);
    setSendResult(null);
    try {
      const res = await fetch("/api/admin/http-forwarding/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url: testUrl, protocol: testProtocol, count: testCount, message: testMsg }),
      });
      const data = await res.json();
      setSendResult(data);
      toast({ title: `Sent ${data.successCount}/${data.sent} messages successfully` });
    } catch (e: any) {
      toast({ title: "Failed to send", description: e.message, variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  const totalMessages = rules.reduce((sum, r) => sum + (r.messageCount || 0), 0);

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              HTTP Connections
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage per-agent HTTP forwarding — incoming SMS messages are forwarded to the configured receiver URL
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowTest(true)} data-testid="button-send-test">
              <Send className="h-4 w-4 mr-1.5" />
              Send Test Data
            </Button>
            <Button onClick={() => { resetForm(); setShowAdd(true); }} data-testid="button-add-http">
              <Plus className="h-4 w-4 mr-1.5" />
              Add HTTP
            </Button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Total Connections</p>
            <p className="text-2xl font-bold" data-testid="text-total-connections">{rules.length}</p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Active</p>
            <p className="text-2xl font-bold text-emerald-600">{rules.filter(r => r.active).length}</p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Messages Forwarded</p>
            <p className="text-2xl font-bold text-primary" data-testid="text-total-messages">{totalMessages}</p>
          </div>
        </div>

        {/* Large search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            placeholder="Search by agent, URL, protocol, description..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-11 h-11 text-sm"
            data-testid="input-search"
          />
        </div>

        {/* Table */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead>Agent</TableHead>
                <TableHead>Protocol</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Receiver URL</TableHead>
                <TableHead className="text-center">Messages</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted/50 rounded animate-pulse w-20" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-14 text-muted-foreground">
                    <Globe className="h-10 w-10 mx-auto mb-3 opacity-20" />
                    <p className="font-medium">{search ? "No results found" : "No HTTP connections yet"}</p>
                    <p className="text-xs mt-1">{search ? "Try a different search term" : 'Click "Add HTTP" to create your first connection'}</p>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map(rule => (
                  <TableRow key={rule.id} data-testid={`row-http-${rule.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <User className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{rule.agentName || "Unknown Agent"}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">{rule.agentId?.slice(0, 8)}…</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <ProtocolBadge protocol={rule.protocol || "HTTP_POST"} />
                    </TableCell>
                    <TableCell>
                      <code className="text-[11px] bg-muted px-2 py-0.5 rounded break-all max-w-[180px] block truncate" title={rule.url}>
                        {rule.url}
                      </code>
                    </TableCell>
                    <TableCell>
                      {rule.receiverUrl ? (
                        <code className="text-[11px] bg-primary/10 text-primary px-2 py-0.5 rounded break-all max-w-[180px] block truncate" title={rule.receiverUrl}>
                          {rule.receiverUrl}
                        </code>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="font-bold text-primary">{rule.messageCount || 0}</span>
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => toggleMutation.mutate({ id: rule.id, active: !rule.active })}
                        className="focus:outline-none"
                        data-testid={`toggle-active-${rule.id}`}
                      >
                        <ConnectionStatus active={rule.active} />
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                        onClick={() => deleteMutation.mutate(rule.id)}
                        data-testid={`button-delete-${rule.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Add HTTP Dialog */}
        <Dialog open={showAdd} onOpenChange={v => { setShowAdd(v); if (!v) resetForm(); }}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5 text-primary" />
                Add HTTP Connection
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">

              {/* Agent Select */}
              <div className="space-y-1.5" ref={agentDropRef}>
                <Label>Agent <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowAgentDrop(!showAgentDrop)}
                    className="w-full flex items-center justify-between px-3 h-10 rounded-md border border-input bg-background text-sm hover:border-primary/60 transition-colors"
                    data-testid="button-agent-select"
                  >
                    <span className={form.agentName ? "text-foreground" : "text-muted-foreground"}>
                      {form.agentName || "Select an agent…"}
                    </span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  </button>

                  {showAgentDrop && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-xl overflow-hidden">
                      <div className="p-2 border-b border-border">
                        <div className="relative">
                          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                          <input
                            autoFocus
                            placeholder="Search agents..."
                            value={agentSearch}
                            onChange={e => setAgentSearch(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-sm bg-muted/50 rounded-md outline-none border-0 focus:ring-0"
                            data-testid="input-agent-search"
                          />
                        </div>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredAgents.length === 0 ? (
                          <div className="p-4 text-center text-sm text-muted-foreground">No agents found</div>
                        ) : (
                          filteredAgents.map(a => (
                            <button
                              key={a.id}
                              type="button"
                              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm hover:bg-accent transition-colors text-left"
                              onClick={() => {
                                setForm(f => ({ ...f, agentId: a.id, agentName: `${a.firstName} ${a.secondName}` }));
                                setShowAgentDrop(false);
                                setAgentSearch("");
                              }}
                              data-testid={`option-agent-${a.id}`}
                            >
                              <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-[11px] font-bold text-primary shrink-0">
                                {a.firstName[0]}{a.secondName[0]}
                              </div>
                              <div>
                                <p className="font-medium">{a.firstName} {a.secondName}</p>
                                {a.username && <p className="text-[11px] text-muted-foreground">@{a.username}</p>}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Protocol */}
              <div className="space-y-1.5">
                <Label>Protocol <span className="text-red-500">*</span></Label>
                <div className="grid grid-cols-2 gap-2">
                  {PROTOCOLS.map(p => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, protocol: p.value }))}
                      className={cn(
                        "flex flex-col items-start px-3 py-2.5 rounded-lg border text-left transition-all",
                        form.protocol === p.value
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "border-border hover:border-primary/40"
                      )}
                      data-testid={`option-protocol-${p.value}`}
                    >
                      <span className="text-xs font-bold">{p.label}</span>
                      <span className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{p.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* URL */}
              <div className="space-y-1.5">
                <Label>URL <span className="text-red-500">*</span></Label>
                <Input
                  placeholder="https://example.com/api/sms"
                  value={form.url}
                  onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
                  data-testid="input-url"
                />
                <p className="text-[11px] text-muted-foreground">Base URL for the HTTP connection</p>
              </div>

              {/* Receiver URL */}
              <div className="space-y-1.5">
                <Label>Receiver URL</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://your-server.com/webhook"
                    value={form.receiverUrl}
                    onChange={e => { setForm(f => ({ ...f, receiverUrl: e.target.value })); setTestResult(null); }}
                    className="flex-1"
                    data-testid="input-receiver-url"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTestConnection}
                    disabled={isTesting || !form.receiverUrl}
                    className="shrink-0"
                    data-testid="button-test-connection"
                  >
                    {isTesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                    {isTesting ? "Testing…" : "Test"}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  When this agent receives an SMS, it will be forwarded to this URL. Only this agent's messages are forwarded.
                </p>

                {/* Test Result */}
                {testResult && (
                  <div className={cn(
                    "flex items-start gap-3 p-3 rounded-lg border text-sm",
                    testResult.success
                      ? "bg-emerald-500/10 border-emerald-400/30"
                      : "bg-red-500/10 border-red-400/30"
                  )}>
                    {testResult.success ? (
                      <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p className={cn("font-semibold", testResult.success ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400")}>
                        {testResult.success ? "Connection Successful" : "Connection Failed"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        HTTP {testResult.status} {testResult.statusText} · {testResult.latency}ms
                      </p>
                      {testResult.error && (
                        <p className="text-xs text-red-600 dark:text-red-400">{testResult.error}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <Label>Description (optional)</Label>
                <Input
                  placeholder="e.g. Agent webhook for Saudi traffic"
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  data-testid="input-description"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setShowAdd(false); resetForm(); }}>Cancel</Button>
              <Button
                onClick={handleAdd}
                disabled={createMutation.isPending || !form.agentId || !form.url}
                data-testid="button-confirm-add"
              >
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                Add HTTP Connection
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Send Test Data Dialog */}
        <Dialog open={showTest} onOpenChange={v => { setShowTest(v); if (!v) { setSendResult(null); } }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Send className="h-5 w-5 text-primary" />
                Send Test Data
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Target URL <span className="text-red-500">*</span></Label>
                <Input
                  placeholder="https://your-server.com/webhook"
                  value={testUrl}
                  onChange={e => setTestUrl(e.target.value)}
                  data-testid="input-test-url"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Protocol</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PROTOCOLS.map(p => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setTestProtocol(p.value)}
                      className={cn(
                        "px-2.5 py-1.5 rounded-md border text-xs font-medium transition-all",
                        testProtocol === p.value ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary/40"
                      )}
                      data-testid={`option-test-protocol-${p.value}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Message Content</Label>
                <Input
                  placeholder="Test message content…"
                  value={testMsg}
                  onChange={e => setTestMsg(e.target.value)}
                  data-testid="input-test-message"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Count (how many messages to send)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={testCount}
                    onChange={e => setTestCount(Math.min(100, Math.max(1, parseInt(e.target.value) || 1)))}
                    className="w-28"
                    data-testid="input-test-count"
                  />
                  <p className="text-xs text-muted-foreground">max 100 messages</p>
                </div>
              </div>

              {/* Send Result */}
              {sendResult && (
                <div className={cn(
                  "p-3 rounded-lg border space-y-2",
                  sendResult.failCount === 0 ? "bg-emerald-500/10 border-emerald-400/30" : "bg-amber-500/10 border-amber-400/30"
                )}>
                  <div className="flex items-center gap-2">
                    {sendResult.failCount === 0 ? (
                      <CheckCircle className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Activity className="h-4 w-4 text-amber-500" />
                    )}
                    <p className="font-semibold text-sm">
                      {sendResult.successCount}/{sendResult.sent} sent successfully
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-background/60 rounded p-2">
                      <p className="text-muted-foreground">Sent</p>
                      <p className="font-bold">{sendResult.sent}</p>
                    </div>
                    <div className="bg-background/60 rounded p-2">
                      <p className="text-muted-foreground">Success</p>
                      <p className="font-bold text-emerald-600">{sendResult.successCount}</p>
                    </div>
                    <div className="bg-background/60 rounded p-2">
                      <p className="text-muted-foreground">Avg Latency</p>
                      <p className="font-bold">{sendResult.avgLatency}ms</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowTest(false)}>Close</Button>
              <Button
                onClick={handleSendTest}
                disabled={isSending || !testUrl}
                data-testid="button-confirm-send"
              >
                {isSending ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />Sending {testCount} messages…</>
                ) : (
                  <><Zap className="h-4 w-4 mr-2" />Send {testCount} Message{testCount > 1 ? "s" : ""}</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      </div>
    </MainLayout>
  );
}
