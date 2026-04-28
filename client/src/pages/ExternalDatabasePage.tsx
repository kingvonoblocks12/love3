import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Database,
  Plus,
  Trash2,
  Loader2,
  Pencil,
  CheckCircle2,
  XCircle,
  Clock,
  Wifi,
  WifiOff,
  RefreshCw,
  Server,
  Shield,
  Play,
  History,
  Settings2,
  Eye,
  TableIcon,
} from "lucide-react";

interface ExternalDbConnection {
  id: string;
  name: string;
  dbType: string;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  sslEnabled: boolean;
  isActive: boolean;
  status: string;
  lastTestedAt: string | null;
  lastSyncAt: string | null;
  syncType: string;
  syncInterval: number;
  tableMappings: string;
  createdAt: string;
}

interface SyncLog {
  id: string;
  connectionId: string;
  syncType: string;
  status: string;
  recordsImported: number;
  recordsFailed: number;
  errorMessage: string | null;
  details: string | null;
  startedAt: string;
  completedAt: string | null;
}

const defaultForm = {
  name: "",
  dbType: "mysql",
  host: "",
  port: "3306",
  database: "",
  username: "",
  password: "",
  sslEnabled: false,
  syncType: "manual",
  syncInterval: 0,
  tableMappings: JSON.stringify({
    messagesTable: "",
    timeField: "time",
    countryField: "country",
    numberField: "number",
    cliField: "cli",
    contentField: "content",
    providerField: "provider",
  }, null, 2),
};

export default function ExternalDatabasePage() {
  const { t, isRTL } = useLanguage();
  const { toast } = useToast();
  const [showDialog, setShowDialog] = useState(false);
  const [showLogsDialog, setShowLogsDialog] = useState(false);
  const [showSchemaDialog, setShowSchemaDialog] = useState(false);
  const [showMappingsDialog, setShowMappingsDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedConnId, setSelectedConnId] = useState<string | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const { data: connections = [], isLoading } = useQuery<ExternalDbConnection[]>({
    queryKey: ["/api/external-db/connections"],
  });

  const { data: syncLogs = [] } = useQuery<SyncLog[]>({
    queryKey: ["/api/external-db/connections", selectedConnId, "logs"],
    enabled: !!selectedConnId && showLogsDialog,
  });

  const { data: externalSchema } = useQuery<{ tables: { name: string; columns: string[] }[] }>({
    queryKey: ["/api/external-db/connections", selectedConnId, "schema"],
    enabled: false,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const url = editingId
        ? `/api/external-db/connections/${editingId}`
        : "/api/external-db/connections";
      const method = editingId ? "PUT" : "POST";
      const res = await apiRequest(method, url, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/external-db/connections"] });
      setShowDialog(false);
      setEditingId(null);
      setForm(defaultForm);
      toast({ title: editingId ? "Connection updated" : "Connection created" });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/external-db/connections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/external-db/connections"] });
      toast({ title: "Connection deleted" });
    },
  });

  const testMutation = useMutation({
    mutationFn: async (id: string) => {
      setTestingId(id);
      const res = await apiRequest("POST", `/api/external-db/connections/${id}/test`);
      return res.json();
    },
    onSuccess: (data) => {
      setTestingId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/external-db/connections"] });
      if (data.success) {
        toast({ title: "Connection Successful", description: data.message });
      } else {
        toast({ title: "Connection Failed", description: data.message, variant: "destructive" });
      }
    },
    onError: (err: any) => {
      setTestingId(null);
      toast({ title: "Test Failed", description: err.message, variant: "destructive" });
    },
  });

  const testNewMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/external-db/test-connection", data);
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "Connection Successful", description: data.message });
      } else {
        toast({ title: "Connection Failed", description: data.message, variant: "destructive" });
      }
    },
    onError: (err: any) => {
      toast({ title: "Test Failed", description: err.message, variant: "destructive" });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (id: string) => {
      setSyncingId(id);
      const res = await apiRequest("POST", `/api/external-db/connections/${id}/sync`);
      return res.json();
    },
    onSuccess: (data) => {
      setSyncingId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/external-db/connections"] });
      toast({
        title: data.success ? "Sync Completed" : "Sync Failed",
        description: `Imported: ${data.imported || 0}, Failed: ${data.failed || 0}`,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: (err: any) => {
      setSyncingId(null);
      toast({ title: "Sync Failed", description: err.message, variant: "destructive" });
    },
  });

  const fetchSchemaMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/external-db/connections/${id}/schema`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/external-db/connections", selectedConnId, "schema"], data);
      setShowSchemaDialog(true);
    },
    onError: (err: any) => {
      toast({ title: "Failed to fetch schema", description: err.message, variant: "destructive" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiRequest("PUT", `/api/external-db/connections/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/external-db/connections"] });
    },
  });

  const openEdit = (conn: ExternalDbConnection) => {
    setEditingId(conn.id);
    setForm({
      name: conn.name,
      dbType: conn.dbType,
      host: conn.host,
      port: String(conn.port),
      database: conn.database,
      username: conn.username,
      password: "",
      sslEnabled: conn.sslEnabled,
      syncType: conn.syncType,
      syncInterval: conn.syncInterval,
      tableMappings: conn.tableMappings || defaultForm.tableMappings,
    });
    setShowDialog(true);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(defaultForm);
    setShowDialog(true);
  };

  const handleSave = () => {
    if (!form.name || !form.host || !form.database || !form.username) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      ...form,
      port: form.port,
      password: form.password || (editingId ? "••••••••" : ""),
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "connected":
        return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"><CheckCircle2 className="w-3 h-3 mr-1" />Connected</Badge>;
      case "error":
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/30"><XCircle className="w-3 h-3 mr-1" />Error</Badge>;
      default:
        return <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/30"><WifiOff className="w-3 h-3 mr-1" />Disconnected</Badge>;
    }
  };

  const getDbIcon = (type: string) => {
    switch (type) {
      case "mysql": return "🐬";
      case "postgresql": return "🐘";
      case "mongodb": return "🍃";
      default: return "💾";
    }
  };

  const getDefaultPort = (type: string) => {
    switch (type) {
      case "mysql": return "3306";
      case "postgresql": return "5432";
      case "mongodb": return "27017";
      default: return "3306";
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between flex-wrap gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-violet-500/25">
              <Database className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">External Database</h1>
              <p className="text-sm text-muted-foreground">Connect and sync with external databases</p>
            </div>
          </div>
          <Button onClick={openCreate} className="bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white shadow-lg">
            <Plus className="w-4 h-4 mr-2" />
            Add Connection
          </Button>
        </motion.div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <Card key={i} className="p-6"><Skeleton className="h-40" /></Card>
            ))}
          </div>
        ) : connections.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Card className="p-12 text-center border-dashed border-2">
              <Database className="w-16 h-16 mx-auto text-muted-foreground/30 mb-4" />
              <h3 className="text-lg font-semibold mb-2">No External Connections</h3>
              <p className="text-muted-foreground mb-4">Add your first external database connection to start syncing data</p>
              <Button onClick={openCreate} variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Add Connection
              </Button>
            </Card>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <AnimatePresence>
              {connections.map((conn, i) => (
                <motion.div
                  key={conn.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="group hover:shadow-xl transition-all duration-300 border-border/50 hover:border-violet-500/30 overflow-hidden">
                    <div className="h-1.5 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500" />
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{getDbIcon(conn.dbType)}</span>
                          <div>
                            <CardTitle className="text-base">{conn.name}</CardTitle>
                            <p className="text-xs text-muted-foreground mt-0.5">{conn.dbType.toUpperCase()} • {conn.host}:{conn.port}</p>
                          </div>
                        </div>
                        {getStatusBadge(conn.status || "disconnected")}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Server className="w-3.5 h-3.5" />
                          <span className="truncate">{conn.database}</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Shield className="w-3.5 h-3.5" />
                          <span>{conn.sslEnabled ? "SSL On" : "SSL Off"}</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="w-3.5 h-3.5" />
                          <span className="truncate text-xs">
                            {conn.lastTestedAt ? new Date(conn.lastTestedAt).toLocaleDateString() : "Never tested"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span className="truncate text-xs">
                            {conn.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleDateString() : "Never synced"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-border/30">
                        <div className="flex items-center gap-1">
                          <Switch
                            checked={conn.isActive}
                            onCheckedChange={(v) => toggleActiveMutation.mutate({ id: conn.id, isActive: v })}
                          />
                          <span className="text-xs text-muted-foreground">Active</span>
                        </div>
                        <span className="text-xs text-muted-foreground capitalize">{conn.syncType}</span>
                      </div>

                      <div className="flex gap-1.5 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs h-8"
                          onClick={() => testMutation.mutate(conn.id)}
                          disabled={testingId === conn.id}
                        >
                          {testingId === conn.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Wifi className="w-3 h-3 mr-1" />}
                          Test
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs h-8"
                          onClick={() => syncMutation.mutate(conn.id)}
                          disabled={syncingId === conn.id}
                        >
                          {syncingId === conn.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Play className="w-3 h-3 mr-1" />}
                          Sync
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8"
                          onClick={() => {
                            setSelectedConnId(conn.id);
                            fetchSchemaMutation.mutate(conn.id);
                          }}
                          disabled={fetchSchemaMutation.isPending}
                        >
                          <Eye className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8"
                          onClick={() => { setSelectedConnId(conn.id); setShowLogsDialog(true); }}
                        >
                          <History className="w-3 h-3" />
                        </Button>
                        <Button size="sm" variant="outline" className="text-xs h-8" onClick={() => openEdit(conn)}>
                          <Pencil className="w-3 h-3" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="outline" className="text-xs h-8 text-red-500 hover:text-red-400">
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Connection?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete "{conn.name}" and all sync logs.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(conn.id)} className="bg-red-500 hover:bg-red-600">
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Database className="w-5 h-5" />
                {editingId ? "Edit Connection" : "New External Database Connection"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label>Connection Name *</Label>
                  <Input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="My External Database"
                  />
                </div>

                <div>
                  <Label>Database Type *</Label>
                  <Select
                    value={form.dbType}
                    onValueChange={v => setForm(f => ({ ...f, dbType: v, port: getDefaultPort(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mysql">🐬 MySQL</SelectItem>
                      <SelectItem value="postgresql">🐘 PostgreSQL</SelectItem>
                      <SelectItem value="mongodb">🍃 MongoDB</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Port *</Label>
                  <Input
                    value={form.port}
                    onChange={e => setForm(f => ({ ...f, port: e.target.value }))}
                    placeholder={getDefaultPort(form.dbType)}
                  />
                </div>

                <div className="col-span-2">
                  <Label>Host *</Label>
                  <Input
                    value={form.host}
                    onChange={e => setForm(f => ({ ...f, host: e.target.value }))}
                    placeholder="db.example.com"
                  />
                </div>

                <div className="col-span-2">
                  <Label>Database Name *</Label>
                  <Input
                    value={form.database}
                    onChange={e => setForm(f => ({ ...f, database: e.target.value }))}
                    placeholder="my_database"
                  />
                </div>

                <div>
                  <Label>Username *</Label>
                  <Input
                    value={form.username}
                    onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                    placeholder="db_user"
                  />
                </div>

                <div>
                  <Label>Password *</Label>
                  <Input
                    type="password"
                    value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                    placeholder={editingId ? "Leave empty to keep current" : "••••••••"}
                  />
                </div>

                <div className="col-span-2 flex items-center gap-3">
                  <Switch
                    checked={form.sslEnabled}
                    onCheckedChange={v => setForm(f => ({ ...f, sslEnabled: v }))}
                  />
                  <Label>Enable SSL</Label>
                </div>
              </div>

              <div className="border-t pt-4">
                <Label className="text-base font-semibold flex items-center gap-2 mb-3">
                  <Settings2 className="w-4 h-4" />
                  Sync Settings
                </Label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Sync Type</Label>
                    <Select value={form.syncType} onValueChange={v => setForm(f => ({ ...f, syncType: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual</SelectItem>
                        <SelectItem value="auto">Automatic</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {form.syncType === "auto" && (
                    <div>
                      <Label>Interval (minutes)</Label>
                      <Input
                        type="number"
                        value={form.syncInterval}
                        onChange={e => setForm(f => ({ ...f, syncInterval: parseInt(e.target.value) || 0 }))}
                        placeholder="30"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t pt-4">
                <Label className="text-base font-semibold flex items-center gap-2 mb-3">
                  <TableIcon className="w-4 h-4" />
                  Field Mappings
                </Label>
                <p className="text-xs text-muted-foreground mb-3">Map your external database fields to the local system fields</p>
                <textarea
                  className="w-full h-40 p-3 rounded-lg border bg-background text-sm font-mono resize-none"
                  value={form.tableMappings}
                  onChange={e => setForm(f => ({ ...f, tableMappings: e.target.value }))}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                variant="outline"
                onClick={() => testNewMutation.mutate(form)}
                disabled={testNewMutation.isPending}
              >
                {testNewMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wifi className="w-4 h-4 mr-2" />}
                Test Connection
              </Button>
              <Button
                onClick={handleSave}
                disabled={createMutation.isPending}
                className="bg-gradient-to-r from-violet-500 to-purple-600"
              >
                {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                {editingId ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showLogsDialog} onOpenChange={setShowLogsDialog}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <History className="w-5 h-5" />
                Sync History
              </DialogTitle>
            </DialogHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Imported</TableHead>
                  <TableHead>Failed</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {syncLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      No sync history yet
                    </TableCell>
                  </TableRow>
                ) : (
                  syncLogs.map(log => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs">{new Date(log.startedAt).toLocaleString()}</TableCell>
                      <TableCell><Badge variant="outline">{log.syncType}</Badge></TableCell>
                      <TableCell>
                        <Badge className={
                          log.status === "completed" ? "bg-emerald-500/20 text-emerald-400" :
                          log.status === "failed" ? "bg-red-500/20 text-red-400" :
                          "bg-yellow-500/20 text-yellow-400"
                        }>
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-emerald-500 font-medium">{log.recordsImported}</TableCell>
                      <TableCell className="text-red-500 font-medium">{log.recordsFailed}</TableCell>
                      <TableCell className="text-xs max-w-[200px] truncate">
                        {log.errorMessage || (log.details ? JSON.parse(log.details).join(", ") : "-")}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </DialogContent>
        </Dialog>

        <Dialog open={showSchemaDialog} onOpenChange={setShowSchemaDialog}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <TableIcon className="w-5 h-5" />
                External Database Schema
              </DialogTitle>
            </DialogHeader>
            {externalSchema?.tables?.length ? (
              <div className="space-y-3">
                {externalSchema.tables.map(table => (
                  <Card key={table.name} className="p-4">
                    <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                      <TableIcon className="w-3.5 h-3.5 text-violet-500" />
                      {table.name}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {table.columns.map(col => (
                        <Badge key={col} variant="secondary" className="text-xs">{col}</Badge>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">No tables found or still loading...</p>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
