import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateIdentityModal } from "./CreateIdentityModal";
import { DeactivateIdentityModal } from "./DeactivateIdentityModal";
import { EditRolesModal } from "./EditRolesModal";
import { IdentityTable } from "./IdentityTable";
import {
  jsonResp,
  PATRON_USER,
  renderRemote,
  SMITH_USER,
  STEWARD_USER,
} from "../../test/testUtils";

function deferredResponse() {
  let resolve!: (res: Response) => void;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("Workforce MFE — Identities feature components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates roles, handles API errors/pending state, and submits trimmed CreateIdentityModal payload", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCreated = vi.fn();
    let attempt = 0;
    let capturedBody: unknown = null;
    const pending = deferredResponse();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (url.pathname === "/v1/identities" && req.method === "POST") {
        attempt += 1;
        capturedBody = await req.json();
        if (attempt === 1) {
          return jsonResp({ code: "conflict", message: "Email already exists" }, 409);
        }
        if (attempt === 2) {
          return jsonResp({}, 500);
        }
        if (attempt === 3) {
          return new Response(null, { status: 204 });
        }
        return pending.promise;
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(
      <CreateIdentityModal onClose={onClose} onCreated={onCreated} />,
    );

    const emailInput = screen.getByLabelText(/Email/i);
    const nameInput = screen.getByLabelText(/Display Name/i);
    const passwordInput = screen.getByLabelText(/Temporary Password/i);
    expect(emailInput).toHaveValue("");
    expect(nameInput).toHaveValue("");
    expect(passwordInput).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // Multi-role toggle: add patron, remove smith, verify patron remains checked
    await user.click(screen.getByLabelText("patron"));
    await user.click(screen.getByLabelText("smith"));
    expect(screen.getByLabelText("patron")).toBeChecked();
    expect(screen.getByLabelText("smith")).not.toBeChecked();
    await user.click(screen.getByLabelText("patron"));

    await user.type(emailInput, "  celebrimbor@rivendell.elf  ");
    await user.type(nameInput, "  Celebrimbor  ");
    await user.type(passwordInput, "mithril-forging-secret");

    const form = emailInput.closest("form")!;
    expect(fireEvent.submit(form)).toBe(false);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Select at least one RBAC role/i,
    );

    await user.click(screen.getByLabelText("smith"));
    await user.click(screen.getByRole("button", { name: /Create Identity/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email already exists");

    await user.click(screen.getByRole("button", { name: /Create Identity/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to create identity");

    await user.click(screen.getByRole("button", { name: /Create Identity/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to create identity");

    await user.click(screen.getByRole("button", { name: /Create Identity/i }));
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Creating..." })).toBeDisabled();
    });

    pending.resolve(jsonResp(SMITH_USER, 201));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(SMITH_USER));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(capturedBody).toEqual({
      email: "celebrimbor@rivendell.elf",
      display_name: "Celebrimbor",
      password: "mithril-forging-secret",
      roles: ["smith"],
    });
  });

  it("validates roles, handles API errors/pending state, and saves roles in EditRolesModal", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onUpdated = vi.fn();
    let attempt = 0;
    let capturedBody: unknown = null;
    const pending = deferredResponse();
    const dualRoleIdentity = {
      ...STEWARD_USER,
      roles: ["steward", "smith"] as ("steward" | "smith")[],
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (
        url.pathname === `/v1/identities/${STEWARD_USER.id}/roles` &&
        req.method === "PUT"
      ) {
        attempt += 1;
        capturedBody = await req.json();
        if (attempt === 1) {
          return jsonResp(
            { code: "conflict", message: "last active steward protected" },
            409,
          );
        }
        if (attempt === 2) {
          return jsonResp({}, 500);
        }
        if (attempt === 3) {
          return new Response(null, { status: 204 });
        }
        return pending.promise;
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(
      <EditRolesModal
        identity={dualRoleIdentity}
        onClose={onClose}
        onUpdated={onUpdated}
      />,
    );

    expect(
      screen.getByRole("dialog", { name: "Edit roles for Elrond" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Elrond (elrond@rivendell.elf)")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(screen.getByLabelText("steward"));
    expect(screen.getByLabelText("smith")).toBeChecked();
    expect(screen.getByLabelText("steward")).not.toBeChecked();
    await user.click(screen.getByLabelText("smith"));

    const form = screen.getByLabelText("smith").closest("form")!;
    expect(fireEvent.submit(form)).toBe(false);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /At least one role is required/i,
    );

    await user.click(screen.getByLabelText("master_smith"));
    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /last active steward protected/i,
    );

    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to update roles",
    );

    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to update roles",
    );

    await user.click(screen.getByLabelText("steward"));
    await user.click(screen.getByRole("button", { name: /Save Roles/i }));
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    });

    const updatedIdentity = {
      ...STEWARD_USER,
      roles: ["master_smith", "steward"] as ("master_smith" | "steward")[],
    };
    pending.resolve(jsonResp(updatedIdentity));
    await waitFor(() =>
      expect(onUpdated).toHaveBeenCalledWith(
        updatedIdentity,
        dualRoleIdentity.roles,
      ),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(capturedBody).toEqual({ roles: ["master_smith", "steward"] });
  });

  it("handles API errors, pending state, and submits trimmed reason in DeactivateIdentityModal", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onDeactivated = vi.fn();
    const deactivated = { ...SMITH_USER, status: "deactivated" as const };
    let attempt = 0;
    let capturedBody: unknown = null;
    const pending = deferredResponse();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (
        url.pathname === `/v1/identities/${SMITH_USER.id}/deactivate` &&
        req.method === "POST"
      ) {
        attempt += 1;
        capturedBody = await req.json();
        if (attempt === 1) {
          return jsonResp({ code: "conflict", message: "Already deactivated" }, 409);
        }
        if (attempt === 2) {
          return jsonResp({}, 500);
        }
        if (attempt === 3) {
          return new Response(null, { status: 204 });
        }
        return pending.promise;
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(
      <DeactivateIdentityModal
        identity={SMITH_USER}
        onClose={onClose}
        onDeactivated={onDeactivated}
      />,
    );

    const reasonInput = screen.getByLabelText(/Reason/i);
    expect(reasonInput).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.type(reasonInput, "  Departed to the Grey Havens  ");
    await user.click(screen.getByRole("button", { name: /^Deactivate$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already deactivated");

    await user.click(screen.getByRole("button", { name: /^Deactivate$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to deactivate identity",
    );

    await user.click(screen.getByRole("button", { name: /^Deactivate$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to deactivate identity",
    );

    const form = reasonInput.closest("form")!;
    expect(fireEvent.submit(form)).toBe(false);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Deactivating..." })).toBeDisabled();
    });

    pending.resolve(jsonResp(deactivated));
    await waitFor(() => expect(onDeactivated).toHaveBeenCalledWith(deactivated));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(capturedBody).toEqual({ reason: "Departed to the Grey Havens" });
  });

  it("renders loading, error, and inactive rows in IdentityTable", () => {
    const deactivated = { ...PATRON_USER, status: "deactivated" as const };
    const { rerender } = renderRemote(
      <IdentityTable
        isLoading={true}
        isError={false}
        identities={[]}
        onEditRoles={vi.fn()}
        onDeactivate={vi.fn()}
      />,
    );
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();

    rerender(
      <IdentityTable
        isLoading={false}
        isError={true}
        errorMessage="Directory unavailable"
        identities={[]}
        onEditRoles={vi.fn()}
        onDeactivate={vi.fn()}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Directory unavailable");

    rerender(
      <IdentityTable
        isLoading={false}
        isError={false}
        identities={[deactivated]}
        onEditRoles={vi.fn()}
        onDeactivate={vi.fn()}
      />,
    );
    expect(screen.getByText("Arwen")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Deactivate/i }),
    ).not.toBeInTheDocument();
  });
});
