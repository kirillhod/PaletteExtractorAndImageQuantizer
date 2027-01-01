(function () {
  var root = document.documentElement;

  function readStored(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  try {
    var stored = readStored('peiq.theme');
    var mode = stored === 'auto' || stored === 'light' || stored === 'dark' ? stored : 'auto';
    var prefersDark = false;
    try {
      prefersDark = Boolean(
        window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches,
      );
    } catch (error) {
      prefersDark = false;
    }
    var theme = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-theme-mode', mode);

    var storedRail = readStored('peiq.rail');
    root.setAttribute('data-rail', storedRail === 'closed' ? 'closed' : 'open');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f5f5f5' : '#1c1e22');

    var storedLocale = readStored('peiq.locale');
    var localeMode =
      storedLocale === 'auto' || storedLocale === 'en' || storedLocale === 'ru'
        ? storedLocale
        : 'auto';
    var languages = [navigator.language || 'en'];
    try {
      if (navigator.languages && navigator.languages.length) languages = navigator.languages;
    } catch (error) {
      languages = ['en'];
    }
    var detected = 'en';
    for (var i = 0; i < languages.length; i++) {
      var tag = String(languages[i] || '').toLowerCase();
      if (tag.indexOf('ru') === 0) {
        detected = 'ru';
        break;
      }
      if (tag.indexOf('en') === 0) {
        detected = 'en';
        break;
      }
    }
    var locale = localeMode === 'auto' ? detected : localeMode;
    root.setAttribute('lang', locale);
    root.setAttribute('data-locale', locale);
    root.setAttribute('data-locale-mode', localeMode);
  } catch (error) {
    root.setAttribute('data-theme', 'dark');
    root.setAttribute('data-theme-mode', 'auto');
    root.setAttribute('data-rail', 'open');
    root.setAttribute('lang', 'en');
    root.setAttribute('data-locale', 'en');
    root.setAttribute('data-locale-mode', 'auto');
  }
})();
