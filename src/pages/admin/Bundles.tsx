import { useMemo, useState } from "react";
import {
  addBundle,
  deleteBundle,
  getAllPlansForAdmin,
  parseSizeGB,
  resetToDefaults,
  setBundleActive,
  updateBundle,
  type BundleInput,
  type StoredBundle,
} from "../../lib/bundles";
import {
  NETWORKS,
  type NetworkCode,
  type NetworkFilter,
} from "../../lib/networks";
import {
  calculateFee,
  calculateMargin,
  calculateProfit,
  calculateTotal,
  formatGHS,
  formatSignedGHS,
} from "../../lib/pricing";

export function Bundles() {
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);

  const allBundles = useMemo(() => getAllPlansForAdmin(), [version]);

  const [filter, setFilter] = useState<NetworkFilter>("ALL");
  const [editing, setEditing] = useState<StoredBundle | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const filtered = useMemo(() => {
    return filter === "ALL"
      ? allBundles
      : allBundles.filter((b) => b.network === filter);
  }, [allBundles, filter]);

  const grouped = useMemo(
    () =>
      NETWORKS.map((n) => ({
        network: n,
        bundles: filtered.filter((b) => b.network === n.code),
      })),
    [filtered],
  );

  const stats = useMemo(() => {
    const total = allBundles.length;
    const active = allBundles.filter((b) => b.active).length;
    const custom = allBundles.filter((b) => !b.isDefault).length;
    return { total, active, custom };
  }, [allBundles]);

  /* ----- Handlers ----- */

  const handleAdd = (input: BundleInput) => {
    addBundle(input);
    setAdding(false);
    bump();
  };

  const handleSaveEdit = (input: BundleInput) => {
    if (!editing) return;
    updateBundle(editing.id, input);
    setEditing(null);
    bump();
  };

  const handleDelete = (id: string) => {
    deleteBundle(id);
    setEditing(null);
    bump();
  };

  const handleToggle = (id: string, active: boolean) => {
    setBundleActive(id, active);
    bump();
  };

  const handleReset = () => {
    resetToDefaults();
    setConfirmingReset(false);
    bump();
  };

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
            <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
            Bundles
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">
            Manage bundles
          </h1>
          <p className="mt-2 text-sm text-fg-muted">
            <span className="font-semibold text-fg">{stats.total}</span> total ·{" "}
            <span className="font-semibold text-fg">{stats.active}</span> active
            {stats.custom > 0 && (
              <>
                {" "}
                · <span className="font-semibold text-fg">{stats.custom}</span>{" "}
                custom
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {confirmingReset ? (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition"
              >
                Yes, reset all
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="text-xs font-semibold text-fg-muted hover:text-fg transition inline-flex items-center gap-1.5"
            >
              <RevertIcon />
              Reset to defaults
            </button>
          )}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition shadow-[0_8px_24px_-8px_rgba(30,215,96,0.4)]"
          >
            <PlusIcon />
            Add bundle
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="mt-7 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5 -mx-1 px-1">
        <FilterChip
          label="All bundles"
          active={filter === "ALL"}
          onClick={() => setFilter("ALL")}
          activeClass="bg-fg text-page"
        />
        {NETWORKS.map((n) => (
          <FilterChip
            key={n.code}
            label={n.name}
            active={filter === n.code}
            onClick={() => setFilter(n.code)}
            activeClass={`${n.activeBg} ${n.activeText}`}
          />
        ))}
      </div>

      {/* Sections per network */}
      <div className="mt-7 space-y-6">
        {grouped.map(({ network, bundles }) => {
          if (bundles.length === 0 && filter === "ALL") return null;
          if (bundles.length === 0 && filter === network.code) {
            return (
              <EmptyNetworkSection
                key={network.code}
                network={network}
                onAdd={() => setAdding(true)}
              />
            );
          }
          if (bundles.length === 0) return null;
          return (
            <BundleSection
              key={network.code}
              networkName={network.name}
              networkBadge={`${network.badgeBg} ${network.badgeText}`}
              bundles={bundles}
              onEdit={setEditing}
              onToggle={handleToggle}
            />
          );
        })}

        {allBundles.length === 0 && (
          <div className="card-shadow rounded-2xl bg-card ring-1 ring-line p-12 text-center">
            <div className="grid place-items-center h-12 w-12 rounded-full bg-surface text-fg-subtle mx-auto">
              <BundlesIcon />
            </div>
            <p className="mt-4 text-fg">No bundles yet.</p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition"
            >
              <PlusIcon />
              Add your first bundle
            </button>
          </div>
        )}
      </div>

      {/* Add modal */}
      {adding && (
        <BundleModal
          mode="add"
          initialNetwork={filter !== "ALL" ? filter : undefined}
          onSave={handleAdd}
          onClose={() => setAdding(false)}
        />
      )}

      {/* Edit modal */}
      {editing && (
        <BundleModal
          mode="edit"
          bundle={editing}
          onSave={handleSaveEdit}
          onDelete={() => handleDelete(editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sections + rows                                                            */
/* -------------------------------------------------------------------------- */

function BundleSection({
  networkName,
  networkBadge,
  bundles,
  onEdit,
  onToggle,
}: {
  networkName: string;
  networkBadge: string;
  bundles: StoredBundle[];
  onEdit: (b: StoredBundle) => void;
  onToggle: (id: string, active: boolean) => void;
}) {
  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
      <header className="px-5 py-4 border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex text-[11px] font-bold tracking-[0.14em] uppercase px-2.5 py-1 rounded-md ${networkBadge}`}
          >
            {networkName}
          </span>
          <span className="text-sm text-fg-muted">
            {bundles.length} bundle{bundles.length === 1 ? "" : "s"}
          </span>
        </div>
      </header>

      {/* Desktop table */}
      <table className="hidden lg:table w-full">
        <thead>
          <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-fg-subtle border-b border-line">
            <th className="px-5 py-3">Size</th>
            <th className="px-5 py-3 text-right">Supplier</th>
            <th className="px-5 py-3 text-right">Selling</th>
            <th className="px-5 py-3 text-right">Profit</th>
            <th className="px-5 py-3 text-center">Active</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody>
          {bundles.map((b) => (
            <BundleRow
              key={b.id}
              bundle={b}
              onEdit={() => onEdit(b)}
              onToggle={(active) => onToggle(b.id, active)}
            />
          ))}
        </tbody>
      </table>

      {/* Mobile list */}
      <ul className="lg:hidden divide-y divide-line">
        {bundles.map((b) => (
          <BundleMobileRow
            key={b.id}
            bundle={b}
            onEdit={() => onEdit(b)}
            onToggle={(active) => onToggle(b.id, active)}
          />
        ))}
      </ul>
    </section>
  );
}

function EmptyNetworkSection({
  network,
  onAdd,
}: {
  network: { code: NetworkCode; name: string; badgeBg: string; badgeText: string };
  onAdd: () => void;
}) {
  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
      <header className="px-5 py-4 border-b border-line">
        <span
          className={`inline-flex text-[11px] font-bold tracking-[0.14em] uppercase px-2.5 py-1 rounded-md ${network.badgeBg} ${network.badgeText}`}
        >
          {network.name}
        </span>
      </header>
      <div className="p-8 text-center">
        <p className="text-sm text-fg-muted">
          No bundles for {network.name} yet.
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition"
        >
          <PlusIcon />
          Add {network.name} bundle
        </button>
      </div>
    </section>
  );
}

function BundleRow({
  bundle,
  onEdit,
  onToggle,
}: {
  bundle: StoredBundle;
  onEdit: () => void;
  onToggle: (active: boolean) => void;
}) {
  const profit = calculateProfit(bundle.supplierPrice, bundle.price);
  const margin = calculateMargin(bundle.supplierPrice, bundle.price);
  const profitColor =
    profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";

  return (
    <tr
      onClick={onEdit}
      className="border-b border-line last:border-b-0 hover:bg-surface transition cursor-pointer"
    >
      <td className="px-5 py-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-bold text-fg tabular-nums">{bundle.size}</div>
          {!bundle.isDefault && (
            <span className="inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded-md bg-brand-blue/12 text-brand-blue dark:text-brand-blue-300 ring-1 ring-brand-blue/30">
              Custom
            </span>
          )}
          {!bundle.active && (
            <span className="inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded-md bg-fg-subtle/15 text-fg-muted ring-1 ring-line">
              Hidden
            </span>
          )}
        </div>
        <div className="text-xs text-fg-subtle mt-0.5">{bundle.validity}</div>
      </td>
      <td className="px-5 py-4 text-right tabular-nums text-fg-muted">
        {formatGHS(bundle.supplierPrice)}
      </td>
      <td className="px-5 py-4 text-right tabular-nums">
        <span className="font-semibold text-fg">{formatGHS(bundle.price)}</span>
      </td>
      <td className="px-5 py-4 text-right tabular-nums">
        <div className={`font-bold ${profitColor}`}>
          {formatSignedGHS(profit)}
        </div>
        <div className="text-[10px] text-fg-subtle mt-0.5">{margin}%</div>
      </td>
      <td
        className="px-5 py-4 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Toggle
          active={bundle.active}
          onClick={() => onToggle(!bundle.active)}
        />
      </td>
      <td className="px-5 py-4 text-right">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong transition"
        >
          <PencilIcon />
          Edit
        </button>
      </td>
    </tr>
  );
}

function BundleMobileRow({
  bundle,
  onEdit,
  onToggle,
}: {
  bundle: StoredBundle;
  onEdit: () => void;
  onToggle: (active: boolean) => void;
}) {
  const profit = calculateProfit(bundle.supplierPrice, bundle.price);
  const margin = calculateMargin(bundle.supplierPrice, bundle.price);
  const profitColor =
    profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";

  return (
    <li className="px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={onEdit}
          className="text-left flex-1 min-w-0"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-fg tabular-nums text-lg">
              {bundle.size}
            </span>
            {!bundle.isDefault && (
              <span className="inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded-md bg-brand-blue/12 text-brand-blue dark:text-brand-blue-300 ring-1 ring-brand-blue/30">
                Custom
              </span>
            )}
            {!bundle.active && (
              <span className="inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded-md bg-fg-subtle/15 text-fg-muted ring-1 ring-line">
                Hidden
              </span>
            )}
          </div>
          <div className="text-xs text-fg-subtle mt-0.5">{bundle.validity}</div>

          <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-fg-subtle uppercase tracking-wider text-[10px]">
                Supplier
              </dt>
              <dd className="text-fg-muted tabular-nums">
                {formatGHS(bundle.supplierPrice)}
              </dd>
            </div>
            <div>
              <dt className="text-fg-subtle uppercase tracking-wider text-[10px]">
                Selling
              </dt>
              <dd className="text-fg font-semibold tabular-nums">
                {formatGHS(bundle.price)}
              </dd>
            </div>
            <div>
              <dt className="text-fg-subtle uppercase tracking-wider text-[10px]">
                Profit
              </dt>
              <dd className={`font-bold tabular-nums ${profitColor}`}>
                {formatSignedGHS(profit)}{" "}
                <span className="text-fg-subtle text-[10px] font-normal">
                  ({margin}%)
                </span>
              </dd>
            </div>
          </dl>
        </button>
        <Toggle active={bundle.active} onClick={() => onToggle(!bundle.active)} />
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
      >
        <PencilIcon />
        Edit bundle
      </button>
    </li>
  );
}

function Toggle({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? "Disable bundle" : "Enable bundle"}
      className={`relative inline-flex h-6 w-11 rounded-full transition shrink-0 ${
        active ? "bg-brand-green" : "bg-surface ring-1 ring-line"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          active ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function FilterChip({
  label,
  active,
  onClick,
  activeClass,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  activeClass: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
        active
          ? `${activeClass} ring-1 ring-line-strong shadow-[0_4px_16px_-4px_rgba(0,0,0,0.25)]`
          : "bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong"
      }`}
    >
      {label}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Add / Edit modal                                                           */
/* -------------------------------------------------------------------------- */

function BundleModal({
  mode,
  bundle,
  initialNetwork,
  onSave,
  onDelete,
  onClose,
}: {
  mode: "add" | "edit";
  bundle?: StoredBundle;
  initialNetwork?: NetworkCode;
  onSave: (input: BundleInput) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [network, setNetwork] = useState<NetworkCode>(
    bundle?.network ?? initialNetwork ?? "MTN",
  );
  const [size, setSize] = useState(bundle?.size ?? "");
  const [validity, setValidity] = useState(bundle?.validity ?? "90 days");
  const [supplierStr, setSupplierStr] = useState(
    bundle?.supplierPrice?.toString() ?? "",
  );
  const [priceStr, setPriceStr] = useState(bundle?.price.toString() ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const parsedSupplier = parseFloat(supplierStr);
  const parsedPrice = parseFloat(priceStr);
  const sizeGB = parseSizeGB(size);
  const errors = {
    size: !size.trim()
      ? "Size is required (e.g. 10 GB)"
      : sizeGB <= 0
        ? "Couldn't read a number from the size (e.g. 10 GB)"
        : null,
    validity: !validity.trim() ? "Validity is required" : null,
    supplier:
      supplierStr === ""
        ? "Supplier price is required"
        : isNaN(parsedSupplier) || parsedSupplier < 0
          ? "Supplier price must be 0 or more"
          : null,
    price: !priceStr
      ? "Selling price is required"
      : isNaN(parsedPrice) || parsedPrice <= 0
        ? "Selling price must be greater than 0"
        : null,
  };
  const canSubmit =
    !errors.size && !errors.validity && !errors.supplier && !errors.price;

  const total = canSubmit ? calculateTotal(parsedPrice) : 0;
  const fee = canSubmit ? calculateFee(parsedPrice) : 0;
  const profit = canSubmit ? calculateProfit(parsedSupplier, parsedPrice) : 0;
  const margin = canSubmit ? calculateMargin(parsedSupplier, parsedPrice) : 0;
  const profitColor =
    profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSave({
      network,
      size: size.trim(),
      validity: validity.trim(),
      supplierPrice: parsedSupplier,
      price: parsedPrice,
    });
  };

  const handleDelete = () => {
    if (onDelete) onDelete();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-md rounded-2xl bg-card ring-1 ring-line shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-6 py-5 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-fg">
              {mode === "add" ? "Add bundle" : "Edit bundle"}
            </h2>
            {bundle && !bundle.isDefault && (
              <p className="text-xs text-fg-subtle mt-0.5">Custom bundle</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid place-items-center h-8 w-8 rounded-full text-fg-muted hover:bg-surface hover:text-fg transition"
          >
            <CloseIcon />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Network selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">
              Network
            </label>
            <div className="grid grid-cols-3 gap-2">
              {NETWORKS.map((n) => {
                const active = n.code === network;
                return (
                  <button
                    key={n.code}
                    type="button"
                    onClick={() => setNetwork(n.code)}
                    className={`py-2.5 rounded-xl text-sm font-semibold transition ${
                      active
                        ? `${n.activeBg} ${n.activeText} ring-1 ring-line-strong shadow-sm`
                        : "bg-surface ring-1 ring-line text-fg-muted hover:bg-surface-hover hover:text-fg"
                    }`}
                  >
                    {n.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size */}
          <Field
            label="Bundle size"
            hint="e.g. 1 GB · 10 GB · 1.5 GB"
            error={size ? errors.size : null}
          >
            <input
              type="text"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder="10 GB"
              className="w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 focus:bg-surface-hover px-4 py-2.5 text-base text-fg placeholder:text-fg-subtle focus:outline-none transition"
            />
          </Field>

          {/* Validity */}
          <Field
            label="Validity"
            hint="e.g. 90 days · 30 days · Non-expiry"
            error={validity ? errors.validity : null}
          >
            <input
              type="text"
              value={validity}
              onChange={(e) => setValidity(e.target.value)}
              placeholder="90 days"
              className="w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 focus:bg-surface-hover px-4 py-2.5 text-base text-fg placeholder:text-fg-subtle focus:outline-none transition"
            />
          </Field>

          {/* Supplier price */}
          <Field
            label="Supplier price (your cost)"
            hint="What you pay your wholesaler. Never shown to customers."
            error={supplierStr ? errors.supplier : null}
          >
            <PriceInput
              value={supplierStr}
              onChange={setSupplierStr}
              placeholder="38.00"
            />
          </Field>

          {/* Selling price */}
          <Field
            label="Selling price (before 3% fee)"
            hint="What the customer is charged before the transaction fee."
            error={priceStr ? errors.price : null}
          >
            <PriceInput
              value={priceStr}
              onChange={setPriceStr}
              placeholder="48.00"
            />
          </Field>

          {/* Live preview */}
          <div className="rounded-xl bg-summary ring-1 ring-line p-4 space-y-2 text-sm">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
              Customer side
            </div>
            <Row label="Selling price" value={canSubmit ? formatGHS(parsedPrice) : "—"} />
            <Row label="Service fee (3%)" value={canSubmit ? formatGHS(fee) : "—"} subtle />
            <div className="border-t border-line my-1" />
            <Row label="Customer pays" value={canSubmit ? formatGHS(total) : "—"} bold />

            <div className="pt-3 mt-2 border-t border-line">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                Your side
              </div>
              <Row
                label="Supplier cost"
                value={canSubmit ? formatGHS(parsedSupplier) : "—"}
                subtle
              />
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-fg font-semibold">Profit per bundle</span>
                <span className={`tabular-nums font-bold ${profitColor}`}>
                  {canSubmit ? formatSignedGHS(profit) : "—"}{" "}
                  {canSubmit && (
                    <span className="text-fg-subtle text-xs font-normal">
                      ({margin}%)
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Profit warning */}
          {canSubmit && parsedSupplier > parsedPrice && (
            <div className="rounded-lg bg-amber-500/10 ring-1 ring-amber-500/30 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-200">
              Heads up: selling below cost. You'll lose{" "}
              <span className="font-semibold">
                {formatGHS(parsedSupplier - parsedPrice)}
              </span>{" "}
              per bundle sold.
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex-1 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition shadow-[0_8px_24px_-8px_rgba(30,215,96,0.4)] disabled:shadow-none"
            >
              {mode === "add" ? "Add bundle" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
            >
              Cancel
            </button>
          </div>

          {/* Delete (edit mode only) */}
          {mode === "edit" && onDelete && (
            <div className="pt-4 border-t border-line">
              {!confirmingDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-red-600 dark:text-red-300 bg-red-500/10 ring-1 ring-red-500/30 hover:bg-red-500/15 hover:ring-red-500/50 transition"
                >
                  <TrashIcon />
                  Delete this bundle
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-fg">
                    Delete{" "}
                    <span className="font-mono text-fg-muted">
                      {bundle?.size}
                    </span>
                    ? Existing orders are unaffected.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition"
                    >
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

function PriceInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex items-center rounded-xl bg-surface ring-1 ring-line focus-within:ring-brand-blue/60 focus-within:bg-surface-hover transition">
      <span className="pl-4 pr-2 text-fg-subtle text-sm font-medium select-none">
        GHS
      </span>
      <input
        type="number"
        step="0.01"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent pr-4 py-2.5 text-base text-fg placeholder:text-fg-subtle focus:outline-none tabular-nums"
      />
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

function Row({
  label,
  value,
  subtle = false,
  bold = false,
}: {
  label: string;
  value: string;
  subtle?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={
          subtle
            ? "text-fg-subtle"
            : bold
              ? "text-fg font-semibold"
              : "text-fg-muted"
        }
      >
        {label}
      </span>
      <span
        className={`tabular-nums ${
          bold ? "text-fg font-bold" : subtle ? "text-fg-subtle" : "text-fg"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

function PlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2v10M2 7h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M9.5 2.5L11.5 4.5L4 12H2v-2L9.5 2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2.5 3.5h9M5.5 3.5V2.5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1M4 3.5l.5 8a1 1 0 0 0 1 .9h3a1 1 0 0 0 1-.9l.5-8M6 6v4M8 6v4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 3l8 8M11 3l-8 8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function RevertIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2 7a5 5 0 1 0 1.5-3.5L2 5M2 2v3h3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BundlesIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <rect x="2.5" y="2.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="10.5" y="2.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2.5" y="10.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="10.5" y="10.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
