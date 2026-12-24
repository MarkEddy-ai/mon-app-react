/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as consolidation from "../consolidation.js";
import type * as creances from "../creances.js";
import type * as exploitation from "../exploitation.js";
import type * as facturation from "../facturation.js";
import type * as juridique from "../juridique.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_rbac from "../lib/rbac.js";
import type * as migrations_seedFromAppPorts from "../migrations/seedFromAppPorts.js";
import type * as migrations_seedPiloteTipaza from "../migrations/seedPiloteTipaza.js";
import type * as referentiel from "../referentiel.js";
import type * as reglements from "../reglements.js";
import type * as usagers from "../usagers.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  consolidation: typeof consolidation;
  creances: typeof creances;
  exploitation: typeof exploitation;
  facturation: typeof facturation;
  juridique: typeof juridique;
  "lib/audit": typeof lib_audit;
  "lib/rbac": typeof lib_rbac;
  "migrations/seedFromAppPorts": typeof migrations_seedFromAppPorts;
  "migrations/seedPiloteTipaza": typeof migrations_seedPiloteTipaza;
  referentiel: typeof referentiel;
  reglements: typeof reglements;
  usagers: typeof usagers;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
