/* =====================================================================
   SETTINGS FOR THE WHOLE WEBSITE
   This is the only file you need to edit to connect the registration
   form and the live participant list. Every page reads it.
   Links must stay inside "double quotes", with a comma after each line.
   ===================================================================== */
window.CONFIG = {
  // Registration form link (Google Form: Published → Copy responder link).
  registrationUrl: "https://docs.google.com/forms/d/e/1FAIpQLSczzOkbIuKBQmzfnjTPKc5YeRUG50DqviWOHU34SECoCWV9Fg/viewform",

  // Participant feed: the Apps Script web-app URL ending in /exec (see README).
  participantsFeedUrl: "https://script.google.com/macros/s/AKfycbyRHdkfEhywRvU79AMw_DtzWHzVwkBB-25j7wB3bHXLDJoZ-S0Y87VPteaNfD7Kwo9zig/exec",

  // Contact address shown on the website (footer and Register page).
  contactEmail: "ppqiworkshop@gmail.com",

  // Invitation-letter requests.
  invitationEmail: "ppqiworkshop@gmail.com",

  // Google reCAPTCHA v2 checkbox: the SITE key (Key ID) from Google Cloud → Fraud Defense → Keys.
  // Only the site key goes here. The secret key goes into the Apps Script's Script Properties, never on GitHub.
  // While this is empty, the participant names stay hidden.
  recaptchaSiteKey: "6LcKgkkuAAAAAAeqxWLmB86be1eOhUdMfKlIwOTc",

  // Workshop days. Each must start with the same three letters as the form's checkbox options
  // (the form says "Saturday", "Sunday", "Monday" …).
  days: ["Sat 27 Feb", "Sun 28 Feb", "Mon 1 Mar", "Tue 2 Mar", "Wed 3 Mar", "Thu 4 Mar", "Fri 5 Mar"],

  // Tutorial days (lectures). The room request helper only shows the other days.
  tutorialDays: ["Sat 27 Feb", "Sun 28 Feb"]
};
