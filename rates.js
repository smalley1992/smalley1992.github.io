// Shared by the browser and the generated Scriptable widgets.
const productsURL = "https://api.octopus.energy/v1/products/";
const regions = "ABCDEFGHJKLMNP";
const versions = [
  "26-12-18",
  "26-04-01",
  "25-09-02",
  "25-04-15",
  "25-04-11",
  "24-12-31",
  "24-10-01",
  "24-07-01",
  "24-04-03",
  "23-12-06",
].map((d) => "SILVER-" + d);
function latestProduct(data) {
  const product = data.results
    .filter(
      (x) =>
        x.is_tracker &&
        x.direction === "IMPORT" &&
        !x.is_business &&
        !x.is_prepay &&
        x.brand === "OCTOPUS_ENERGY" &&
        x.display_name === "Octopus Tracker" &&
        /^SILVER-\d\d-\d\d-\d\d$/.test(x.code),
    )
    .sort(
      (a, b) => Date.parse(b.available_from) - Date.parse(a.available_from),
    )[0];
  if (!product) throw Error("No Tracker product");
  return product.code;
}
function ukDay(date = new Date()) {
  // Scriptable hosts may lack Intl. BST starts and ends at 01:00 UTC.
  function lastSunday(month) {
    const end = new Date(Date.UTC(date.getUTCFullYear(), month, 31, 1));
    return end.getTime() - end.getUTCDay() * 86400000;
  }
  const bst = date >= lastSunday(2) && date < lastSunday(9);
  return new Date(date.getTime() + (bst ? 3600000 : 0))
    .toISOString()
    .slice(0, 10);
}
function shift(day, n) {
  return new Date(Date.parse(day + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
}
function endpoint(code, region, fuel, day, history = 0) {
  return (
    productsURL +
    code +
    "/" +
    fuel +
    "-tariffs/" +
    fuel[0].toUpperCase() +
    "-1R-" +
    code +
    "-" +
    region +
    "/standard-unit-rates/?period_from=" +
    shift(day, -history) +
    "T00:00:00Z&period_to=" +
    shift(day, 2) +
    "T00:00:00Z"
  );
}
// Noon falls inside the UK tariff day even on a clock change.
function price(rows, day) {
  const t = Date.parse(day + "T12:00:00Z");
  const row = rows.find(
    (r) =>
      (!r.payment_method || r.payment_method === "DIRECT_DEBIT") &&
      Date.parse(r.valid_from) <= t &&
      (!r.valid_to || t < Date.parse(r.valid_to)),
  );
  return Number.isFinite(row?.value_inc_vat) ? row.value_inc_vat : null;
}
function formatPrice(n) {
  return (Math.round((n + Number.EPSILON * Math.abs(n)) * 100) / 100).toFixed(
    2,
  );
}
