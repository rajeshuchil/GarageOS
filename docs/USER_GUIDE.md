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

## Customers (owner, manager)

| To do this             | Do this                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| Add one                | **Customers** → **Add customer**. Name and phone are enough. **Save and add vehicle** goes straight on |
| Phone already recorded | Open the customer shown, or tick **This is a different person who shares the number**                  |
| Find one               | Type part of a name, phone or email                                                                    |
| Edit or archive        | Open the customer, then **Edit** or **Archive**. Archive their vehicles first                          |
| Bring one back         | **Archived** → open them → **Restore**                                                                 |

## Vehicles (owner, manager)

| To do this          | Do this                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Register one        | **Vehicles** → **Add vehicle**. Type the plate, make, model and type, then find the customer or press **New customer** |
| Plate already there | Press **Open this vehicle**                                                                                            |
| Find one            | Search the plate (spaces do not matter), model or customer; filter by make, type or fuel                               |
| Change the customer | **Edit vehicle** → **Change customer**                                                                                 |
| Record kilometres   | Open the vehicle → **Add reading**                                                                                     |
| Fix a wrong reading | **Mark wrong**, give the reason, then add the correct one                                                              |

Try: customer `Rajesh Uchil`, `9000012345`; vehicle `KA19AB1234`, `Honda`, `Activa 6G`, Scooter, `24500` km.

**Search** anywhere with `Ctrl+K`: at least 2 characters of a name, phone, plate or model.

The pages below describe the demo garage.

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

- **Search:** `Ctrl+K` (`Cmd+K` on a Mac). In the demo, try `priya`.
- **New:** previews of quick actions. **Job card** opens a form that checks your input but saves nothing. Try: any vehicle, odometer `18420`, complaint `Front brake makes a noise`, today or a later date.
- **Bell:** the most urgent tasks.
- **Sun or moon:** Light, Dark, or Same as device.
- The button at the bottom of the sidebar narrows it. On a phone, use the menu button.

## See a brand-new garage

In the demo, press **New garage** in the top bar. Press **Busy garage** to go back. **Exit demo** returns to your own garage.

## Real, demo or later

| Kind      | What                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------- |
| Real      | Accounts, garage setup, team, settings, customers, vehicles, odometer, search, dashboard counts |
| Demo      | Job cards, money chart, stock, notifications, new job card form (all under `/demo`)             |
| Not built | Job cards, estimates, parts, bills                                                              |

## If something goes wrong

- **Cannot sign in or register:** run `pnpm db:up`, then `pnpm dev`.
- **The API stops with "BETTER_AUTH_SECRET":** run `pnpm setup:secrets`.
- **"Too many attempts":** wait one minute.
- **No development email:** the list empties when the API restarts. Ask for a new link.
- **Port 3000 is busy:** stop the other program or change `WEB_PORT` in `.env` and the addresses that mention it.
