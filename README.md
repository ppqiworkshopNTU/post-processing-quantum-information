# Post-processing quantum information · workshop website

Website for PPQI 2027, an informal, Benasque-format workshop at the NQS Group, SPMS, Nanyang Technological University,
Singapore, **Saturday 27 February – Friday 5 March 2027**: weekend tutorials, then five days of open collaboration.

The site has six pages (Home, Format, Rooms, Register, Participants, Venue) that share one menu, one style file and one
settings file, hosted free on GitHub Pages. Registration goes through a Google Form owned by `ppqiworkshop@gmail.com`;
a Google Apps Script bound to the responses sheet sends the emails and publishes the public part of the responses,
and the Participants page reads it.

```
Google Form ──► Responses sheet (private: emails, notes)
                     │
                     └─► Apps Script web app ──► counts: total and per day (always)
                              ▲                  names: only after Google reCAPTCHA,      
                              │                         only approved people who agreed to be listed
           participants.csv ──┘  (people the organisers confirmed personally, edited by hand on GitHub)
```

## Files

| File | What it is |
|---|---|
| `index.html` | Home: the PPQI banner with the dates and "Register for Free", then About the Workshop, the key facts, "Registration Is Free", Plan Your Week, and Meet Quibby the Qat with Quibby's introduction to the NQS Group. |
| `format.html` | The seven days (weekend tutorials, then open collaboration) and the daily rhythm. |
| `rooms.html` | Lecture Theatre, SPMS-TR+10, SPMS-TR+9, Nanyang Quantum Hub, and the room-request helper. |
| `register.html` | What the form asks, what happens next, invitation letters. |
| `participants.html` | Participants each day, the reCAPTCHA check, and the list of people who agreed to be named. |
| `venue.html` | Venue, arrival, Wi-Fi, food, joining later, invitation letters. |
| `assets/config.js` | **Settings: form link, feed link, contact email, invitation email and workshop days.** |
| `assets/style.css` | Look of all pages (colours, fonts, layout, cat positions). |
| `assets/site.js` | Shared code: menu and footer, room helper, participant list and reCAPTCHA check. Menu items are in `PAGES` at the top. |
| `assets/fonts/` | Bebas Neue (headings) and Instrument Sans (text), both under the SIL Open Font License. The Oswald files are kept so the old text font can be switched back on in `assets/style.css`. |
| `assets/cats/` | The cat mascots, including `quibby.png` (Quibby the Qat). |
| `assets/nqs-middleware.jpg` | The Nanyang Quantum Middleware illustration in the NQS Group box on the home page. |
| `assets/ppqi-banner.jpg`, `assets/ppqi-banner-768.jpg` | The home-page banner (full size and a small copy for phones). |
| `participants.csv` | People the organisers confirmed personally. The script merges it with approved registrations. |
| `tools/participant-feed.gs` | The Apps Script for the responses sheet. Not used by the website itself. |

## The form
Day options (checkboxes) must start with the weekday name: `Saturday`, `Sunday`, `Monday`, `Tuesday`, `Wednesday`,
`Thursday`, `Friday`. The script matches the first three letters to `days` in `assets/config.js`.

Form settings: collect email addresses (responder input); *Send responders a copy* **Off**; *Allow response editing* **Off**.

## The script (`tools/participant-feed.gs`)
In the responses sheet: **Extensions → Apps Script**, paste the file into `Code.gs`, save, run **setup** once.
Setup adds the Status, Approved, Hide, Confirmation sent and Edit token columns and creates two triggers
(*On form submit → onRegistration*, *On edit → onApprovalEdit*).
Deploy as **Web app** (Execute as **Me**, access **Anyone**) and put the `/exec` URL into `participantsFeedUrl` in
`assets/config.js` and into `WEB_APP_URL` in the script. After any change to the script:
**Deploy → Manage deployments → ✎ → Version: New version → Deploy** (the URL stays the same).

What it does:
- **Someone registers:** Status becomes *Registered*; they get "we received your registration, waiting for approval";
  the organisers (`ORGANISER_EMAILS`) get "*name* registered, waiting for approval". A repeat registration from the same
  email is marked *duplicate* in Hide.
- **An organiser ticks Approved:** the person gets a confirmation email with a link to change only their days.
  They are counted; they are named only if they agreed.
- **The website** always gets the total and per-day counts. Names come only after the visitor ticks Google reCAPTCHA
  and the script confirms it with Google (a pass is valid for 3 hours in that browser tab).

## Google reCAPTCHA (v2 checkbox)
1. Google Cloud console (signed in as ppqiworkshop@gmail.com) → **Fraud Defense** (search "reCAPTCHA") → **Keys** →
   **Create key**: Application type **Web**, domain `ppqiworkshopntu.github.io`, **Next step**, turn on
   **Will you use challenges?** → **Create key**.
2. Copy the **Key ID** (the site key) into `recaptchaSiteKey` in `assets/config.js`.
3. On the key's **Integration** tab → **Integrate with a third-party service or plugin** → copy the **secret key**.
   In Apps Script: **Project Settings (⚙) → Script Properties → Add script property**: `RECAPTCHA_SECRET` = the secret key.
   The secret key never goes on GitHub.

## Running it

| To… | Do this |
|---|---|
| Approve a registration | Tick **Approved** in their row. |
| Mark someone as confirmed or organiser | Change their **Status** to `Confirmed` or `Organiser`. |
| Take someone off the list | Untick **Approved**, type `x` in **Hide**, or delete the row. |
| List someone confirmed personally | Add a line to `participants.csv`: `Name,Affiliation,Days,Interests,Status`. Put commas inside "quotes", days like `Mon 1 Mar; Wed 3 Mar`. The site picks it up within 10 minutes. |
| Close registration | In the form: Responses → turn off **Accepting responses**. |
| Change the dates | Edit `days` in `assets/config.js`, the dates in each page's header line, the banner and When box in `index.html` (and its calendar link), the form's day options and `DAYS` in the script. |

## Privacy
Email addresses and organiser notes stay in the private responses sheet. The website shows only names, affiliations,
days, interests and status of approved people who agreed to be listed, and only after the reCAPTCHA check.
