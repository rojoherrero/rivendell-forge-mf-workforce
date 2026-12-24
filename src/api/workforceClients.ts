import { createAuthenticatedClient } from "forge_shell/api";
import type {
  components as IdentityComponents,
  paths as IdentityPaths,
} from "./gen/identity";
import type {
  components as SmithsComponents,
  paths as SmithsPaths,
} from "./gen/smiths";

export type Role = IdentityComponents["schemas"]["Role"];
export type IdentityStatus = IdentityComponents["schemas"]["IdentityStatus"];
export type Identity = IdentityComponents["schemas"]["Identity"];
export type IdentityListResponse =
  IdentityComponents["schemas"]["IdentityListResponse"];

export type Smith = SmithsComponents["schemas"]["Smith"];
export type SmithListResponse =
  SmithsComponents["schemas"]["SmithListResponse"];
export type Rank = SmithsComponents["schemas"]["Rank"];
export type Availability = SmithsComponents["schemas"]["Availability"];
export type Specialty = SmithsComponents["schemas"]["Specialty"];

export const identityClient = createAuthenticatedClient<IdentityPaths>();
export const smithsClient = createAuthenticatedClient<SmithsPaths>();
