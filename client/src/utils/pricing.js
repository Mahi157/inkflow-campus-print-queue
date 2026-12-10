export const RATES = {
  BW: 2,
  Color: 10,
  DOUBLE_SIDED_DISCOUNT: 0.2,
  SPIRAL_BINDING: 30,
};

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Exact ₹ INR calculator mirroring server/src/utils/pricing.js
 */
export function calculatePrice({
  pageCount = 0,
  printType = 'BW',
  sided = 'Single',
  spiralBinding = false,
  copies = 1,
  labManuals = [],
}) {
  const safePages = Math.max(0, Math.floor(Number(pageCount) || 0));
  const safeCopies = Math.max(1, Math.floor(Number(copies) || 1));

  const baseRatePerPage = RATES[printType] ?? RATES.BW;
  const discountMultiplier =
    sided === 'Double' ? 1 - RATES.DOUBLE_SIDED_DISCOUNT : 1;
  const effectiveRatePerPage = roundCurrency(
    baseRatePerPage * discountMultiplier
  );
  const discountPerPage = roundCurrency(baseRatePerPage - effectiveRatePerPage);

  const hasPrint = safePages > 0;
  const printCostPerCopy = hasPrint
    ? roundCurrency(safePages * effectiveRatePerPage)
    : 0;
  const bindingCostPerCopy = hasPrint && spiralBinding ? RATES.SPIRAL_BINDING : 0;
  const costPerCopy = roundCurrency(printCostPerCopy + bindingCostPerCopy);
  const printSubtotal = hasPrint ? roundCurrency(costPerCopy * safeCopies) : 0;

  const manualsSubtotal = roundCurrency(
    (Array.isArray(labManuals) ? labManuals : []).reduce((sum, item) => {
      const price = Math.max(0, Number(item?.price) || 0);
      const quantity = Math.max(0, Math.floor(Number(item?.quantity) || 0));
      return sum + price * quantity;
    }, 0)
  );

  const totalPrice = roundCurrency(printSubtotal + manualsSubtotal);

  return {
    baseRatePerPage,
    effectiveRatePerPage,
    discountPerPage,
    printCostPerCopy,
    bindingCostPerCopy,
    costPerCopy,
    printSubtotal,
    manualsSubtotal,
    copies: safeCopies,
    pageCount: safePages,
    totalPrice,
  };
}
