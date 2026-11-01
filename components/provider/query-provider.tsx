"use client";
import React, { useState } from "react";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { SessionEvents } from "@/components/features/auth/session-provider";
import { retryQuery } from "@/lib/api/client";

const QueryProvider = ({ children }: { children: React.ReactNode }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: retryQuery, staleTime: 15_000 },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionEvents>{children}</SessionEvents>
    </QueryClientProvider>
  );
};

export default QueryProvider;
