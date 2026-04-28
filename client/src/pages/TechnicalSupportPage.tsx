import { useState, useRef, useEffect, useCallback } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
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
  Plus,
  MessageCircle,
  BadgeCheck,
  Bell,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Check,
  CheckCheck,
  RefreshCw,
  Timer,
  Paperclip,
  FileText,
} from "lucide-react";
import { formatDateTime, formatTime } from "@/lib/utils";
import type { SupportConversation, SupportMessage, InactivityNotification, MessageReaction } from "@shared/schema";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const MAX_MESSAGE_LENGTH = 2000;
const CHAR_WARN_THRESHOLD = 1800;
const VALID_REACTIONS = ["👍", "❤️", "🔥", "👎", "😊", "😢"];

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

function getSlaStatus(ticket: SupportConversation): { color: string; label: string } {
  if (!ticket.slaDeadline || ticket.status === "closed" || ticket.status === "resolved") {
    return { color: "text-muted-foreground", label: "" };
  }
  const now = new Date();
  const deadline = new Date(ticket.slaDeadline);
  const diff = deadline.getTime() - now.getTime();
  if (diff <= 0) return { color: "text-red-500", label: "SLA Exceeded" };
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (diff < 30 * 60 * 1000) return { color: "text-orange-500", label: `${minutes}m` };
  if (hours > 0) return { color: "text-emerald-500", label: `${hours}h ${minutes}m` };
  return { color: "text-emerald-500", label: `${minutes}m` };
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

function getPriorityConfig(priority: string | null) {
  switch (priority) {
    case "urgent": return { label: "Urgent", dot: "bg-red-500" };
    case "high": return { label: "High", dot: "bg-orange-500" };
    case "medium": return { label: "Medium", dot: "bg-amber-500" };
    case "low": return { label: "Low", dot: "bg-emerald-500" };
    default: return { label: "Medium", dot: "bg-amber-500" };
  }
}

export default function TechnicalSupportPage() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"tickets" | "notices">("tickets");
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false);
  const [failedMessages, setFailedMessages] = useState<FailedMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: tickets = [], isLoading: ticketsLoading } = useQuery<SupportConversation[]>({
    queryKey: ["/api/support/conversations", user?.id],
    queryFn: async () => {
      const res = await fetch("/api/support/conversations", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!user?.id && activeTab === "tickets",
    refetchInterval: 10000,
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery<EnrichedMessage[]>({
    queryKey: ["/api/support/messages", selectedTicket],
    enabled: !!selectedTicket,
    refetchInterval: 5000,
  });

  const { data: inactivityNotices = [], isLoading: noticesLoading } = useQuery<InactivityNotification[]>({
    queryKey: ["/api/inactivity-notifications"],
    enabled: activeTab === "notices",
  });

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (messages.length > 0 || failedMessages.length > 0) scrollToBottom();
  }, [messages, failedMessages, scrollToBottom]);

  useEffect(() => {
    if (selectedTicket) {
      fetch(`/api/support/messages/${selectedTicket}/read`, { method: "POST" }).catch(() => {});
    }
  }, [selectedTicket, messages.length]);

  const createTicketMutation = useMutation({
    mutationFn: async ({ subject, priority }: { subject: string; priority: string }) => {
      const res = await apiRequest("POST", "/api/support/conversations", { userId: user?.id, subject, priority });
      return res.json();
    },
    onSuccess: (newTicket) => {
      queryClient.invalidateQueries({ queryKey: ["/api/support/conversations"] });
      setSelectedTicket(newTicket.id);
      setIsNewTicketOpen(false);
      setNewSubject("");
      setNewPriority("medium");
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ content }: { content: string }) => {
      const res = await apiRequest("POST", "/api/support/messages", {
        conversationId: selectedTicket,
        senderId: user?.id,
        senderRole: user?.role || "agent",
        content,
        messageType: "text",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/support/messages", selectedTicket] });
      queryClient.invalidateQueries({ queryKey: ["/api/support/conversations"] });
      setNewMessage("");
    },
    onError: (error: Error, variables) => {
      setFailedMessages((prev) => [...prev, { id: `failed-${Date.now()}`, content: variables.content, error: error.message }]);
    },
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
      sendMessageMutation.mutate({ content: `[File: ${attachment.fileName}](${attachment.url})` });
    },
  });

  const handleSendMessage = () => {
    const trimmed = newMessage.trim();
    if (!trimmed || !selectedTicket) return;
    if (trimmed.length > MAX_MESSAGE_LENGTH) return;
    sendMessageMutation.mutate({ content: trimmed });
  };

  const handleRetry = (failedMsg: FailedMessage) => {
    setFailedMessages((prev) => prev.filter((m) => m.id !== failedMsg.id));
    sendMessageMutation.mutate({ content: failedMsg.content });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTicket) return;
    if (file.size > 5 * 1024 * 1024) { alert("File size exceeds 5MB limit"); return; }
    uploadMutation.mutate(file);
    e.target.value = "";
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const selectedConv = tickets.find((c) => c.id === selectedTicket);
  const charCount = newMessage.length;
  const showCharCount = charCount > CHAR_WARN_THRESHOLD;

  const getNoticeIcon = (type: string) => {
    switch (type) {
      case "first_warning": return <Bell className="h-5 w-5 text-amber-500" />;
      case "second_warning": return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case "suspension": return <ShieldAlert className="h-5 w-5 text-red-500" />;
      default: return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const formatTimeAgo = (dateStr: string | Date | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    if (diffDays > 0) return `${diffDays}d`;
    if (diffHours > 0) return `${diffHours}h`;
    if (diffMinutes > 0) return `${diffMinutes}m`;
    return "now";
  };

  const renderReadStatus = (msg: EnrichedMessage) => {
    if (msg.senderId !== user?.id) return null;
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
            onClick={() => reactionMutation.mutate({ messageId: msg.id, emoji, action: data.userReacted ? "remove" : "add" })}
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
    const isOwnMessage = msg.senderId === user?.id;
    const isSupportMessage = msg.senderRole === "admin";

    return (
      <div key={msg.id} className={`flex ${isOwnMessage ? (isRTL ? "justify-start" : "justify-end") : (isRTL ? "justify-end" : "justify-start")} mb-3 group`}>
        <div className={`flex items-end gap-2 max-w-[75%]`}>
          {isSupportMessage && !isOwnMessage && (
            <div className="shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shadow-sm">
              <Headphones className="h-4 w-4 text-white" />
            </div>
          )}
          <div className="relative">
            <div className={`px-4 py-2.5 rounded-2xl shadow-sm ${
              isOwnMessage
                ? "bg-gradient-to-br from-amber-500 to-yellow-600 text-white rounded-br-sm"
                : "bg-muted text-foreground rounded-bl-sm"
            }`}>
              <div className="flex items-center gap-1.5 mb-0.5">
                {isSupportMessage && !isOwnMessage ? (
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-semibold">
                      {msg.senderUserRole === "admin" ? "Admin" : (msg.senderUsername || msg.senderName || t("support"))}
                    </span>
                    <BadgeCheck className="h-3 w-3 text-amber-400" />
                  </div>
                ) : isOwnMessage ? (
                  <span className="text-[11px] font-medium text-white/80">{t("you") || "You"}</span>
                ) : (
                  <span className="text-[11px] font-medium opacity-70">{msg.senderName || t("agent")}</span>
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
                      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={`text-[10px] underline opacity-70 break-all ${isOwnMessage ? "text-white" : "text-primary"}`}>{fileName}</a>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mt-1">
                      <FileText className="shrink-0 h-4 w-4" />
                      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={`text-sm underline break-all ${isOwnMessage ? "text-white" : "text-primary"}`}>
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

              <div className={`flex items-center gap-1.5 mt-1 ${isOwnMessage ? "justify-end" : ""}`}>
                <span className={`text-[10px] ${isOwnMessage ? "text-white/60" : "text-muted-foreground"}`}>
                  {msg.createdAt ? formatTime(msg.createdAt) : ""}
                </span>
                {renderReadStatus(msg)}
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
            <h1 className="text-lg font-bold">{t("technicalSupport")}</h1>
            <p className="text-xs text-muted-foreground">Submit tickets &amp; track your support requests</p>
          </div>
        </div>

        <div className="flex gap-2 mb-3">
          <Button
            variant={activeTab === "tickets" ? "default" : "outline"}
            onClick={() => setActiveTab("tickets")}
            size="sm"
          >
            <MessageCircle className="h-4 w-4 mr-1" />
            {t("supportChatTab") || "Tickets"}
          </Button>
          <Button
            variant={activeTab === "notices" ? "default" : "outline"}
            onClick={() => setActiveTab("notices")}
            size="sm"
            className="relative"
          >
            <Bell className="h-4 w-4 mr-1" />
            {t("systemNoticesTab") || "Notices"}
            {inactivityNotices.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full h-4 w-4 flex items-center justify-center">
                {inactivityNotices.length}
              </span>
            )}
          </Button>
        </div>

        {activeTab === "tickets" ? (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
            <div className="lg:col-span-4 xl:col-span-3 flex flex-col min-h-0">
              <Card className="flex-1 flex flex-col min-h-0">
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3 shrink-0">
                  <CardTitle className="text-base">{t("supportChat") || "my tickets"}</CardTitle>
                  <Button size="sm" variant="outline" className="h-7" onClick={() => setIsNewTicketOpen(true)}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> {t("new") || "New"}
                  </Button>
                </CardHeader>
                <CardContent className="flex-1 overflow-hidden p-0">
                  <ScrollArea className="h-full">
                    {ticketsLoading ? (
                      <div className="p-6 text-center text-muted-foreground text-sm">{t("loading")}</div>
                    ) : tickets.length === 0 ? (
                      <div className="p-6 text-center text-muted-foreground">
                        <MessageCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm font-medium">{t("noConversations") || "no tickets yet"}</p>
                        <p className="text-xs mt-1 opacity-70">{t("startChatDescription") || "create a new ticket to get started"}</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border/50">
                        {tickets.map((ticket) => {
                          const status = getStatusConfig(ticket.status);
                          const priority = getPriorityConfig(ticket.priority);
                          const sla = getSlaStatus(ticket);
                          return (
                            <button
                              key={ticket.id}
                              onClick={() => setSelectedTicket(ticket.id)}
                              className={`w-full p-3 text-start transition-all hover:bg-muted/50 ${
                                selectedTicket === ticket.id ? "bg-primary/5 border-l-2 border-l-primary" : ""
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <span className="font-medium text-sm truncate flex-1">{ticket.subject}</span>
                                <div className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${priority.dot}`} />
                              </div>
                              <div className="flex items-center gap-1.5 mb-1">
                                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-5 ${status.color}`}>
                                  {status.label}
                                </Badge>
                                {sla.label && (
                                  <span className={`text-[10px] font-medium ${sla.color}`}>
                                    <Timer className="h-3 w-3 inline" /> {sla.label}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-muted-foreground">
                                {ticket.lastMessageAt ? formatDateTime(ticket.lastMessageAt) : ""}
                              </span>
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
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shadow-sm shrink-0">
                          <Headphones className="h-4 w-4 text-white" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-base truncate">{selectedConv.subject}</CardTitle>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className={`text-[10px] ${getStatusConfig(selectedConv.status).color}`}>
                              {getStatusConfig(selectedConv.status).label}
                            </Badge>
                            {(() => {
                              const sla = getSlaStatus(selectedConv);
                              return sla.label ? (
                                <span className={`text-[10px] font-medium ${sla.color}`}>
                                  <Timer className="h-3 w-3 inline" /> {sla.label}
                                </span>
                              ) : null;
                            })()}
                          </div>
                        </div>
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

                    {selectedConv.status !== "closed" && (
                      <div className="p-3 border-t bg-card/50 shrink-0">
                        <div className="flex items-center gap-1.5 mb-2">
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
                    <p className="font-medium">{t("technicalSupport")}</p>
                    <p className="text-sm mt-1 opacity-70">{t("startChatDescription") || "select or create a ticket"}</p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        ) : (
          <Card className="flex-1">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">{t("systemNoticesTab") || "System Notices"}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="overflow-auto max-h-[calc(100vh-300px)]">
              {noticesLoading ? (
                <div className="text-center text-muted-foreground py-8 text-sm">{t("loading")}</div>
              ) : inactivityNotices.length === 0 ? (
                <div className="text-center text-muted-foreground py-16">
                  <Bell className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p className="font-medium">{t("noSystemNotices") || "no notices"}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {inactivityNotices.map((notice) => (
                    <div
                      key={notice.id}
                      className={`rounded-lg border p-4 ${
                        notice.type === "suspension"
                          ? "border-red-500/20 bg-red-500/5"
                          : notice.type === "second_warning"
                          ? "border-orange-500/20 bg-orange-500/5"
                          : "border-amber-500/20 bg-amber-500/5"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 mt-0.5">{getNoticeIcon(notice.type)}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h3 className="font-semibold text-sm">{notice.title}</h3>
                            <span className="text-[10px] text-muted-foreground">{formatTimeAgo(notice.createdAt)}</span>
                          </div>
                          <p className="text-sm text-muted-foreground leading-relaxed">{notice.message}</p>
                          {notice.inactiveDays && notice.inactiveDays > 0 && (
                            <Badge variant="outline" className="text-[10px] mt-2">{notice.inactiveDays} {t("daysInactive") || "days"}</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Dialog open={isNewTicketOpen} onOpenChange={setIsNewTicketOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("startNewConversation") || "New Ticket"}</DialogTitle>
              <DialogDescription>{t("enterSubject") || "describe your issue"}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <label className="text-sm font-medium mb-1 block">{t("subject") || "Subject"}</label>
                <Input
                  placeholder={t("enterSubject") || "brief description of your issue"}
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  maxLength={200}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">{t("priority") || "Priority"}</label>
                <Select value={newPriority} onValueChange={setNewPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => createTicketMutation.mutate({ subject: newSubject.trim(), priority: newPriority })}
                disabled={createTicketMutation.isPending || !newSubject.trim()}
                className="w-full"
              >
                {t("startNewConversation") || "Create Ticket"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
