import { QueryClient, QueryFunction } from "@tanstack/react-query";

export interface ApiError {
  status: number;
  message: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let message = res.statusText;
    let code: string | undefined;
    let fieldErrors: Record<string, string> | undefined;
    let apiData: any = undefined;

    try {
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        apiData = json;
        message = json.message || message;
        code = json.code;
        fieldErrors = json.fieldErrors;
      } catch {
        if (text) message = text;
      }
    } catch {}

    const error = new Error(message) as Error & { status: number; code?: string; fieldErrors?: Record<string, string>; apiData?: any };
    error.status = res.status;
    error.code = code;
    error.fieldErrors = fieldErrors;
    error.apiData = apiData;
    throw error;
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false, // Prevent massive API spikes when switching tabs
      staleTime: 2 * 60 * 1000,    // Data stays fresh for 2 minutes instead of 1
      retry: 2,                   // Less retries to avoid burying the server
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000), // Exponential backoff
    },
    mutations: {
      retry: 0,                   // Do not auto-retry mutations (safer)
    },
  },
});
