/* Tidy Day service worker: the app works offline once it has been opened.
   - the app's own files: always the newest from the network, saved as they arrive; the saved copy
     is only used when there is no connection (so a page never mixes old and new files)
   - Google fonts: cached the first time they are used
   - the database (Supabase): always the network; the list keeps its own copy on this device
*/
const VERSION = 'td-2026-12-19';
const FONTS = 'td-fonts';
const SHELL = [
  './',
  'index.html',
  'css/style.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/vendor/supabase-2.120.0.js',
  'js/config.js',
  'js/cloud.js',
  'js/plan.js',
  'js/store.js',
  'js/sync.js',
  'js/art.js',
  'js/ideas.js',
  'js/app.js'
];

