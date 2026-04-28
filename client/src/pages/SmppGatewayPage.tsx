import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Plus,
  Trash2,
  Pencil,
  Server,
  Wifi,
  WifiOff,
  Zap,
  Send,
  Shield,
  Activity,
  Settings,
  TestTube,
  Loader2,
  Power,
  PowerOff,
  ScrollText,
  Gauge,
  RefreshCw,
  X,
  Users,
  Key,
  FileCode,
  Download,
  Copy,
  Check,
  Terminal,
  Globe,
  Lock,
  Eye,
  EyeOff,
  Code,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import type {
  SmsProvider,
  SmppLog,
  SmppGatewayUser,
  SmppGatewayGroup,
  SmppHttpApiKey,
  SmppDlrReport,
} from "@shared/schema";

const EMPTY_PROVIDER = {
  providerName: "",
  email: "",
  ipAddresses: "",
  esmeUsername: "",
  esmePassword: "",
  numberField: "number",
  cliField: "cli",
  messageField: "message",
  uniqueIdField: "uuid",
  returnValue: "OK-#uuid",
  smppHost: "",
  smppPort: "2775",
  systemId: "",
  smscPassword: "",
  bindMode: "",
  connectionAllowedIp: "",
  bindType: "transceiver",
  systemType: "",
  interfaceVersion: "3.4",
  rateLimit: 100,
  senderIds: "",
  messageType: "OTP",
  encoding: "GSM",
  dlrEnabled: true,
  priority: 1,
  autoReconnect: true,
  ipWhitelist: "",
  failoverOrder: 0,
};

type ProviderForm = typeof EMPTY_PROVIDER;

const EMPTY_USER = {
  username: "",
  password: "",
  groupId: "",
  providerId: "",
  maxBinds: 1,
  throughput: 10,
  allowedIps: "",
  defaultSenderId: "",
  defaultEncoding: "GSM",
};

type UserForm = typeof EMPTY_USER;

const EMPTY_GROUP = {
  name: "",
  description: "",
  maxThroughput: 100,
  defaultProviderId: "",
};

type GroupForm = typeof EMPTY_GROUP;

const EMPTY_API_KEY = {
  name: "",
  apiKey: "",
  apiSecret: "",
  gatewayUserId: "",
  providerId: "",
  rateLimit: 10,
  allowedIps: "",
};

type ApiKeyForm = typeof EMPTY_API_KEY;

function getBindBadgeVariant(status: string | null): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "connected": return "default";
    case "connecting": return "secondary";
    case "disconnected": return "destructive";
    default: return "outline";
  }
}

function getDlrBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status?.toLowerCase()) {
    case "delivered": case "delivrd": return "default";
    case "accepted": case "enroute": return "secondary";
    case "undeliv": case "rejected": case "failed": return "destructive";
    default: return "outline";
  }
}

function getLogBadgeVariant(eventType: string): "default" | "secondary" | "destructive" | "outline" {
  switch (eventType) {
    case "bind_success": case "activated": return "default";
    case "test_bind": case "test_sms": return "secondary";
    case "unbind": case "deactivated": case "error": return "destructive";
    default: return "outline";
  }
}

const PYTHON_CONFIG = `# Express sms SMPP Gateway Configuration
SMPP_CONFIG = {
    "host": "YOUR_SMSC_HOST",
    "port": 2775,
    "system_id": "YOUR_SYSTEM_ID",
    "password": "YOUR_PASSWORD",
    "system_type": "",
    "interface_version": 0x34,
    "bind_type": "transceiver",  # transceiver, transmitter, receiver
    "addr_ton": 0,
    "addr_npi": 0,
    "address_range": "",
}

RETRY_CONFIG = {
    "max_retries": 5,
    "retry_delay": 5,
    "enquire_link_interval": 30,
}

LOGGING_CONFIG = {
    "level": "DEBUG",
    "file": "smpp_gateway.log",
    "format": "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
}

THROUGHPUT = {
    "max_tps": 100,
    "window_size": 10,
}`;

const PYTHON_GATEWAY = `import smpplib
import smpplib.client
import smpplib.consts
import smpplib.gsm
import logging
import time
import threading
from smpp_config import SMPP_CONFIG, RETRY_CONFIG, LOGGING_CONFIG, THROUGHPUT

logging.basicConfig(
    level=getattr(logging, LOGGING_CONFIG["level"]),
    format=LOGGING_CONFIG["format"],
    handlers=[
        logging.FileHandler(LOGGING_CONFIG["file"]),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("SMPPGateway")

class SMPPGateway:
    def __init__(self):
        self.client = None
        self.connected = False
        self.bind_type = SMPP_CONFIG["bind_type"]
        self._enquire_thread = None
        self._running = False
        self.sent_count = 0
        self.delivered_count = 0
        self.failed_count = 0

    def connect(self):
        """Connect and bind to SMSC"""
        retries = 0
        while retries < RETRY_CONFIG["max_retries"]:
            try:
                logger.info(f"Connecting to {SMPP_CONFIG['host']}:{SMPP_CONFIG['port']}...")
                self.client = smpplib.client.Client(
                    SMPP_CONFIG["host"],
                    SMPP_CONFIG["port"],
                    timeout=30
                )
                self.client.set_message_received_handler(self._message_received)
                self.client.set_message_sent_handler(self._message_sent)
                self.client.connect()
                
                if self.bind_type == "transceiver":
                    self.client.bind_transceiver(
                        system_id=SMPP_CONFIG["system_id"],
                        password=SMPP_CONFIG["password"],
                        system_type=SMPP_CONFIG["system_type"],
                        interface_version=SMPP_CONFIG["interface_version"],
                        addr_ton=SMPP_CONFIG["addr_ton"],
                        addr_npi=SMPP_CONFIG["addr_npi"],
                        address_range=SMPP_CONFIG["address_range"],
                    )
                elif self.bind_type == "transmitter":
                    self.client.bind_transmitter(
                        system_id=SMPP_CONFIG["system_id"],
                        password=SMPP_CONFIG["password"],
                        system_type=SMPP_CONFIG["system_type"],
                        interface_version=SMPP_CONFIG["interface_version"],
                    )
                elif self.bind_type == "receiver":
                    self.client.bind_receiver(
                        system_id=SMPP_CONFIG["system_id"],
                        password=SMPP_CONFIG["password"],
                        system_type=SMPP_CONFIG["system_type"],
                        interface_version=SMPP_CONFIG["interface_version"],
                    )
                
                self.connected = True
                self._running = True
                logger.info(f"Successfully bound as {self.bind_type}")
                self._start_enquire_link()
                return True
            except Exception as e:
                retries += 1
                logger.error(f"Connection failed (attempt {retries}/{RETRY_CONFIG['max_retries']}): {e}")
                time.sleep(RETRY_CONFIG["retry_delay"])
        
        logger.critical("Max retries reached. Could not connect to SMSC.")
        return False

    def _start_enquire_link(self):
        """Start enquire_link keepalive thread"""
        def enquire_loop():
            while self._running and self.connected:
                try:
                    self.client.enquire_link()
                    logger.debug("Enquire link sent")
                except Exception as e:
                    logger.warning(f"Enquire link failed: {e}")
                    self.connected = False
                    self._auto_reconnect()
                    break
                time.sleep(RETRY_CONFIG["enquire_link_interval"])
        
        self._enquire_thread = threading.Thread(target=enquire_loop, daemon=True)
        self._enquire_thread.start()

    def _auto_reconnect(self):
        """Auto reconnect on connection loss"""
        logger.warning("Connection lost. Attempting reconnect...")
        self.disconnect()
        time.sleep(RETRY_CONFIG["retry_delay"])
        self.connect()

    def send_sms(self, destination, message, sender_id="Express sms", encoding="gsm"):
        """Send SMS with GSM or Unicode encoding"""
        if not self.connected:
            logger.error("Not connected to SMSC")
            return None
        
        try:
            if encoding.lower() == "unicode" or encoding.lower() == "ucs2":
                # Unicode (UCS-2) encoding
                parts, data_coding, esm_class = smpplib.gsm.make_parts(message, encoding=smpplib.consts.SMPP_ENCODING_ISO10646_UCS2)
            else:
                # GSM 7-bit encoding
                parts, data_coding, esm_class = smpplib.gsm.make_parts(message)
            
            msg_ids = []
            for part in parts:
                pdu = self.client.send_message(
                    source_addr_ton=smpplib.consts.SMPP_TON_ALNUM,
                    source_addr_npi=smpplib.consts.SMPP_NPI_ISDN,
                    source_addr=sender_id,
                    dest_addr_ton=smpplib.consts.SMPP_TON_INTL,
                    dest_addr_npi=smpplib.consts.SMPP_NPI_ISDN,
                    destination_addr=destination,
                    short_message=part,
                    data_coding=data_coding,
                    esm_class=esm_class,
                    registered_delivery=True,
                )
                msg_id = pdu.message_id.decode() if isinstance(pdu.message_id, bytes) else str(pdu.message_id)
                msg_ids.append(msg_id)
                self.sent_count += 1
                logger.info(f"SMS sent to {destination} | ID: {msg_id} | Encoding: {encoding}")
            
            return msg_ids
        except Exception as e:
            self.failed_count += 1
            logger.error(f"Failed to send SMS to {destination}: {e}")
            return None

    def _message_received(self, pdu):
        """Handle incoming messages and DLR"""
        if pdu.command == "deliver_sm":
            # Check if this is a DLR
            if pdu.esm_class & smpplib.consts.SMPP_GSMFEAT_UDHI:
                logger.info(f"DLR received | To: {pdu.destination_addr} | Status: {pdu.short_message}")
                self.delivered_count += 1
            else:
                logger.info(f"MO SMS received | From: {pdu.source_addr} | Message: {pdu.short_message}")

    def _message_sent(self, pdu):
        """Handle message sent confirmation"""
        logger.debug(f"Message sent confirmation | Command: {pdu.command}")

    def listen(self):
        """Start listening for incoming messages"""
        if not self.connected:
            logger.error("Not connected. Call connect() first.")
            return
        logger.info("Listening for incoming messages...")
        try:
            self.client.listen()
        except Exception as e:
            logger.error(f"Listen error: {e}")
            self._auto_reconnect()

    def disconnect(self):
        """Gracefully disconnect from SMSC"""
        self._running = False
        if self.client:
            try:
                self.client.unbind()
                self.client.disconnect()
                logger.info("Disconnected from SMSC")
            except Exception:
                pass
        self.connected = False

    def get_stats(self):
        """Get gateway statistics"""
        return {
            "connected": self.connected,
            "sent": self.sent_count,
            "delivered": self.delivered_count,
            "failed": self.failed_count,
            "bind_type": self.bind_type,
        }`;

const PYTHON_MAIN = `from smpp_gateway import SMPPGateway
import time

gateway = SMPPGateway()

# Connect to SMSC
if gateway.connect():
    print("Connected successfully!")
    
    # Send GSM SMS
    result = gateway.send_sms(
        destination="966501234567",
        message="Hello from Express sms Gateway!",
        sender_id="Express sms",
        encoding="gsm"
    )
    print(f"GSM SMS sent: {result}")
    
    # Send Unicode SMS (Arabic)
    result = gateway.send_sms(
        destination="966501234567",
        message="\\u0645\\u0631\\u062d\\u0628\\u0627\\u064b \\u0645\\u0646 \\u0628\\u0648\\u0627\\u0628\\u0629 Express sms!",
        sender_id="Express sms",
        encoding="unicode"
    )
    print(f"Unicode SMS sent: {result}")
    
    # Print stats
    print(f"Stats: {gateway.get_stats()}")
    
    # Listen for DLR (blocking)
    # gateway.listen()
    
    # Disconnect
    gateway.disconnect()`;

const PYTHON_REQUIREMENTS = `smpplib>=2.2.1`;

const CURL_EXAMPLE = `# Send SMS via HTTP API
curl -X POST https://YOUR_DOMAIN/api/v1/sms/send \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "966501234567",
    "message": "Hello from Express sms!",
    "sender_id": "Express sms",
    "encoding": "gsm"
  }'`;

function CodeBlock({ title, code, filename }: { title: string; code: string; filename: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = code;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-2">
          <FileCode className="w-4 h-4 text-muted-foreground" />
          <span className="font-semibold text-sm">{title}</span>
          <Badge variant="outline" className="text-xs">{filename}</Badge>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleCopy}
          data-testid={`button-copy-${filename}`}
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          <span className="ml-1">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      <div className="rounded-md overflow-hidden">
        <pre className="bg-[#1a1a2e] text-green-400 font-mono text-sm p-4 overflow-x-auto">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}

export default function SmppGatewayPage() {
  const { isRTL } = useLanguage();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("dashboard");

  const [providerDialogOpen, setProviderDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<SmsProvider | null>(null);
  const [providerForm, setProviderForm] = useState<ProviderForm>(EMPTY_PROVIDER);

  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SmppGatewayUser | null>(null);
  const [userForm, setUserForm] = useState<UserForm>(EMPTY_USER);

  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<SmppGatewayGroup | null>(null);
  const [groupForm, setGroupForm] = useState<GroupForm>(EMPTY_GROUP);

  const [apiKeyDialogOpen, setApiKeyDialogOpen] = useState(false);
  const [editingApiKey, setEditingApiKey] = useState<SmppHttpApiKey | null>(null);
  const [apiKeyForm, setApiKeyForm] = useState<ApiKeyForm>(EMPTY_API_KEY);

  const [testSmsDialog, setTestSmsDialog] = useState<SmsProvider | null>(null);
  const [testSmsForm, setTestSmsForm] = useState({ destination: "", message: "", senderId: "" });

  const [logsFilter, setLogsFilter] = useState("");
  const [dlrFilter, setDlrFilter] = useState("");
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [ipWhitelistInput, setIpWhitelistInput] = useState("");
  const [securityProviderId, setSecurityProviderId] = useState("");

  const { data: providers = [], isLoading: providersLoading } = useQuery<SmsProvider[]>({
    queryKey: ["/api/sms-providers"],
  });

  const { data: gatewayUsers = [], isLoading: usersLoading } = useQuery<SmppGatewayUser[]>({
    queryKey: ["/api/smpp-gateway-users"],
  });

  const { data: gatewayGroups = [], isLoading: groupsLoading } = useQuery<SmppGatewayGroup[]>({
    queryKey: ["/api/smpp-gateway-groups"],
  });

  const { data: httpApiKeys = [], isLoading: apiKeysLoading } = useQuery<SmppHttpApiKey[]>({
    queryKey: ["/api/smpp-http-api-keys"],
  });

  const { data: dlrReports = [], isLoading: dlrLoading } = useQuery<SmppDlrReport[]>({
    queryKey: ["/api/smpp-dlr-reports"],
  });

  const { data: smppLogs = [], isLoading: logsLoading } = useQuery<SmppLog[]>({
    queryKey: ["/api/smpp-logs", logsFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (logsFilter !== "") params.append("providerId", logsFilter);
      params.append("limit", "200");
      const res = await fetch(`/api/smpp-logs?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    },
  });

  const createProviderMutation = useMutation({
    mutationFn: async (data: ProviderForm) => {
      const res = await apiRequest("POST", "/api/sms-providers", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      closeProviderDialog();
      toast({ title: "Provider created successfully" });
    },
    onError: () => toast({ title: "Failed to create provider", variant: "destructive" }),
  });

  const updateProviderMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ProviderForm> }) => {
      const res = await apiRequest("PATCH", `/api/sms-providers/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      closeProviderDialog();
      toast({ title: "Provider updated successfully" });
    },
    onError: () => toast({ title: "Failed to update provider", variant: "destructive" }),
  });

  const deleteProviderMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/sms-providers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ title: "Provider deleted" });
    },
    onError: () => toast({ title: "Failed to delete provider", variant: "destructive" }),
  });

  const toggleProviderMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/toggle`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
    },
    onError: () => toast({ title: "Failed to toggle provider", variant: "destructive" }),
  });

  const testBindMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/test-bind`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({
        title: data.success ? "Bind Test Initiated" : "Bind Test Failed",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: () => toast({ title: "Failed to test bind", variant: "destructive" }),
  });

  const disconnectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/disconnect`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ title: "Provider disconnected" });
    },
    onError: () => toast({ title: "Failed to disconnect", variant: "destructive" }),
  });

  const testSmsMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof testSmsForm }) => {
      const res = await apiRequest("POST", `/api/sms-providers/${id}/test-sms`, data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      setTestSmsDialog(null);
      setTestSmsForm({ destination: "", message: "", senderId: "" });
      toast({ title: "Test SMS Sent", description: data.message });
    },
    onError: () => toast({ title: "Failed to send test SMS", variant: "destructive" }),
  });

  const createUserMutation = useMutation({
    mutationFn: async (data: UserForm) => {
      const res = await apiRequest("POST", "/api/smpp-gateway-users", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-users"] });
      closeUserDialog();
      toast({ title: "User created successfully" });
    },
    onError: () => toast({ title: "Failed to create user", variant: "destructive" }),
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<UserForm> }) => {
      const res = await apiRequest("PATCH", `/api/smpp-gateway-users/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-users"] });
      closeUserDialog();
      toast({ title: "User updated successfully" });
    },
    onError: () => toast({ title: "Failed to update user", variant: "destructive" }),
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/smpp-gateway-users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-users"] });
      toast({ title: "User deleted" });
    },
    onError: () => toast({ title: "Failed to delete user", variant: "destructive" }),
  });

  const createGroupMutation = useMutation({
    mutationFn: async (data: GroupForm) => {
      const res = await apiRequest("POST", "/api/smpp-gateway-groups", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-groups"] });
      closeGroupDialog();
      toast({ title: "Group created successfully" });
    },
    onError: () => toast({ title: "Failed to create group", variant: "destructive" }),
  });

  const updateGroupMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<GroupForm> }) => {
      const res = await apiRequest("PATCH", `/api/smpp-gateway-groups/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-groups"] });
      closeGroupDialog();
      toast({ title: "Group updated successfully" });
    },
    onError: () => toast({ title: "Failed to update group", variant: "destructive" }),
  });

  const deleteGroupMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/smpp-gateway-groups/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-groups"] });
      toast({ title: "Group deleted" });
    },
    onError: () => toast({ title: "Failed to delete group", variant: "destructive" }),
  });

  const createApiKeyMutation = useMutation({
    mutationFn: async (data: ApiKeyForm) => {
      const res = await apiRequest("POST", "/api/smpp-http-api-keys", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-http-api-keys"] });
      closeApiKeyDialog();
      toast({ title: "API key created successfully" });
    },
    onError: () => toast({ title: "Failed to create API key", variant: "destructive" }),
  });

  const updateApiKeyMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ApiKeyForm> }) => {
      const res = await apiRequest("PATCH", `/api/smpp-http-api-keys/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-http-api-keys"] });
      closeApiKeyDialog();
      toast({ title: "API key updated successfully" });
    },
    onError: () => toast({ title: "Failed to update API key", variant: "destructive" }),
  });

  const deleteApiKeyMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/smpp-http-api-keys/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-http-api-keys"] });
      toast({ title: "API key deleted" });
    },
    onError: () => toast({ title: "Failed to delete API key", variant: "destructive" }),
  });

  const deleteDlrMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/smpp-dlr-reports");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-dlr-reports"] });
      toast({ title: "DLR reports cleared" });
    },
    onError: () => toast({ title: "Failed to clear DLR reports", variant: "destructive" }),
  });

  const clearLogsMutation = useMutation({
    mutationFn: async () => {
      const params = logsFilter !== "" ? `?providerId=${logsFilter}` : "";
      await apiRequest("DELETE", `/api/smpp-logs${params}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
      toast({ title: "Logs cleared" });
    },
  });

  const updateProviderIpMutation = useMutation({
    mutationFn: async ({ id, ipWhitelist }: { id: string; ipWhitelist: string }) => {
      const res = await apiRequest("PATCH", `/api/sms-providers/${id}`, { ipWhitelist });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
      toast({ title: "IP whitelist updated" });
    },
    onError: () => toast({ title: "Failed to update IP whitelist", variant: "destructive" }),
  });

  function closeProviderDialog() {
    setProviderDialogOpen(false);
    setEditingProvider(null);
    setProviderForm(EMPTY_PROVIDER);
  }

  function openEditProvider(provider: SmsProvider) {
    setEditingProvider(provider);
    setProviderForm({
      providerName: provider.providerName || "",
      email: provider.email || "",
      ipAddresses: provider.ipAddresses || "",
      esmeUsername: provider.esmeUsername || "",
      esmePassword: provider.esmePassword || "",
      numberField: provider.numberField || "number",
      cliField: provider.cliField || "cli",
      messageField: provider.messageField || "message",
      uniqueIdField: provider.uniqueIdField || "uuid",
      returnValue: provider.returnValue || "OK-#uuid",
      smppHost: provider.smppHost || "",
      smppPort: provider.smppPort || "2775",
      systemId: provider.systemId || "",
      smscPassword: provider.smscPassword || "",
      bindMode: provider.bindMode || "",
      connectionAllowedIp: provider.connectionAllowedIp || "",
      bindType: provider.bindType || "transceiver",
      systemType: provider.systemType || "",
      interfaceVersion: provider.interfaceVersion || "3.4",
      rateLimit: provider.rateLimit ?? 100,
      senderIds: provider.senderIds || "",
      messageType: provider.messageType || "OTP",
      encoding: provider.encoding || "GSM",
      dlrEnabled: provider.dlrEnabled ?? true,
      priority: provider.priority ?? 1,
      autoReconnect: provider.autoReconnect ?? true,
      ipWhitelist: provider.ipWhitelist || "",
      failoverOrder: provider.failoverOrder ?? 0,
    });
    setProviderDialogOpen(true);
  }

  function closeUserDialog() {
    setUserDialogOpen(false);
    setEditingUser(null);
    setUserForm(EMPTY_USER);
  }

  function openEditUser(user: SmppGatewayUser) {
    setEditingUser(user);
    setUserForm({
      username: user.username || "",
      password: user.password || "",
      groupId: user.groupId || "",
      providerId: user.providerId || "",
      maxBinds: user.maxBinds ?? 1,
      throughput: user.throughput ?? 10,
      allowedIps: user.allowedIps || "",
      defaultSenderId: user.defaultSenderId || "",
      defaultEncoding: user.defaultEncoding || "GSM",
    });
    setUserDialogOpen(true);
  }

  function closeGroupDialog() {
    setGroupDialogOpen(false);
    setEditingGroup(null);
    setGroupForm(EMPTY_GROUP);
  }

  function openEditGroup(group: SmppGatewayGroup) {
    setEditingGroup(group);
    setGroupForm({
      name: group.name || "",
      description: group.description || "",
      maxThroughput: group.maxThroughput ?? 100,
      defaultProviderId: group.defaultProviderId || "",
    });
    setGroupDialogOpen(true);
  }

  function closeApiKeyDialog() {
    setApiKeyDialogOpen(false);
    setEditingApiKey(null);
    setApiKeyForm(EMPTY_API_KEY);
  }

  function openEditApiKey(key: SmppHttpApiKey) {
    setEditingApiKey(key);
    setApiKeyForm({
      name: key.name || "",
      apiKey: key.apiKey || "",
      apiSecret: key.apiSecret || "",
      gatewayUserId: key.gatewayUserId || "",
      providerId: key.providerId || "",
      rateLimit: key.rateLimit ?? 10,
      allowedIps: key.allowedIps || "",
    });
    setApiKeyDialogOpen(true);
  }

  function handleProviderSubmit() {
    if (editingProvider) {
      updateProviderMutation.mutate({ id: editingProvider.id, data: providerForm });
    } else {
      createProviderMutation.mutate(providerForm);
    }
  }

  function handleUserSubmit() {
    if (editingUser) {
      updateUserMutation.mutate({ id: editingUser.id, data: userForm });
    } else {
      createUserMutation.mutate(userForm);
    }
  }

  function handleGroupSubmit() {
    if (editingGroup) {
      updateGroupMutation.mutate({ id: editingGroup.id, data: groupForm });
    } else {
      createGroupMutation.mutate(groupForm);
    }
  }

  function handleApiKeySubmit() {
    if (editingApiKey) {
      updateApiKeyMutation.mutate({ id: editingApiKey.id, data: apiKeyForm });
    } else {
      createApiKeyMutation.mutate(apiKeyForm);
    }
  }

  function handleDownloadAll() {
    const content = `# Express sms SMPP Gateway - Python Client
# ===================================
# Extract these files to your project directory
# Install dependencies: pip install -r requirements.txt
# Run: python main.py

# ============ requirements.txt ============
${PYTHON_REQUIREMENTS}

# ============ smpp_config.py ============
${PYTHON_CONFIG}

# ============ smpp_gateway.py ============
${PYTHON_GATEWAY}

# ============ main.py ============
${PYTHON_MAIN}
`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "express_smpp_gateway.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "Download started" });
  }

  const totalProviders = (providers || []).length;
  const connectedProviders = (providers || []).filter(p => p.bindStatus === "connected").length;
  const activeUsers = (gatewayUsers || []).filter(u => u.isActive).length;
  const totalSmsSent = (providers || []).reduce((acc, p) => acc + (p.totalSent || 0), 0);

  const filteredDlr = (dlrFilter === ""
    ? (dlrReports || [])
    : (dlrReports || []).filter(r => r.dlrStatus?.toLowerCase() === dlrFilter.toLowerCase())) || [];

  return (
    <MainLayout>
      <div className={`space-y-4 ${isRTL ? "rtl" : ""}`} dir={isRTL ? "rtl" : "ltr"}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <Server className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold" data-testid="text-page-title">SMPP Gateway</h1>
              <p className="text-xs text-muted-foreground">Manage SMPP gateway users, groups &amp; routing</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              queryClient.invalidateQueries({ queryKey: ["/api/sms-providers"] });
              queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-users"] });
              queryClient.invalidateQueries({ queryKey: ["/api/smpp-gateway-groups"] });
              queryClient.invalidateQueries({ queryKey: ["/api/smpp-http-api-keys"] });
              queryClient.invalidateQueries({ queryKey: ["/api/smpp-dlr-reports"] });
              queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] });
            }}
            data-testid="button-refresh-all"
          >
            <RefreshCw className="w-4 h-4" />
            <span className="ml-1">Refresh</span>
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap gap-1">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard"><Gauge className="w-4 h-4 mr-1" />Dashboard</TabsTrigger>
            <TabsTrigger value="connectors" data-testid="tab-connectors"><Zap className="w-4 h-4 mr-1" />Connectors</TabsTrigger>
            <TabsTrigger value="users" data-testid="tab-users"><Users className="w-4 h-4 mr-1" />Users & Groups</TabsTrigger>
            <TabsTrigger value="http-api" data-testid="tab-http-api"><Key className="w-4 h-4 mr-1" />HTTP API</TabsTrigger>
            <TabsTrigger value="dlr" data-testid="tab-dlr"><ScrollText className="w-4 h-4 mr-1" />DLR Reports</TabsTrigger>
            <TabsTrigger value="monitoring" data-testid="tab-monitoring"><Activity className="w-4 h-4 mr-1" />Monitoring</TabsTrigger>
            <TabsTrigger value="security" data-testid="tab-security"><Shield className="w-4 h-4 mr-1" />Security</TabsTrigger>
            <TabsTrigger value="python" data-testid="tab-python"><Code className="w-4 h-4 mr-1" />Python SMPP</TabsTrigger>
          </TabsList>

          {/* ============ DASHBOARD TAB ============ */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total Providers</CardTitle>
                  <Server className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {providersLoading ? <Skeleton className="h-8 w-16" /> : (
                    <div className="text-2xl font-bold" data-testid="text-total-providers">{totalProviders}</div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Connected</CardTitle>
                  <Wifi className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {providersLoading ? <Skeleton className="h-8 w-16" /> : (
                    <div className="text-2xl font-bold" data-testid="text-connected-providers">{connectedProviders}</div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Active Users</CardTitle>
                  <Users className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {usersLoading ? <Skeleton className="h-8 w-16" /> : (
                    <div className="text-2xl font-bold" data-testid="text-active-users">{activeUsers}</div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total SMS Sent</CardTitle>
                  <Send className="w-4 h-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {providersLoading ? <Skeleton className="h-8 w-16" /> : (
                    <div className="text-2xl font-bold" data-testid="text-total-sms">{totalSmsSent.toLocaleString()}</div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Provider Status Overview</CardTitle>
              </CardHeader>
              <CardContent>
                {providersLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
                  </div>
                ) : providers.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">No providers configured</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Provider</TableHead>
                          <TableHead>Host</TableHead>
                          <TableHead>Bind Type</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Sent</TableHead>
                          <TableHead>Delivered</TableHead>
                          <TableHead>Failed</TableHead>
                          <TableHead>Active</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {providers.map(p => (
                          <TableRow key={p.id} data-testid={`row-provider-${p.id}`}>
                            <TableCell className="font-medium">{p.providerName}</TableCell>
                            <TableCell className="text-muted-foreground">{p.smppHost}:{p.smppPort}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{p.bindType}</Badge></TableCell>
                            <TableCell>
                              <Badge variant={getBindBadgeVariant(p.bindStatus)}>
                                {p.bindStatus === "connected" ? <Wifi className="w-3 h-3 mr-1" /> : <WifiOff className="w-3 h-3 mr-1" />}
                                {p.bindStatus || "unknown"}
                              </Badge>
                            </TableCell>
                            <TableCell>{p.totalSent || 0}</TableCell>
                            <TableCell>{p.totalDelivered || 0}</TableCell>
                            <TableCell>{p.totalFailed || 0}</TableCell>
                            <TableCell>
                              <Badge variant={p.isActive ? "default" : "destructive"} className="text-xs">
                                {p.isActive ? "Yes" : "No"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ CONNECTORS TAB ============ */}
          <TabsContent value="connectors" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">SMPP Provider Connectors</h2>
              <Button onClick={() => { setProviderForm(EMPTY_PROVIDER); setEditingProvider(null); setProviderDialogOpen(true); }} data-testid="button-add-provider">
                <Plus className="w-4 h-4 mr-1" />Add Provider
              </Button>
            </div>

            <Card>
              <CardContent className="pt-6">
                {providersLoading ? (
                  <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
                ) : providers.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">No providers configured. Add your first SMPP provider.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Host:Port</TableHead>
                          <TableHead>System ID</TableHead>
                          <TableHead>Bind Type</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Active</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {providers.map(provider => (
                          <TableRow key={provider.id} data-testid={`row-connector-${provider.id}`}>
                            <TableCell className="font-medium">{provider.providerName}</TableCell>
                            <TableCell className="text-muted-foreground">{provider.smppHost}:{provider.smppPort}</TableCell>
                            <TableCell>{provider.systemId}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{provider.bindType}</Badge></TableCell>
                            <TableCell>
                              <Badge variant={getBindBadgeVariant(provider.bindStatus)}>
                                {provider.bindStatus || "unknown"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Switch
                                checked={provider.isActive ?? false}
                                onCheckedChange={() => toggleProviderMutation.mutate(provider.id)}
                                data-testid={`switch-provider-active-${provider.id}`}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                <Button size="sm" variant="outline" onClick={() => testBindMutation.mutate(provider.id)} disabled={testBindMutation.isPending} data-testid={`button-bind-${provider.id}`}>
                                  {testBindMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Power className="w-3 h-3" />}
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => disconnectMutation.mutate(provider.id)} disabled={disconnectMutation.isPending} data-testid={`button-disconnect-${provider.id}`}>
                                  <PowerOff className="w-3 h-3" />
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => { setTestSmsDialog(provider); setTestSmsForm({ destination: "", message: "", senderId: provider.senderIds || "" }); }} data-testid={`button-test-sms-${provider.id}`}>
                                  <TestTube className="w-3 h-3" />
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => openEditProvider(provider)} data-testid={`button-edit-provider-${provider.id}`}>
                                  <Pencil className="w-3 h-3" />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button size="sm" variant="destructive" data-testid={`button-delete-provider-${provider.id}`}>
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Delete Provider</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Are you sure you want to delete "{provider.providerName}"? This action cannot be undone.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel data-testid="button-cancel-delete-provider">Cancel</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => deleteProviderMutation.mutate(provider.id)} data-testid="button-confirm-delete-provider">Delete</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ USERS & GROUPS TAB ============ */}
          <TabsContent value="users" className="space-y-6">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-lg font-semibold">Gateway Users</h2>
                <Button onClick={() => { setUserForm(EMPTY_USER); setEditingUser(null); setUserDialogOpen(true); }} data-testid="button-add-user">
                  <Plus className="w-4 h-4 mr-1" />Add User
                </Button>
              </div>

              <Card>
                <CardContent className="pt-6">
                  {usersLoading ? (
                    <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
                  ) : gatewayUsers.length === 0 ? (
                    <p className="text-muted-foreground text-sm text-center py-8">No gateway users. Add your first user.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Username</TableHead>
                            <TableHead>Group</TableHead>
                            <TableHead>Provider</TableHead>
                            <TableHead>Max Binds</TableHead>
                            <TableHead>Throughput</TableHead>
                            <TableHead>Sent</TableHead>
                            <TableHead>Active</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(gatewayUsers || []).map(user => {
                            const group = (gatewayGroups || []).find(g => g.id === user.groupId);
                            const provider = (providers || []).find(p => p.id === user.providerId);
                            return (
                              <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                                <TableCell className="font-medium">{user.username}</TableCell>
                                <TableCell>{group?.name || "-"}</TableCell>
                                <TableCell>{provider?.providerName || "-"}</TableCell>
                                <TableCell>{user.maxBinds}</TableCell>
                                <TableCell>{user.throughput} TPS</TableCell>
                                <TableCell>{user.totalSent || 0}</TableCell>
                                <TableCell>
                                  <Badge variant={user.isActive ? "default" : "destructive"} className="text-xs">
                                    {user.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap items-center gap-1">
                                    <Button size="sm" variant="outline" onClick={() => openEditUser(user)} data-testid={`button-edit-user-${user.id}`}>
                                      <Pencil className="w-3 h-3" />
                                    </Button>
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button size="sm" variant="destructive" data-testid={`button-delete-user-${user.id}`}>
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>Delete User</AlertDialogTitle>
                                          <AlertDialogDescription>Delete user "{user.username}"? This cannot be undone.</AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel data-testid="button-cancel-delete-user">Cancel</AlertDialogCancel>
                                          <AlertDialogAction onClick={() => deleteUserMutation.mutate(user.id)} data-testid="button-confirm-delete-user">Delete</AlertDialogAction>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-lg font-semibold">Gateway Groups</h2>
                <Button onClick={() => { setGroupForm(EMPTY_GROUP); setEditingGroup(null); setGroupDialogOpen(true); }} data-testid="button-add-group">
                  <Plus className="w-4 h-4 mr-1" />Add Group
                </Button>
              </div>

              <Card>
                <CardContent className="pt-6">
                  {groupsLoading ? (
                    <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
                  ) : gatewayGroups.length === 0 ? (
                    <p className="text-muted-foreground text-sm text-center py-8">No groups. Add your first group.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Max Throughput</TableHead>
                            <TableHead>Default Provider</TableHead>
                            <TableHead>Active</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {gatewayGroups.map(group => {
                            const provider = providers.find(p => p.id === group.defaultProviderId);
                            return (
                              <TableRow key={group.id} data-testid={`row-group-${group.id}`}>
                                <TableCell className="font-medium">{group.name}</TableCell>
                                <TableCell className="text-muted-foreground">{group.description || "-"}</TableCell>
                                <TableCell>{group.maxThroughput} TPS</TableCell>
                                <TableCell>{provider?.providerName || "-"}</TableCell>
                                <TableCell>
                                  <Badge variant={group.isActive ? "default" : "destructive"} className="text-xs">
                                    {group.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap items-center gap-1">
                                    <Button size="sm" variant="outline" onClick={() => openEditGroup(group)} data-testid={`button-edit-group-${group.id}`}>
                                      <Pencil className="w-3 h-3" />
                                    </Button>
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button size="sm" variant="destructive" data-testid={`button-delete-group-${group.id}`}>
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>Delete Group</AlertDialogTitle>
                                          <AlertDialogDescription>Delete group "{group.name}"? This cannot be undone.</AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel data-testid="button-cancel-delete-group">Cancel</AlertDialogCancel>
                                          <AlertDialogAction onClick={() => deleteGroupMutation.mutate(group.id)} data-testid="button-confirm-delete-group">Delete</AlertDialogAction>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ============ HTTP API TAB ============ */}
          <TabsContent value="http-api" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">HTTP API Keys</h2>
              <Button onClick={() => { setApiKeyForm(EMPTY_API_KEY); setEditingApiKey(null); setApiKeyDialogOpen(true); }} data-testid="button-add-api-key">
                <Plus className="w-4 h-4 mr-1" />Add API Key
              </Button>
            </div>

            <Card>
              <CardContent className="pt-6">
                {apiKeysLoading ? (
                  <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
                ) : httpApiKeys.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">No API keys created yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>API Key</TableHead>
                          <TableHead>Rate Limit</TableHead>
                          <TableHead>Total Requests</TableHead>
                          <TableHead>Active</TableHead>
                          <TableHead>Last Used</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {httpApiKeys.map(key => (
                          <TableRow key={key.id} data-testid={`row-api-key-${key.id}`}>
                            <TableCell className="font-medium">{key.name}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                <code className="text-xs bg-muted px-1 py-0.5 rounded">
                                  {showPasswords[key.id] ? key.apiKey : `${key.apiKey?.substring(0, 8)}...`}
                                </code>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => setShowPasswords(prev => ({ ...prev, [key.id]: !prev[key.id] }))}
                                  data-testid={`button-toggle-key-${key.id}`}
                                >
                                  {showPasswords[key.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell>{key.rateLimit}/s</TableCell>
                            <TableCell>{key.totalRequests || 0}</TableCell>
                            <TableCell>
                              <Badge variant={key.isActive ? "default" : "destructive"} className="text-xs">
                                {key.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {key.lastUsedAt ? formatDateTime(key.lastUsedAt) : "Never"}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                <Button size="sm" variant="outline" onClick={() => openEditApiKey(key)} data-testid={`button-edit-api-key-${key.id}`}>
                                  <Pencil className="w-3 h-3" />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button size="sm" variant="destructive" data-testid={`button-delete-api-key-${key.id}`}>
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Delete API Key</AlertDialogTitle>
                                      <AlertDialogDescription>Delete API key "{key.name}"? This cannot be undone.</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel data-testid="button-cancel-delete-api-key">Cancel</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => deleteApiKeyMutation.mutate(key.id)} data-testid="button-confirm-delete-api-key">Delete</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Terminal className="w-5 h-5" />
                  API Documentation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="font-semibold text-sm mb-2">Send SMS via HTTP API</h3>
                  <p className="text-muted-foreground text-sm mb-3">
                    Use your API key to send SMS messages via the HTTP API. All requests must include the Authorization header.
                  </p>
                  <CodeBlock title="cURL Example" code={CURL_EXAMPLE} filename="send_sms.sh" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm mb-2">Response Format</h3>
                  <div className="rounded-md overflow-hidden">
                    <pre className="bg-[#1a1a2e] text-green-400 font-mono text-sm p-4 overflow-x-auto">
                      <code>{`{
  "success": true,
  "message_id": "msg_abc123def456",
  "to": "966501234567",
  "status": "submitted",
  "credits_used": 1
}`}</code>
                    </pre>
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-sm mb-2">Error Codes</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Code</TableHead>
                          <TableHead>Description</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow><TableCell><code className="text-xs">200</code></TableCell><TableCell>Success</TableCell></TableRow>
                        <TableRow><TableCell><code className="text-xs">401</code></TableCell><TableCell>Unauthorized - Invalid API key</TableCell></TableRow>
                        <TableRow><TableCell><code className="text-xs">400</code></TableCell><TableCell>Bad Request - Missing required fields</TableCell></TableRow>
                        <TableRow><TableCell><code className="text-xs">429</code></TableCell><TableCell>Rate Limit Exceeded</TableCell></TableRow>
                        <TableRow><TableCell><code className="text-xs">500</code></TableCell><TableCell>Internal Server Error</TableCell></TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ DLR REPORTS TAB ============ */}
          <TabsContent value="dlr" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">Delivery Reports</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={dlrFilter || undefined} onValueChange={(v) => setDlrFilter(v === "__all__" ? "" : v)}>
                  <SelectTrigger className="w-[160px]" data-testid="select-dlr-filter">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Status</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                    <SelectItem value="accepted">Accepted</SelectItem>
                    <SelectItem value="undeliv">Undelivered</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" data-testid="button-clear-dlr">
                      <Trash2 className="w-4 h-4 mr-1" />Clear All
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear All DLR Reports</AlertDialogTitle>
                      <AlertDialogDescription>This will permanently delete all delivery reports. Continue?</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel data-testid="button-cancel-clear-dlr">Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteDlrMutation.mutate()} data-testid="button-confirm-clear-dlr">Clear All</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>

            <Card>
              <CardContent className="pt-6">
                {dlrLoading ? (
                  <div className="space-y-2">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
                ) : filteredDlr.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">No delivery reports found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Message ID</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead>Destination</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Error Code</TableHead>
                          <TableHead>Submit Date</TableHead>
                          <TableHead>Done Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDlr.map(report => (
                          <TableRow key={report.id} data-testid={`row-dlr-${report.id}`}>
                            <TableCell className="font-mono text-xs">{report.messageId}</TableCell>
                            <TableCell>{report.sourceAddr || "-"}</TableCell>
                            <TableCell>{report.destAddr || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={getDlrBadgeVariant(report.dlrStatus)}>
                                {report.dlrStatus}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{report.errorCode || "-"}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{report.submitDate || "-"}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{report.doneDate || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ MONITORING TAB ============ */}
          <TabsContent value="monitoring" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">Live SMPP Logs</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={logsFilter || undefined} onValueChange={(v) => setLogsFilter(v === "__all__" ? "" : v)}>
                  <SelectTrigger className="w-[200px]" data-testid="select-logs-filter">
                    <SelectValue placeholder="All Providers" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Providers</SelectItem>
                    {providers.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.providerName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/smpp-logs"] })}
                  data-testid="button-refresh-logs"
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" data-testid="button-clear-logs">
                      <Trash2 className="w-4 h-4 mr-1" />Clear
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear Logs</AlertDialogTitle>
                      <AlertDialogDescription>This will permanently delete the selected logs. Continue?</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel data-testid="button-cancel-clear-logs">Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => clearLogsMutation.mutate()} data-testid="button-confirm-clear-logs">Clear</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>

            <Card>
              <CardContent className="pt-6">
                {logsLoading ? (
                  <div className="space-y-2">{[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
                ) : smppLogs.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">No logs available.</p>
                ) : (
                  <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Time</TableHead>
                          <TableHead>Provider</TableHead>
                          <TableHead>Event</TableHead>
                          <TableHead>Direction</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead>Destination</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {smppLogs.map(log => {
                          const provider = providers.find(p => p.id === log.providerId);
                          return (
                            <TableRow key={log.id} data-testid={`row-log-${log.id}`}>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {log.createdAt ? formatDateTime(log.createdAt) : "-"}
                              </TableCell>
                              <TableCell className="text-xs">{provider?.providerName || "-"}</TableCell>
                              <TableCell>
                                <Badge variant={getLogBadgeVariant(log.eventType)} className="text-xs">
                                  {log.eventType}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs">{log.direction || "-"}</Badge>
                              </TableCell>
                              <TableCell className="text-xs">{log.sourceAddr || "-"}</TableCell>
                              <TableCell className="text-xs">{log.destAddr || "-"}</TableCell>
                              <TableCell className="text-xs">{log.status || "-"}</TableCell>
                              <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{log.details || log.messageContent || "-"}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ SECURITY TAB ============ */}
          <TabsContent value="security" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <Globe className="w-5 h-5" />
                    IP Whitelist Management
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="security-provider">Select Provider</Label>
                    <Select value={securityProviderId} onValueChange={(val) => {
                      setSecurityProviderId(val);
                      const p = providers.find(pr => pr.id === val);
                      setIpWhitelistInput(p?.ipWhitelist || "");
                    }}>
                      <SelectTrigger data-testid="select-security-provider">
                        <SelectValue placeholder="Choose a provider" />
                      </SelectTrigger>
                      <SelectContent>
                        {providers.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.providerName}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {securityProviderId && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="ip-whitelist">IP Whitelist (comma-separated)</Label>
                        <Textarea
                          id="ip-whitelist"
                          value={ipWhitelistInput}
                          onChange={(e) => setIpWhitelistInput(e.target.value)}
                          placeholder="192.168.1.1, 10.0.0.1"
                          data-testid="input-ip-whitelist"
                        />
                      </div>
                      <Button
                        onClick={() => updateProviderIpMutation.mutate({ id: securityProviderId, ipWhitelist: ipWhitelistInput })}
                        disabled={updateProviderIpMutation.isPending}
                        data-testid="button-save-ip-whitelist"
                      >
                        {updateProviderIpMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Shield className="w-4 h-4 mr-1" />}
                        Save Whitelist
                      </Button>
                    </>
                  )}

                  {providers.length > 0 && (
                    <div className="mt-4">
                      <h4 className="font-semibold text-sm mb-2">Current Whitelists</h4>
                      <div className="space-y-2">
                        {providers.map(p => (
                          <div key={p.id} className="flex flex-wrap items-start justify-between gap-2 text-sm border-b pb-2">
                            <span className="font-medium">{p.providerName}</span>
                            <span className="text-muted-foreground text-xs">{p.ipWhitelist || "No restrictions"}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <Lock className="w-5 h-5" />
                    Password Policies
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Minimum Length</span>
                      <Badge variant="outline">8 characters</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Uppercase Required</span>
                      <Badge variant="default">Yes</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Lowercase Required</span>
                      <Badge variant="default">Yes</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Numbers Required</span>
                      <Badge variant="default">Yes</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Special Characters</span>
                      <Badge variant="secondary">Recommended</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Password Expiry</span>
                      <Badge variant="outline">90 days</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <span className="text-sm font-medium">Max Login Attempts</span>
                      <Badge variant="outline">5 attempts</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">Account Lockout Duration</span>
                      <Badge variant="outline">30 minutes</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="text-center p-4 border rounded-md">
                    <div className="text-2xl font-bold">{providers.filter(p => p.ipWhitelist).length}</div>
                    <p className="text-muted-foreground text-sm mt-1">Providers with IP Whitelist</p>
                  </div>
                  <div className="text-center p-4 border rounded-md">
                    <div className="text-2xl font-bold">{gatewayUsers.filter(u => u.allowedIps).length}</div>
                    <p className="text-muted-foreground text-sm mt-1">Users with IP Restrictions</p>
                  </div>
                  <div className="text-center p-4 border rounded-md">
                    <div className="text-2xl font-bold">{httpApiKeys.filter(k => k.isActive).length}</div>
                    <p className="text-muted-foreground text-sm mt-1">Active API Keys</p>
                  </div>
                  <div className="text-center p-4 border rounded-md">
                    <div className="text-2xl font-bold">{providers.filter(p => p.dlrEnabled).length}</div>
                    <p className="text-muted-foreground text-sm mt-1">DLR Enabled Providers</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ PYTHON SMPP TAB ============ */}
          <TabsContent value="python" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Python SMPP Gateway Client</h2>
                <p className="text-muted-foreground text-sm mt-1">Complete Python SMPP client with bind, send SMS, DLR, Unicode/GSM support, auto-reconnect, and logging.</p>
              </div>
              <Button onClick={handleDownloadAll} data-testid="button-download-all">
                <Download className="w-4 h-4 mr-1" />Download All Files
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Settings className="w-5 h-5" />
                  Configuration
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CodeBlock title="SMPP Configuration" code={PYTHON_CONFIG} filename="smpp_config.py" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Code className="w-5 h-5" />
                  SMPP Client Class
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CodeBlock title="SMPP Gateway Client" code={PYTHON_GATEWAY} filename="smpp_gateway.py" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Terminal className="w-5 h-5" />
                  Usage Example
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CodeBlock title="Usage Example" code={PYTHON_MAIN} filename="main.py" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <FileCode className="w-5 h-5" />
                  Requirements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CodeBlock title="Python Dependencies" code={PYTHON_REQUIREMENTS} filename="requirements.txt" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Globe className="w-5 h-5" />
                  HTTP API - cURL Examples
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CodeBlock title="Send SMS via HTTP API" code={CURL_EXAMPLE} filename="send_sms.sh" />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* ============ PROVIDER DIALOG ============ */}
        <Dialog open={providerDialogOpen} onOpenChange={(open) => { if (!open) closeProviderDialog(); }}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProvider ? "Edit Provider" : "Add Provider"}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Provider Name</Label>
                <Input value={providerForm.providerName} onChange={(e) => setProviderForm(f => ({ ...f, providerName: e.target.value }))} data-testid="input-provider-name" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={providerForm.email} onChange={(e) => setProviderForm(f => ({ ...f, email: e.target.value }))} data-testid="input-provider-email" />
              </div>
              <div className="space-y-2">
                <Label>SMPP Host</Label>
                <Input value={providerForm.smppHost} onChange={(e) => setProviderForm(f => ({ ...f, smppHost: e.target.value }))} data-testid="input-provider-host" />
              </div>
              <div className="space-y-2">
                <Label>SMPP Port</Label>
                <Input value={providerForm.smppPort} onChange={(e) => setProviderForm(f => ({ ...f, smppPort: e.target.value }))} data-testid="input-provider-port" />
              </div>
              <div className="space-y-2">
                <Label>System ID</Label>
                <Input value={providerForm.systemId} onChange={(e) => setProviderForm(f => ({ ...f, systemId: e.target.value }))} data-testid="input-provider-system-id" />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" value={providerForm.smscPassword} onChange={(e) => setProviderForm(f => ({ ...f, smscPassword: e.target.value }))} data-testid="input-provider-password" />
              </div>
              <div className="space-y-2">
                <Label>Bind Type</Label>
                <Select value={providerForm.bindType} onValueChange={(val) => setProviderForm(f => ({ ...f, bindType: val }))}>
                  <SelectTrigger data-testid="select-provider-bind-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="transceiver">Transceiver</SelectItem>
                    <SelectItem value="transmitter">Transmitter</SelectItem>
                    <SelectItem value="receiver">Receiver</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>System Type</Label>
                <Input value={providerForm.systemType} onChange={(e) => setProviderForm(f => ({ ...f, systemType: e.target.value }))} data-testid="input-provider-system-type" />
              </div>
              <div className="space-y-2">
                <Label>Interface Version</Label>
                <Input value={providerForm.interfaceVersion} onChange={(e) => setProviderForm(f => ({ ...f, interfaceVersion: e.target.value }))} data-testid="input-provider-interface-version" />
              </div>
              <div className="space-y-2">
                <Label>Rate Limit (TPS)</Label>
                <Input type="number" value={providerForm.rateLimit} onChange={(e) => setProviderForm(f => ({ ...f, rateLimit: parseInt(e.target.value) || 0 }))} data-testid="input-provider-rate-limit" />
              </div>
              <div className="space-y-2">
                <Label>Encoding</Label>
                <Select value={providerForm.encoding} onValueChange={(val) => setProviderForm(f => ({ ...f, encoding: val }))}>
                  <SelectTrigger data-testid="select-provider-encoding"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GSM">GSM</SelectItem>
                    <SelectItem value="UCS2">UCS2 (Unicode)</SelectItem>
                    <SelectItem value="Latin1">Latin1</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Input type="number" value={providerForm.priority} onChange={(e) => setProviderForm(f => ({ ...f, priority: parseInt(e.target.value) || 0 }))} data-testid="input-provider-priority" />
              </div>
              <div className="space-y-2">
                <Label>Sender IDs</Label>
                <Input value={providerForm.senderIds} onChange={(e) => setProviderForm(f => ({ ...f, senderIds: e.target.value }))} placeholder="Comma-separated" data-testid="input-provider-sender-ids" />
              </div>
              <div className="space-y-2">
                <Label>IP Whitelist</Label>
                <Input value={providerForm.ipWhitelist} onChange={(e) => setProviderForm(f => ({ ...f, ipWhitelist: e.target.value }))} placeholder="Comma-separated" data-testid="input-provider-ip-whitelist" />
              </div>
              <div className="space-y-2">
                <Label>Failover Order</Label>
                <Input type="number" value={providerForm.failoverOrder} onChange={(e) => setProviderForm(f => ({ ...f, failoverOrder: parseInt(e.target.value) || 0 }))} data-testid="input-provider-failover" />
              </div>
              <div className="space-y-2">
                <Label>Message Type</Label>
                <Select value={providerForm.messageType} onValueChange={(val) => setProviderForm(f => ({ ...f, messageType: val }))}>
                  <SelectTrigger data-testid="select-provider-message-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OTP">OTP</SelectItem>
                    <SelectItem value="Marketing">Marketing</SelectItem>
                    <SelectItem value="Transactional">Transactional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-4 col-span-1 md:col-span-2">
                <div className="flex items-center gap-2">
                  <Switch checked={providerForm.dlrEnabled} onCheckedChange={(val) => setProviderForm(f => ({ ...f, dlrEnabled: val }))} data-testid="switch-provider-dlr" />
                  <Label>DLR Enabled</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={providerForm.autoReconnect} onCheckedChange={(val) => setProviderForm(f => ({ ...f, autoReconnect: val }))} data-testid="switch-provider-auto-reconnect" />
                  <Label>Auto Reconnect</Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeProviderDialog} data-testid="button-cancel-provider">Cancel</Button>
              <Button onClick={handleProviderSubmit} disabled={createProviderMutation.isPending || updateProviderMutation.isPending} data-testid="button-save-provider">
                {(createProviderMutation.isPending || updateProviderMutation.isPending) && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                {editingProvider ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ============ USER DIALOG ============ */}
        <Dialog open={userDialogOpen} onOpenChange={(open) => { if (!open) closeUserDialog(); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingUser ? "Edit User" : "Add User"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>System ID (Username)</Label>
                  <Input value={userForm.username} onChange={(e) => setUserForm(f => ({ ...f, username: e.target.value }))} data-testid="input-user-username" />
                </div>
                <div className="space-y-2">
                  <Label>Password</Label>
                  <Input type="password" value={userForm.password} onChange={(e) => setUserForm(f => ({ ...f, password: e.target.value }))} data-testid="input-user-password" />
                </div>
                <div className="space-y-2">
                  <Label>Max Sess. (Binds)</Label>
                  <Input type="number" value={userForm.maxBinds} onChange={(e) => setUserForm(f => ({ ...f, maxBinds: parseInt(e.target.value) || 1 }))} data-testid="input-user-max-binds" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Allowed IPs (Whitelist)</Label>
                <Input value={userForm.allowedIps} onChange={(e) => setUserForm(f => ({ ...f, allowedIps: e.target.value }))} placeholder="Comma-separated e.g. 167.71.243.250" data-testid="input-user-allowed-ips" />
                <p className="text-xs text-muted-foreground">If empty, connection is allowed from any IP.</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeUserDialog} data-testid="button-cancel-user">Cancel</Button>
              <Button onClick={handleUserSubmit} disabled={createUserMutation.isPending || updateUserMutation.isPending} data-testid="button-save-user">
                {(createUserMutation.isPending || updateUserMutation.isPending) && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                {editingUser ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ============ GROUP DIALOG ============ */}
        <Dialog open={groupDialogOpen} onOpenChange={(open) => { if (!open) closeGroupDialog(); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingGroup ? "Edit Group" : "Add Group"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Group Name</Label>
                <Input value={groupForm.name} onChange={(e) => setGroupForm(f => ({ ...f, name: e.target.value }))} data-testid="input-group-name" />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={groupForm.description} onChange={(e) => setGroupForm(f => ({ ...f, description: e.target.value }))} data-testid="input-group-description" />
              </div>
              <div className="space-y-2">
                <Label>Max Throughput (TPS)</Label>
                <Input type="number" value={groupForm.maxThroughput} onChange={(e) => setGroupForm(f => ({ ...f, maxThroughput: parseInt(e.target.value) || 1 }))} data-testid="input-group-throughput" />
              </div>
              <div className="space-y-2">
                <Label>Default Provider</Label>
                <Select value={groupForm.defaultProviderId || "__none__"} onValueChange={(val) => setGroupForm(f => ({ ...f, defaultProviderId: val === "__none__" ? "" : val }))}>
                  <SelectTrigger data-testid="select-group-provider"><SelectValue placeholder="Select provider" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {(providers || []).map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.providerName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeGroupDialog} data-testid="button-cancel-group">Cancel</Button>
              <Button onClick={handleGroupSubmit} disabled={createGroupMutation.isPending || updateGroupMutation.isPending} data-testid="button-save-group">
                {(createGroupMutation.isPending || updateGroupMutation.isPending) && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                {editingGroup ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ============ API KEY DIALOG ============ */}
        <Dialog open={apiKeyDialogOpen} onOpenChange={(open) => { if (!open) closeApiKeyDialog(); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingApiKey ? "Edit API Key" : "Add API Key"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={apiKeyForm.name} onChange={(e) => setApiKeyForm(f => ({ ...f, name: e.target.value }))} data-testid="input-api-key-name" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>API Key</Label>
                  <Input value={apiKeyForm.apiKey} onChange={(e) => setApiKeyForm(f => ({ ...f, apiKey: e.target.value }))} placeholder="Auto-generated if empty" data-testid="input-api-key-key" />
                </div>
                <div className="space-y-2">
                  <Label>API Secret</Label>
                  <Input type="password" value={apiKeyForm.apiSecret} onChange={(e) => setApiKeyForm(f => ({ ...f, apiSecret: e.target.value }))} placeholder="Auto-generated if empty" data-testid="input-api-key-secret" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Gateway User</Label>
                  <Select value={apiKeyForm.gatewayUserId || "__none__"} onValueChange={(val) => setApiKeyForm(f => ({ ...f, gatewayUserId: val === "__none__" ? "" : val }))}>
                    <SelectTrigger data-testid="select-api-key-user"><SelectValue placeholder="Select user" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {(gatewayUsers || []).map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.username}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Provider</Label>
                  <Select value={apiKeyForm.providerId || "__none__"} onValueChange={(val) => setApiKeyForm(f => ({ ...f, providerId: val === "__none__" ? "" : val }))}>
                    <SelectTrigger data-testid="select-api-key-provider"><SelectValue placeholder="Select provider" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {(providers || []).map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.providerName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Rate Limit (req/s)</Label>
                  <Input type="number" value={apiKeyForm.rateLimit} onChange={(e) => setApiKeyForm(f => ({ ...f, rateLimit: parseInt(e.target.value) || 1 }))} data-testid="input-api-key-rate-limit" />
                </div>
                <div className="space-y-2">
                  <Label>Allowed IPs</Label>
                  <Input value={apiKeyForm.allowedIps} onChange={(e) => setApiKeyForm(f => ({ ...f, allowedIps: e.target.value }))} placeholder="Comma-separated" data-testid="input-api-key-allowed-ips" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeApiKeyDialog} data-testid="button-cancel-api-key">Cancel</Button>
              <Button onClick={handleApiKeySubmit} disabled={createApiKeyMutation.isPending || updateApiKeyMutation.isPending} data-testid="button-save-api-key">
                {(createApiKeyMutation.isPending || updateApiKeyMutation.isPending) && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                {editingApiKey ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ============ TEST SMS DIALOG ============ */}
        <Dialog open={!!testSmsDialog} onOpenChange={(open) => { if (!open) { setTestSmsDialog(null); setTestSmsForm({ destination: "", message: "", senderId: "" }); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Send Test SMS via {testSmsDialog?.providerName}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Destination Number</Label>
                <Input value={testSmsForm.destination} onChange={(e) => setTestSmsForm(f => ({ ...f, destination: e.target.value }))} placeholder="+966501234567" data-testid="input-test-destination" />
              </div>
              <div className="space-y-2">
                <Label>Sender ID</Label>
                <Input value={testSmsForm.senderId} onChange={(e) => setTestSmsForm(f => ({ ...f, senderId: e.target.value }))} placeholder="Express sms" data-testid="input-test-sender-id" />
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea value={testSmsForm.message} onChange={(e) => setTestSmsForm(f => ({ ...f, message: e.target.value }))} placeholder="Hello from Express sms Gateway!" data-testid="input-test-message" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setTestSmsDialog(null); setTestSmsForm({ destination: "", message: "", senderId: "" }); }} data-testid="button-cancel-test-sms">Cancel</Button>
              <Button onClick={() => { if (testSmsDialog) testSmsMutation.mutate({ id: testSmsDialog.id, data: testSmsForm }); }} disabled={testSmsMutation.isPending} data-testid="button-send-test-sms">
                {testSmsMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />}
                Send Test
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}