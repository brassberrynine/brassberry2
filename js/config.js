/* Dugar Portfolio - deployment settings (2.9.0). Public values only: an OAuth *web* client ID is not a secret.
 * GOOGLE_CLIENT_ID: OAuth 2.0 web client from Google Cloud (project dugar-portfolio), authorised JavaScript origin
 * https://hellorajiv1008.github.io. Leave it '' to run local-only (the app then shows "Google sign-in not set up yet").
 * While the consent screen is in Testing, only Gmail addresses added as test users can sign in. */
(function (root) {
  'use strict';
  var DUGAR_CONFIG = {
    GOOGLE_CLIENT_ID: '',
    DRIVE_FILE: 'dugar-portfolio.enc',
    PROFILE_FILE: 'dugar-portfolio-profile.json'
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DUGAR_CONFIG;
  else root.DUGAR_CONFIG = DUGAR_CONFIG;
})(typeof window !== 'undefined' ? window : this);
