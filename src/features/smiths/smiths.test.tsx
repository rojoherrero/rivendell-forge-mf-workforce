import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SmithsPage } from "../../pages/SmithsPage";
import { SmithDetailModal } from "./SmithDetailModal";
import {
  jsonResp,
  PATRON_USER,
  renderRemote,
  SAMPLE_SMITH,
  SMITH_USER,
  STEWARD_USER,
} from "../../test/testUtils";

describe("Workforce MFE — Smiths feature components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows steward to update availability and enrich smith profile in SmithDetailModal", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}/availability` &&
        req.method === "PUT"
      ) {
        return jsonResp({ ...SAMPLE_SMITH, availability: "forging" });
      }
      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}` &&
        req.method === "PATCH"
      ) {
        return jsonResp({ ...SAMPLE_SMITH, rank: "master" });
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(<SmithDetailModal smith={SAMPLE_SMITH} onClose={onClose} />, {
      user: STEWARD_USER,
    });

    const dialog = await screen.findByRole("dialog", {
      name: /Smith details for Celebrimbor/i,
    });
    expect(dialog).toHaveAttribute("data-size", "detail");
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(
      screen.getByText(`identity_id: ${SAMPLE_SMITH.identity_id}`),
    ).toBeInTheDocument();

    expect(await screen.findByLabelText(/Display Name/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^forging$/i }));
    expect(await screen.findByText(/Availability updated/i)).toBeInTheDocument();

    // Add a specialty and remove an existing specialty to cover both toggle branches
    await user.click(screen.getByRole("button", { name: /^Blades$/i }));
    await user.click(screen.getByRole("button", { name: /^Mithril Work$/i }));
    await user.clear(screen.getByLabelText(/Display Name/i));
    await user.type(screen.getByLabelText(/Display Name/i), "Lord Celebrimbor");
    await user.selectOptions(screen.getByLabelText(/Forge Rank/i), "master");
    await user.clear(screen.getByLabelText(/Artisan Lore & Bio/i));
    await user.type(
      screen.getByLabelText(/Artisan Lore & Bio/i),
      "Master of Eregion rings.",
    );
    await user.click(screen.getByRole("button", { name: /Save Profile/i }));

    expect(await screen.findByText(/Smith profile updated/i)).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("displays API errors on failed availability or profile mutations in SmithDetailModal", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}/availability` &&
        req.method === "PUT"
      ) {
        return jsonResp(
          { code: "invalid_state", message: "Forge furnace offline" },
          409,
        );
      }
      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}` &&
        req.method === "PATCH"
      ) {
        return jsonResp(
          { code: "validation_error", message: "Invalid rank transition" },
          422,
        );
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(<SmithDetailModal smith={SAMPLE_SMITH} onClose={onClose} />, {
      user: STEWARD_USER,
    });

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Forge furnace offline",
    );

    await user.click(screen.getByRole("button", { name: /Save Profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid rank transition",
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("allows a smith to edit own availability while keeping profile read-only", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}/availability` &&
        req.method === "PUT"
      ) {
        return jsonResp({ ...SAMPLE_SMITH, availability: "resting" });
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(<SmithDetailModal smith={SAMPLE_SMITH} onClose={vi.fn()} />, {
      user: SMITH_USER,
    });

    expect(screen.getByText("Mithril Work")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Save Profile/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(await screen.findByText(/Availability updated/i)).toBeInTheDocument();
  });

  it("shows read-only view for patrons and deactivated notice for inactive smiths", async () => {
    const inactiveSmith = {
      ...SAMPLE_SMITH,
      active: false,
      specialties: [],
      bio: "",
    };

    renderRemote(
      <SmithDetailModal smith={inactiveSmith} onClose={vi.fn()} />,
      { user: PATRON_USER },
    );

    expect(
      await screen.findByText(/This smith is deactivated and read-only/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Deactivated")).toBeInTheDocument();
    expect(screen.getByText(/No specialties recorded yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No artisan notes yet/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Only stewards, master smiths, or the smith themselves/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Save Profile/i }),
    ).not.toBeInTheDocument();
  });

  it("filters smiths by search, dropdowns, specialty chips, and opens detail modal", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (url.pathname === "/v1/smiths") {
        return jsonResp({
          items: [
            SAMPLE_SMITH,
            {
              ...SAMPLE_SMITH,
              identity_id: "99999999-9999-9999-9999-999999999999",
              display_name: "Telchar",
              email: "",
              bio: "",
              specialties: [],
              active: false,
            },
          ],
          total: 2,
        });
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(<SmithsPage />, { user: STEWARD_USER });

    expect(await screen.findByText("Celebrimbor")).toBeInTheDocument();
    expect(screen.getByText("Telchar")).toBeInTheDocument();
    expect(screen.getByText(/Awaiting profile enrichment/i)).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(/Search smith name/i),
      "no-such-smith",
    );
    expect(
      screen.getByText(/No smiths match the current filters/i),
    ).toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText(/Search smith name/i));

    await user.selectOptions(screen.getByLabelText(/Filter by status/i), "all");
    await user.selectOptions(
      screen.getByLabelText(/Filter by rank/i),
      "journeyman",
    );
    await user.selectOptions(
      screen.getByLabelText(/Filter by availability/i),
      "available",
    );
    await user.click(screen.getByRole("button", { name: /^Mithril Work$/i }));
    await user.click(screen.getByRole("button", { name: /^All$/i }));

    await user.click(screen.getByRole("button", { name: /Celebrimbor/i }));
    expect(
      await screen.findByRole("dialog", {
        name: /Smith details for Celebrimbor/i,
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Close modal/i }));
    expect(
      screen.queryByRole("dialog", {
        name: /Smith details for Celebrimbor/i,
      }),
    ).not.toBeInTheDocument();
  });
});
