/** Transaction fee applied on top of every bundle's selling price */
export const FEE_RATE = 0.03;
export const FEE_PERCENT_LABEL = "3%";

function round2(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/* -------------------------------------------------------------------------- */
/* Customer-facing pricing                                                    */
/* -------------------------------------------------------------------------- */

export function calculateFee(basePrice: number): number {
  return round2(basePrice * FEE_RATE);
}

export function calculateTotal(basePrice: number): number {
  return round2(basePrice + calculateFee(basePrice));
}

/* -------------------------------------------------------------------------- */
/* Admin-only earnings math                                                   */
/* -------------------------------------------------------------------------- */

/** Profit per bundle = selling price − supplier cost. Can be negative. */
export function calculateProfit(supplierPrice: number, sellingPrice: number): number {
  return round2(sellingPrice - supplierPrice);
}

/** Margin = profit / selling × 100. Returns 0 if selling is 0/negative. */
export function calculateMargin(supplierPrice: number, sellingPrice: number): number {
  if (sellingPrice <= 0) return 0;
  return Math.round(((sellingPrice - supplierPrice) / sellingPrice) * 100);
}

/* -------------------------------------------------------------------------- */
/* Formatting                                                                 */
/* -------------------------------------------------------------------------- */

export function formatGHS(amount: number): string {
  return `GHS ${amount.toFixed(2)}`;
}

/** Format a number with a leading + or − sign, for profit/loss displays. */
export function formatSignedGHS(amount: number): string {
  if (amount > 0) return `+ ${formatGHS(amount)}`;
  if (amount < 0) return `− ${formatGHS(Math.abs(amount))}`;
  return formatGHS(0);
}
