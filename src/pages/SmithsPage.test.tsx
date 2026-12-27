import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SmithsPage } from "./SmithsPage";
import {
  jsonResp,
  renderRemote,
  SAMPLE_SMITH,
  STEWARD_USER,
} from "../test/testUtils";

const TELCHAR_SMITH = {
  ...SAMPLE_SMITH,
  identity_id: "99999999-9999-9999-9999-999999999999",
  display_name: "Telchar",
  email: "telchar@nogrod.dwarf",
  bio: "Master smith of Nogrod",
  specialties: [],
  active: false,
};

describe("Workforce MFE — SmithsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders three loading skeletons while roster query is pending", async () => {
    let resolveFetch!: (res: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const { container } = renderRemote(<SmithsPage />, { user: STEWARD_USER });
    expect(container.querySelectorAll(".animate-pulse")).toHaveLength(3);

    resolveFetch(jsonResp({ items: [SAMPLE_SMITH], total: 1 }));
    expect(await screen.findByText("Celebrimbor")).toBeInTheDocument();
  });

  it("renders fallback alert on error or empty roster responses", async () => {
    let mode: "error" | "empty" = "error";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      if (mode === "error") return jsonResp({}, 500);
      return new Response(null, { status: 204 });
    });

    const first = renderRemote(<SmithsPage />, { user: STEWARD_USER });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load smiths roster",
    );
    first.unmount();

    mode = "empty";
    renderRemote(<SmithsPage />, { user: STEWARD_USER });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load smiths roster",
    );
  });

  it("sends exact query params for all filters, refetches on Refresh, and opens/closes detail modal", async () => {
    const user = userEvent.setup();
    const queries: URLSearchParams[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");
      if (url.pathname === "/v1/smiths" && req.method === "GET") {
        queries.push(url.searchParams);
        return jsonResp({ items: [SAMPLE_SMITH, TELCHAR_SMITH], total: 2 });
      }
      return new Response("not found", { status: 404 });
    });

    const { queryClient } = renderRemote(<SmithsPage />, { user: STEWARD_USER });
    expect(await screen.findByText("Celebrimbor")).toBeInTheDocument();
    expect(screen.getByText("Telchar")).toBeInTheDocument();

    // Initial default query: active=true, no rank/availability/specialty
    expect(queries[0]?.get("active")).toBe("true");
    expect(queries[0]?.get("rank")).toBeNull();
    expect(queries[0]?.get("availability")).toBeNull();
    expect(queries[0]?.get("specialty")).toBeNull();
    expect(queries[0]?.get("limit")).toBe("100");
    expect(queries[0]?.get("offset")).toBe("0");

    await user.selectOptions(screen.getByLabelText(/Filter by status/i), "inactive");
    await waitFor(() => expect(queries.at(-1)?.get("active")).toBe("false"));

    await user.selectOptions(screen.getByLabelText(/Filter by status/i), "all");
    await waitFor(() => expect(queries.at(-1)?.has("active")).toBe(false));

    await user.selectOptions(screen.getByLabelText(/Filter by rank/i), "journeyman");
    await waitFor(() => expect(queries.at(-1)?.get("rank")).toBe("journeyman"));

    await user.selectOptions(
      screen.getByLabelText(/Filter by availability/i),
      "available",
    );
    await waitFor(() => expect(queries.at(-1)?.get("availability")).toBe("available"));

    await user.click(screen.getByRole("button", { name: /^Mithril Work$/i }));
    await waitFor(() => expect(queries.at(-1)?.get("specialty")).toBe("mithril_work"));

    expect(
      queryClient.getQueryData([
        "smiths",
        {
          activeFilter: "all",
          rankFilter: "journeyman",
          availabilityFilter: "available",
          specialtyFilter: "mithril_work",
        },
      ]),
    ).toBeDefined();

    await user.click(screen.getByRole("button", { name: /^All$/i }));
    await waitFor(() => expect(queries.at(-1)?.get("specialty")).toBeNull());

    const beforeRefresh = queries.length;
    await user.click(screen.getByRole("button", { name: /Refresh/i }));
    await waitFor(() => expect(queries.length).toBeGreaterThan(beforeRefresh));

    await user.click(screen.getByRole("button", { name: /Celebrimbor/i }));
    expect(
      await screen.findByRole("dialog", { name: /Smith details for Celebrimbor/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Close modal/i }));
    expect(
      screen.queryByRole("dialog", { name: /Smith details for Celebrimbor/i }),
    ).not.toBeInTheDocument();
  });

  it("filters smiths client-side (trimmed, case-insensitive) by name, email, and bio", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResp({ items: [SAMPLE_SMITH, TELCHAR_SMITH], total: 2 }),
    );

    renderRemote(<SmithsPage />, { user: STEWARD_USER });
    expect(await screen.findByText("Celebrimbor")).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search smith name/i);

    // Match by display_name with padding & uppercase
    await user.type(searchInput, "  CELEBRIMBOR  ");
    expect(screen.getByText("Celebrimbor")).toBeInTheDocument();
    expect(screen.queryByText("Telchar")).not.toBeInTheDocument();

    // Match by email only
    await user.clear(searchInput);
    await user.type(searchInput, "NOGROD.DWARF");
    expect(screen.getByText("Telchar")).toBeInTheDocument();
    expect(screen.queryByText("Celebrimbor")).not.toBeInTheDocument();

    // Match by bio only
    await user.clear(searchInput);
    await user.type(searchInput, "EREGION");
    expect(screen.getByText("Celebrimbor")).toBeInTheDocument();
    expect(screen.queryByText("Telchar")).not.toBeInTheDocument();

    // Empty state
    await user.clear(searchInput);
    await user.type(searchInput, "no-such-smith");
    expect(
      screen.getByText(/No smiths match the current filters/i),
    ).toBeInTheDocument();
  });
});
