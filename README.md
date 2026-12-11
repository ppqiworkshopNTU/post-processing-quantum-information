# Post-processing quantum information · workshop website

Website for the Benasque-format working week at the NQS Group, SPMS, NTU Singapore, **Mon 1 – Fri 5 March 2027**.

The site has six pages (Home, Format, Rooms, Register, Participants, Venue) that share one menu, one style file and one
settings file, hosted free on GitHub Pages. Registration goes through a Google Form owned by
`post-processing-quantum-information-GROUP@e.ntu.edu.sg`; a small Google Apps Script publishes the public part of the
responses, and the page reads it, so the participant list updates when someone registers.

```
Google Form ──► Responses sheet (private: emails, notes)
                     │
                     └─► Apps Script web app ──► only name, affiliation, days, interests, status
                                                   (only people who said "Yes" to being listed)
                                                        │
GitHub Pages: participants.html ◄── reads it on every load ┘   (only consenting entries an organiser ticked Approved)
                      ▲
                      └── participants.csv: people the organisers confirmed personally (edited by hand)
```

## Files

| File | What it is |
|---|---|
| `index.html` | Home: the PPQI banner with the dates, venue and "Register for free"; scrolling down shows the details, a free-registration band and links to the other pages. |
| `assets/ppqi-banner.jpg`, `assets/ppqi-banner-768.jpg` | The home-page banner (full size and a small copy for phones). |
| `format.html` | Format and daily rhythm. |
| `rooms.html` | The three rooms and the room-slot board. |
| `register.html` | What the form asks, and the button to the form. |
| `participants.html` | The live participant list, with people per day and a filter. |
| `venue.html` | Venue, arrival, Wi-Fi, coffee and lunch. |
| `assets/config.js` | **Settings: the form link, the feed link, the contact email and the workshop days.** The only file you must edit. |
| `assets/style.css` | Look of all pages (colours, fonts, layout). |
| `assets/site.js` | Shared code: the menu and footer, the room board, the participant list. The menu items are in `PAGES` at the top. |
| `participants.csv` | People the organisers confirmed personally (they don't need to register). Shown exactly as written; a form registration can never change or duplicate them. Edit it on GitHub. |
| `tools/participant-feed.gs` | The Apps Script to paste into the responses sheet. Not used by the website itself. |

---

## Set-up (about an hour)

### 1. Google account for the group email
Create a Google account that signs in with `post-processing-quantum-information-GROUP@e.ntu.edu.sg`
(at accounts.google.com, choose to use your existing email address instead of a new Gmail address).
The verification code arrives in the group mailbox. Everything below is done signed in as this account,
so the form, the responses and the notifications belong to the workshop, not to one person.

### 2. Registration form
Google Forms → Blank form. Title: *Post-processing quantum information · registration (NTU, 1–5 March 2027)*.

| # | Question title (keep these words) | Type | Required | Options / notes |
|---|---|---|---|---|
| 1 | Full name | Short answer | Yes | |
| 2 | Affiliation | Short answer | Yes | |
| 3 | Which days can you attend? | Checkboxes | Yes | `Mon 1 Mar`, `Tue 2 Mar`, `Wed 3 Mar`, `Thu 4 Mar`, `Fri 5 Mar` (no commas inside an option) |
| 4 | Research interests | Paragraph | Yes | Description: "A line or two. Shown on the website if you agree below." |
| 5 | Public participant list | Multiple choice | Yes | `Yes, show my name, affiliation, days and interests on the website` / `No, keep my registration private` |
| 6 | Anything else the organisers should know? | Paragraph | No | Description: "For example, if you need an invitation letter for a visa." |

Settings:
- **Responses → Collect email addresses: Responder input** (not "Verified", which forces people to sign in to Google).
- **Send responders a copy of their response:** Off (the script sends its own emails).
- **Allow response editing:** Off (after approval, people get a link that changes only their days).
- **Presentation → Confirmation message:** "Thanks for registering! You'll appear on the participant list at <website link> (reload the page)."

Copy the form link: **Send → link icon → Shorten URL → Copy**.

### 3. Responses sheet
Responses tab → **Link to Sheets → Create a new spreadsheet**. In that sheet (tab *Form Responses 1*), type two extra
headers in the first empty columns to the right: **Status**, **Approved** and (optionally) **Hide**.
Make **Status** a dropdown (select the cells below it → Insert → Dropdown: `Registered`, `Confirmed`, `Organiser`)
and **Approved** a checkbox (select the cells below it → Insert → Checkbox).
Do not share this sheet publicly: it holds emails.

### 4. Registration script (Apps Script)
In the responses sheet: **Extensions → Apps Script**. Replace everything in `Code.gs` with `tools/participant-feed.gs` and save.
1. Choose **setup** next to **▶ Run** and click **Run**. Allow the permissions (Advanced → Go to … (unsafe) → Allow).
   Setup adds any missing columns (Status, Approved, Hide, Confirmation sent, Edit token) and creates exactly two triggers:
   *On form submit → onRegistration* and *On edit → onApprovalEdit*. It removes any older triggers.
2. **Deploy → New deployment → ⚙ → Web app**, Execute as **Me**, Who has access **Anyone** → **Deploy**. Copy the URL (ends in `/exec`)
   into `participantsFeedUrl` in `assets/config.js` **and** into `WEB_APP_URL` at the top of the script.
   After any later change to the script: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (the URL stays the same).

What the script does:
- **Someone registers:** Status is set to *Registered*; they get "we received your registration, waiting for approval"; the organisers
  (`ORGANISER_EMAILS`) get "*name* registered, waiting for approval". If the same email address registered before, the new row is marked
  *duplicate* in **Hide**, the person is told they're already registered, and the organisers aren't emailed.
- **An organiser ticks Approved:** the person gets a confirmation email with a link where they can change **only** their days.
  They are counted as a participant; their name is shown only if they agreed. The organisers get no email.
- **The website** reads the publicly listed approved people, the total number of approved participants (including private ones)
  and how many come each day. Email addresses are never published.
- The sheet has a **PPQI** menu: *Send pending confirmations* (for rows approved before the script was installed) and *Run setup again*.

### 5. GitHub repository and Pages
1. On GitHub (on the account or organisation Marek chooses), **New repository** → name `post-processing-quantum-information` → **Public** → Create.
2. **uploading an existing file** → drag in everything inside this folder (the six `.html` files, `participants.csv`, `README.md`,
   and the `assets` and `tools` folders) → **Commit changes**. Check that `index.html` sits at the top level of the repository, not inside another folder.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save.**
   After a minute or two the address appears at the top of that page:
   `https://<account>.github.io/post-processing-quantum-information/`

### 6. Connect the form and the feed
On GitHub open `assets/config.js` → pencil icon → fill in:

```js
registrationUrl: "https://forms.gle/....",                    // from step 2
participantsFeedUrl: "https://script.google.com/macros/s/.../exec", // from step 4
```

**Commit changes.** The live site updates within about a minute. Put the website link into the form's confirmation message (step 2).

### 7. Test end to end
1. Register yourself through the form with "Yes" to the public list.
2. Reload the *Participants* page: you appear with your days and interests, and the per-day counts go up.
   The count on the home page goes up too.
3. You are **not** listed yet: tick **Approved** in your row → press Refresh → you appear. Untick it (or delete the row) when done.

---

## Running it

| To… | Do this |
|---|---|
| Approve a registration | Tick **Approved** in their row. They get a confirmation email and are counted; they're named on the website only if they agreed. |
| Mark someone as confirmed or organiser | New registrations are `Registered` automatically. Change their **Status** dropdown to `Confirmed` or `Organiser` if needed. |
| Take someone off the list | Untick **Approved**, or type `x` in **Hide**, or delete the row. (Their confirmation email has already gone.) |
| Duplicate or fake entry | Same email address: marked *duplicate* automatically. Same name, different email: the organisers' email warns you; leave it unapproved if it's a duplicate. |
| List someone confirmed personally | Add a line to `participants.csv` on GitHub (pencil icon): `Name,Affiliation,Days,Interests,Status`. Put commas inside "quotes", days like `Mon 1 Mar; Wed 3 Mar`, Status `Confirmed` or `Organiser`. Check they are happy to be listed. |
| Take someone confirmed off the list | Delete their line from `participants.csv`. |
| A confirmed person also registers | Their registration is not shown (the `participants.csv` line wins). If they gave days or interests, copy them into their line. |
| Close registration | In the form: Responses → turn off **Accepting responses**. Google then shows a "no longer accepting responses" page. |
| Change the wording of a page | Open that page's `.html` file on GitHub → pencil icon → edit the text between the tags → **Commit changes**. |
| Add or rename a page in the menu | Copy an existing page (e.g. `venue.html`) to a new name, change its text, then add it to `PAGES` at the top of `assets/site.js`. |
| Replace the banner picture | Save the new picture (same 3:2 shape, logo in the same place) over `assets/ppqi-banner.jpg`, and a 768 × 512 copy over `assets/ppqi-banner-768.jpg`. The dates box sits just below the logo's subtitle; if the logo moves, adjust `.575` in the `.banner-info` rule in `assets/style.css`. |
| Show the banner when the link is shared on LinkedIn | Once the site is live, open `index.html` and change `content="assets/ppqi-banner.jpg"` in the `og:image` line to the full address, e.g. `https://ACCOUNT.github.io/post-processing-quantum-information/assets/ppqi-banner.jpg`. |
| Change the calendar or map link | In `index.html`, the "Add to your Calendar" link is a Google Calendar link: `dates=20270301/20270306` means all-day from 1 March to 5 March (the end date is the day *after* the last day). The "Check on Google Maps" link (also on `venue.html`) searches Google Maps for SPMS by name and address. Once the site is online, the calendar entry automatically includes the website's address. |
| Change the dates | Edit `days` in `assets/config.js`, the dates in `index.html` (banner, "When" box and its calendar link), the small grey line at the top of each other page, the day-one line in `venue.html` and the days line in `register.html`, and the form's day options. |
| Change the feed script | Edit it, then **Deploy → Manage deployments → ✎ → Version: New version → Deploy** (the URL stays the same). |

## Privacy
Only people who answered "Yes" to the public-list question are shown, and only their name, affiliation, days, interests
and status. Email addresses and the organiser notes stay in the private responses sheet, which only the organisers can open.
