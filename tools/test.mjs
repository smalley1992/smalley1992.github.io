import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = (file) => readFileSync(file, "utf8");
const ctx = vm.createContext({});
vm.runInContext(read("rates.js"), ctx);
assert.equal(ctx.ukDay(new Date("2026-03-29T23:30Z")), "2026-03-30");
assert.equal(ctx.ukDay(new Date("2026-10-25T23:30Z")), "2026-10-25");
assert.equal(ctx.shift("2026-12-31", 1), "2027-01-01");
assert.equal(ctx.formatPrice(8.085), "8.09");
const row = {
  valid_from: "2026-03-29T23:00Z",
  valid_to: "2026-03-30T23:00Z",
  value_inc_vat: 0,
};
assert.equal(ctx.price([row], "2026-03-30"), 0);
assert.equal(ctx.price([row], "2026-03-29"), null);
assert.equal(
  ctx.price([{ ...row, payment_method: "NON_DIRECT_DEBIT" }], "2026-03-30"),
  null,
);
const product = {
  is_tracker: true,
  direction: "IMPORT",
  brand: "OCTOPUS_ENERGY",
  display_name: "Octopus Tracker",
  code: "SILVER-27-01-01",
  available_from: "2027-01-01",
};
assert.equal(
  ctx.latestProduct({
    results: [
      { ...product, code: "SILVER-26-12-18", available_from: "2026-12-18" },
      product,
    ],
  }),
  product.code,
);
const script = read("OctopusTrackerSmallWidget.js");
assert.ok(script.includes(read("rates.js")));
for (const family of ["small", "accessoryRectangular"]) {
  for (const param of ["M,latest", "F,SILVER-26-04-01", "Z,latest"]) {
    const lines = [];
    let widget;
    class Request {
      constructor(url) {
        this.url = url;
        this.response = { statusCode: 200 };
      }
      async loadJSON() {
        if (this.url === vm.runInContext("productsURL", ctx))
          return { results: [product] };
        if (this.url.includes("gas-tariffs")) throw Error();
        return {
          results: [
            {
              valid_from: "2020-01-01T00:00Z",
              valid_to: null,
              value_inc_vat: 19.14,
            },
          ],
        };
      }
    }
    class ListWidget {
      addSpacer() {}
      setPadding() {}
      addText(s) {
        lines.push(s);
        return {};
      }
    }
    await vm.runInNewContext("(async()=>{" + script + "})()", {
      Request,
      ListWidget,
      Color: class {},
      Font: { boldSystemFont() {} },
      config: { runsInWidget: true, widgetFamily: family },
      args: { widgetParameter: param },
      Script: {
        setWidget(w) {
          widget = w;
        },
        complete() {},
      },
    });
    if (param.startsWith("Z")) assert.match(lines.join(" "), /Check parameter/);
    else {
      assert.match(lines.join(" "), /19.14p/);
      assert.match(lines.join(" "), /Error/);
      assert.ok(
        widget.url.endsWith(
          param.startsWith("M")
            ? "region=M&tariff=SILVER-27-01-01"
            : "region=F&tariff=SILVER-26-04-01",
        ),
      );
    }
  }
}
console.log("Rate and widget checks passed");
