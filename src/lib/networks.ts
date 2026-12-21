export type NetworkCode = "MTN" | "TELECEL" | "AT";
export type NetworkFilter = "ALL" | NetworkCode;

export type Network = {
  code: NetworkCode;
  name: string;
  /** Tailwind classes applied when this network is the active filter chip */
  activeBg: string;
  activeText: string;
  /** Brand color used for the small badge on each bundle card */
  badgeBg: string;
  badgeText: string;
};

export const NETWORKS: Network[] = [
  {
    code: "MTN",
    name: "MTN",
    activeBg: "bg-[#FFCC00]",
    activeText: "text-ink-950",
    badgeBg: "bg-[#FFCC00]",
    badgeText: "text-ink-950",
  },
  {
    code: "TELECEL",
    name: "Telecel",
    activeBg: "bg-[#E60000]",
    activeText: "text-white",
    badgeBg: "bg-[#E60000]",
    badgeText: "text-white",
  },
  {
    code: "AT",
    name: "AirtelTigo",
    activeBg: "bg-[#003E8F]",
    activeText: "text-white",
    badgeBg: "bg-[#003E8F]",
    badgeText: "text-white",
  },
];

export type Plan = {
  id: string;
  network: NetworkCode;
  size: string;     // display, e.g. "1 GB"
  sizeGB: number;   // numeric for sorting
  validity: string; // e.g. "90 days" / "Non-expiry"
  /** Wholesale cost paid to the supplier in GHS — admin-only, never shown to customers */
  supplierPrice: number;
  /** Selling price in GHS (what customer pays before the 3% transaction fee) */
  price: number;
};

const V_MTN = "90 days";
const V_NONE = "Non-expiry";

/**
 * Default bundles — seeded into the localStorage data layer (lib/bundles.ts).
 * Supplier prices are placeholder values (~20–25% margin); the admin should
 * replace them with their real wholesale costs.
 */
export const PLANS: Plan[] = [
  // MTN — 90-day validity
  { id: "mtn-1",   network: "MTN", size: "1 GB",  sizeGB: 1,   validity: V_MTN, supplierPrice: 4.5,  price: 6 },
  { id: "mtn-2",   network: "MTN", size: "2 GB",  sizeGB: 2,   validity: V_MTN, supplierPrice: 8.5,  price: 11 },
  { id: "mtn-5",   network: "MTN", size: "5 GB",  sizeGB: 5,   validity: V_MTN, supplierPrice: 19,   price: 25 },
  { id: "mtn-10",  network: "MTN", size: "10 GB", sizeGB: 10,  validity: V_MTN, supplierPrice: 37,   price: 48 },
  { id: "mtn-20",  network: "MTN", size: "20 GB", sizeGB: 20,  validity: V_MTN, supplierPrice: 70,   price: 90 },
  { id: "mtn-50",  network: "MTN", size: "50 GB", sizeGB: 50,  validity: V_MTN, supplierPrice: 165,  price: 210 },

  // Telecel — non-expiry
  { id: "tc-1",   network: "TELECEL", size: "1 GB",  sizeGB: 1,   validity: V_NONE, supplierPrice: 3.5,  price: 5 },
  { id: "tc-3",   network: "TELECEL", size: "3 GB",  sizeGB: 3,   validity: V_NONE, supplierPrice: 10,   price: 13 },
  { id: "tc-6",   network: "TELECEL", size: "6 GB",  sizeGB: 6,   validity: V_NONE, supplierPrice: 18,   price: 24 },
  { id: "tc-12",  network: "TELECEL", size: "12 GB", sizeGB: 12,  validity: V_NONE, supplierPrice: 34,   price: 45 },
  { id: "tc-25",  network: "TELECEL", size: "25 GB", sizeGB: 25,  validity: V_NONE, supplierPrice: 68,   price: 88 },
  { id: "tc-60",  network: "TELECEL", size: "60 GB", sizeGB: 60,  validity: V_NONE, supplierPrice: 160,  price: 205 },

  // AirtelTigo — non-expiry
  { id: "at-1.5", network: "AT", size: "1.5 GB", sizeGB: 1.5,  validity: V_NONE, supplierPrice: 4.5,  price: 6 },
  { id: "at-4",   network: "AT", size: "4 GB",   sizeGB: 4,    validity: V_NONE, supplierPrice: 10.5, price: 14 },
  { id: "at-8",   network: "AT", size: "8 GB",   sizeGB: 8,    validity: V_NONE, supplierPrice: 20,   price: 26 },
  { id: "at-15",  network: "AT", size: "15 GB",  sizeGB: 15,   validity: V_NONE, supplierPrice: 38,   price: 50 },
  { id: "at-30",  network: "AT", size: "30 GB",  sizeGB: 30,   validity: V_NONE, supplierPrice: 73,   price: 95 },
  { id: "at-70",  network: "AT", size: "70 GB",  sizeGB: 70,   validity: V_NONE, supplierPrice: 168,  price: 215 },
];

export function getNetwork(code: NetworkCode): Network {
  return NETWORKS.find((n) => n.code === code)!;
}
