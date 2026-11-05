/** A user-controlled scenario, not measured product performance. */
export function annualReuse(litres, showers) {
  const water = Number(litres);
  const dailyShowers = Number(showers);
  if (!Number.isFinite(water) || !Number.isFinite(dailyShowers) || water < 0 || dailyShowers < 0) return 0;
  return Math.round(water * dailyShowers * 365);
}
