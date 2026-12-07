# Front Desk: Slalom visitor check-in for iPad

A check-in app that runs on the front-desk iPad. Visitors tap **Check in**, enter their name, find the person they're visiting, optionally take a photo, choose a reason, and the host gets an email through Microsoft 365.

**Everything is stored on the iPad.** Hosts, settings and the visitor log live in the iPad's browser storage. There's no server or database. The only thing that leaves the iPad is the host email, which goes to your Power Automate flow.

## What's in it

- **Check-in:** name, company and email (optional), host search across all hosts, optional photo, reason for visit, confirmation. It resets on its own after 8 seconds, or after 60 seconds of no activity mid-flow.
- **Check-out:** "I'm leaving" lists today's visitors by first name and last initial.
- **Admin** (press and hold the logo for 2 seconds, then enter the PIN; the default is `1234`, so change it in Settings):
  - Visitors: on site now, today, last 7 days, and whether each email was sent. Export to CSV.
  - Hosts: import a spreadsheet (CSV or Excel), add or remove people.
  - Email: Power Automate flow URL and a test button.
  - Settings: welcome text, photo on or off, email field on or off, how long to keep records (default 90 days), PIN.
- Works offline once loaded. Emails that fail because Wi-Fi dropped are retried for up to 10 minutes.

## Host spreadsheet format

The first row should be headers. The app looks for:

| Needed | Accepted header names |
|---|---|
| Name | `Name`, `Full name`, `Display name`, or `First name` + `Last name` |
| Email | anything containing `Email`, or `UPN` |
| Team (optional) | `Team`, `Department`, `Practice`, `Group`, `Office`, `Title` |

Importing again updates people already on the list (matched by email) and adds new ones. Nobody is removed.

## Put it on the iPad

The app's files need to be loaded once from an HTTPS address. The camera and offline mode only work over HTTPS. After that, the iPad keeps its own copy and its own data. Any static web host works, for example GitHub Pages, Azure Static Web Apps or Netlify. The files contain no visitor data and no secrets, because the flow URL is entered on the iPad.

1. Upload the contents of this folder to the host.
2. On the iPad, open the address in **Safari**, tap **Share → Add to Home Screen**, and open **Front Desk** from the home screen.
3. Press and hold the logo for 2 seconds, enter `1234`, and then:
   - **Hosts →** Import spreadsheet
   - **Email →** paste the flow URL (see `FLOW-SETUP.md`) → Send test
   - **Settings →** change the PIN
4. Allow the camera when asked (first photo).
5. Lock the iPad to the app with **Settings → Accessibility → Guided Access** (turn it on, open Front Desk, triple-click the side or top button). Set **Display & Brightness → Auto-Lock → Never** and keep the iPad plugged in.

**Important:** don't use Safari's "Clear History and Website Data" on this iPad. It would erase the host list and visitor log. Export the visitor log now and then if you need to keep it.

## Updating the app

Upload the new files to the host and bump `VERSION` in `sw.js`. The iPad picks up the update the next time it reloads.
