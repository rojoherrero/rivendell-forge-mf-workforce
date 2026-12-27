import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { AuthUser } from "forge_shell/auth";
import type { Identity, Smith } from "../api/workforceClients";
import { MockToastProvider, setMockAuthUser } from "./shellMocks";

export const STEWARD_USER: Identity = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "elrond@rivendell.elf",
  display_name: "Elrond",
  roles: ["steward"],
  status: "active",
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
  deactivated_at: null,
};

export const SMITH_USER: Identity = {
  id: "22222222-2222-2222-2222-222222222222",
  email: "celebrimbor@rivendell.elf",
  display_name: "Celebrimbor",
  roles: ["smith"],
  status: "active",
  created_at: "2026-12-13T10:05:00Z",
  updated_at: "2026-12-13T10:05:00Z",
  deactivated_at: null,
};

export const PATRON_USER: Identity = {
  id: "55555555-5555-5555-5555-555555555555",
  email: "arwen@rivendell.elf",
  display_name: "Arwen",
  roles: ["patron"],
  status: "active",
  created_at: "2026-12-13T10:10:00Z",
  updated_at: "2026-12-13T10:10:00Z",
  deactivated_at: null,
};

export const SAMPLE_SMITH: Smith = {
  identity_id: SMITH_USER.id,
  email: SMITH_USER.email,
  display_name: "Celebrimbor",
  rank: "journeyman",
  availability: "available",
  active: true,
  specialties: ["mithril_work"],
  bio: "Artisan of Eregion",
  created_at: "2026-12-13T10:05:00Z",
  updated_at: "2026-12-13T10:05:00Z",
  deactivated_at: null,
};

export function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function renderRemote(
  ui: ReactNode,
  { user = STEWARD_USER }: { user?: AuthUser | null } = {},
) {
  setMockAuthUser(user);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0 },
      mutations: { retry: false },
    },
  });
  return {
    queryClient,
    ...render(ui, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <MockToastProvider>
            <MemoryRouter>{children}</MemoryRouter>
          </MockToastProvider>
        </QueryClientProvider>
      ),
    }),
  };
}
