# User Guide

Everything you see except **System status** is **demo data**: an invented garage, Coastal Motors, fixed at 26 December 2026. Nothing you type is saved.

## Start

```bash
cd /media/rajesh/D/GarageOS
nvm use
pnpm dev:web          # the website only; enough for the demo
```

Open <http://localhost:3000>. It goes to the dashboard. For the live status page, run `pnpm db:up` and `pnpm dev` instead.

## Dashboard

| To do this        | Do this                                                             |
| ----------------- | ------------------------------------------------------------------- |
| See one stage     | Click a stage in **Vehicles in the workshop**; click again to clear |
| Act on a task     | Press **Open job** under **What to do next**                        |
| Change the period | **Today**, **7 days**, **30 days** or **This month**                |
| Switch the chart  | Click **Collected** or **Services completed**                       |
| Read exact values | Hover over the chart, or press **Show as table**                    |

## Job cards

- **Search** by job number, registration, model, customer or mechanic. `ka 19 mc 4821` works.
- Filter with the status buttons. Sort by clicking a column heading (a sort menu on phones).
- Click a row for the details panel. `Esc` closes it.

## Anywhere

- **Search:** `Ctrl+K` (`Cmd+K` on a Mac). Try `priya`.
- **New:** previews of quick actions. **Job card** opens a form that checks your input but saves nothing. Try: any vehicle, odometer `18420`, complaint `Front brake makes a noise`, today or a later date.
- **Bell:** the most urgent tasks.
- **Sun or moon:** Light, Dark, or Same as device.
- **RU:** Settings and System status.
- The button at the bottom of the sidebar narrows it. On a phone, use the menu button.

## See a brand-new garage

Press **New garage** in the demo bar to see the six setup steps. Press **Busy garage** to go back. The choice is remembered.

## Real, demo or later

| Kind      | What                                                                                 |
| --------- | ------------------------------------------------------------------------------------ |
| Real      | System status page; theme, sidebar and demo-view preferences                         |
| Demo      | Dashboard, job cards, search, notifications, new job card form                       |
| Not built | Saving anything, sign-in, and the other menu pages (each says which phase brings it) |

## If something goes wrong

- **The page does not load:** check `pnpm dev:web` is still running.
- **"Not connected" on System status:** the API is not running; run `pnpm dev`.
- **Port 3000 is busy:** stop the other program or change `WEB_PORT` in `.env` and the addresses that mention it.
