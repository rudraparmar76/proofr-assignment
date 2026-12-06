// Shared by the browser and by the server when validating a saved search result.
export const anyFilters = {
  query: "",
  theme: "",
  track: "any",
  work_mode: "any",
  location: "",
  pay: "any",
  status: "any",
};
export function filtersFor(profile) {
  return {
    ...anyFilters,
    track: profile.track,
    work_mode: profile.work_mode,
    location: profile.location,
    pay: profile.paid_only ? "paid" : "any",
  };
}
export function payStatus(role) {
  if (/\bunpaid\b/i.test(role.conditions)) return "unpaid";
  if (/\b(paid|stipend)\b/i.test(role.conditions)) return "paid";
  return "unspecified";
}
const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replaceAll("_", " ")
    .replaceAll("bangalore", "bengaluru");
const cities = [
  "mumbai",
  "chennai",
  "bengaluru",
  "jalandhar",
  "gurugram",
  "surat",
  "delhi",
];
export function locationFits(role, location) {
  const area = normalize(location),
    where = normalize(role.location);
  if (!area) return true;
  if (role.work_mode === "remote" && /unspecified|unknown/.test(where))
    return false;
  if (area === where || /worldwide|global remote/.test(where)) return true;
  if (area === "india" && role.work_mode !== "remote")
    return cities.some((city) => where.includes(city));
  return (
    cities.includes(area) && role.work_mode === "remote" && where === "india"
  );
}
export function inSearch(match, filters) {
  const { role } = match;
  if (filters.theme && match.theme !== filters.theme) return false;
  if (role) {
    if (filters.track !== "any" && filters.track !== role.track) return false;
    if (filters.work_mode !== "any" && filters.work_mode !== role.work_mode)
      return false;
    if (filters.pay !== "any" && filters.pay !== payStatus(role)) return false;
    if (filters.status !== "any" && filters.status !== role.display_status)
      return false;
    if (!locationFits(role, filters.location)) return false;
  }
  const text = normalize(
    [
      match.company,
      match.founder,
      match.founderRole,
      match.theme,
      match.product,
      match.background,
      role?.title,
      role?.conditions,
      role?.track,
      role?.work_mode,
      role?.location,
    ].join(" "),
  );
  return normalize(filters.query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export function shortlistResults(candidates, filters) {
  const seen = new Set(),
    result = [];
  for (const match of candidates) {
    if (seen.has(match.companyId) || !inSearch(match, filters)) continue;
    result.push(match);
    seen.add(match.companyId);
    if (result.length === 3) break;
  }
  return result;
}
