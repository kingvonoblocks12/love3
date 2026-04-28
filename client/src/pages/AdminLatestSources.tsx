import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Smartphone, Plus, Trash2, Edit3, Upload, X, CheckCircle2,
  Layers, Image as ImageIcon, RefreshCw, Save, Play, Pause, Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { SmsRange } from "@shared/schema";

interface SourceRange {
  id: string;
  rangeId: string;
  rangeName: string;
  rangePrefix: string;
  isActive: boolean;
  deliveryPercentage: string;
}

interface Source {
  id: string;
  name: string;
  image: string | null;
  description: string;
  counterIncrement: number;
  counterBase: number;
  isCounterActive: boolean;
  ranges: SourceRange[];
}

const defaultForm = {
  name: "",
  description: "",
  counterIncrement: "2",
  counterBase: "0",
  isCounterActive: true,
};

export default function AdminLatestSources() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [editSource, setEditSource] = useState<Source | null>(null);
  const [rangesOpen, setRangesOpen] = useState<Source | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [editForm, setEditForm] = useState(defaultForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
  const [pendingRanges, setPendingRanges] = useState<{ rangeId: string; isActive: boolean; deliveryPercentage: string }[]>([]);

  const { data: sources = [], isLoading } = useQuery<Source[]>({ queryKey: ["/api/sources"] });
  const { data: allRanges = [] } = useQuery<SmsRange[]>({ queryKey: ["/api/sms-ranges"] });

  const handleImageChange = (file: File | null, setPreview: (v: string | null) => void, setFile: (v: File | null) => void) => {
    if (!file) return;
    setFile(file);
    const reader = new FileReader();
    reader.onload = e => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append("name", form.name);
      fd.append("description", form.description);
      fd.append("counterIncrement", form.counterIncrement);
      fd.append("counterBase", form.counterBase);
      fd.append("isCounterActive", String(form.isCounterActive));
      if (imageFile) fd.append("image", imageFile);
      const res = await fetch("/api/admin/sources", {
        method: "POST",
        body: fd,
        credentials: "include",
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sources"] });
      setAddOpen(false);
      setForm(defaultForm);
      setImageFile(null);
      setImagePreview(null);
      toast({ title: "Source created" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editSource) return;
      const fd = new FormData();
      fd.append("name", editForm.name);
      fd.append("description", editForm.description);
      fd.append("counterIncrement", editForm.counterIncrement);
      fd.append("counterBase", editForm.counterBase);
      fd.append("isCounterActive", String(editForm.isCounterActive));
      if (editImageFile) fd.append("image", editImageFile);
      const res = await fetch(`/api/admin/sources/${editSource.id}`, {
        method: "PATCH",
        body: fd,
        credentials: "include",
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sources"] });
      setEditSource(null);
      setEditImageFile(null);
      setEditImagePreview(null);
      toast({ title: "Source updated" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/admin/sources/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sources"] });
      toast({ title: "Source deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete", variant: "destructive" }),
  });

  const toggleCounterMutation = useMutation({
    mutationFn: ({ id, isCounterActive }: { id: string; isCounterActive: boolean }) =>
      apiRequest("PATCH", `/api/admin/sources/${id}/counter-toggle`, { isCounterActive }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sources"] });
    },
    onError: () => toast({ title: "Error", description: "Failed to toggle counter", variant: "destructive" }),
  });

  const saveRangesMutation = useMutation({
    mutationFn: (data: { id: string; ranges: typeof pendingRanges }) =>
      apiRequest("PUT", `/api/admin/sources/${data.id}/ranges`, { ranges: data.ranges }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sources"] });
      setRangesOpen(null);
      toast({ title: "Ranges updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update ranges", variant: "destructive" }),
  });

  const openRanges = (src: Source) => {
    setRangesOpen(src);
    setPendingRanges(src.ranges.map(r => ({
      rangeId: r.rangeId,
      isActive: r.isActive,
      deliveryPercentage: r.deliveryPercentage,
    })));
  };

  const toggleRange = (rangeId: string) => {
    setPendingRanges(prev => {
      const exists = prev.find(r => r.rangeId === rangeId);
      if (exists) return prev.filter(r => r.rangeId !== rangeId);
      return [...prev, { rangeId, isActive: true, deliveryPercentage: "100" }];
    });
  };

  const updateRangeField = (rangeId: string, field: "isActive" | "deliveryPercentage", value: any) => {
    setPendingRanges(prev => prev.map(r => r.rangeId === rangeId ? { ...r, [field]: value } : r));
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-500/8 border border-violet-500/20">
                <Smartphone className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight">Latest Sources</h1>
                <p className="text-xs text-muted-foreground">Manage app sources and live SMS counters</p>
              </div>
            </div>
            <Button
              onClick={() => { setForm(defaultForm); setImageFile(null); setImagePreview(null); setAddOpen(true); }}
              className="gap-1.5 rounded-xl"
              data-testid="button-add-source"
            >
              <Plus className="h-4 w-4" /> Add Source
            </Button>
          </div>
        </motion.div>

        {/* Sources Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
          </div>
        ) : sources.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Smartphone className="h-12 w-12 mx-auto mb-3 opacity-10" />
            <p className="font-semibold">No sources yet</p>
            <p className="text-xs mt-1 opacity-60">Click "Add Source" to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {sources.map((src, i) => (
              <motion.div key={src.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Card className="border-border/50 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                  {/* Image */}
                  <div className="relative w-full aspect-video bg-muted overflow-hidden">
                    {src.image ? (
                      <img src={src.image} alt={src.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon className="h-12 w-12 text-muted-foreground/20" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

                    {/* Counter badge */}
                    <div className="absolute bottom-3 left-3">
                      <div className={cn(
                        "backdrop-blur-sm rounded-xl px-2.5 py-1.5 border flex items-center gap-1.5",
                        src.isCounterActive
                          ? "bg-black/60 border-white/10"
                          : "bg-black/70 border-red-500/30"
                      )}>
                        <Zap className={cn("h-3.5 w-3.5", src.isCounterActive ? "text-amber-400" : "text-gray-500")} />
                        <span className={cn("font-mono font-bold text-xs tabular-nums", src.isCounterActive ? "text-amber-400" : "text-gray-400")}>
                          {src.counterBase.toLocaleString()} SMS
                        </span>
                        {src.isCounterActive
                          ? <Badge className="bg-emerald-600/80 text-white text-[9px] px-1 py-0">LIVE</Badge>
                          : <Badge className="bg-red-900/80 text-red-300 text-[9px] px-1 py-0">PAUSED</Badge>
                        }
                      </div>
                    </div>

                    {/* Title overlay */}
                    <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
                      <h3 className="font-bold text-white text-sm truncate">{src.name}</h3>
                      <Badge className="bg-violet-600/80 text-white text-[10px] px-1.5 shrink-0">
                        +{src.counterIncrement}/s
                      </Badge>
                    </div>
                  </div>

                  <CardContent className="p-4 space-y-3">
                    {src.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{src.description}</p>
                    )}

                    {/* Counter Control Row */}
                    <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2 border border-border/40">
                      <div className="flex items-center gap-2">
                        <Zap className="h-3.5 w-3.5 text-amber-500" />
                        <span className="text-xs font-semibold text-foreground">Counter</span>
                        <span className="text-[10px] text-muted-foreground">+{src.counterIncrement}/s · base {src.counterBase.toLocaleString()}</span>
                      </div>
                      <button
                        onClick={() => toggleCounterMutation.mutate({ id: src.id, isCounterActive: !src.isCounterActive })}
                        disabled={toggleCounterMutation.isPending}
                        className={cn(
                          "flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all",
                          src.isCounterActive
                            ? "bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/20 dark:text-red-400"
                            : "bg-emerald-100 text-emerald-600 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400"
                        )}
                        data-testid={`button-toggle-counter-${src.id}`}
                      >
                        {src.isCounterActive
                          ? <><Pause className="h-3 w-3" /> Pause</>
                          : <><Play className="h-3 w-3" /> Start</>
                        }
                      </button>
                    </div>

                    {/* Range pills */}
                    {src.ranges.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {src.ranges.slice(0, 3).map(r => (
                          <span key={r.id} className={cn(
                            "text-[10px] px-2 py-0.5 rounded-full font-medium",
                            r.isActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-muted text-muted-foreground"
                          )}>
                            {r.rangeName} {r.isActive && `${r.deliveryPercentage}%`}
                          </span>
                        ))}
                        {src.ranges.length > 3 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">+{src.ranges.length - 3}</span>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 h-8 text-xs rounded-lg gap-1"
                        onClick={() => {
                          setEditSource(src);
                          setEditForm({
                            name: src.name,
                            description: src.description || "",
                            counterIncrement: String(src.counterIncrement),
                            counterBase: String(src.counterBase),
                            isCounterActive: src.isCounterActive ?? true,
                          });
                          setEditImagePreview(src.image);
                          setEditImageFile(null);
                        }}
                        data-testid={`button-edit-source-${src.id}`}
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 h-8 text-xs rounded-lg gap-1 text-violet-600 border-violet-300 dark:border-violet-700"
                        onClick={() => openRanges(src)}
                        data-testid={`button-ranges-source-${src.id}`}
                      >
                        <Layers className="h-3 w-3" /> Ranges
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                        onClick={() => { if (confirm("Delete this source?")) deleteMutation.mutate(src.id); }}
                        data-testid={`button-delete-source-${src.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Add Source Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="bg-violet-600 text-white p-1.5 rounded-lg"><Plus className="h-4 w-4" /></div>
              Add Source
            </DialogTitle>
          </DialogHeader>
          <SourceForm
            form={form}
            setForm={setForm}
            imagePreview={imagePreview}
            fileInputRef={fileInputRef}
            onImageChange={(f) => handleImageChange(f, setImagePreview, setImageFile)}
            onClearImage={() => { setImageFile(null); setImagePreview(null); }}
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              className="rounded-lg gap-1.5"
              onClick={() => createMutation.mutate()}
              disabled={!form.name || createMutation.isPending}
              data-testid="button-confirm-add-source"
            >
              {createMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Create</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Source Dialog */}
      <Dialog open={!!editSource} onOpenChange={() => setEditSource(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="bg-blue-600 text-white p-1.5 rounded-lg"><Edit3 className="h-4 w-4" /></div>
              Edit Source
            </DialogTitle>
          </DialogHeader>
          <SourceForm
            form={editForm}
            setForm={setEditForm}
            imagePreview={editImagePreview}
            fileInputRef={editFileInputRef}
            onImageChange={(f) => handleImageChange(f, setEditImagePreview, setEditImageFile)}
            onClearImage={() => { setEditImageFile(null); setEditImagePreview(null); }}
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setEditSource(null)}>Cancel</Button>
            <Button
              className="rounded-lg gap-1.5"
              onClick={() => updateMutation.mutate()}
              disabled={!editForm.name || updateMutation.isPending}
              data-testid="button-confirm-edit-source"
            >
              {updateMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ranges Dialog */}
      <Dialog open={!!rangesOpen} onOpenChange={() => setRangesOpen(null)}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="bg-violet-600 text-white p-1.5 rounded-lg"><Layers className="h-4 w-4" /></div>
              Manage Ranges — {rangesOpen?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 py-1">
            {allRanges.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No SMS ranges available</p>
            ) : (
              allRanges.map(range => {
                const selected = pendingRanges.find(r => r.rangeId === range.id);
                const isSelected = !!selected;
                return (
                  <div key={range.id} className={cn(
                    "rounded-xl border p-3 transition-all",
                    isSelected ? "border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/10" : "border-border/40 bg-muted/20"
                  )}>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleRange(range.id)}
                        className={cn(
                          "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0",
                          isSelected ? "bg-violet-600 border-violet-600" : "border-muted-foreground/40"
                        )}
                        data-testid={`toggle-range-${range.id}`}
                      >
                        {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{range.name}</p>
                        {range.prefix && <p className="text-[10px] font-mono text-muted-foreground">{range.prefix}</p>}
                      </div>
                      {isSelected && (
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <Switch
                              checked={selected.isActive}
                              onCheckedChange={v => updateRangeField(range.id, "isActive", v)}
                              data-testid={`switch-range-active-${range.id}`}
                            />
                            <span className="text-[11px] text-muted-foreground">{selected.isActive ? "Active" : "Off"}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              value={selected.deliveryPercentage}
                              onChange={e => updateRangeField(range.id, "deliveryPercentage", e.target.value)}
                              className="w-16 h-7 text-xs rounded-lg text-center"
                              data-testid={`input-range-pct-${range.id}`}
                            />
                            <span className="text-xs text-muted-foreground">%</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <DialogFooter className="gap-2 pt-2 border-t border-border/30">
            <span className="text-xs text-muted-foreground mr-auto">{pendingRanges.length} selected</span>
            <Button variant="outline" className="rounded-lg" onClick={() => setRangesOpen(null)}>Cancel</Button>
            <Button
              className="rounded-lg gap-1.5"
              onClick={() => rangesOpen && saveRangesMutation.mutate({ id: rangesOpen.id, ranges: pendingRanges })}
              disabled={saveRangesMutation.isPending}
              data-testid="button-confirm-save-ranges"
            >
              {saveRangesMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save Ranges</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

function SourceForm({
  form, setForm, imagePreview, fileInputRef, onImageChange, onClearImage
}: {
  form: { name: string; description: string; counterIncrement: string; counterBase: string; isCounterActive: boolean };
  setForm: (v: any) => void;
  imagePreview: string | null;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onImageChange: (f: File) => void;
  onClearImage: () => void;
}) {
  return (
    <div className="space-y-4 py-1">
      {/* Image Upload */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">App Image</Label>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onImageChange(f); }} />
        {imagePreview ? (
          <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-border/50">
            <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={onClearImage}
              className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-video rounded-xl border-2 border-dashed border-border/50 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-violet-400 hover:bg-violet-50/5 transition-colors"
            data-testid="upload-source-image"
          >
            <Upload className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">Click to upload app image</p>
          </div>
        )}
      </div>

      {/* Name */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">App Name</Label>
        <Input
          value={form.name}
          onChange={e => setForm((p: any) => ({ ...p, name: e.target.value }))}
          placeholder="e.g. WhatsApp Business"
          className="rounded-lg"
          data-testid="input-source-name"
        />
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Description</Label>
        <Textarea
          value={form.description}
          onChange={e => setForm((p: any) => ({ ...p, description: e.target.value }))}
          placeholder="Short description of this source..."
          rows={2}
          className="rounded-lg text-sm resize-none"
          data-testid="input-source-description"
        />
      </div>

      {/* Counter Settings */}
      <div className="rounded-xl border border-border/40 bg-muted/20 p-3 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Zap className="h-3.5 w-3.5 text-amber-500" />
          <span className="text-xs font-bold uppercase tracking-wide text-foreground">Counter Settings</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground font-medium">Start Count</Label>
            <Input
              type="number"
              min="0"
              value={form.counterBase}
              onChange={e => setForm((p: any) => ({ ...p, counterBase: e.target.value }))}
              placeholder="0"
              className="rounded-lg h-8 text-sm"
              data-testid="input-counter-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground font-medium">Increment / Second</Label>
            <Input
              type="number"
              min="1"
              value={form.counterIncrement}
              onChange={e => setForm((p: any) => ({ ...p, counterIncrement: e.target.value }))}
              placeholder="2"
              className="rounded-lg h-8 text-sm"
              data-testid="input-counter-increment"
            />
          </div>
        </div>

        {/* Counter Status Toggle */}
        <div className="flex items-center justify-between rounded-lg bg-background/60 px-3 py-2 border border-border/30">
          <div className="flex items-center gap-2">
            {form.isCounterActive
              ? <Play className="h-3.5 w-3.5 text-emerald-500" />
              : <Pause className="h-3.5 w-3.5 text-muted-foreground" />
            }
            <span className="text-xs font-semibold">
              Counter Status: {" "}
              <span className={form.isCounterActive ? "text-emerald-500" : "text-muted-foreground"}>
                {form.isCounterActive ? "Running" : "Paused"}
              </span>
            </span>
          </div>
          <Switch
            checked={form.isCounterActive}
            onCheckedChange={v => setForm((p: any) => ({ ...p, isCounterActive: v }))}
            data-testid="switch-counter-active"
          />
        </div>
      </div>
    </div>
  );
}
