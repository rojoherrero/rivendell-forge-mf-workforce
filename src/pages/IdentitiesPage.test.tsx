import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IdentitiesPage } from "./IdentitiesPage";
import {
  jsonResp,
  PATRON_USER,
  renderRemote,
  SMITH_USER,
  STEWARD_USER,
} from "../test/testUtils";

const MASTER_SMITH_USER = {
  ...SMITH_USER,
  id: "33333333-3333-3333-3333-333333333333",
  display_name: "Telchar",
  email: "telchar@rivendell.elf",
  roles: ["master_smith"] as ("master_smith")[],
};

describe("Workforce MFE — IdentitiesPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends query filters, pluralizes account count, supports refresh, and cancels modals", async () => {
    const user = userEvent.setup();
    const queries: URLSearchParams[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (url.pathname === "/v1/identities" && req.method === "GET") {
        queries.push(url.searchParams);
        const items = queries.length === 1 ? [SMITH_USER, PATRON_USER] : [SMITH_USER];
        return jsonResp({ items, total: items.length });
      }
      return new Response("not found", { status: 404 });
    });

    const { queryClient } = renderRemote(<IdentitiesPage />, { user: STEWARD_USER });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText("2 accounts")).toBeInTheDocument();
    expect(queries[0]?.get("status")).toBeNull();
    expect(queries[0]?.get("role")).toBeNull();
    expect(queries[0]?.get("limit")).toBe("100");
    expect(queries[0]?.get("offset")).toBe("0");

    await user.selectOptions(
      screen.getByLabelText(/Filter identities by status/i),
      "active",
    );
    expect(await screen.findByText("1 account")).toBeInTheDocument();
    expect(queries.at(-1)?.get("status")).toBe("active");
    expect(queries.at(-1)?.get("role")).toBeNull();

    await user.selectOptions(
      screen.getByLabelText(/Filter identities by role/i),
      "smith",
    );
    await waitFor(() => expect(queries.at(-1)?.get("role")).toBe("smith"));
    expect(
      queryClient.getQueryData(["identities", { statusFilter: "active", roleFilter: "smith" }]),
    ).toBeDefined();

    const countBeforeRefresh = queries.length;
    await user.click(screen.getByRole("button", { name: /Refresh/i }));
    await waitFor(() => expect(queries.length).toBeGreaterThan(countBeforeRefresh));

    // Open and cancel all three modals
    await user.click(screen.getByRole("button", { name: /Onboard Identity/i }));
    expect(screen.getByRole("dialog", { name: /Onboard new identity/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Roles$/i }));
    expect(screen.getByRole("dialog", { name: /Edit roles for Celebrimbor/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Deactivate$/i }));
    expect(screen.getByRole("dialog", { name: /Deactivate Celebrimbor/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders fallback error messages on failed or empty directory responses", async () => {
    let mode: "error" | "empty" = "error";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      if (mode === "error") return jsonResp({}, 500);
      return new Response(null, { status: 204 });
    });

    const first = renderRemote(<IdentitiesPage />, { user: STEWARD_USER });
    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load identities");
    first.unmount();

    mode = "empty";
    renderRemote(<IdentitiesPage />, { user: STEWARD_USER });
    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load identities");
  });

  it("skips smiths sync toast for non-worker actions and triggers it for worker transitions", async () => {
    const user = userEvent.setup();
    let createPayload = PATRON_USER;
    let roleUpdatePayload = { ...PATRON_USER, roles: ["steward"] as ("steward")[] };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (url.pathname === "/v1/identities" && req.method === "GET") {
        return jsonResp({ items: [PATRON_USER, SMITH_USER], total: 2 });
      }
      if (url.pathname === "/v1/identities" && req.method === "POST") {
        return jsonResp(createPayload, 201);
      }
      if (url.pathname.endsWith("/roles") && req.method === "PUT") {
        return jsonResp(roleUpdatePayload);
      }
      if (url.pathname === `/v1/identities/${PATRON_USER.id}/deactivate`) {
        return jsonResp({ ...PATRON_USER, status: "deactivated" });
      }
      if (url.pathname === `/v1/identities/${SMITH_USER.id}/deactivate`) {
        return jsonResp({ ...SMITH_USER, status: "deactivated" });
      }
      return new Response("not found", { status: 404 });
    });

    const { queryClient } = renderRemote(<IdentitiesPage />, { user: STEWARD_USER });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    expect(await screen.findByText("Arwen")).toBeInTheDocument();

    // Non-worker create: success toast, no smiths sync toast
    await user.click(screen.getByRole("button", { name: /Onboard Identity/i }));
    await user.type(screen.getByLabelText(/Email/i), "arwen@rivendell.elf");
    await user.type(screen.getByLabelText(/Display Name/i), "Arwen");
    await user.type(screen.getByLabelText(/Temporary Password/i), "mithril-secret-pass");
    await user.click(screen.getByRole("button", { name: /Create Identity/i }));

    const createdToast = (await screen.findByText("Identity onboarded")).closest("[role='status']");
    expect(createdToast).toHaveAttribute("data-tone", "success");
    expect(createdToast).toHaveTextContent("Arwen created");
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["identities"] });
    expect(screen.queryByText(/Syncing new smith/i)).not.toBeInTheDocument();

    // Non-worker role edit (patron -> steward): no sync toast
    const roleBtns = screen.getAllByRole("button", { name: /^Roles$/i });
    await user.click(roleBtns[0]!);
    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    const roleToast = (await screen.findByText("Roles updated")).closest("[role='status']");
    expect(roleToast).toHaveAttribute("data-tone", "success");
    expect(roleToast).toHaveTextContent("Arwen");
    expect(screen.queryByText(/Syncing role change/i)).not.toBeInTheDocument();

    // Non-worker deactivation: no sync toast
    const deactivateBtns = screen.getAllByRole("button", { name: /^Deactivate$/i });
    await user.click(deactivateBtns[0]!);
    const patronDialog = await screen.findByRole("dialog", { name: /Deactivate Arwen/i });
    await user.click(patronDialog.querySelector('button[type="submit"]') as HTMLButtonElement);
    const deactToast = (await screen.findByText("Identity deactivated")).closest("[role='status']");
    expect(deactToast).toHaveAttribute("data-tone", "success");
    expect(deactToast).toHaveTextContent("Arwen access revoked");
    expect(screen.queryByText(/Syncing deactivation/i)).not.toBeInTheDocument();

    // Master smith onboarding triggers info sync toast
    createPayload = MASTER_SMITH_USER;
    await user.click(screen.getByRole("button", { name: /Onboard Identity/i }));
    await user.type(screen.getByLabelText(/Email/i), "telchar@rivendell.elf");
    await user.type(screen.getByLabelText(/Display Name/i), "Telchar");
    await user.type(screen.getByLabelText(/Temporary Password/i), "mithril-secret-pass");
    await user.click(screen.getByRole("button", { name: /Create Identity/i }));
    const syncToast = (await screen.findByText(/Syncing new smith to Forge Roster/i)).closest("[role='status']");
    expect(syncToast).toHaveAttribute("data-tone", "info");
    expect(syncToast).toHaveTextContent("Outbox → NATS JetStream → Smiths roster");

    // Removing worker role (smith -> patron) triggers role sync toast (prevRoles branch)
    roleUpdatePayload = { ...SMITH_USER, roles: ["patron"] as unknown as ("steward")[] };
    await user.click(screen.getAllByRole("button", { name: /^Roles$/i })[1]!);
    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    expect(await screen.findByText(/Syncing role change to Forge Roster/i)).toBeInTheDocument();

    // Adding worker role (patron -> smith) triggers role sync toast (updated.roles branch)
    roleUpdatePayload = { ...PATRON_USER, roles: ["smith"] as unknown as ("steward")[] };
    await user.click(screen.getAllByRole("button", { name: /^Roles$/i })[0]!);
    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    expect(screen.getAllByText(/Syncing role change to Forge Roster/i)).toHaveLength(2);

    // Worker deactivation triggers deactivation sync toast
    await user.click(screen.getAllByRole("button", { name: /^Deactivate$/i })[1]!);
    const smithDialog = await screen.findByRole("dialog", { name: /Deactivate Celebrimbor/i });
    await user.click(smithDialog.querySelector('button[type="submit"]') as HTMLButtonElement);
    expect(await screen.findByText(/Syncing deactivation to Forge Roster/i)).toBeInTheDocument();
  });

  it("removes fired timers from tracking and clears only still-pending timers on unmount", async () => {
    const user = userEvent.setup();
    const realSetTimeout = window.setTimeout.bind(window);
    const scheduled: { id: number; fn: () => void }[] = [];
    let nextFakeId = 9001;
    vi.spyOn(window, "setTimeout").mockImplementation(((
      fn: TimerHandler,
      delay?: number,
      ...args: unknown[]
    ) => {
      if (delay === 600 && typeof fn === "function") {
        const id = nextFakeId++;
        scheduled.push({ id, fn: fn as () => void });
        return id;
      }
      return realSetTimeout(fn, delay, ...args);
    }) as typeof window.setTimeout);
    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout");

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (url.pathname === "/v1/identities" && req.method === "GET") {
        return jsonResp({ items: [SMITH_USER], total: 1 });
      }
      if (url.pathname === "/v1/identities" && req.method === "POST") {
        return jsonResp(SMITH_USER, 201);
      }
      if (url.pathname === `/v1/identities/${SMITH_USER.id}/roles` && req.method === "PUT") {
        return jsonResp({ ...SMITH_USER, roles: ["master_smith"] });
      }
      return new Response("not found", { status: 404 });
    });

    const view = renderRemote(<IdentitiesPage />, { user: STEWARD_USER });
    const invalidateSpy = vi.spyOn(view.queryClient, "invalidateQueries");
    expect(await screen.findByText("Celebrimbor")).toBeInTheDocument();

    // Schedule timer #1 (onboard smith)
    await user.click(screen.getByRole("button", { name: /Onboard Identity/i }));
    await user.type(screen.getByLabelText(/Email/i), "fire@rivendell.elf");
    await user.type(screen.getByLabelText(/Display Name/i), "Ecthelion");
    await user.type(screen.getByLabelText(/Temporary Password/i), "mithril-secret-pass");
    await user.click(screen.getByRole("button", { name: /Create Identity/i }));
    expect(await screen.findByText(/Syncing new smith to Forge Roster/i)).toBeInTheDocument();

    // Schedule timer #2 (edit roles)
    await user.click(screen.getByRole("button", { name: /^Roles$/i }));
    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    expect(await screen.findByText(/Syncing role change to Forge Roster/i)).toBeInTheDocument();
    expect(scheduled).toHaveLength(2);

    // Fire timer #1: removes itself from tracking & invalidates ["smiths"]
    scheduled[0]!.fn();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["smiths"] });

    // Unmount should clear ONLY timer #2 (not already-fired timer #1 or bogus entries)
    clearTimeoutSpy.mockClear();
    view.unmount();
    expect(clearTimeoutSpy).toHaveBeenCalledWith(scheduled[1]!.id);
    expect(clearTimeoutSpy).not.toHaveBeenCalledWith(scheduled[0]!.id);
    expect(
      clearTimeoutSpy.mock.calls.some(([id]) => typeof id === "string"),
    ).toBe(false);
  });
});
