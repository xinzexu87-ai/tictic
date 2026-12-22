/* Runs before anything else, as a classic script, so it works even where
   module scripts are blocked. It makes sure the loading screen can never
   stay up and explains what to do when the site is opened from disk. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  // The saved language is known before any other script asks for it.
  try { if (localStorage.getItem('tic-tic-language') === 'zh') root.lang = 'zh-Hans'; } catch (e) {}
  function release() {
    var loader = document.querySelector('.tt-loader');
    if (loader) loader.classList.add('is-done');
    if (document.body) { document.body.classList.add('is-ready'); document.body.classList.remove('tt-loading'); }
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (location.protocol === 'file:') {
      release();
      var note = document.createElement('p');
      note.className = 'tt-file-note';
      note.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:3000;margin:0;padding:14px 18px;border-radius:6px;background:#181520;color:#fff;font:500 14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      note.innerHTML = 'Browsers block this site\'s scripts when it is opened as a file. In Terminal, from the extracted folder, run <code>python3 -m http.server 4173 --directory tik-tik/dist</code> and open <code>http://127.0.0.1:4173/</code>.';
      document.body.appendChild(note);
      return;
    }
    // Safety net: whatever happens to the page scripts, the cover lifts.
    setTimeout(release, 7000);
  });
})();
