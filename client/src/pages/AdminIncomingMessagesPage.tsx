import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Loader2, RefreshCw, Trash2, MessageSquareText, CheckCircle2, XCircle, Clock, Inbox,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface IncomingMessage {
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
      <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0 hover:bg-emerald-500/20">
        <CheckCircle2 className="h-3 w-3" />Delivered
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge className="gap-1 bg-red-500/15 text-red-700 dark:text-red-400 border-0 hover:bg-red-500/20">
        <XCircle className="h-3 w-3" />Failed
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0 hover:bg-amber-500/20">
      <Clock className="h-3 w-3" />Pending
    </Badge>
  );
}

function formatDate(val: string) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleString(undefined, { dateStyle: "short", timeStyle: "medium" });
  } catch {
    return val;
  }
}

export default function AdminIncomingMessagesPage() {
  const { toast } = useToast();
  const [filterStatus, setFilterStatus] = useState("all");

  const { data: messages = [], isLoading, refetch, isFetching } = useQuery<IncomingMessage[]>({
    queryKey: ["/api/admin/incoming-messages", filterStatus],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterStatus !== "all") params.set("status", filterStatus);
      const res = await fetch(`/api/admin/incoming-messages?${params}`, { credentials: "include" });
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: allMessages = [] } = useQuery<IncomingMessage[]>({
    queryKey: ["/api/admin/incoming-messages", "all"],
    queryFn: async () => {
      const res = await fetch("/api/admin/incoming-messages", { credentials: "include" });
      return res.json();
    },
    refetchInterval: 10000,
  });

  const clearMutation = useMutation({
    mutationFn: async () => { await apiRequest("DELETE", "/api/admin/incoming-messages"); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/incoming-messages"] });
      toast({ title: "All incoming messages cleared" });
    },
    onError: () => toast({ title: "Failed to clear messages", variant: "destructive" }),
  });

  const total = allMessages.length;
  const delivered = allMessages.filter(m => m.status === "delivered").length;
  const failed = allMessages.filter(m => m.status === "failed").length;
  const pending = allMessages.filter(m => m.status === "pending").length;

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Inbox className="h-5 w-5 text-primary" />
              Incoming Messages
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              SMS reports received via the <code className="bg-muted px-1.5 py-0.5 rounded text-xs">/dlr</code> endpoint
            </p>
          </div>
          <Badge variant="outline" className="gap-1.5 text-xs">
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            Live — auto-refreshing
          </Badge>
        </div>

        {/* Endpoint info */}
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-xs space-y-1">
          <p className="font-semibold text-primary">Receiving endpoint (no auth required)</p>
          <code className="block bg-background/60 px-2 py-1 rounded font-mono text-foreground break-all">
            GET/POST {window.location.origin}/dlr?msgid=X&status=DELIVRD&to=Y&message=Z&time=T
          </code>
          <p className="text-muted-foreground">
            Status mapping: <code className="bg-muted px-1 rounded">DELIVRD</code> → delivered ·{" "}
            <code className="bg-muted px-1 rounded">UNDELIV / FAILED / REJECTD</code> → failed · other → pending
          </p>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total", value: total, color: "text-foreground" },
            { label: "Delivered", value: delivered, color: "text-emerald-600" },
            { label: "Failed", value: failed, color: "text-red-600" },
            { label: "Pending", value: pending, color: "text-amber-600" },
          ].map(({ label, value, color }) => (
            <div key={label} className="rounded-xl border border-border/50 bg-muted/20 p-4 space-y-1">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn("text-2xl font-bold", color)}>{value}</p>
            </div>
          ))}
        </div>

        {/* Filters + actions */}
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
            data-testid="select-filter-status"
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
            onClick={() => refetch()}
            disabled={isFetching}
            data-testid="button-refresh"
          >
            {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10"
                data-testid="button-clear-all"
              >
                <Trash2 className="h-4 w-4" />Clear All
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear All Incoming Messages</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all {total} records. This cannot be undone.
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

          <span className="text-xs text-muted-foreground ml-auto">
            {messages.length} record{messages.length !== 1 ? "s" : ""}
            {filterStatus !== "all" && ` (filtered: ${filterStatus})`}
          </span>
        </div>

        {/* Table */}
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
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}>
                        <div className="h-4 bg-muted/50 rounded animate-pulse w-20" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : messages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">
                    <MessageSquareText className="h-10 w-10 mx-auto mb-3 opacity-25" />
                    <p className="font-medium">No incoming messages yet</p>
                    <p className="text-xs mt-1 font-mono opacity-60">
                      POST {window.location.origin}/dlr?msgid=X&status=DELIVRD&to=Y
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                messages.map((m) => (
                  <TableRow key={m.id} data-testid={`row-message-${m.id}`}>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(m.createdAt)}
                    </TableCell>
                    <TableCell>
                      <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">
                        {m.msgid || "—"}
                      </code>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{m.number || "—"}</TableCell>
                    <TableCell className="max-w-[200px]">
                      <p className="text-sm truncate" title={m.message}>
                        {m.message || <span className="text-muted-foreground italic">—</span>}
                      </p>
                    </TableCell>
                    <TableCell><StatusBadge status={m.status} /></TableCell>
                    <TableCell>
                      <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">
                        {m.rawStatus || "—"}
                      </code>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {m.time || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {m.senderIp || "—"}
                    </TableCell>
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
