// Lever et coucher du soleil (algorithme NOAA simplifié, précision de l'ordre de la minute).

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/**
 * @returns {{rise: Date, set: Date} | {polar: 'jour'|'nuit'}}
 */
export function sunTimes(date, lat, lon) {
  const day0 = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  // Jours depuis J2000, à midi solaire approximatif du lieu.
  const n = Math.round((day0 - Date.UTC(2000, 0, 1, 12)) / 86400000 - lon / 360);
  const jStar = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(rad(M)) + 0.02 * Math.sin(rad(2 * M)) + 0.0003 * Math.sin(rad(3 * M));
  const lambda = (M + C + 180 + 102.9372) % 360;
  const jTransit = jStar + 0.0053 * Math.sin(rad(M)) - 0.0069 * Math.sin(rad(2 * lambda));
  const sinDec = Math.sin(rad(lambda)) * Math.sin(rad(23.4397));
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.sin(rad(-0.833)) - Math.sin(rad(lat)) * sinDec) / (Math.cos(rad(lat)) * cosDec);
  if (cosH < -1) return { polar: 'jour' };
  if (cosH > 1) return { polar: 'nuit' };
  const H = deg(Math.acos(cosH));
  const toDate = (j) => new Date(Date.UTC(2000, 0, 1, 12) + j * 86400000);
  return { rise: toDate(jTransit - H / 360), set: toDate(jTransit + H / 360) };
}
