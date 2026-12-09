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

  contactEmail: "post-processing-quantum-information-GROUP@e.ntu.edu.sg",

  // Workshop days. Each must start with the same three letters as the form's checkbox options.
  days: ["Mon 1 Mar", "Tue 2 Mar", "Wed 3 Mar", "Thu 4 Mar", "Fri 5 Mar"]
};
