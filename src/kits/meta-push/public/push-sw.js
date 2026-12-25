/* Tide Signal: shows web pushes and opens the right place when one is tapped (meta-push, spec 4.7).
   Loaded by /sw.js with importScripts('/push-sw.js'). Plain JavaScript, no build step.
   readPush() is a hand copy of parsePushData in ../logic/payload.ts; __tests__/pushSw.test.ts keeps them equal. */
(function () {
  'use strict';

  var FALLBACK_TITLE = 'A bottle washed up';
  var TITLE_MAX = 80;
  var BODY_MAX = 160;

  function cut(text, max) {
    var points = Array.from(text);
    return points.length > max ? points.slice(0, max).join('') : text;
  }

  function readPush(text, origin) {
    var fallback = { title: FALLBACK_TITLE, url: origin + '/inbox' };
    try {
      var msg = JSON.parse(text === null || text === undefined ? '' : text);
      var n = msg && msg.notification;
      if (!n || msg.web_push !== 8030) return fallback;
      if (typeof n.title !== 'string' || n.title.trim() === '' || typeof n.navigate !== 'string') return fallback;
      var url = new URL(n.navigate, origin);
      if (url.origin !== new URL(origin).origin) return fallback;
      var shown = { title: cut(n.title, TITLE_MAX), url: url.href };
      if (typeof n.body === 'string' && n.body !== '') shown.body = cut(n.body, BODY_MAX);
      if (typeof n.tag === 'string' && n.tag !== '') shown.tag = n.tag;
      var badge = typeof msg.app_badge === 'number' ? msg.app_badge : n.app_badge;
      if (typeof badge === 'number' && isFinite(badge) && badge >= 0) shown.badge = Math.floor(badge);
      return shown;
    } catch (err) {
      return fallback;
    }
  }

  function badgeTo(count) {
    var nav = self.navigator;
    if (!nav || typeof count !== 'number' || !nav.setAppBadge) return Promise.resolve();
    try {
      return Promise.resolve(count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge()).catch(function () {});
    } catch (err) {
      return Promise.resolve();
    }
  }

  self.addEventListener('push', function (event) {
    var text = null;
    try {
      text = event.data ? event.data.text() : null;
    } catch (err) {
      text = null;
    }
    var shown = readPush(text, self.location.origin);
    var options = {
      data: { url: shown.url },
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      lang: 'en',
    };
    if (shown.body) options.body = shown.body;
    if (shown.tag) {
      options.tag = shown.tag;
      options.renotify = true;
    }
    // Always, with no condition in front: a push that shows nothing costs the subscription on iOS.
    event.waitUntil(
      self.registration.showNotification(shown.title, options).then(function () {
        return badgeTo(shown.badge);
      }),
    );
  });

  self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    var data = event.notification.data;
    var url = (data && data.url) || self.location.origin + '/';
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (windows) {
        var open = windows[0];
        for (var i = 0; i < windows.length; i++) if (windows[i].visibilityState === 'visible') open = windows[i];
        if (!open) return self.clients.openWindow(url);
        // A window that refuses focus still gets the message; it opens the bottle when it is next looked at.
        return Promise.resolve(open.focus())
          .catch(function () {})
          .then(function () {
            open.postMessage({ type: 'push-open', url: url });
          });
      }),
    );
  });
})();
