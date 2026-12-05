const RATES = {
  BW: 2,
  Color: 10,
  DOUBLE_SIDED_DISCOUNT: 0.2,
  SPIRAL_BINDING: 30,
};

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate exact ₹ INR pricing for a print order and/or lab manuals.
 * - BW: ₹2/page
 * - Color: ₹10/page
 * - Double-Sided: 20% off per-page rate
 * - Spiral Binding: +₹30 flat (per copy)
 * - Multiplied by copies (only when pageCount > 0)
 * - Lab Manuals: sum of (manual.price * manual.quantity)
 */
function calculatePrice({
  pageCount = 0,
  printType = 'BW',
  sided = 'Single',
  spiralBinding = false,
  copies = 1,
  labManuals = [],
}) {
  const safePages = Math.max(0, Math.floor(Number(pageCount) || 0));
  const safeCopies = Math.max(1, Math.floor(Number(copies) || 1));

  if (printType !== 'BW' && printType !== 'Color') {
    throw new Error('Invalid printType. Must be "BW" or "Color".');
  }
  if (sided !== 'Single' && sided !== 'Double') {
    throw new Error('Invalid sided option. Must be "Single" or "Double".');
  }

  const baseRatePerPage = RATES[printType];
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

module.exports = {
  RATES,
  calculatePrice,
};
