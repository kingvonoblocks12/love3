import { useState, useRef, useEffect, useCallback } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Headphones,
  Send,
  MessageCircle,
  CheckCircle,
  Image,
  MessageSquare,
  VolumeX,
  Volume2,
  Ban,
  UserCheck,
  Clock,
  Trash2,
  BadgeCheck,
  Check,
  CheckCheck,
  RefreshCw,
  Archive,
  ArchiveRestore,
  UserPlus,
  AlertTriangle,
  Timer,
  Paperclip,
  Download,
  FileText,
  X,
} from "lucide-react";
import { formatDateTime, formatTime } from "@/lib/utils";
import type { SupportConversation, SupportMessage, User, MessageReaction } from "@shared/schema";

interface TicketWithUser extends SupportConversation {
  user: Omit<User, "password"> | null;
  assignedAgent: { id: string; firstName: string; secondName: string; username: string | null; role: string | null } | null;
}

interface EnrichedMessage extends SupportMessage {
  senderName?: string;
  senderUsername?: string;
  senderUserRole?: string;
  reactions: MessageReaction[];
}

interface FailedMessage {
  id: string;
  content: string;
  error: string;
}

const MAX_MESSAGE_LENGTH = 2000;
const CHAR_WARN_THRESHOLD = 1800;

const quickReplies = [
  { key: "thankYouCooperation", icon: "🙏" },
  { key: "willContactSoon", icon: "📞" },
  { key: "issueResolved", icon: "✅" },
  { key: "needMoreInfo", icon: "📋" },
  { key: "welcomeSupport", icon: "👋" },
];

const muteDurations = [
  { key: "minutes30", value: 30 * 60 * 1000 },
  { key: "hours1", value: 60 * 60 * 1000 },
  { key: "hours24", value: 24 * 60 * 60 * 1000 },
  { key: "days7", value: 7 * 24 * 60 * 60 * 1000 },
  { key: "permanent", value: null },
];

const VALID_REACTIONS = ["👍", "❤️", "🔥", "👎", "😊", "😢"];

function getSlaStatus(ticket: SupportConversation): { color: string; label: string; urgency: "safe" | "warning" | "breach" } {
  if (!ticket.slaDeadline || ticket.status === "closed" || ticket.status === "resolved") {
    return { color: "text-muted-foreground", label: "--", urgency: "safe" };
  }
  const now = new Date();
  const deadline = new Date(ticket.slaDeadline);
  const diff = deadline.getTime() - now.getTime();

  if (diff <= 0) return { color: "text-red-500", label: "SLA Breached", urgency: "breach" };
  if (diff < 30 * 60 * 1000) return { color: "text-orange-500", label: formatCountdown(diff), urgency: "warning" };
  return { color: "text-emerald-500", label: formatCountdown(diff), urgency: "safe" };
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getPriorityConfig(priority: string | null) {
  switch (priority) {
    case "urgent": return { label: "Urgent", color: "bg-red-500/10 text-red-600 border-red-200", dot: "bg-red-500" };
    case "high": return { label: "High", color: "bg-orange-500/10 text-orange-600 border-orange-200", dot: "bg-orange-500" };
    case "medium": return { label: "Medium", color: "bg-amber-500/10 text-amber-600 border-amber-200", dot: "bg-amber-500" };
    case "low": return { label: "Low", color: "bg-emerald-500/10 text-emerald-600 border-emerald-200", dot: "bg-emerald-500" };
    default: return { label: "Medium", color: "bg-amber-500/10 text-amber-600 border-amber-200", dot: "bg-amber-500" };
  }
}

function getStatusConfig(status: string | null) {
  switch (status) {
    case "open": return { label: "Open", color: "bg-blue-500/10 text-blue-600 border-blue-200" };
    case "pending": return { label: "Pending", color: "bg-amber-500/10 text-amber-600 border-amber-200" };
    case "resolved": return { label: "Resolved", color: "bg-emerald-500/10 text-emerald-600 border-emerald-200" };
    case "closed": return { label: "Closed", color: "bg-gray-500/10 text-gray-600 border-gray-200" };
    default: return { label: "Open", color: "bg-blue-500/10 text-blue-600 border-blue-200" };
  }
}

function getUserDisplay(u: any): string {
  if (!u) return "user";
  return u.username || `${u.firstName || ""} ${u.secondName || ""}`.trim() || "user";
}

export default function AdminSupportConversations() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const isAdminUser = user?.role === "admin" || user?.role === "tester" || user?.role === "sub_admin";

  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [isMuteDialogOpen, setIsMuteDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [failedMessages, setFailedMessages] = useState<FailedMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: tickets = [], isLoading: ticketsLoading } = useQuery<TicketWithUser[]>({
    queryKey: ["/api/admin/support/conversations", statusFilter, showArchived],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      params.set("archived", String(showArchived));
      const res = await fetch(`/api/admin/support/conversations?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!user?.id && isAdminUser,
    refetchInterval: 10000,
  });

  const { data: ticketCounts = {} } = useQuery<Record<string, number>>({
    queryKey: ["/api/support/ticket-counts"],
    refetchInterval: 15000,
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery<EnrichedMessage[]>({
    queryKey: ["/api/support/messages", selectedTicket],
    enabled: !!selectedTicket,
    refetchInterval: 5000,
  });

  const { data: agents = [] } = useQuery<{ id: string; firstName: string; secondName: string; username: string | null; role: string | null }[]>({
    queryKey: ["/api/admin/support/agents"],
  });

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (messages.length > 0 || failedMessages.length > 0) scrollToBottom();
  }, [messages, failedMessages, scrollToBottom]);

  useEffect(() => {
    if (selectedTicket) {
      fetch(`/api/support/messages/${selectedTicket}/read`, { method: "POST", credentials: "include" }).catch(() => {});
    }
  }, [selectedTicket, messages.length]);

  const sendMessageMutation = useMutation({
    mutationFn: async ({ content }: { content: string }) => {
      const res = await apiRequest("POST", "/api/support/messages", {
        conversationId: selectedTicket,
        senderId: user?.id,
        senderRole: "admin",
        content,
        messageType: "text",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/support/messages", selectedTicket] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] });
      setNewMessage("");
    },
    onError: (error: Error, variables) => {
      setFailedMessages((prev) => [...prev, { id: `failed-${Date.now()}`, content: variables.content, error: error.message }]);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/admin/support/conversations/${id}/status`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/support/ticket-counts"] });
    },
  });

  const updatePriorityMutation = useMutation({
    mutationFn: async ({ id, priority }: { id: string; priority: string }) => {
      const res = await apiRequest("PATCH", `/api/admin/support/conversations/${id}/priority`, { priority });
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] }),
  });

  const assignMutation = useMutation({
    mutationFn: async ({ id, agentId }: { id: string; agentId: string }) => {
      const res = await apiRequest("PATCH", `/api/admin/support/conversations/${id}/assign`, { agentId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] });
      setIsAssignDialogOpen(false);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/support/conversations/${id}/archive`, { archived });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/support/ticket-counts"] });
    },
  });

  const muteMutation = useMutation({
    mutationFn: async ({ convId, isMuted, mutedUntil }: { convId: string; isMuted: boolean; mutedUntil: Date | null }) => {
      const res = await apiRequest("PATCH", `/api/admin/support/conversations/${convId}/mute`, { isMuted, mutedUntil });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] });
      setIsMuteDialogOpen(false);
    },
  });

  const blockMutation = useMutation({
    mutationFn: async ({ convId, isBlocked }: { convId: string; isBlocked: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/support/conversations/${convId}/block`, { isBlocked });
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/support/conversations"] }),
  });

  const deleteMessageMutation = useMutation({
    mutationFn: async (messageId: string) => {
      const res = await fetch(`/api/support/messages/${messageId}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/support/messages", selectedTicket] }),
  });

  const reactionMutation = useMutation({
    mutationFn: async ({ messageId, emoji, action }: { messageId: string; emoji: string; action: "add" | "remove" }) => {
      const method = action === "add" ? "POST" : "DELETE";
      const res = await apiRequest(method, "/api/support/reactions", { messageId, emoji });
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/support/messages", selectedTicket] }),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/support/upload/${selectedTicket}`, { method: "POST", body: formData, credentials: "include" });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: (attachment) => {
      sendMessageMutation.mutate({
        content: `[File: ${attachment.fileName}](${attachment.url})`,
      });
    },
  });

  const handleSendMessage = () => {
    const trimmed = newMessage.trim();
    if (!trimmed || !selectedTicket) return;
    if (trimmed.length > MAX_MESSAGE_LENGTH) return;
    sendMessageMutation.mutate({ content: trimmed });
  };

  const handleQuickReply = (key: string) => {
    const message = t(key);
    if (selectedTicket) sendMessageMutation.mutate({ content: message });
  };

  const handleRetry = (failedMsg: FailedMessage) => {
    setFailedMessages((prev) => prev.filter((m) => m.id !== failedMsg.id));
    sendMessageMutation.mutate({ content: failedMsg.content });
  };

  const handleMute = (durationMs: number | null) => {
    if (!selectedTicket) return;
    const mutedUntil = durationMs ? new Date(Date.now() + durationMs) : null;
    muteMutation.mutate({ convId: selectedTicket, isMuted: true, mutedUntil });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTicket) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("File size exceeds 5MB limit");
      return;
    }
    uploadMutation.mutate(file);
    e.target.value = "";
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const selectedConv = tickets.find((t) => t.id === selectedTicket);
  const charCount = newMessage.length;
  const showCharCount = charCount > CHAR_WARN_THRESHOLD;

  const filteredTickets = tickets;

  if (user && !isAdminUser) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">{t("accessDenied") || "Access denied"}</p>
        </div>
      </MainLayout>
    );
  }

  const filterButtons = [
    { key: "all", label: t("all") || "All", count: ticketCounts.all || 0 },
    { key: "open", label: t("open") || "Open", count: ticketCounts.open || 0 },
    { key: "pending", label: t("pending") || "Pending", count: ticketCounts.pending || 0 },
    { key: "resolved", label: t("resolved") || "Resolved", count: ticketCounts.resolved || 0 },
    { key: "closed", label: t("closed") || "Closed", count: ticketCounts.closed || 0 },
  ];

  const renderReadStatus = (msg: EnrichedMessage) => {
    if (msg.senderRole !== "admin") return null;
    if (msg.readAt) return <CheckCheck className="h-3 w-3 text-blue-400" />;
    if (msg.deliveredAt) return <CheckCheck className="h-3 w-3 text-white/50" />;
    return <Check className="h-3 w-3 text-white/50" />;
  };

  const renderReactions = (msg: EnrichedMessage) => {
    if (!msg.reactions || msg.reactions.length === 0) return null;
    const grouped: Record<string, { count: number; userReacted: boolean }> = {};
    for (const r of msg.reactions) {
      if (!grouped[r.emoji]) grouped[r.emoji] = { count: 0, userReacted: false };
      grouped[r.emoji].count++;
      if (r.userId === user?.id) grouped[r.emoji].userReacted = true;
    }
    return (
      <div className="flex items-center gap-1 mt-1">
        {Object.entries(grouped).map(([emoji, data]) => (
          <button
            key={emoji}
            onClick={() => reactionMutation.mutate({
              messageId: msg.id,
              emoji,
              action: data.userReacted ? "remove" : "add",
            })}
            className={`text-xs px-1.5 py-0.5 rounded-full border transition-colors ${
              data.userReacted ? "bg-primary/20 border-primary/30" : "bg-muted/50 border-border/50 hover:bg-muted"
            }`}
          >
            {emoji} {data.count > 1 ? data.count : ""}
          </button>
        ))}
      </div>
    );
  };

  const renderMessageBubble = (msg: EnrichedMessage) => {
    const isAdminMessage = msg.senderRole === "admin";

    return (
      <div key={msg.id} className={`flex ${isAdminMessage ? (isRTL ? "justify-start" : "justify-end") : (isRTL ? "justify-end" : "justify-start")} mb-3 group`}>
        <div className={`flex items-end gap-2 max-w-[75%] ${isAdminMessage ? (isRTL ? "flex-row-reverse" : "flex-row") : (isRTL ? "flex-row-reverse" : "flex-row")}`}>
          {!isAdminMessage && (
            <div className="shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
              {(selectedConv?.user?.username?.[0] || selectedConv?.user?.firstName?.[0] || "U").toUpperCase()}
            </div>
          )}
          <div className="relative">
            <div className={`px-4 py-2.5 rounded-2xl shadow-sm ${
              isAdminMessage
                ? "bg-gradient-to-br from-amber-500 to-yellow-600 text-white rounded-br-sm"
                : "bg-muted text-foreground rounded-bl-sm"
            }`}>
              <div className="flex items-center gap-2 mb-0.5">
                {isAdminMessage ? (
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-semibold">
                      {msg.senderUserRole === "admin" ? "Admin" : (msg.senderUsername || msg.senderName || t("support"))}
                    </span>
                    <BadgeCheck className="h-3 w-3 text-white/80" />
                  </div>
                ) : (
                  <span className="text-[11px] font-medium opacity-70">{msg.senderUsername || msg.senderName || t("agent")}</span>
                )}
              </div>

              {msg.content.startsWith("[File:") && msg.content.includes("](") ? (
                (() => {
                  const fileName = msg.content.match(/\[File: (.+?)\]/)?.[1] || "";
                  const fileUrl = msg.content.match(/\]\((.+)\)/)?.[1] || "";
                  const isImage = /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(fileName);
                  return isImage ? (
                    <div className="mt-1">
                      <img src={fileUrl} alt={fileName} className="max-w-full rounded-md max-h-48 object-contain cursor-pointer" onClick={() => window.open(fileUrl, "_blank")} />
                      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={`text-[10px] underline opacity-70 break-all ${isAdminMessage ? "text-white" : "text-primary"}`}>{fileName}</a>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mt-1">
                      <FileText className="shrink-0 h-4 w-4" />
                      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={`text-sm underline break-all ${isAdminMessage ? "text-white" : "text-primary"}`}>
                        {fileName || "Download"}
                      </a>
                    </div>
                  );
                })()
              ) : msg.messageType === "image" && msg.mediaUrl ? (
                <img src={msg.mediaUrl} alt="" className="max-w-full rounded-md mb-1 max-h-48" />
              ) : (
                <p className="text-sm whitespace-pre-wrap break-all leading-relaxed">{msg.content}</p>
              )}

              <div className={`flex items-center gap-1.5 mt-1 ${isAdminMessage ? "justify-end" : ""}`}>
                <span className={`text-[10px] ${isAdminMessage ? "text-white/60" : "text-muted-foreground"}`}>
                  {msg.createdAt ? formatTime(msg.createdAt) : ""}
                </span>
                {renderReadStatus(msg)}
                {isAdminMessage && (
                  <button
                    className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => deleteMessageMutation.mutate(msg.id)}
                  >
                    <Trash2 className="h-3 w-3 text-white/50 hover:text-white" />
                  </button>
                )}
              </div>
            </div>
            {renderReactions(msg)}
            <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-1 left-1/2 -translate-x-1/2 translate-y-full z-10">
              <div className="flex gap-0.5 bg-card border rounded-full px-1.5 py-0.5 shadow-lg">
                {VALID_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    className="text-xs hover:scale-125 transition-transform p-0.5"
                    onClick={() => reactionMutation.mutate({ messageId: msg.id, emoji, action: "add" })}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <MainLayout>
      <div className="flex flex-col" style={{ height: "calc(100vh - 60px)" }}>
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Headphones className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t("supportConversations")}</h1>
            <p className="text-xs text-muted-foreground">{t("manageTickets") || "Manage and respond to support tickets"}</p>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col min-h-0">
            <div className="flex flex-wrap gap-1.5 mb-3">
              {filterButtons.map((f) => (
                <button
                  key={f.key}
                  onClick={() => { setStatusFilter(f.key); setShowArchived(false); }}
                  className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                    statusFilter === f.key && !showArchived
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/50 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {f.label}
                  {f.count > 0 && (
                    <span className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full ${
                      statusFilter === f.key && !showArchived ? "bg-white/20" : "bg-background"
                    }`}>
                      {f.count}
                    </span>
                  )}
                </button>
              ))}
              <button
                onClick={() => { setShowArchived(true); setStatusFilter("all"); }}
                className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                  showArchived
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted"
                }`}
              >
                <Archive className="h-3 w-3 inline mr-1" />
                {t("archived") || "Archived"}
                {(ticketCounts.archived || 0) > 0 && (
                  <span className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full ${showArchived ? "bg-white/20" : "bg-background"}`}>
                    {ticketCounts.archived}
                  </span>
                )}
              </button>
            </div>

            <Card className="flex-1 flex flex-col min-h-0">
              <CardContent className="flex-1 overflow-hidden p-0">
                <ScrollArea className="h-full">
                  {ticketsLoading ? (
                    <div className="p-6 text-center text-muted-foreground text-sm">{t("loading")}</div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="p-6 text-center text-muted-foreground">
                      <MessageCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
                      <p className="text-sm font-medium">{t("noConversations") || "no tickets"}</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border/50">
                      {filteredTickets.map((ticket) => {
                        const priority = getPriorityConfig(ticket.priority);
                        const status = getStatusConfig(ticket.status);
                        const sla = getSlaStatus(ticket);
                        return (
                          <button
                            key={ticket.id}
                            onClick={() => setSelectedTicket(ticket.id)}
                            className={`w-full p-3 text-start transition-all hover:bg-muted/50 ${
                              selectedTicket === ticket.id ? "bg-primary/5 border-l-2 border-l-primary" : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <span className="font-medium text-sm truncate flex-1">{ticket.subject}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <div className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
                                {ticket.isMuted && <VolumeX className="h-3 w-3 text-orange-400" />}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-5 ${status.color}`}>
                                {status.label}
                              </Badge>
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-5 ${priority.color}`}>
                                {priority.label}
                              </Badge>
                              {sla.urgency !== "safe" && (
                                <span className={`text-[10px] font-medium ${sla.color}`}>
                                  <Timer className="h-3 w-3 inline" /> {sla.label}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between">
                              <p className="text-xs text-muted-foreground truncate">
                                {getUserDisplay(ticket.user)}
                              </p>
                              <span className="text-[10px] text-muted-foreground">
                                {ticket.lastMessageAt ? formatDateTime(ticket.lastMessageAt) : ""}
                              </span>
                            </div>
                            {ticket.assignedAgent && (
                              <p className="text-[10px] text-primary mt-1">
                                <UserPlus className="h-3 w-3 inline mr-0.5" />
                                {ticket.assignedAgent.firstName} {ticket.assignedAgent.secondName}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          <Card className="lg:col-span-8 xl:col-span-9 flex flex-col min-h-0">
            {selectedTicket && selectedConv ? (
              <>
                <CardHeader className="pb-3 border-b shrink-0">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <CardTitle className="text-base truncate">{selectedConv.subject}</CardTitle>
                        <Badge variant="outline" className={`text-[10px] shrink-0 ${getStatusConfig(selectedConv.status).color}`}>
                          {getStatusConfig(selectedConv.status).label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>
                          {getUserDisplay(selectedConv.user)}
                          {selectedConv.user?.email ? ` · ${selectedConv.user.email}` : ""}
                        </span>
                        {selectedConv.assignedAgent && (
                          <span className="text-primary">
                            <UserPlus className="h-3 w-3 inline mr-0.5" />
                            {selectedConv.assignedAgent.firstName} {selectedConv.assignedAgent.secondName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {(() => {
                        const sla = getSlaStatus(selectedConv);
                        if (selectedConv.status !== "closed" && selectedConv.status !== "resolved") {
                          return (
                            <div className={`flex items-center gap-1 text-xs font-medium ${sla.color}`}>
                              <Timer className="h-3.5 w-3.5" />
                              <span>{sla.label}</span>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      <Select
                        value={selectedConv.priority || "medium"}
                        onValueChange={(val) => updatePriorityMutation.mutate({ id: selectedTicket, priority: val })}
                      >
                        <SelectTrigger className="h-7 text-xs w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={selectedConv.status || "open"}
                        onValueChange={(val) => updateStatusMutation.mutate({ id: selectedTicket, status: val })}
                      >
                        <SelectTrigger className="h-7 text-xs w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>

                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setIsAssignDialogOpen(true)}>
                        <UserPlus className="h-3 w-3 mr-1" />
                        {t("assign") || "Assign"}
                      </Button>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0">•••</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {selectedConv.archived ? (
                            <DropdownMenuItem onClick={() => archiveMutation.mutate({ id: selectedTicket, archived: false })}>
                              <ArchiveRestore className="h-4 w-4 mr-2" /> {t("unarchive") || "Unarchive"}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => archiveMutation.mutate({ id: selectedTicket, archived: true })}>
                              <Archive className="h-4 w-4 mr-2" /> {t("archive") || "Archive"}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          {selectedConv.isMuted ? (
                            <DropdownMenuItem onClick={() => muteMutation.mutate({ convId: selectedTicket, isMuted: false, mutedUntil: null })}>
                              <Volume2 className="h-4 w-4 mr-2" /> {t("unmuteUser") || "Unmute"}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => setIsMuteDialogOpen(true)}>
                              <VolumeX className="h-4 w-4 mr-2" /> {t("muteUser") || "Mute"}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          {selectedConv.isBlocked ? (
                            <DropdownMenuItem onClick={() => blockMutation.mutate({ convId: selectedTicket, isBlocked: false })}>
                              <UserCheck className="h-4 w-4 mr-2" /> {t("unblockUser") || "Unblock"}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem className="text-destructive" onClick={() => blockMutation.mutate({ convId: selectedTicket, isBlocked: true })}>
                              <Ban className="h-4 w-4 mr-2" /> {t("blockUser") || "Block"}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 overflow-hidden p-0 flex flex-col min-h-0">
                  <ScrollArea className="flex-1 p-4">
                    {messagesLoading ? (
                      <div className="text-center text-muted-foreground text-sm py-8">{t("loading")}</div>
                    ) : messages.length === 0 && failedMessages.length === 0 ? (
                      <div className="text-center text-muted-foreground py-12">
                        <MessageCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">{t("noData") || "no messages yet"}</p>
                      </div>
                    ) : (
                      <div>
                        {messages.map(renderMessageBubble)}
                        {failedMessages.map((fm) => (
                          <div key={fm.id} className={`flex ${isRTL ? "justify-start" : "justify-end"} mb-3`}>
                            <div className="max-w-[75%]">
                              <div className="bg-destructive/10 border border-destructive/20 text-foreground px-4 py-2.5 rounded-2xl">
                                <p className="text-sm">{fm.content}</p>
                              </div>
                              <div className="flex items-center gap-2 mt-1 justify-end">
                                <span className="text-xs text-destructive">{fm.error}</span>
                                <Button size="sm" variant="ghost" className="h-5 px-2 text-xs text-destructive" onClick={() => handleRetry(fm)}>
                                  <RefreshCw className="h-3 w-3 mr-1" /> Retry
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                        <div ref={messagesEndRef} />
                      </div>
                    )}
                  </ScrollArea>

                  {selectedConv.status !== "closed" && !selectedConv.isBlocked && (
                    <div className="p-3 border-t bg-card/50 shrink-0">
                      <div className="flex items-center gap-1.5 mb-2">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="ghost" className="h-7 text-xs">
                              <MessageSquare className="h-3.5 w-3.5 mr-1" /> {t("quickReplies") || "Quick"}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align={isRTL ? "end" : "start"}>
                            {quickReplies.map((r) => (
                              <DropdownMenuItem key={r.key} onClick={() => handleQuickReply(r.key)}>
                                <span className="mr-2">{r.icon}</span> {t(r.key)}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" />
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => fileInputRef.current?.click()} disabled={uploadMutation.isPending}>
                          <Paperclip className="h-3.5 w-3.5 mr-1" /> {t("attach") || "Attach"}
                        </Button>
                      </div>

                      <div className="flex gap-2 items-end">
                        <div className="flex-1 relative">
                          <Input
                            placeholder={t("typeMessage") || "type a message..."}
                            value={newMessage}
                            onChange={(e) => e.target.value.length <= MAX_MESSAGE_LENGTH && setNewMessage(e.target.value)}
                            onKeyDown={handleKeyPress}
                            disabled={sendMessageMutation.isPending}
                            className="pr-16 text-sm"
                          />
                          {showCharCount && (
                            <span className={`absolute ${isRTL ? "left-3" : "right-3"} top-1/2 -translate-y-1/2 text-[10px] font-medium ${
                              charCount >= MAX_MESSAGE_LENGTH ? "text-destructive" : "text-muted-foreground"
                            }`}>
                              {charCount}/{MAX_MESSAGE_LENGTH}
                            </span>
                          )}
                        </div>
                        <Button
                          onClick={handleSendMessage}
                          disabled={sendMessageMutation.isPending || !newMessage.trim()}
                          className="shrink-0 h-9"
                          size="sm"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <Headphones className="h-14 w-14 mx-auto mb-4 opacity-20" />
                  <p className="font-medium">{t("supportConversations") || "support tickets"}</p>
                  <p className="text-sm mt-1 opacity-70">{t("noData") || "select a ticket to view"}</p>
                </div>
              </div>
            )}
          </Card>
        </div>

        <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("assignTicket") || "Assign Ticket"}</DialogTitle>
              <DialogDescription>{t("selectAgent") || "select an agent to assign this ticket to"}</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 mt-2 max-h-64 overflow-auto">
              {agents.map((agent) => (
                <button
                  key={agent.id}
                  className={`w-full p-3 rounded-lg text-start hover:bg-muted/50 transition-colors border ${
                    selectedConv?.assignedAgentId === agent.id ? "border-primary bg-primary/5" : "border-border"
                  }`}
                  onClick={() => selectedTicket && assignMutation.mutate({ id: selectedTicket, agentId: agent.id })}
                  disabled={assignMutation.isPending}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{agent.firstName} {agent.secondName}</p>
                      <p className="text-xs text-muted-foreground">{agent.username || agent.role}</p>
                    </div>
                    {selectedConv?.assignedAgentId === agent.id && (
                      <CheckCircle className="h-4 w-4 text-primary" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isMuteDialogOpen} onOpenChange={setIsMuteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("muteUser") || "Mute User"}</DialogTitle>
              <DialogDescription>{t("selectDuration") || "select mute duration"}</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 mt-2">
              {muteDurations.map((d) => (
                <Button
                  key={d.key}
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => handleMute(d.value)}
                  disabled={muteMutation.isPending}
                >
                  <Clock className="h-4 w-4 mr-2" /> {t(d.key)}
                </Button>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsMuteDialogOpen(false)}>{t("cancel") || "Cancel"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
