/* =====================================================================
   SETTINGS FOR THE WHOLE WEBSITE
   This is the only file you need to edit to connect the registration
   form and the live participant list. Every page reads it.
   ===================================================================== */
window.CONFIG = {
  // Registration form link (Google Form: Send → link icon → copy). Leave "" until the form exists.
  registrationUrl: "",

  // Participant feed: the Apps Script web-app URL ending in /exec (see README). Leave "" for now.
  participantsFeedUrl: "",

  contactEmail: "post-processing-quantum-information-GROUP@e.ntu.edu.sg",

  // Workshop days. Each must start with the same three letters as the form's checkbox options.
  days: ["Mon 1 Mar", "Tue 2 Mar", "Wed 3 Mar", "Thu 4 Mar", "Fri 5 Mar"]
};
