const el = (id) => document.getElementById(id);
const region = el("region"),
  tariff = el("tariff"),
  day = el("day");
const query = new URLSearchParams(location.search);
const names = [
  "Eastern England",
  "East Midlands",
  "London",
  "Merseyside & North Wales",
  "West Midlands",
  "North Eastern England",
  "North Western England",
  "Southern England",
  "South Eastern England",
  "South Wales",
  "South Western England",
  "Yorkshire",
  "Southern Scotland",
  "Northern Scotland",
];
Array.from(regions).forEach((r, i) =>
  region.add(new Option(r + " · " + names[i], r)),
);
function label(code) {
  return (
    new Date("20" + code.slice(7) + "T12:00Z").toLocaleDateString("en-GB", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }) + (code === "SILVER-25-04-15" ? " v2" : " v1")
  );
}
let current = versions[0],
  generation = 0,
  today = ukDay();
tariff.add(new Option("Latest · " + label(current), "latest"));
versions.forEach((code) => tariff.add(new Option(label(code), code)));
region.value = query.get("region")?.toUpperCase() || "F";
if (!region.value) region.value = "F";
const requested = query.get("tariff")?.toUpperCase();
if (/^SILVER-\d{2}-\d{2}-\d{2}$/.test(requested)) {
  if (!versions.includes(requested))
    tariff.add(new Option(requested, requested));
  tariff.value = requested;
}
day.value = today;
day.min = "2023-12-06";
function dateLabel(d, opts) {
  return new Date(d + "T12:00Z").toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...opts,
  });
}
async function get(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!res.ok) throw Error(res.status);
  const data = await res.json();
  if (!Array.isArray(data.results)) throw Error("Invalid data");
  return data;
}
function showFuel(id, a, b, failed, d) {
  if (failed) {
    el(id).textContent = "Could not load rates. Try Refresh.";
    return;
  }
  let change = "";
  if (a !== null && b !== null) {
    const diff = Number(formatPrice(b)) - Number(formatPrice(a));
    change =
      diff === 0
        ? "Same"
        : (diff > 0 ? "↑ " : "↓ ") +
          (a === 0
            ? formatPrice(Math.abs(diff)) + "p"
            : (100 * Math.abs(diff / a)).toFixed(1) + "%");
  }
  el(id).innerHTML =
    "<strong>" +
    (a === null ? "—" : formatPrice(a) + "<small>p</small>") +
    "</strong>" +
    (a === null ? "<p>No rate published</p>" : "") +
    '<div class="following">' +
    (d === today
      ? "Tomorrow"
      : dateLabel(shift(d, 1), {
          weekday: "short",
          day: "numeric",
          month: "short",
        })) +
    "<b>" +
    (b === null
      ? d >= today
        ? "Not published yet"
        : "No rate published"
      : formatPrice(b) + "p &nbsp; " + change) +
    "</b></div>";
}
function plot(days, series) {
  const fmt = (v) => (v === null ? "—" : formatPrice(v));
  el("daily").innerHTML = days
    .map(
      (d, i) =>
        "<tr><td>" +
        dateLabel(d, { day: "numeric", month: "short" }) +
        "</td><td>" +
        fmt(series[0][i]) +
        "</td><td>" +
        fmt(series[1][i]) +
        "</td></tr>",
    )
    .join("");
  const numbers = series.flat().filter(Number.isFinite);
  if (!numbers.length) {
    el("chart").textContent = "No rates available for this week.";
    return;
  }
  const lo = Math.floor(Math.min(...numbers)) - 1,
    hi = Math.ceil(Math.max(...numbers)) + 1;
  const x = (i) => 55 + 75 * i,
    y = (n) => 15 + (120 * (hi - n)) / (hi - lo);
  let svg = '<svg viewBox="0 0 540 169" aria-hidden="true">';
  for (let i = 0; i <= 2; i++) {
    const v = lo + (i * (hi - lo)) / 2;
    svg +=
      '<path stroke="#494269" d="M42 ' +
      y(v) +
      'h490"/><text x="1" y="' +
      (y(v) + 4) +
      '">' +
      v +
      "p</text>";
  }
  days.forEach(
    (d, i) =>
      (svg +=
        '<text text-anchor="middle" x="' +
        x(i) +
        '" y="161">' +
        dateLabel(d, { weekday: "short" }) +
        "</text>"),
  );
  series.forEach((values, k) => {
    const color = k ? "#ffaad9" : "#65f1d4";
    values.forEach((v, i) => {
      if (v === null) return;
      if (i && values[i - 1] !== null)
        svg +=
          '<path stroke="' +
          color +
          '" stroke-width="2.6" stroke-dasharray="' +
          (k ? "6 4" : "none") +
          '" d="M' +
          x(i - 1) +
          " " +
          y(values[i - 1]) +
          "L" +
          x(i) +
          " " +
          y(v) +
          '"/>';
      svg +=
        '<circle fill="' +
        color +
        '" cx="' +
        x(i) +
        '" cy="' +
        y(v) +
        '" r="4"><title>' +
        days[i] +
        " · " +
        fmt(v) +
        "p</title></circle>";
    });
  });
  el("chart").innerHTML = svg + "</svg>";
}
async function refresh() {
  const run = ++generation,
    d = day.value,
    r = region.value,
    selection = tariff.value;
  day.max = shift(today, 1);
  if (!d || !day.validity.valid) {
    day.value = today;
    return refresh();
  }
  el("prev").disabled = d === day.min;
  el("next").disabled = d === day.max;
  el("dateTitle").textContent =
    (d === today ? "Today, " : "") +
    dateLabel(d, { day: "numeric", month: "long", year: "numeric" });
  el("parameter").textContent = r + "," + selection;
  const legacy =
    selection !== "latest" &&
    selection < "SILVER-26-04-01" &&
    d >= "2026-04-01";
  el("adjustLabel").hidden = !legacy;
  const discount = legacy && el("adjust").checked;
  for (const id of ["gas", "electricity", "chart"])
    el(id).textContent = "Loading…";
  el("daily").replaceChildren();
  const warnings = [];
  el("notice").textContent = "";
  if (selection === "latest") {
    try {
      const newest = latestProduct(await get(productsURL));
      if (run !== generation) return;
      current = newest;
      tariff.options[0].text = "Latest · " + label(current);
      if (!Array.from(tariff.options).some((o) => o.value === current))
        tariff.add(new Option(label(current), current), 1);
    } catch {
      warnings.push("Could not check latest version. Using " + current + ".");
    }
  }
  if (run !== generation) return;
  const code = selection === "latest" ? current : selection;
  if (d < "20" + code.slice(7))
    warnings.push(
      "This date predates the selected tariff. Choose an earlier version.",
    );
  if (discount) warnings.push("Showing estimated discounted prices.");
  const [electric, gas, flex] = await Promise.all(
    [
      endpoint(code, r, "electricity", d, 6),
      endpoint(code, r, "gas", d),
      endpoint("VAR-22-11-01", r, "electricity", d, 6),
    ].map((url) =>
      get(url)
        .then((data) => data.results)
        .catch(() => null),
    ),
  );
  if (run !== generation) return;
  function rate(rows, date) {
    const v = price(rows || [], date);
    return v === null
      ? null
      : v -
          (discount && date >= "2026-04-01" ? (rows === gas ? 0.33 : 3.5) : 0);
  }
  for (const [id, rows] of [
    ["electricity", electric],
    ["gas", gas],
  ])
    showFuel(id, rate(rows, d), rate(rows, shift(d, 1)), !rows, d);
  if (!flex) warnings.push("Flexible comparison unavailable.");
  el("notice").textContent = warnings.join(" ");
  const days = Array.from({ length: 7 }, (_, i) => shift(d, i - 6));
  plot(days, [
    days.map((date) => rate(electric, date)),
    days.map((date) => price(flex || [], date)),
  ]);
}
for (const input of [region, tariff])
  input.onchange = () => {
    query.set("region", region.value);
    query.set("tariff", tariff.value);
    history.replaceState(null, "", "?" + query);
    el("adjust").checked = false;
    refresh();
  };
day.onchange = el("adjust").onchange = el("refresh").onclick = refresh;
el("prev").onclick = () => {
  day.value = shift(day.value, -1);
  refresh();
};
el("next").onclick = () => {
  day.value = shift(day.value, 1);
  refresh();
};
const dialog = document.querySelector("dialog");
el("widgets").onclick = () => dialog.showModal();
el("close").onclick = () => dialog.close();
el("copy").onclick = async () => {
  try {
    const res = await fetch("OctopusTrackerSmallWidget.js");
    if (!res.ok) throw Error();
    await navigator.clipboard.writeText(await res.text());
    el("copy").textContent = "Copied";
  } catch {
    el("copy").textContent = "Use View code to copy";
  }
};
function tick() {
  const now = ukDay();
  if (day.value === today) day.value = now;
  today = now;
  refresh();
}
setInterval(tick, 900000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && today !== ukDay()) tick();
});
refresh();
el("dismiss").onclick = () => {
  el("referral").hidden = true;
};
