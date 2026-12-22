// DaviGoo tariff, shared by the website, the app and the API (worker/src/app.ts).
// Change the numbers here once and every price on the site and in the app follows.
// These are EXAMPLE values until the owner decides the real rates.

export const TARIFF = {
  /** Pick-up charge, in euros. */
  pickup: 4,
  /** Price per kilometre, in euros. */
  perKm: 1.9,
  /** Minimum price of a ride, in euros. */
  minimum: 8,
  /** Night surcharge (0.2 = +20 %) between nightStart and nightEnd (hours, Paris time). */
  nightSurcharge: 0.2,
  nightStart: 21,
  nightEnd: 6,
  /** Price multiplier per vehicle type. */
  factors: { standard: 1, confort: 1.3, van: 1.55 } as Record<string, number>,
} as const;

export const isNightHour = (hour: number) => hour >= TARIFF.nightStart || hour < TARIFF.nightEnd;

/** Ride price for a road distance, rounded to the nearest 0.50 €. */
export function tariffPrice(km: number, factor: number, night: boolean): number {
  const raw = (TARIFF.pickup + km * TARIFF.perKm) * factor * (night ? 1 + TARIFF.nightSurcharge : 1);
  return Math.max(TARIFF.minimum, Math.round(raw * 2) / 2);
}
