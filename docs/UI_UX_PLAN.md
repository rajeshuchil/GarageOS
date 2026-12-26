# UI and UX Plan

The design decisions behind the GarageOS frontend (Phase 2).

## Who it is for

A garage owner at the front desk, often interrupted, on a laptop or a phone. The dashboard answers, in order: where is each vehicle, what should I do next, and how is the money.

## Research

Kept small on purpose. This was text search results, not a study of screenshots.

| Source                                                                                      | What we took from it                                       |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [Tekmetric workflow statuses](https://support.tekmetric.com/hc/en-us/articles/360039292193) | A repair order moves through named stages; show the stages |
| [Tekmetric job board sorting](https://support.tekmetric.com/hc/en-us/articles/360061789054) | Staff need to reorder work, for example by promised time   |
| [Shopmonkey](https://www.shopmonkey.io/), [GaragePlug](https://www.garageplug.com/)         | The job card is the centre of the product                  |

Linear, Stripe, Vercel, Shopify and the other products in the brief were **not** researched. A design skill (`design-taste-frontend`) guided layout and plain wording, and `dataviz` guided the charts.

## Direction: a workshop board, not a row of statistic cards

- **Stage strip first.** Six stages from Received to Ready for delivery, each with a count and a number plate. It doubles as the table filter.
- **Then a to-do list** in plain sentences ("Call Arjun Shetty to approve ₹5,290"), each with one button.
- **One money panel** instead of many small cards: collections, completed services, amount still to collect, a chart and payment methods.
- **Number plates** are drawn like real ones, because that is how garages identify vehicles.
- Graphite sidebar, cool off-white background, one deep blue for actions. Plate yellow appears only in the logo and the active menu marker.
- No gradients, glass effects or decorative illustrations.

## Design tokens

All colours are CSS variables in [`globals.css`](../apps/web/src/app/globals.css). Components use names (`bg-card`, `text-warning`), never raw colours, so light and dark differ in one file.

| Token group                                 | Use                                           |
| ------------------------------------------- | --------------------------------------------- |
| `background`, `card`, `popover`, `border`   | Surfaces and dividers                         |
| `foreground`, `muted-foreground`            | Main and secondary text                       |
| `primary`, `ring`                           | Actions and keyboard focus                    |
| `success`, `warning`, `destructive`, `info` | Status, each with a `-soft` background        |
| `sidebar-*`                                 | The sidebar, graphite in both themes          |
| `signal`                                    | Logo and active menu marker only              |
| `chart-1` to `chart-3`, `chart-previous`    | UPI, cash, card; the previous period (dashed) |

Status always has an icon and a word, never colour alone.

The chart colours were run through the `dataviz` palette validator. Dark mode passed. Light mode passed with one warning: the green and amber are below 3:1 contrast on white, so every series also has a text label and there is a table view.

- **Type:** Geist for text; Geist Mono for job numbers, plates and part codes; tabular numerals for money.
- **Radius:** 8px base. **Shadows:** only on things that float.
- **Motion:** short CSS transitions, switched off when the device asks for reduced motion.

## Responsive rules

- Below the `lg` breakpoint (1024px) the sidebar becomes a drawer.
- The job table becomes a list on small screens, with a sort menu.
- The stage strip uses three columns on small screens and six on wide ones.

## Known design limits

- The word "Urgent" repeats on every urgent task, which is noisy.
- At 1366×768 the chart is partly below the first screen.
- Feature pages are plain "not built yet" screens.
- Colour contrast of text was judged by eye; no automated accessibility scan was run.
