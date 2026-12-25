// Scriptable entry point. Bundled with rates.js by build.mjs.
const widget = new ListWidget();
const lock = config.widgetFamily === "accessoryRectangular";
if (!lock) widget.backgroundColor = new Color("#271e49");
widget.setPadding(lock ? 0 : 12, lock ? 0 : 12, lock ? 0 : 12, lock ? 0 : 12);
function line(value, size, color = "ffffff") {
  const text = widget.addText(value);
  text.font = Font.boldSystemFont(size);
  if (!lock) text.textColor = new Color("#" + color);
  text.lineLimit = 1;
  text.minimumScaleFactor = 0.65;
}
async function load(url) {
  const req = new Request(url);
  req.timeoutInterval = 5;
  const data = await req.loadJSON();
  if (req.response.statusCode !== 200 || !Array.isArray(data.results))
    throw Error("API unavailable");
  return data;
}
async function render() {
  const [area, version, ...extra] = (args.widgetParameter || "")
    .toUpperCase()
    .split(",")
    .map((s) => s.trim());
  const region = area || "F";
  const selected = version || defaultVersion;
  if (
    extra.length ||
    region.length !== 1 ||
    !regions.includes(region) ||
    (selected !== "LATEST" && !/^SILVER-\d{2}-\d{2}-\d{2}$/.test(selected))
  ) {
    line("Check parameter", 14);
    line("Example M,latest", 13);
    return;
  }
  let code = selected,
    fallback = false;
  if (selected === "LATEST") {
    try {
      code = latestProduct(await load(productsURL));
    } catch {
      code = versions[0];
      fallback = true;
    }
  }
  const day = ukDay();
  const tomorrow = shift(day, 1);
  widget.url =
    "https://octopustracker.small3y.co.uk/?region=" +
    region +
    "&tariff=" +
    code;
  line(
    region +
      " · " +
      code.slice(7) +
      " · " +
      day.slice(8) +
      "/" +
      day.slice(5, 7) +
      (fallback ? " (fallback)" : " · p/kWh"),
    lock ? 10 : 11,
  );
  const values = await Promise.all(
    ["electricity", "gas"].map(async (fuel) => {
      try {
        const rows = (await load(endpoint(code, region, fuel, day))).results;
        const a = price(rows, day),
          b = price(rows, tomorrow);
        const today = a === null ? "—" : formatPrice(a) + "p";
        const arrow =
          a === null || b === null ? "" : a > b ? "↓ " : a < b ? "↑ " : "= ";
        return [today, b === null ? "—" : arrow + formatPrice(b) + "p"];
      } catch {
        return ["Error", "—"];
      }
    }),
  );
  values.forEach(([now, next], i) => {
    widget.addSpacer();
    const title = i ? "Gas" : "Electricity";
    if (lock) line((i ? "Gas" : "Elec") + " " + now + " → " + next, 12);
    else {
      line(title + "  " + now, 16, i ? "ffaad9" : "65f1d4");
      line("Tomorrow  " + next, 12, "d6cfed");
    }
  });
}
await render();
widget.refreshAfterDate = new Date(Date.now() + 30 * 60000);
Script.setWidget(widget);
if (!config.runsInWidget) await widget.presentSmall();
Script.complete();
