// @ts-nocheck
import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { insertNumberRequestSchema, type InsertNumberRequest, type Country, type NumberRequest } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { FileText, Send, Loader2, Globe, Hash, Link2, MapPin, Clock, CheckCircle, XCircle, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function RequestNumbersPage() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: countries, isLoading: countriesLoading } = useQuery<Country[]>({
    queryKey: ["/api/countries"],
  });

  const { data: numberRequests, isLoading: requestsLoading } = useQuery<NumberRequest[]>({
    queryKey: [`/api/number-requests?userId=${user?.id}`],
    enabled: !!user?.id,
  });

  const getCountryName = (countryId: string | null) => {
    if (!countryId) return "-";
    const country = countries?.find(c => c.id === countryId);
    return country ? country.name : "-";
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle className="h-3 w-3 mr-1" />{t("approved")}</Badge>;
      case "rejected":
        return <Badge variant="destructive" className="bg-red-500/10 text-red-500 border-red-500/20"><XCircle className="h-3 w-3 mr-1" />{t("rejected")}</Badge>;
      default:
        return <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"><Clock className="h-3 w-3 mr-1" />{t("pending")}</Badge>;
    }
  };

  const form = useForm<InsertNumberRequest>({
    resolver: zodResolver(insertNumberRequestSchema),
    defaultValues: {
      userId: user?.id || "",
      countryId: "",
      quantity: 1,
      siteUrl: "",
    },
  });

  const selectedCountryId = form.watch("countryId");
  const selectedCountry = countries?.find((c) => c.id === selectedCountryId);

  const requestMutation = useMutation({
    mutationFn: async (data: InsertNumberRequest) => {
      const response = await apiRequest("POST", "/api/number-requests", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Number request submitted successfully",
      });
      form.reset();
      queryClient.invalidateQueries({ queryKey: [`/api/number-requests?userId=${user?.id}`] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit request",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertNumberRequest) => {
    requestMutation.mutate({ ...data, userId: user?.id || "" });
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 flex-wrap"
        >
          <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t("requestNumbers")}</h1>
            <p className="text-xs text-muted-foreground">{t("chooseCountry")}</p>
          </div>
        </motion.div>

        <Tabs defaultValue="new-request" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="new-request" data-testid="tab-new-request">
              <Send className="h-4 w-4 mr-2" />
              {t("newRequest")}
            </TabsTrigger>
            <TabsTrigger value="your-requests" data-testid="tab-your-requests">
              <History className="h-4 w-4 mr-2" />
              {t("yourRequests")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="new-request" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-6">
          <motion.div
            initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Send className="h-5 w-5 text-primary" />
                  </div>
                  <CardTitle>{t("requestNumbers")}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                    <FormField
                      control={form.control}
                      name="countryId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2 flex-wrap">
                            <Globe className="h-4 w-4 text-muted-foreground" />
                            {t("chooseCountry")}
                          </FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-country">
                                <SelectValue placeholder={t("chooseCountry")} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {countriesLoading ? (
                                <div className="p-2">
                                  <Skeleton className="h-8 w-full" />
                                </div>
                              ) : (
                                countries?.map((country) => (
                                  <SelectItem key={country.id} value={country.id}>
                                    <div className="flex items-center justify-between w-full gap-4 flex-wrap">
                                      <span className="flex items-center gap-2 flex-wrap">
                                        <span className="font-mono text-xs bg-muted px-1 rounded">{country.code}</span>
                                        {country.name}
                                      </span>
                                      <span className="text-muted-foreground text-sm">
                                        ({country.availableNumbers} {t("availableNumbers")})
                                      </span>
                                    </div>
                                  </SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {selectedCountry && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="p-4 rounded-lg bg-muted/50 border border-border"
                      >
                        <p className="text-sm text-muted-foreground">{t("availableNumbers")}</p>
                        <p className="text-2xl font-bold text-primary">
                          {selectedCountry.availableNumbers?.toLocaleString()}
                        </p>
                      </motion.div>
                    )}

                    <FormField
                      control={form.control}
                      name="quantity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2 flex-wrap">
                            <Hash className="h-4 w-4 text-muted-foreground" />
                            {t("chooseHowMany")}
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min={1}
                              max={selectedCountry?.availableNumbers || 100}
                              {...field}
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                              data-testid="input-quantity"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="siteUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2 flex-wrap">
                            <Link2 className="h-4 w-4 text-muted-foreground" />
                            {t("siteUrl")}
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="https://example.com"
                              {...field}
                              value={field.value || ""}
                              data-testid="input-site-url"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full font-semibold"
                      disabled={requestMutation.isPending}
                      data-testid="button-request"
                    >
                      {requestMutation.isPending ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <>
                          <Send className={cn("h-5 w-5", isRTL ? "ml-2" : "mr-2")} />
                          {t("request")}
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="h-full">
              <CardHeader>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Globe className="h-5 w-5 text-primary" />
                  </div>
                  <CardTitle>{t("availableNumbers")}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {countriesLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full rounded-lg" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {countries?.map((country, index) => (
                      <motion.div
                        key={country.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className={cn(
                          "p-4 rounded-lg border border-border hover-elevate cursor-pointer transition-all",
                          selectedCountryId === country.id && "border-primary bg-primary/5"
                        )}
                        onClick={() => form.setValue("countryId", country.id)}
                        data-testid={`country-card-${country.code}`}
                      >
                        <div className="flex items-center justify-between gap-4 flex-wrap">
                          <div className="flex items-center gap-3 flex-wrap">
                            <div className="p-2 rounded-lg bg-muted">
                              <MapPin className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="font-medium">{country.name}</p>
                              <p className="text-sm text-muted-foreground font-mono">{country.code}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-primary">
                              {country.availableNumbers?.toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground">{t("availableNumbers")}</p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
            </div>
          </TabsContent>

          <TabsContent value="your-requests" className="mt-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
                  <CardTitle className="flex items-center gap-2 flex-wrap">
                    <History className="h-5 w-5" />
                    {t("yourRequests")}
                  </CardTitle>
                  <span className="text-sm text-muted-foreground">
                    {numberRequests?.length || 0} {t("request")}
                  </span>
                </CardHeader>
                <CardContent>
                  {requestsLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : !numberRequests || numberRequests.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>{t("noData")}</p>
                    </div>
                  ) : (
                    <div className="rounded-lg border overflow-hidden overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead>{t("country")}</TableHead>
                            <TableHead>{t("quantity")}</TableHead>
                            <TableHead>{t("siteUrl")}</TableHead>
                            <TableHead>{t("status")}</TableHead>
                            <TableHead>{t("requestDate")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {numberRequests.map((req) => (
                            <TableRow key={req.id}>
                              <TableCell className="whitespace-nowrap">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <MapPin className="h-4 w-4 text-muted-foreground" />
                                  {getCountryName(req.countryId)}
                                </div>
                              </TableCell>
                              <TableCell className="font-mono font-bold text-primary whitespace-nowrap">
                                {req.quantity}
                              </TableCell>
                              <TableCell className="text-muted-foreground max-w-xs truncate">
                                {req.siteUrl || "-"}
                              </TableCell>
                              <TableCell>
                                {getStatusBadge(req.status)}
                              </TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">
                                {req.createdAt ? format(new Date(req.createdAt), "yyyy-MM-dd HH:mm") : "-"}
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
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
