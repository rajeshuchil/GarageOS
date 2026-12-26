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

**Search** anywhere with `Ctrl+K`: at least 2 characters of a job number, name, phone, plate or model.

## Job cards (owner, manager)

A job card is the record of one visit, from arrival to delivery.

| To do this        | Do this                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Open one          | **New job card** → find the vehicle (or **Register the vehicle**) → complaints → **Create job card** |
| Assign a mechanic | On the card: **Assign mechanic** or **Reassign**                                                     |
| Move it on        | Press the button on the card, drag it on the board, or use its **⋯** menu                            |
| Record approval   | When waiting for approval: choose how, write who agreed to what, **Record approval**                 |
| Correct or cancel | **Edit details**, or **Cancel job** with a reason                                                    |
| Hand it back      | **Record delivery** and confirm. The card is then closed for good                                    |
| Find one          | **Job cards**: search number, plate or customer; filter; switch **Board** or **Table**               |
| See past visits   | Open the vehicle or customer → **Service history**                                                   |

A button that is greyed out has its reason written under it, for example an unfinished task.

**If someone else saved first**, you are told, your text stays on screen, and you choose whether to save over the newer version.

## For mechanics

**Dashboard** lists your jobs, soonest delivery first. Open one, press **Start inspection**, write findings, **Save findings**, then **Start repair** (or **Ask for approval**). Mark each task **Done** or **Skip** it with a reason, then **Send to quality check**. An owner or manager takes it from there. You do not see customer names or phone numbers.

## Dashboard

**Vehicles in the workshop** counts each stage; click one to list those jobs. Below are today's arrivals and deliveries, late and unassigned jobs, what is due next and what changed recently. No money is shown until invoicing exists. "Late" means the promised time has passed and the vehicle is not ready.

## Anywhere

- **Search:** `Ctrl+K` (`Cmd+K` on a Mac). In the demo, try `priya`.
- **New:** quick actions. In your garage, **Job card** opens the real form; in the demo it saves nothing.
- **Bell:** the most urgent tasks.
- **Sun or moon:** Light, Dark, or Same as device.
- The button at the bottom of the sidebar narrows it. On a phone, use the menu button.

## See a brand-new garage

In the demo, press **New garage** in the top bar. Press **Busy garage** to go back. **Exit demo** returns to your own garage.

## Real, demo or later

| Kind      | What                                                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------- |
| Real      | Accounts, garage setup, team, settings, customers, vehicles, odometer, job cards, search, dashboards |
| Demo      | Money chart, stock, notifications, and everything under `/demo`                                      |
| Not built | Estimates, parts, bills, payments, messages to customers                                             |

## If something goes wrong

- **Cannot sign in or register:** run `pnpm db:up`, then `pnpm dev`.
- **The API stops with "BETTER_AUTH_SECRET":** run `pnpm setup:secrets`.
- **"Too many attempts":** wait one minute.
- **No development email:** the list empties when the API restarts. Ask for a new link.
- **Port 3000 is busy:** stop the other program or change `WEB_PORT` in `.env` and the addresses that mention it.
