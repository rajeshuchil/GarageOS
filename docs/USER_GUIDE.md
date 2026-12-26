# User Guide

Your own garage is real: accounts, the team and settings are saved. The **demo garage** at `/demo` is invented data, fixed at 26 December 2026, and saves nothing.

## Start

```bash
cd /media/rajesh/D/GarageOS
nvm use
pnpm db:up
pnpm dev
```

Open <http://localhost:3000>.

## Create your garage

1. **Create an account:** name, email, password twice. Press **Create account**.
2. **Your garage:** name, type and mobile number. Press **Continue**.
3. **Location:** address, city, PIN, state and contact email. Press **Continue**.
4. Check the details and press **Create garage**. You are the owner.

If you close the page halfway, sign in again; what you typed is still there.

## Invite your team (owner)

1. Open **Team**, enter their email, choose Mechanic or Manager, press **Send invitation**.
2. No email is sent yet. Press **Open the development emails** and copy the link to them. To try it yourself, open it in a private window.
3. They create an account with that email and press **Join**.

On the same page you can change a role, **Remove** someone, or **Cancel** an invitation.

## Settings

- **Your profile:** change your name, or confirm your email.
- **Password:** needs your current password. Other devices are signed out.
- **Garage details:** only the owner can edit. Press **Save garage details**.

## Your account

The round button at the top right switches garage, adds another garage, opens the demo and signs out. **Forgot password?** is on the sign-in page.

The pages below describe the demo garage. In your own garage they stay empty until their phase is built.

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
- The button at the bottom of the sidebar narrows it. On a phone, use the menu button.

## See a brand-new garage

In the demo, press **New garage** in the top bar. Press **Busy garage** to go back. **Exit demo** returns to your own garage.

## Real, demo or later

| Kind      | What                                                                                       |
| --------- | ------------------------------------------------------------------------------------------ |
| Real      | Accounts, garage setup, team, settings, system status, preferences                         |
| Demo      | Dashboard figures, job cards, search, notifications, new job card form (all under `/demo`) |
| Not built | Customers, vehicles, job cards, parts, bills (each page says which phase brings it)        |

## If something goes wrong

- **Cannot sign in or register:** run `pnpm db:up`, then `pnpm dev`.
- **The API stops with "BETTER_AUTH_SECRET":** run `pnpm setup:secrets`.
- **"Too many attempts":** wait one minute.
- **No development email:** the list empties when the API restarts. Ask for a new link.
- **Port 3000 is busy:** stop the other program or change `WEB_PORT` in `.env` and the addresses that mention it.
