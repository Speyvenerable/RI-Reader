/* guard.js - runs first. Refuses to run inside someone else's frame (clickjacking). */
(function () {
  'use strict';
  try {
    if (window.top !== window.self) {
      document.documentElement.hidden = true;
      window.top.location.replace(window.self.location.href);
    }
  } catch (e) {
    document.documentElement.hidden = true;
  }
})();
