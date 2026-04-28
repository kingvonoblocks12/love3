import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import {
  Key, Code2, Copy, RefreshCw, CheckCircle2, Globe, ShieldCheck, Zap,
  BookOpen, Terminal, Eye, EyeOff, AlertCircle, Link2, Send, Plus, Trash2,
  Clock, Wifi, WifiOff, ChevronDown, ChevronRight,
} from "lucide-react";

interface WebhookSettings {
  webhookUrl: string | null;
  apiToken: string | null;
}

interface HeaderPair { key: string; value: string; }
interface RequestResult {
  success: boolean;
  status?: number;
  statusText?: string;
  elapsed?: number;
  body?: string;
  headers?: Record<string, string>;
  error?: string;
}

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button variant="ghost" size="sm" onClick={copy} className="h-7 px-2 text-xs gap-1 text-slate-400 hover:text-white">
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
      {label || (copied ? "Copied!" : "Copy")}
    </Button>
  );
}

const LANG_COLORS: Record<string, string> = {
  bash: "text-orange-400",
  python: "text-blue-400",
  javascript: "text-yellow-400",
  json: "text-green-400",
  text: "text-slate-400",
};

const LANG_DOTS: Record<string, string[]> = {
  bash: ["bg-red-500", "bg-yellow-500", "bg-green-500"],
  python: ["bg-blue-500", "bg-blue-400", "bg-blue-300"],
  javascript: ["bg-yellow-500", "bg-yellow-400", "bg-yellow-300"],
  json: ["bg-green-500", "bg-green-400", "bg-green-300"],
  text: ["bg-slate-500", "bg-slate-400", "bg-slate-300"],
};

function CodeBlock({ code, language = "json", title }: { code: string; language?: string; title?: string }) {
  const color = LANG_COLORS[language] || "text-slate-400";
  const dots = LANG_DOTS[language] || LANG_DOTS.text;

  const colorizeJson = (text: string) => {
    if (language !== "json") return text;
    return text
      .replace(/"([^"]+)":/g, '<span class="text-blue-300">"$1"</span>:')
      .replace(/: "([^"]+)"/g, ': <span class="text-green-300">"$1"</span>')
      .replace(/: (\d+\.?\d*)/g, ': <span class="text-orange-300">$1</span>')
      .replace(/: (true|false|null)/g, ': <span class="text-purple-300">$1</span>');
  };

  const colorizeCode = (text: string) => {
    if (language === "bash") {
      return text
        .replace(/(curl)/g, '<span class="text-yellow-300">$1</span>')
        .replace(/(-X|-H|--header)/g, '<span class="text-blue-300">$1</span>')
        .replace(/"([^"]+)"/g, '<span class="text-green-300">"$1"</span>')
        .replace(/(GET|POST|PUT|DELETE|PATCH)/g, '<span class="text-orange-300">$1</span>');
    }
    if (language === "python") {
      return text
        .replace(/\b(import|from|def|for|in|if|else|return|print|try|except)\b/g, '<span class="text-purple-300">$1</span>')
        .replace(/("([^"]*)")/g, '<span class="text-green-300">$1</span>')
        .replace(/\b(requests|response|data|headers|API_URL|API_TOKEN)\b/g, '<span class="text-blue-300">$1</span>');
    }
    if (language === "javascript") {
      return text
        .replace(/\b(const|let|var|function|return|require|import|from|new|async|await|then|forEach)\b/g, '<span class="text-purple-300">$1</span>')
        .replace(/("([^"]*)")/g, '<span class="text-green-300">$1</span>')
        .replace(/(`([^`]*)`)/g, '<span class="text-green-300">$1</span>')
        .replace(/\b(fetch|console\.log|JSON\.stringify)\b/g, '<span class="text-yellow-300">$1</span>');
    }
    if (language === "json") return colorizeJson(text);
    return text;
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-700/60 shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e2030]">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            {dots.map((d, i) => <div key={i} className={`w-3 h-3 rounded-full ${d} opacity-80`} />)}
          </div>
          {title && <span className="text-xs text-slate-400 font-mono">{title}</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-mono font-medium ${color}`}>{language}</span>
          <CopyButton value={code} />
        </div>
      </div>
      <ScrollArea className="max-h-72">
        <pre
          className="p-4 text-sm font-mono leading-relaxed bg-[#13151f] overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: colorizeCode(code) }}
        />
      </ScrollArea>
    </div>
  );
}

const METHOD_COLORS: Record<string, string> = {
  GET:    "bg-green-500/15 text-green-400 border-green-500/30",
  POST:   "bg-blue-500/15 text-blue-400 border-blue-500/30",
  PUT:    "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  PATCH:  "bg-orange-500/15 text-orange-400 border-orange-500/30",
  DELETE: "bg-red-500/15 text-red-400 border-red-500/30",
};

function StatusBadge({ status, statusText }: { status?: number; statusText?: string }) {
  const isOk = status && status >= 200 && status < 300;
  const isClient = status && status >= 400 && status < 500;
  const isServer = status && status >= 500;
  const cls = isOk ? "bg-green-500/15 text-green-400 border-green-500/30"
    : isClient ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/30"
    : isServer ? "bg-red-500/15 text-red-400 border-red-500/30"
    : "bg-slate-500/15 text-slate-400 border-slate-500/30";

  if (!status) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-semibold border ${cls}`}>
      {isOk ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
      {status} {statusText}
    </span>
  );
}

export default function AgentDashboardPage() {
  const { toast } = useToast();
  const [showToken, setShowToken] = useState(false);
  const [showRespHeaders, setShowRespHeaders] = useState(false);

  const [reqUrl, setReqUrl] = useState("");
  const [reqMethod, setReqMethod] = useState("GET");
  const [reqHeaders, setReqHeaders] = useState<HeaderPair[]>([{ key: "", value: "" }]);
  const [reqBody, setReqBody] = useState("");
  const [reqResult, setReqResult] = useState<RequestResult | null>(null);
  const [sending, setSending] = useState(false);

  const { data: settings } = useQuery<WebhookSettings>({ queryKey: ["/api/webhook/settings"] });

  const regenerateMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/webhook/regenerate-token"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhook/settings"] });
      toast({ title: "API Token regenerated", description: "Your new token is active immediately." });
    },
    onError: () => toast({ title: "Error", description: "Failed to regenerate token", variant: "destructive" }),
  });

  const baseUrl = window.location.origin;
  const apiUrl = `${baseUrl}/api/messages/cdr`;
  const apiToken = settings?.apiToken || "YOUR_API_TOKEN";

  const curlExample = `curl -X GET "${apiUrl}" \\
  -H "X-API-Token: ${apiToken}" \\
  -H "Content-Type: application/json"`;

  const pythonExample = `import requests

API_URL = "${apiUrl}"
API_TOKEN = "${apiToken}"

headers = {
    "X-API-Token": API_TOKEN,
    "Content-Type": "application/json"
}

response = requests.get(API_URL, headers=headers)
data = response.json()

for msg in data:
    print(f"Number: {msg['number']}, Content: {msg['content']}")`;

  const nodeExample = `const fetch = require("node-fetch");

const API_URL = "${apiUrl}";
const API_TOKEN = "${apiToken}";

fetch(API_URL, {
  method: "GET",
  headers: {
    "X-API-Token": API_TOKEN,
    "Content-Type": "application/json"
  }
})
  .then(res => res.json())
  .then(data => {
    data.forEach(msg => {
      console.log(\`Number: \${msg.number}, Content: \${msg.content}\`);
    });
  });`;

  const responseSchema = `[
  {
    "id": "string",
    "number": "string",
    "cli": "string",
    "content": "string",
    "time": "ISO-8601 string",
    "range": "string",
    "provider": "string",
    "status": "string"
  }
]`;

  const addHeader = () => setReqHeaders(h => [...h, { key: "", value: "" }]);
  const removeHeader = (i: number) => setReqHeaders(h => h.filter((_, idx) => idx !== i));
  const updateHeader = (i: number, field: "key" | "value", val: string) =>
    setReqHeaders(h => h.map((p, idx) => idx === i ? { ...p, [field]: val } : p));

  const sendRequest = async () => {
    if (!reqUrl.trim()) {
      toast({ title: "URL required", description: "Please enter a URL to send the request to.", variant: "destructive" });
      return;
    }
    setSending(true);
    setReqResult(null);
    try {
      const headersObj: Record<string, string> = {};
      reqHeaders.forEach(h => { if (h.key.trim()) headersObj[h.key.trim()] = h.value; });

      const res = await apiRequest("POST", "/api/webhook/send-request", {
        url: reqUrl.trim(),
        method: reqMethod,
        headers: headersObj,
        body: reqBody || undefined,
      });
      const result = await res.json();
      setReqResult(result);
    } catch {
      setReqResult({ success: false, error: "Failed to send request. Check server connection." });
    } finally {
      setSending(false);
    }
  };

  const fillWithApiExample = () => {
    setReqUrl(apiUrl);
    setReqMethod("GET");
    setReqHeaders([{ key: "X-API-Token", value: apiToken }, { key: "Content-Type", value: "application/json" }]);
    setReqBody("");
  };

  const fillWithTestSms = () => {
    const collectUrl = `${baseUrl}/api/webhook/collect`;
    setReqUrl(collectUrl);
    setReqMethod("POST");
    setReqHeaders([{ key: "X-API-Token", value: apiToken }, { key: "Content-Type", value: "application/json" }]);
    const testBody = {
      event: "sms_received",
      data: {
        message_id: `test-${Date.now()}`,
        number: "1234567890",
        cli: "test",
        content: "Test SMS message",
        range: "test-range",
        provider: "test-provider",
        received_at: new Date().toISOString(),
      },
    };
    setReqBody(JSON.stringify(testBody, null, 2));
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen bg-background">
        <AppSidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <div className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Link2 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold tracking-tight">API Integration</h1>
                  <p className="text-sm text-muted-foreground">Use your API URL and Token to access your SMS CDR data</p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <Badge variant="outline" className="text-xs gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    Live
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 p-6 space-y-6 max-w-5xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-border/50 bg-gradient-to-br from-primary/5 to-primary/0">
                <CardContent className="pt-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10"><Zap className="h-4 w-4 text-primary" /></div>
                    <div>
                      <p className="text-xs text-muted-foreground">Status</p>
                      <p className="text-sm font-medium text-green-600 dark:text-green-400">Active</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-border/50 bg-gradient-to-br from-blue-500/5 to-blue-500/0">
                <CardContent className="pt-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-500/10"><ShieldCheck className="h-4 w-4 text-blue-500" /></div>
                    <div>
                      <p className="text-xs text-muted-foreground">API Token</p>
                      <p className="text-sm font-medium">
                        {settings?.apiToken
                          ? <span className="text-blue-600 dark:text-blue-400">Generated</span>
                          : <span className="text-muted-foreground">Not generated</span>}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-border/50 bg-gradient-to-br from-purple-500/5 to-purple-500/0">
                <CardContent className="pt-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-500/10"><Globe className="h-4 w-4 text-purple-500" /></div>
                    <div>
                      <p className="text-xs text-muted-foreground">Method</p>
                      <p className="text-sm font-medium text-purple-600 dark:text-purple-400">GET</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="configuration" className="space-y-4">
              <TabsList className="h-10 bg-muted/50 p-1 rounded-lg">
                <TabsTrigger value="configuration" className="gap-2 text-sm rounded-md">
                  <Globe className="h-4 w-4" />Configuration
                </TabsTrigger>
                <TabsTrigger value="integration" className="gap-2 text-sm rounded-md">
                  <Code2 className="h-4 w-4" />Integration Guide
                </TabsTrigger>
                <TabsTrigger value="tester" className="gap-2 text-sm rounded-md">
                  <Send className="h-4 w-4" />Request Tester
                </TabsTrigger>
              </TabsList>

              {/* ── CONFIGURATION ── */}
              <TabsContent value="configuration" className="space-y-4 mt-0">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" />API URL
                    </CardTitle>
                    <CardDescription>
                      Your unique API endpoint for fetching SMS CDR data. Use it with your API token.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Your API URL</Label>
                      <div className="flex gap-2 items-center">
                        <Input data-testid="text-api-url" readOnly value={apiUrl} className="font-mono text-sm bg-muted/30" />
                        <CopyButton value={apiUrl} label="Copy" />
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                        Connected to SMS CDR — returns your real-time SMS messages
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted/40 border border-border/50 p-3">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                        <div className="text-xs text-muted-foreground space-y-1">
                          <p className="font-medium text-foreground">How to use</p>
                          <p>• Send a <code className="font-mono">GET</code> request to the API URL</p>
                          <p>• Include your API Token in the <code className="font-mono">X-API-Token</code> header</p>
                          <p>• The response is a JSON array of your SMS CDR messages</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Key className="h-4 w-4 text-primary" />API Token
                    </CardTitle>
                    <CardDescription>Your secret authentication key. Never share it with anyone.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Your API Token</Label>
                      <div className="flex gap-2 items-center">
                        <div className="flex-1 relative">
                          <Input
                            data-testid="text-api-token"
                            readOnly
                            value={settings?.apiToken || "No token generated"}
                            type={showToken ? "text" : "password"}
                            className="font-mono text-sm pr-10"
                          />
                          <Button variant="ghost" size="sm"
                            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                            onClick={() => setShowToken(!showToken)}>
                            {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                        {settings?.apiToken && <CopyButton value={settings.apiToken} label="Copy Token" />}
                        <Button
                          data-testid="button-regenerate-token"
                          variant="outline"
                          onClick={() => regenerateMutation.mutate()}
                          disabled={regenerateMutation.isPending}
                          className="shrink-0 gap-2">
                          <RefreshCw className={`h-4 w-4 ${regenerateMutation.isPending ? "animate-spin" : ""}`} />
                          {settings?.apiToken ? "Regenerate" : "Generate Token"}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                        Send it in the <code className="font-mono">X-API-Token</code> header with every request
                      </p>
                    </div>
                    {settings?.apiToken && (
                      <div className="rounded-lg bg-amber-500/5 border border-amber-500/20 p-3">
                        <p className="text-xs text-amber-600 dark:text-amber-400 flex items-start gap-2">
                          <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                          Regenerating your token will invalidate the old one immediately. Update your integrations.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── INTEGRATION GUIDE ── */}
              <TabsContent value="integration" className="space-y-4 mt-0">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" />Your Credentials
                    </CardTitle>
                    <CardDescription>Use these in your code to fetch SMS CDR data.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <Globe className="h-3.5 w-3.5" />API URL
                          </p>
                          <CopyButton value={apiUrl} />
                        </div>
                        <p className="font-mono text-xs text-foreground break-all">{apiUrl}</p>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <Key className="h-3.5 w-3.5" />API Token
                          </p>
                          {settings?.apiToken && <CopyButton value={settings.apiToken} />}
                        </div>
                        <p className="font-mono text-xs text-foreground break-all">
                          {settings?.apiToken ? "••••••••••••••••" : <span className="text-muted-foreground italic">Generate a token first</span>}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <CodeBlock code={curlExample} language="bash" title="example.sh" />
                <CodeBlock code={pythonExample} language="python" title="fetch_sms.py" />
                <CodeBlock code={nodeExample} language="javascript" title="fetch_sms.js" />

                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-1">
                    <Terminal className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Response Format</span>
                  </div>
                  <CodeBlock code={responseSchema} language="json" title="response.json" />
                </div>
              </TabsContent>

              {/* ── REQUEST TESTER ── */}
              <TabsContent value="tester" className="space-y-4 mt-0">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Send className="h-4 w-4 text-primary" />HTTP Request Tester
                    </CardTitle>
                    <CardDescription>
                      Send a real HTTP request to any URL and see the response instantly.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* URL + Method row */}
                    <div className="flex gap-2">
                      <Select value={reqMethod} onValueChange={setReqMethod}>
                        <SelectTrigger className="w-28 font-mono text-sm font-semibold" data-testid="select-req-method">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["GET","POST","PUT","PATCH","DELETE"].map(m => (
                            <SelectItem key={m} value={m} className="font-mono font-semibold">
                              <span className={`px-1.5 py-0.5 rounded text-xs border ${METHOD_COLORS[m]}`}>{m}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        data-testid="input-req-url"
                        value={reqUrl}
                        onChange={e => setReqUrl(e.target.value)}
                        placeholder="https://example.com/api/endpoint"
                        className="flex-1 font-mono text-sm"
                        onKeyDown={e => { if (e.key === "Enter") sendRequest(); }}
                      />
                      <Button
                        data-testid="button-send-request"
                        onClick={sendRequest}
                        disabled={sending}
                        className="gap-2 px-5"
                      >
                        {sending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        {sending ? "Sending..." : "Send"}
                      </Button>
                    </div>

                    {/* Quick fill buttons */}
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-2 text-xs"
                        onClick={fillWithApiExample}
                        data-testid="button-fill-api-example"
                      >
                        <Zap className="h-3.5 w-3.5 text-primary" />
                        Fill with my API credentials
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-2 text-xs border-blue-500/40 text-blue-500 hover:bg-blue-500/10"
                        onClick={fillWithTestSms}
                        data-testid="button-fill-test-sms"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send Test SMS (sender: test)
                      </Button>
                    </div>

                    {/* Headers */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Request Headers</Label>
                        <Button type="button" variant="outline" size="sm" className="gap-1.5 h-7 text-xs" onClick={addHeader}>
                          <Plus className="h-3.5 w-3.5" />Add Header
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {reqHeaders.map((h, i) => (
                          <div key={i} className="flex gap-2">
                            <Input
                              placeholder="Header-Name"
                              value={h.key}
                              onChange={e => updateHeader(i, "key", e.target.value)}
                              className="font-mono text-sm w-48"
                              data-testid={`input-header-key-${i}`}
                            />
                            <Input
                              placeholder="value"
                              value={h.value}
                              onChange={e => updateHeader(i, "value", e.target.value)}
                              className="font-mono text-sm flex-1"
                              data-testid={`input-header-value-${i}`}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive"
                              onClick={() => removeHeader(i)}
                              data-testid={`button-remove-header-${i}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Body — only for non-GET */}
                    {reqMethod !== "GET" && reqMethod !== "DELETE" && (
                      <div className="space-y-2">
                        <Label className="text-sm">Request Body (JSON)</Label>
                        <Textarea
                          data-testid="textarea-req-body"
                          value={reqBody}
                          onChange={e => setReqBody(e.target.value)}
                          placeholder={'{\n  "key": "value"\n}'}
                          className="font-mono text-sm min-h-28 resize-y"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Response Panel */}
                {reqResult && (
                  <Card className={`border ${reqResult.success ? "border-green-500/30 bg-green-500/5" : "border-red-500/30 bg-red-500/5"}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base flex items-center gap-2">
                          {reqResult.success
                            ? <Wifi className="h-4 w-4 text-green-500" />
                            : <WifiOff className="h-4 w-4 text-red-500" />}
                          Response
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          {reqResult.elapsed !== undefined && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="h-3.5 w-3.5" />{reqResult.elapsed}ms
                            </span>
                          )}
                          {reqResult.status
                            ? <StatusBadge status={reqResult.status} statusText={reqResult.statusText} />
                            : <Badge variant="destructive" className="text-xs">Failed</Badge>}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {reqResult.error && (
                        <div className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                          <span>{reqResult.error}</span>
                        </div>
                      )}
                      {reqResult.success && (
                        <div className="flex items-start gap-2 text-sm text-green-600 dark:text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                          <span>Request succeeded with status {reqResult.status} {reqResult.statusText}</span>
                        </div>
                      )}
                      {reqResult.body && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted-foreground">Response Body</span>
                            <CopyButton value={reqResult.body} />
                          </div>
                          <div className="rounded-xl overflow-hidden border border-slate-700/60">
                            <div className="flex items-center gap-2 px-3 py-2 bg-[#1e2030]">
                              <div className="flex gap-1.5">
                                {["bg-slate-600","bg-slate-500","bg-slate-400"].map((c,i) => (
                                  <div key={i} className={`w-2.5 h-2.5 rounded-full ${c} opacity-70`} />
                                ))}
                              </div>
                              <span className="text-[11px] font-mono text-green-400 ml-1">json</span>
                            </div>
                            <ScrollArea className="max-h-72">
                              <pre className="p-4 text-xs font-mono leading-relaxed bg-[#13151f] text-slate-200 overflow-x-auto whitespace-pre-wrap break-all">
                                {reqResult.body}
                              </pre>
                            </ScrollArea>
                          </div>
                        </div>
                      )}
                      {reqResult.headers && Object.keys(reqResult.headers).length > 0 && (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setShowRespHeaders(v => !v)}
                            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showRespHeaders ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            Response Headers ({Object.keys(reqResult.headers).length})
                          </button>
                          {showRespHeaders && (
                            <div className="rounded-lg border border-border/50 overflow-hidden text-xs font-mono">
                              {Object.entries(reqResult.headers).map(([k, v]) => (
                                <div key={k} className="flex gap-2 px-3 py-1.5 even:bg-muted/30">
                                  <span className="text-blue-400 shrink-0">{k}:</span>
                                  <span className="text-foreground break-all">{v}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
