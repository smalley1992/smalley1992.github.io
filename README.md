# Octopus Tracker

[Open the price tracker](https://octopustracker.small3y.co.uk/) or [view the widget script](OctopusTrackerSmallWidget.js).

This is the maintained home of the website and both Scriptable layouts. The [original files](_archive) are a snapshot of smalley1992/OctopusEnergyTrackerPrices at 08df6f2. The older research notes and screenshots are historical.

## Choose your tariff

The default is North Eastern England (F) and the latest domestic Octopus Tracker product from the [Octopus catalogue](https://api.octopus.energy/v1/products/). If discovery fails, latest uses December 2026 v1 (SILVER-26-12-18) with a warning. Your agreement may differ. Select the version on your bill to keep it fixed. [Example for Yorkshire in April 2026](https://octopustracker.small3y.co.uk/?region=M&tariff=SILVER-26-04-01).

The site shows published VAT-inclusive pence per kWh, excluding standing charges. Switch between electricity and gas to compare Tracker against Flexible Octopus Direct Debit over 7, 14 or 30 days. Hover, tap or use arrow keys for prices on a particular date. Open Daily prices for a table. The sun and moon button saves the theme on your device. Gaps indicate missing prices. The optional legacy estimate subtracts 3.5p for electricity and 0.33p for gas on dates from April 2026 for older products only. Leave it off if the reduction is already included. Widgets always show API rates. See the [Tracker FAQ](https://octopus.energy/tracker-faqs/).

[Region map](images/regions.png)

| Code | Region | Code | Region |
|---|---|---|---|
| A | Eastern England | H | Southern England |
| B | East Midlands | J | South Eastern England |
| C | London | K | South Wales |
| D | Merseyside and North Wales | L | South Western England |
| E | West Midlands | M | Yorkshire |
| F | North Eastern England | N | Southern Scotland |
| G | North Western England | P | Northern Scotland |

## Home and Lock Screen widgets

1. Install [Scriptable](https://apps.apple.com/gb/app/scriptable/id1405459188). On the site choose your region and tariff, then use **iOS widgets** to copy the code.
2. Paste into a new Scriptable script or replace your old script. Save and run once to preview.
3. Add a small Home Screen or rectangular Lock Screen Scriptable widget. Choose the saved script and set its parameter to e.g. `M,latest` or `M,SILVER-26-04-01`. Tap to open the corresponding prices. The arrow between Lock Screen columns separates today and tomorrow. A dash means no published rate.
4. The six dated scripts retain their original tariff defaults. The root .scriptable files are plain text copies for existing users. Copy the JS source into Scriptable.

[Original setup illustration](images/setup.png). Thanks to MatasKaucikas for the setup instructions.

## Maintenance

GitHub Pages serves the static files from this repository. Keep CNAME unchanged. Run `python -m http.server` for local previews. Edit rates.js and tools/widget.js, then run `node tools/build.mjs` and `node tools/test.mjs` from the root. Commit the generated scripts. When a new product appears, add its code to versions in rates.js to retain it as an explicit choice after the next launch.
