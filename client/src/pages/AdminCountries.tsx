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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Globe, Plus, Phone, Loader2, Shield, MapPin, DollarSign } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Country } from "@shared/schema";

const addCountrySchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2).max(5),
  price: z.string().default("0"),
});

const addNumbersSchema = z.object({
  countryId: z.string().min(1),
  numbers: z.string().min(1),
});

export default function AdminCountries() {
  const { t, isRTL } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: countries, isLoading } = useQuery<Country[]>({
    queryKey: ["/api/countries"],
  });

  const countryForm = useForm({
    resolver: zodResolver(addCountrySchema),
    defaultValues: {
      name: "",
      code: "",
      price: "0",
    },
  });

  const numbersForm = useForm({
    resolver: zodResolver(addNumbersSchema),
    defaultValues: {
      countryId: "",
      numbers: "",
    },
  });

  const selectedCountryId = numbersForm.watch("countryId");
  const selectedCountry = countries?.find(c => c.id === selectedCountryId);

  const addCountryMutation = useMutation({
    mutationFn: async (data: z.infer<typeof addCountrySchema>) => {
      const response = await apiRequest("POST", "/api/admin/countries", {
        ...data,
        adminId: user?.id,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Country added successfully" });
      countryForm.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/countries"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addNumbersMutation = useMutation({
    mutationFn: async (data: z.infer<typeof addNumbersSchema>) => {
      const response = await apiRequest("POST", "/api/admin/phone-numbers/bulk", {
        ...data,
        adminId: user?.id,
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Success", description: `${data.created} numbers added successfully` });
      numbersForm.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/countries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/phone-numbers"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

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
            <Globe className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t("addCountries")}</h1>
            <p className="text-xs text-muted-foreground">Manage countries and phone numbers</p>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <Plus className="h-5 w-5" />
                  Add Country
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...countryForm}>
                  <form onSubmit={countryForm.handleSubmit((data) => addCountryMutation.mutate(data))} className="space-y-4">
                    <FormField
                      control={countryForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country Name</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="United States" data-testid="input-country-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={countryForm.control}
                      name="code"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country Code</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="US" data-testid="input-country-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={countryForm.control}
                      name="price"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country Price</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                              <Input {...field} placeholder="10" className="pl-10" data-testid="input-country-price" />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" className="w-full" disabled={addCountryMutation.isPending} data-testid="button-add-country">
                      {addCountryMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                        <>
                          <Plus className="h-4 w-4 mr-2" />
                          Add
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <Phone className="h-5 w-5" />
                  Add Numbers to Country
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...numbersForm}>
                  <form onSubmit={numbersForm.handleSubmit((data) => addNumbersMutation.mutate(data))} className="space-y-4">
                    <FormField
                      control={numbersForm.control}
                      name="countryId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Select Country</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-country-for-numbers">
                                <SelectValue placeholder="Choose country" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {countries?.map((country) => (
                                <SelectItem key={country.id} value={country.id}>
                                  {country.name} ({country.code}) - {country.availableNumbers} available
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {selectedCountry && (
                      <div className="p-3 rounded-lg bg-muted/50">
                        <p className="text-sm text-muted-foreground">
                          Available numbers: <span className="font-bold text-primary">{selectedCountry.availableNumbers}</span>
                        </p>
                      </div>
                    )}
                    <FormField
                      control={numbersForm.control}
                      name="numbers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Put All Numbers (one per line)</FormLabel>
                          <FormControl>
                            <Textarea 
                              {...field} 
                              placeholder="+1-555-0101&#10;+1-555-0102&#10;+1-555-0103" 
                              className="min-h-[150px] font-mono"
                              data-testid="textarea-numbers"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" className="w-full" disabled={addNumbersMutation.isPending} data-testid="button-add-numbers">
                      {addNumbersMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                        <>
                          <Plus className="h-4 w-4 mr-2" />
                          Add
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 flex-wrap">
                  <Globe className="h-5 w-5" />
                  All Countries
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : !countries || countries.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No countries added yet</p>
                  </div>
                ) : (
                  <div className="rounded-lg border overflow-hidden overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Country</TableHead>
                          <TableHead>Code</TableHead>
                          <TableHead>Price</TableHead>
                          <TableHead>Numbers</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {countries.map((country) => (
                          <TableRow key={country.id}>
                            <TableCell className="whitespace-nowrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <MapPin className="h-4 w-4 text-muted-foreground" />
                                {country.name}
                              </div>
                            </TableCell>
                            <TableCell className="font-mono whitespace-nowrap">{country.code}</TableCell>
                            <TableCell className="font-mono whitespace-nowrap">${country.price || 0}</TableCell>
                            <TableCell>
                              <span className="font-bold text-primary">{country.availableNumbers}</span>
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
