import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MessageCircle, X, Send, Loader2, Headphones, FileText } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

export function SupportChatWidget() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: conversations = [] } = useQuery<any[]>({
    queryKey: ["/api/support/conversations"],
    queryFn: async () => {
      const res = await fetch("/api/support/conversations", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen,
    refetchInterval: isOpen ? 8000 : false,
  });

  useEffect(() => {
    if (isOpen && conversations.length > 0 && !conversationId) {
      const active = conversations.find((c: any) => c.status !== "closed");
      if (active) setConversationId(active.id);
    }
  }, [isOpen, conversations, conversationId]);

  const { data: messages = [] } = useQuery<any[]>({
    queryKey: ["/api/support/messages", conversationId],
    queryFn: async () => {
      const res = await fetch(`/api/support/messages/${conversationId}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!conversationId && isOpen,
    refetchInterval: isOpen ? 4000 : false,
  });

  const createConvMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/support/conversations", {
        userId: user?.id,
        subject: "Technical Support",
        priority: "medium",
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      setConversationId(data.id);
      queryClient.invalidateQueries({ queryKey: ["/api/support/conversations"] });
    },
  });

  const sendMutation = useMutation({
    mutationFn: async ({ convId, content }: { convId: string; content: string }) => {
      await apiRequest("POST", "/api/support/messages", {
        conversationId: convId,
        content,
        senderId: user?.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/support/messages", conversationId] });
      setMessage("");
      setTimeout(() => inputRef.current?.focus(), 50);
    },
  });

  const handleSend = async () => {
    const text = message.trim();
    if (!text) return;
    if (!conversationId) {
      try {
        const conv = await createConvMutation.mutateAsync();
        await apiRequest("POST", "/api/support/messages", {
          conversationId: conv.id,
          content: text,
          senderId: user?.id,
        });
        setMessage("");
        queryClient.invalidateQueries({ queryKey: ["/api/support/messages", conv.id] });
        queryClient.invalidateQueries({ queryKey: ["/api/support/conversations"] });
      } catch {}
    } else {
      sendMutation.mutate({ convId: conversationId, content: text });
    }
  };

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  const isBusy = sendMutation.isPending || createConvMutation.isPending;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {isOpen && (
        <div
          className="w-80 rounded-2xl overflow-hidden flex flex-col"
          style={{
            background: "hsl(var(--background))",
            border: "1px solid hsl(var(--border) / 0.5)",
            boxShadow: "0 12px 48px hsl(var(--primary) / 0.18), 0 2px 16px rgba(0,0,0,0.3)",
            maxHeight: "420px",
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 shrink-0"
            style={{
              background: "linear-gradient(135deg, hsl(var(--primary) / 0.18), hsl(var(--primary) / 0.06))",
              borderBottom: "1px solid hsl(var(--border) / 0.4)",
            }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: "hsl(var(--primary) / 0.2)" }}
              >
                <Headphones className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">Technical Support</p>
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] text-emerald-500">Online</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-muted/50"
              data-testid="button-close-support-chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3" style={{ minHeight: 200, maxHeight: 280 }}>
            {/* Bot greeting */}
            <div className="flex gap-2 items-end">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                style={{ background: "hsl(var(--primary) / 0.15)" }}
              >
                <Headphones className="h-3 w-3 text-primary" />
              </div>
              <div
                className="px-3 py-2 rounded-2xl rounded-bl-sm max-w-[82%]"
                style={{
                  background: "hsl(var(--muted) / 0.6)",
                  border: "1px solid hsl(var(--border) / 0.3)",
                }}
              >
                <p className="text-xs text-foreground leading-relaxed font-semibold">
                  قريباً... / Soon...
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  الدعم الفني سيكون متاحاً قريباً.
                  <br/>
                  Technical support will be available soon.
                </p>
              </div>
            </div>

            {messages.map((msg: any) => {
              const isMe = msg.senderId === user?.id;
              return (
                <div key={msg.id} className={cn("flex gap-2", isMe ? "justify-end" : "items-end")}>
                  {!isMe && (
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: "hsl(var(--primary) / 0.15)" }}
                    >
                      <Headphones className="h-3 w-3 text-primary" />
                    </div>
                  )}
                  <div
                    className={cn("px-3 py-2 rounded-2xl max-w-[82%]", isMe ? "rounded-br-sm" : "rounded-bl-sm")}
                    style={
                      isMe
                        ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                        : {
                            background: "hsl(var(--muted) / 0.6)",
                            border: "1px solid hsl(var(--border) / 0.3)",
                          }
                    }
                  >
                    {msg.content.startsWith("[File:") && msg.content.includes("](") ? (
                      (() => {
                        const fileName = msg.content.match(/\[File: (.+?)\]/)?.[1] || "";
                        const fileUrl = msg.content.match(/\]\((.+)\)/)?.[1] || "";
                        const isImage = /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(fileName);
                        return isImage ? (
                          <div className="mt-1">
                            <img src={fileUrl} alt={fileName} className="max-w-full rounded-md max-h-48 object-contain cursor-pointer" onClick={() => window.open(fileUrl, "_blank")} />
                            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={`text-[10px] underline opacity-70 break-all ${isMe ? "text-primary-foreground" : "text-primary"}`}>{fileName}</a>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 mt-1">
                            <FileText className={`shrink-0 h-4 w-4 ${isMe ? "text-primary-foreground" : "text-primary"}`} />
                            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={`text-sm underline break-all ${isMe ? "text-primary-foreground" : "text-primary"}`}>
                              {fileName || "Download"}
                            </a>
                          </div>
                        );
                      })()
                    ) : (
                      <p className="text-xs break-all leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    )}
                    <p
                      className="text-[10px] mt-0.5"
                      style={{ opacity: 0.65 }}
                    >
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div
            className="flex items-center gap-2 px-3 py-3 shrink-0 opacity-60 pointer-events-none"
            style={{ borderTop: "1px solid hsl(var(--border) / 0.4)" }}
          >
            <input
              ref={inputRef}
              type="text"
              className="flex-1 rounded-full px-3 py-1.5 text-xs border focus:outline-none transition-colors"
              style={{
                background: "hsl(var(--muted) / 0.5)",
                borderColor: "hsl(var(--border) / 0.4)",
                cursor: "not-allowed"
              }}
              placeholder="قريباً... / Soon..."
              value=""
              disabled
              readOnly
            />
            <button
              onClick={handleSend}
              disabled={!message.trim() || isBusy}
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-opacity disabled:opacity-40"
              style={{ background: "hsl(var(--primary))" }}
              data-testid="button-send-support"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 text-white animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5 text-white" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95"
        style={{
          background: "hsl(var(--primary))",
          boxShadow: "0 4px 20px hsl(var(--primary) / 0.45)",
        }}
        data-testid="button-toggle-support-chat"
      >
        {isOpen ? (
          <X className="h-5 w-5 text-white" />
        ) : (
          <MessageCircle className="h-5 w-5 text-white" />
        )}
      </button>
    </div>
  );
}
