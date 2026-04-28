import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  CheckCircle, XCircle, Clock, RefreshCw, Trash2, Loader2,
  MessageSquareText, Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

function StatusBadge({ status }: { status: string }) {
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

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString();
}

export default function AdminDlrMessagesPage() {
  const { toast } = useToast();
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const { data: messages = [], isLoading, refetch, isFetching } = useQuery<DlrMessage[]>({
    queryKey: ["/api/admin/dlr-messages", filterStatus],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterStatus !== "all") params.set("status", filterStatus);
      const res = await fetch(`/api/admin/dlr-messages?${params}`, { credentials: "include" });
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: allMessages = [] } = useQuery<DlrMessage[]>({
    queryKey: ["/api/admin/dlr-messages", "all"],
    queryFn: async () => {
      const res = await fetch("/api/admin/dlr-messages", { credentials: "include" });
      return res.json();
    },
    refetchInterval: 10000,
  });

  const clearMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/admin/dlr-messages");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/dlr-messages"] });
      toast({ title: "All DLR messages cleared" });
    },
    onError: () => toast({ title: "Failed to clear messages", variant: "destructive" }),
  });

  const total = allMessages.length;
  const delivered = allMessages.filter((m) => m.status === "delivered").length;
  const failed = allMessages.filter((m) => m.status === "failed").length;
  const pending = allMessages.filter((m) => m.status === "pending").length;

  const dlrEndpointUrl = `${window.location.origin}/dlr`;

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <MessageSquareText className="h-5 w-5 text-primary" />
              DLR Messages
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Delivery reports received from external SMS providers
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => refetch()}
              disabled={isFetching}
              data-testid="button-refresh-dlr"
            >
              {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Refresh
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10" data-testid="button-clear-dlr">
                  <Trash2 className="h-4 w-4" />
                  Clear All
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear All DLR Messages</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete all {total} DLR message records. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive hover:bg-destructive/90"
                    onClick={() => clearMutation.mutate()}
                  >
                    Clear All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* DLR Endpoint banner */}
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 flex items-start gap-3">
          <Activity className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-primary">DLR Endpoint (open, no auth)</p>
            <code className="block text-[11px] bg-background/60 px-2 py-1 rounded font-mono text-foreground break-all">
              GET/POST {dlrEndpointUrl}?msgid=X&status=DELIVRD&to=Y&message=Z&time=T
            </code>
            <p className="text-muted-foreground">
              Accepts <code className="bg-muted px-1 rounded">DELIVRD</code> → delivered,{" "}
              <code className="bg-muted px-1 rounded">UNDELIV</code> / <code className="bg-muted px-1 rounded">FAILED</code> / <code className="bg-muted px-1 rounded">REJECTD</code> → failed, anything else → pending.
            </p>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total", value: total, color: "text-foreground", bg: "bg-muted/40" },
            { label: "Delivered", value: delivered, color: "text-emerald-600", bg: "bg-emerald-500/8" },
            { label: "Failed", value: failed, color: "text-red-600", bg: "bg-red-500/8" },
            { label: "Pending", value: pending, color: "text-amber-600", bg: "bg-amber-500/8" },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className={cn("rounded-xl border border-border/50 p-4", bg)}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn("text-2xl font-bold mt-0.5", color)}>{value}</p>
            </div>
          ))}
        </div>

        {/* Filter + auto-refresh indicator */}
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
            data-testid="select-dlr-status-filter"
          >
            <option value="all">All Statuses</option>
            <option value="delivered">Delivered</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            Auto-refreshing every 10 seconds
          </div>
          {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        {/* Table */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead>Message ID</TableHead>
                <TableHead>Number</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Raw Status</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Sender IP</TableHead>
                <TableHead>Received At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted/50 rounded animate-pulse w-20" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : messages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">
                    <MessageSquareText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p>No DLR messages yet.</p>
                    <p className="text-xs mt-1 font-mono opacity-60">POST {dlrEndpointUrl}?msgid=X&status=DELIVRD&to=Y</p>
                  </TableCell>
                </TableRow>
              ) : (
                messages.map((m) => (
                  <TableRow key={m.id} data-testid={`row-dlr-${m.id}`}>
                    <TableCell>
                      <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">{m.msgid || "—"}</code>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{m.number || "—"}</TableCell>
                    <TableCell>
                      <span className="text-sm max-w-[180px] block truncate" title={m.message}>
                        {m.message || <span className="text-muted-foreground italic">—</span>}
                      </span>
                    </TableCell>
                    <TableCell><StatusBadge status={m.status} /></TableCell>
                    <TableCell>
                      <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">{m.rawStatus || "—"}</code>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">{m.time || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">{m.senderIp || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(m.createdAt)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </MainLayout>
  );
}
