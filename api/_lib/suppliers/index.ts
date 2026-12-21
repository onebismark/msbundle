import { datahub } from "./datahub.js";
import { moolre } from "./moolre.js";
import type { Supplier } from "./types.js";

export const SUPPLIERS: Record<Supplier["name"], Supplier> = { datahub, moolre };

export function supplierByName(name: string | null | undefined): Supplier | null {
  return name && name in SUPPLIERS ? SUPPLIERS[name as Supplier["name"]] : null;
}

export type { Supplier, SupplierResult, FulfilInput, BundleCodes } from "./types.js";
