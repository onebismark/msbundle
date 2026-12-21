export type SupplierState = "processing" | "completed" | "failed";

export type SupplierResult = {
  state: SupplierState;
  /** true when the supplier refused the order outright (nothing was sent) — safe to try another supplier */
  rejected?: boolean;
  ref?: string;
  rawStatus?: string;
  message?: string;
  /** Wallet balance after the call, when the supplier reports it */
  balance?: number;
};

/** The bundle columns the suppliers care about. */
export type BundleCodes = {
  size_gb: number;
  supplier_price: number | null;
  datahub_network: string | null;
  datahub_plan: string | null;
  datahub_cost: number | null;
  datahub_enabled: boolean | null;
  moolre_plan: string | null;
  moolre_cost: number | null;
  moolre_enabled: boolean | null;
};

export type FulfilInput = {
  orderId: string;
  /** Unique per attempt: the order id, or ORDER-R2, -R3… on retries */
  clientRef: string;
  phone: string;
  network: "MTN" | "TELECEL" | "AT";
  sizeGB: number;
  bundle: BundleCodes | null;
  supplierRef: string | null;
};

export interface Supplier {
  name: "datahub" | "moolre";
  label: string;
  /** API keys present in the environment */
  configured(): boolean;
  /** This supplier can deliver this bundle */
  supports(input: FulfilInput): boolean;
  /** What this supplier charges you for the bundle, if known */
  cost(input: FulfilInput): number | null;
  /** Send the bundle. Must be safe to call twice with the same clientRef. */
  send(input: FulfilInput): Promise<SupplierResult>;
  /** Latest state of an order already sent. */
  status(input: FulfilInput): Promise<SupplierResult>;
}
