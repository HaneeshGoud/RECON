export function formatINR(minor = 0) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(minor / 100);
}

export function rupeesToMinor(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function minorToRupees(value = 0) {
  return (value / 100).toFixed(2);
}

export function calculateLineTotals(line) {
  const quantity = Number(line.quantity) || 0;
  const unitPriceMinor = Number(line.unitPriceMinor) || 0;
  const subtotalMinor = quantity * unitPriceMinor;
  const basisPoints = Math.round((Number(line.taxRate) || 0) * 100);
  const taxMinor = Math.round((subtotalMinor * basisPoints) / 10000);
  return { subtotalMinor, taxMinor, totalMinor: subtotalMinor + taxMinor };
}

export function calculateDocumentTotals(items = []) {
  return items.reduce(
    (totals, item) => {
      const line = calculateLineTotals(item);
      totals.subtotalMinor += line.subtotalMinor;
      totals.taxMinor += line.taxMinor;
      totals.totalMinor += line.totalMinor;
      return totals;
    },
    { subtotalMinor: 0, taxMinor: 0, totalMinor: 0 },
  );
}
