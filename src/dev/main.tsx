import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SmithsPage } from "../pages/SmithsPage";
import { WorkbenchPage } from "../pages/WorkbenchPage";
import { IdentitiesPage } from "../pages/IdentitiesPage";

if (import.meta.env.MODE === "standalone") {
  void import("./standalone.css");
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="mx-auto max-w-6xl p-8">
          <nav className="mb-6 flex gap-3 border-b border-forge-border pb-3 text-sm">
            <NavLink to="/smiths" className="text-ember-300 hover:underline">
              Forge Roster
            </NavLink>
            <NavLink to="/me" className="text-ember-300 hover:underline">
              My Workbench
            </NavLink>
            <NavLink to="/admin/identities" className="text-ember-300 hover:underline">
              Steward Console
            </NavLink>
          </nav>
          <Routes>
            <Route path="/smiths" element={<SmithsPage />} />
            <Route path="/me" element={<WorkbenchPage />} />
            <Route path="/admin/identities" element={<IdentitiesPage />} />
            <Route path="*" element={<Navigate to="/smiths" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
