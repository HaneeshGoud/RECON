const toBasisPoints = (taxRate) => Math.round(Number(taxRate || 0) * 100);

export function isNonNegativeInteger(value) {
  return Number.isInteger(Number(value)) && Number(value) >= 0;
}

export function computeLineTotals(line) {
  const quantity = Number(line.quantity);
  const unitPriceMinor = Number(line.unitPriceMinor);
  const subtotalMinor = quantity * unitPriceMinor;
  const taxMinor = Math.round((subtotalMinor * toBasisPoints(line.taxRate)) / 10000);
  return {
    subtotalMinor,
    taxMinor,
    totalMinor: subtotalMinor + taxMinor,
  };
}

export function computeDocumentTotals(items) {
  return items.reduce(
    (totals, item) => {
      const line = computeLineTotals(item);
      totals.subtotalMinor += line.subtotalMinor;
      totals.taxMinor += line.taxMinor;
      totals.totalMinor += line.totalMinor;
      return totals;
    },
    { subtotalMinor: 0, taxMinor: 0, totalMinor: 0 },
  );
}

export function formatINR(minor) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(minor / 100);
}
