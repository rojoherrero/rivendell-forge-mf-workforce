import { useEffect, type ReactNode } from "react";
import createClient, { type Client, type ClientOptions, type Middleware } from "openapi-fetch";
import type { AuthContextValue, AuthUser, Role } from "forge_shell/auth";
import type { ApiErrorInfo } from "forge_shell/api";
import type { ToastContextValue, ToastTone } from "forge_shell/toast";
import type { ModalShellProps } from "forge_shell/ui";

const DEV_USER: AuthUser = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "elrond@rivendell.elf",
  display_name: "Elrond (Standalone Dev)",
  roles: ["steward", "master_smith"],
  status: "active",
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const MODAL_SIZE_CLASS: Record<NonNullable<ModalShellProps["size"]>, string> = {
  md: "max-w-md",
  lg: "max-w-2xl",
  detail: "max-w-4xl",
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

const authMiddleware: Middleware = {
  onRequest({ request }) {
    if (MUTATING_METHODS.has(request.method.toUpperCase())) {
      request.headers.set("X-Forge-CSRF", "1");
    }
    return request;
  },
};

export function getAuthMiddleware(): Middleware {
  return authMiddleware;
}

export function createAuthenticatedClient<Paths extends object>(
  options?: Omit<ClientOptions, "baseUrl">,
): Client<Paths> {
  const client = createClient<Paths>({
    baseUrl: getApiOrigin(),
    credentials: "same-origin",
    fetch: (req) => globalThis.fetch(req),
    ...options,
  });
  client.use(authMiddleware);
  return client;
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
  titleAdornment,
  subtitle,
  size = "md",
  variant = "default",
  onClose,
  children,
}: ModalShellProps): ReactNode {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const borderClass =
    variant === "danger" ? "border-crimson-500/45" : "border-forge-border";
  const titleClass =
    variant === "danger" ? "text-crimson-400" : "text-mithril-50";

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col rounded-2xl border bg-forge-obsidian ${borderClass} ${MODAL_SIZE_CLASS[size]}`}
      >
        <div className="flex items-start justify-between border-b border-forge-border px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className={`font-display text-xl font-semibold ${titleClass}`}>
                {title}
              </h3>
              {titleAdornment}
            </div>
            {subtitle && (
              <p className="mt-1 truncate font-mono text-xs text-mithril-300">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="ml-4 text-mithril-400 hover:text-mithril-50"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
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
