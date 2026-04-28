import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Key, Plus, Search, Shield, User, Globe, Phone, Mail, 
  Loader2, CheckCircle, Clock, Copy 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import type { ActivationCode } from "@shared/schema";

const createCodeSchema = z.object({
  name: z.string().min(2),
  country: z.string().min(2),
  whatsappNumber: z.string().min(5),
  email: z.string().email(),
});

export default function AdminActivationCodes() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [newCode, setNewCode] = useState<string | null>(null);

  const { data: codes, isLoading } = useQuery<ActivationCode[]>({
    queryKey: [`/api/admin/activation-codes?adminId=${user?.id}${search ? `&search=${search}` : ""}`],
    enabled: !!user?.id && (user?.role === "admin" || user?.role === "tester"),
  });

  const form = useForm({
    resolver: zodResolver(createCodeSchema),
    defaultValues: {
      name: "",
      country: "",
      whatsappNumber: "",
      email: "",
    },
  });

  const createCodeMutation = useMutation({
    mutationFn: async (data: z.infer<typeof createCodeSchema>) => {
      const response = await apiRequest("POST", "/api/admin/activation-codes", {
        ...data,
        adminId: user?.id,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setNewCode(data.code);
      toast({ title: "Success", description: `Activation code created: ${data.code}` });
      form.reset();
      queryClient.invalidateQueries({ queryKey: [`/api/admin/activation-codes?adminId=${user?.id}`] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: "Copied", description: "Code copied to clipboard" });
  };

  if (user?.role !== "admin" && user?.role !== "tester") {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Card className="w-full max-w-md">
            <CardContent className="pt-6 text-center">
              <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">Admin access required</p>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-4 lg:space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 flex-wrap"
        >
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <Key className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t("createActivationCode")}</h1>
            <p className="text-xs text-muted-foreground">Generate and manage activation codes</p>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <Plus className="h-5 w-5" />
                  Create Code
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit((data) => createCodeMutation.mutate(data))} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4" />
                              Name
                            </div>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Full name" data-testid="input-code-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            <div className="flex items-center gap-2">
                              <Globe className="h-4 w-4" />
                              Country
                            </div>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Country" data-testid="input-code-country" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="whatsappNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4" />
                              WhatsApp Number
                            </div>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="+1234567890" data-testid="input-code-whatsapp" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            <div className="flex items-center gap-2">
                              <Mail className="h-4 w-4" />
                              Email for Registration
                            </div>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} type="email" placeholder="email@example.com" data-testid="input-code-email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" className="w-full" disabled={createCodeMutation.isPending} data-testid="button-create-code">
                      {createCodeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                        <>
                          <Key className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                          Create Activation
                        </>
                      )}
                    </Button>
                  </form>
                </Form>

                {newCode && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mt-6 p-4 rounded-lg bg-green-500/10 border border-green-500/20"
                  >
                    <p className="text-sm text-green-600 mb-2">New activation code created:</p>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-mono font-bold text-green-600">{newCode}</span>
                      <Button size="icon" variant="ghost" onClick={() => copyCode(newCode)} data-testid="button-copy-code">
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </motion.div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <Key className="h-5 w-5" />
                  All Activation Codes
                </CardTitle>
                <span className="text-sm text-muted-foreground">
                  {codes?.length || 0} codes
                </span>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <Search className={cn(
                    "absolute top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground",
                    isRTL ? "right-3" : "left-3"
                  )} />
                  <Input
                    placeholder="Search by code or name..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className={cn(isRTL ? "pr-10" : "pl-10")}
                    data-testid="input-search-codes"
                  />
                </div>

                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : !codes || codes.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Key className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No activation codes yet</p>
                  </div>
                ) : (
                  <div className="rounded-lg border overflow-hidden overflow-x-auto max-h-[500px] overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Code</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {codes.map((code) => (
                          <TableRow key={code.id}>
                            <TableCell>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-primary whitespace-nowrap">{code.code}</span>
                                <Button size="icon" variant="ghost" onClick={() => copyCode(code.code)}>
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">{code.name}</TableCell>
                            <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{code.email}</TableCell>
                            <TableCell>
                              {code.isUsed ? (
                                <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                                  <CheckCircle className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                                  Used
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                                  <Clock className="h-3 w-3 ltr:mr-1 rtl:ml-1" />
                                  Available
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </MainLayout>
  );
}
