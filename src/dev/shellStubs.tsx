import createClient, { type Client, type ClientOptions, type Middleware } from "openapi-fetch";
import type { ReactNode } from "react";
import type { AuthContextValue, AuthUser, Role } from "forge_shell/auth";
import type { ApiErrorInfo } from "forge_shell/api";
import type { ToastContextValue, ToastTone } from "forge_shell/toast";
import type { DrawerShellProps, ModalShellProps } from "forge_shell/ui";

const DEV_USER: AuthUser = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "elrond@rivendell.elf",
  display_name: "Elrond (Standalone Dev)",
  roles: ["steward", "master_smith"],
  status: "active",
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
};

export const ALL_ROLES: Role[] = ["steward", "master_smith", "smith", "patron"];

export function useAuth(): AuthContextValue {
  const hasRole = (role: Role) => DEV_USER.roles.includes(role);
  return {
    user: DEV_USER,
    isLoading: false,
    login: async () => {},
    logout: async () => {},
    hasRole,
    isSteward: hasRole("steward"),
    isWorker: hasRole("smith") || hasRole("master_smith"),
    canManageProfiles: hasRole("steward") || hasRole("master_smith"),
  };
}

export function useToast(): ToastContextValue {
  return {
    pushToast: (tone: ToastTone, title: string, description?: string) => {
      console.info(`[standalone-toast:${tone}] ${title}`, description ?? "");
    },
  };
}

export function getApiOrigin(): string {
  return typeof window !== "undefined" ? window.location.origin : "http://localhost:8080";
}

const noopMiddleware: Middleware = {
  onRequest({ request }) {
    return request;
  },
};

export function getAuthMiddleware(): Middleware {
  return noopMiddleware;
}

export function createAuthenticatedClient<Paths extends object>(
  options?: Omit<ClientOptions, "baseUrl">,
): Client<Paths> {
  return createClient<Paths>({
    baseUrl: getApiOrigin(),
    fetch: (req) => globalThis.fetch(req),
    ...options,
  });
}

export function extractApiError(
  error: unknown,
  fallback = "Unexpected error communicating with the Forge",
): ApiErrorInfo {
  if (error && typeof error === "object") {
    const rec = error as Record<string, unknown>;
    return {
      code: typeof rec.code === "string" ? rec.code : "error",
      message: typeof rec.message === "string" ? rec.message : fallback,
      requestId: typeof rec.request_id === "string" ? rec.request_id : undefined,
    };
  }
  return { code: "error", message: fallback };
}

export function ModalShell({
  ariaLabel,
  title,
  subtitle,
  onClose,
  children,
}: ModalShellProps): ReactNode {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      <div className="w-full max-w-md rounded-2xl border border-forge-border bg-forge-obsidian p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-xl font-semibold text-mithril-50">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-mithril-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-mithril-400 hover:text-mithril-50"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DrawerShell({
  ariaLabel,
  title,
  titleAdornment,
  subtitle,
  onClose,
  children,
}: DrawerShellProps): ReactNode {
  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-forge-border bg-forge-obsidian">
        <div className="flex items-start justify-between border-b border-forge-border px-6 py-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-xl font-semibold text-mithril-50">
                {title}
              </h2>
              {titleAdornment}
            </div>
            {subtitle && (
              <p className="mt-1 font-mono text-xs text-mithril-300">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="text-mithril-400 hover:text-mithril-50"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function RoleBadge({ role }: { role: Role }): ReactNode {
  return <span className="rounded-full border px-2 py-0.5 text-xs">{role}</span>;
}

export function StatusBadge({ status }: { status: string | boolean }): ReactNode {
  const active = status === true || status === "active";
  return <span>{active ? "Active" : "Deactivated"}</span>;
}
