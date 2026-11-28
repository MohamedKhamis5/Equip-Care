/**
 * Calculates Repair-or-Replace recommendation and 3-year cost projections (REQ-20, REQ-21, P13).
 */
export function analyzeDeviceRecommendation(device, historyRecords = []) {
  const repairCount = historyRecords.length;
  const totalRepairCost = historyRecords.reduce((sum, r) => sum + Number(r.repair_cost || 0), 0);
  const totalDowntimeHours = historyRecords.reduce((sum, r) => sum + Number(r.duration_hours || 0), 0);
  const purchasePrice = Number(device.purchase_price || 0);

  // Calculate age in years from purchase_date (fallback to 1.5 years if missing)
  let ageYears = 1.5;
  let ageMonths = 18;
  if (device.purchase_date) {
    const parsed = new Date(device.purchase_date);
    if (!Number.isNaN(parsed.getTime())) {
      const diffDays = Math.max(30, (Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
      ageYears = Number((diffDays / 365.25).toFixed(1));
      ageMonths = Math.max(1, Math.round(diffDays / 30.44));
    }
  }

  const costRatioPct = purchasePrice > 0 ? Math.round((totalRepairCost / purchasePrice) * 100) : 0;

  // Check if warranty is still active
  let warrantyActive = false;
  let warrantyDaysRemaining = 0;
  let warrantyElapsedPct = 0;
  if (device.warranty_ends) {
    const end = new Date(device.warranty_ends);
    const start = device.purchase_date ? new Date(device.purchase_date) : new Date(end.getTime() - 3 * 365 * 86400000);
    if (!Number.isNaN(end.getTime())) {
      const now = Date.now();
      warrantyDaysRemaining = Math.max(0, Math.ceil((end.getTime() - now) / 86400000));
      warrantyActive = warrantyDaysRemaining > 0;
      const totalSpan = Math.max(1, end.getTime() - start.getTime());
      warrantyElapsedPct = Math.min(100, Math.max(0, Math.round(((now - start.getTime()) / totalSpan) * 100)));
    }
  }

  // Insufficient data rule (matches US8 sequence diagram & P13)
  if (repairCount < 2 || purchasePrice <= 0) {
    return {
      decision: 'Not enough data',
      summary: 'More repair history or purchase price data is needed for a reliable estimate.',
      ageYears,
      ageMonths,
      repairCount,
      totalRepairCost,
      totalDowntimeHours,
      costRatioPct,
      repairEstimateNow: 0,
      threeYearRepairCost: 0,
      threeYearReplaceCost: purchasePrice > 0 ? Math.round(purchasePrice * 1.1) : 0,
      warrantyActive,
      warrantyDaysRemaining,
      warrantyElapsedPct,
      reasons: [
        repairCount < 2
          ? `Only ${repairCount} recorded repair${repairCount === 1 ? '' : 's'} available so far.`
          : 'Purchase price is missing from device record.',
        'At least 2 completed repairs are required to compute failure trends.',
      ],
    };
  }

  const avgRepairCost = totalRepairCost / repairCount;
  const repairEstimateNow = Math.round(Math.max(avgRepairCost * 1.35, 350));
  const annualRepairRate = repairCount / Math.max(ageYears, 0.5);
  const projectedThreeYearRepairs = Math.round(repairEstimateNow + annualRepairRate * 1.5 * avgRepairCost);
  const threeYearReplaceCost = Math.round(purchasePrice * 1.138); // New device + 3y service allowance

  // Decision rules: Replace if repair cost >= 50% of purchase price, OR high repair frequency + poor condition, OR 3y repair > 75% of replace
  const shouldReplace =
    costRatioPct >= 50 ||
    (repairCount >= 5 && costRatioPct >= 35) ||
    projectedThreeYearRepairs >= threeYearReplaceCost * 0.85 ||
    (device.condition === 'Poor' && costRatioPct >= 30);

  const decision = shouldReplace ? 'Replace' : 'Repair';
  const summary = shouldReplace
    ? 'Replacing it will save money over the next 3 years.'
    : 'Repairing it will cost less.';

  const reasons = shouldReplace
    ? [
        `Repair costs have reached ${costRatioPct}% of the original purchase price (exceeding the 50% limit).`,
        `${repairCount} repairs recorded in ${ageMonths} months indicates accelerating wear.`,
        `Projected 3-year repair & downtime costs outweigh replacing with a new unit.`,
      ]
    : [
        `Repair costs are only ${costRatioPct}% of the purchase price.`,
        `Only ${repairCount} repairs in ${ageMonths} months.`,
        warrantyActive
          ? 'The repair is much cheaper than a new one, and the warranty is still active.'
          : 'Projected 3-year repair costs stay well below replacement cost.',
      ];

  return {
    decision,
    summary,
    ageYears,
    ageMonths,
    repairCount,
    totalRepairCost,
    totalDowntimeHours,
    costRatioPct,
    repairEstimateNow,
    threeYearRepairCost: projectedThreeYearRepairs,
    threeYearReplaceCost,
    warrantyActive,
    warrantyDaysRemaining,
    warrantyElapsedPct,
    reasons,
  };
}
