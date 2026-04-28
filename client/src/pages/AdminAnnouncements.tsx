import { useState, useRef } from "react";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Megaphone,
  Plus,
  Trash2,
  Edit3,
  Upload,
  RefreshCw,
  Save,
  Eye,
  EyeOff,
  X,
  Image,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function AdminAnnouncements() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);

  const { data: items = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/admin/announcements"] });

  const resetForm = () => {
    setTitle("");
    setBody("");
    setImageFile(null);
    setImagePreview(null);
    setIsActive(true);
    setEditItem(null);
  };

  const openNew = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (item: any) => {
    setEditItem(item);
    setTitle(item.title);
    setBody(item.body || "");
    setImagePreview(item.imageUrl || null);
    setIsActive(item.isActive);
    setDialogOpen(true);
  };

  const createMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch("/api/admin/announcements", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
      qc.invalidateQueries({ queryKey: ["/api/announcements"] });
      setDialogOpen(false);
      resetForm();
      toast({ title: "Announcement created", description: "It will now appear to all users." });
    },
    onError: () => toast({ title: "Error", description: "Failed to create announcement", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, formData }: { id: string; formData: FormData }) => {
      const res = await fetch(`/api/admin/announcements/${id}`, { method: "PATCH", body: formData });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
      qc.invalidateQueries({ queryKey: ["/api/announcements"] });
      setDialogOpen(false);
      resetForm();
      toast({ title: "Announcement updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/admin/announcements/${id}`, { method: "DELETE" }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
      qc.invalidateQueries({ queryKey: ["/api/announcements"] });
      toast({ title: "Deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete", variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => {
      const fd = new FormData();
      fd.append("isActive", isActive ? "true" : "false");
      return fetch(`/api/admin/announcements/${id}`, { method: "PATCH", body: fd }).then((r) => r.json());
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
      qc.invalidateQueries({ queryKey: ["/api/announcements"] });
    },
  });

  const handleSubmit = () => {
    if (!title.trim()) {
      toast({ title: "Title required", variant: "destructive" });
      return;
    }
    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("body", body);
    fd.append("isActive", isActive ? "true" : "false");
    if (imageFile) fd.append("image", imageFile);
    if (editItem?.id) {
      updateMutation.mutate({ id: editItem.id, formData: fd });
    } else {
      createMutation.mutate(fd);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <MainLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="p-2.5 rounded-xl"
              style={{
                background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))",
                border: "1px solid hsl(var(--primary) / 0.25)",
              }}
            >
              <Megaphone className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Announcements</h1>
              <p className="text-xs text-muted-foreground">
                Manage banners that appear to all users
              </p>
            </div>
          </div>
          <Button onClick={openNew} className="gap-2" data-testid="button-new-announcement">
            <Plus className="h-4 w-4" /> New Announcement
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <Card className="border-dashed border-2 border-border/50">
            <CardContent className="py-16 text-center">
              <Megaphone className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="text-sm font-medium text-muted-foreground">No announcements yet</p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Click "New Announcement" to create your first banner
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {items.map((item) => (
              <Card
                key={item.id}
                className={cn(
                  "border shadow-sm transition-all",
                  item.isActive ? "border-border/40" : "border-border/20 opacity-60"
                )}
                data-testid={`card-announcement-${item.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex gap-4">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-20 h-20 object-cover rounded-xl shrink-0 border border-border/30"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{item.title}</p>
                          {item.body && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.body}</p>
                          )}
                          <p className="text-[11px] text-muted-foreground/50 mt-2">
                            {item.createdAt ? format(new Date(item.createdAt), "MMM d, yyyy · h:mm a") : ""}
                          </p>
                        </div>
                        <Badge
                          className={cn(
                            "shrink-0 text-[10px]",
                            item.isActive
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {item.isActive ? "Active" : "Hidden"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1.5"
                          onClick={() => openEdit(item)}
                          data-testid={`button-edit-announcement-${item.id}`}
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className={cn(
                            "h-7 text-xs gap-1.5",
                            item.isActive
                              ? "text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                              : "text-emerald-600 border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                          )}
                          onClick={() => toggleMutation.mutate({ id: item.id, isActive: !item.isActive })}
                          data-testid={`button-toggle-announcement-${item.id}`}
                        >
                          {item.isActive ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          {item.isActive ? "Hide" : "Show"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={() => {
                            if (confirm("Delete this announcement?")) deleteMutation.mutate(item.id);
                          }}
                          data-testid={`button-delete-announcement-${item.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) { setDialogOpen(false); resetForm(); } }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editItem ? "Edit Announcement" : "New Announcement"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                  Title *
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Announcement title..."
                  data-testid="input-announcement-title"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                  Message (optional)
                </label>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Enter announcement message..."
                  rows={3}
                  className="resize-none text-sm"
                  data-testid="input-announcement-body"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                  Image (optional)
                </label>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setImageFile(f);
                      setImagePreview(URL.createObjectURL(f));
                    }
                  }}
                />
                {imagePreview ? (
                  <div className="relative rounded-xl overflow-hidden border border-border/40">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full max-h-48 object-cover"
                    />
                    <button
                      onClick={() => { setImageFile(null); setImagePreview(null); }}
                      className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white hover:bg-black/80"
                      data-testid="button-remove-image"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-primary/50 hover:bg-muted/30 transition-all"
                    data-testid="button-upload-announcement-image"
                  >
                    <Image className="h-7 w-7 mx-auto mb-2 text-muted-foreground opacity-50" />
                    <p className="text-sm text-muted-foreground">Click to upload image</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">JPG, PNG, GIF, WEBP — max 10MB</p>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border/30">
                <div>
                  <p className="text-sm font-semibold">Show to users</p>
                  <p className="text-xs text-muted-foreground">When active, this announcement is visible to all users</p>
                </div>
                <button
                  onClick={() => setIsActive(!isActive)}
                  className={cn(
                    "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                    isActive ? "bg-emerald-500" : "bg-muted-foreground/30"
                  )}
                  data-testid="toggle-announcement-active"
                >
                  <span
                    className={cn(
                      "inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform",
                      isActive ? "translate-x-6" : "translate-x-1"
                    )}
                  />
                </button>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => { setDialogOpen(false); resetForm(); }}
                  data-testid="button-cancel-announcement"
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 gap-2"
                  onClick={handleSubmit}
                  disabled={isPending}
                  data-testid="button-save-announcement"
                >
                  {isPending ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <><Save className="h-4 w-4" /> {editItem ? "Update" : "Create"}</>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
