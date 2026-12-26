/* Afaq Shop - MERGED Service Worker v7 - دومين afaqshop.web.app
   ملف واحد فقط! امسح sw.js القديم.
   ضعه بنفس مجلد index.html على جذر الموقع /
   الموقع: https://afaqshop.web.app/
   المشروع: faoateer-459c3
*/
try {
  importScripts('/vendor/firebase-app-compat.js');
  importScripts('/vendor/firebase-messaging-compat.js');
} catch (e) {
  console.warn('[Afaq SW] Firebase scripts failed to load (offline?), cache only:', e);
}

var messaging = null;
try {
  // ⚠️ انتبه:
  // authDomain بيضل faoateer-459c3.firebaseapp.com - لا تغيره لـ afaqshop.web.app
  // afaqshop.web.app هو بس رابط الموقع، مش تبع Auth
  // روح Firebase Console > Authentication > Settings > Authorized domains
  // وضيف هناك: afaqshop.web.app
  firebase.initializeApp({
    apiKey: "AIzaSyApBL-7sPdhoSxBo4B4Fy3Dj-1GPASwLtQ",
    authDomain: "faoateer-459c3.firebaseapp.com",
    projectId: "faoateer-459c3",
    storageBucket: "faoateer-459c3.firebasestorage.app",
    messagingSenderId: "691216302884",
    appId: "1:691216302884:web:422f4d32a1b083015569b1"
  });
  messaging = firebase.messaging();
} catch (e) {
  console.warn('[Afaq SW] Firebase init failed:', e);
}

if (messaging) {
  messaging.onBackgroundMessage(function(payload) {
    var d = (payload && payload.data) || {};
    var n = (payload && payload.notification) || {};
    var title = n.title || d.title || 'آفاق شوب';
    var options = {
      body: n.body || d.body || 'عندك إشعار جديد',
      icon: n.icon || d.icon || '/icon-192.png',
      badge: '/icon-192.png',
      image: d.image || undefined,
      data: { url: d.url || d.click_action || '/', orderId: d.orderId || null },
      vibrate: [200, 100, 200],
      tag: d.tag || 'afaq-notif',
      renotify: true
    };
    return self.registration.showNotification(title, options);
  });
}

self.addEventListener('notificationclick', function(e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if ('focus' in c) { c.navigate(url); return c.focus(); }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});

self.addEventListener('pushsubscriptionchange', function(e) {
  e.waitUntil(
    self.registration.pushManager.subscribe({ userVisibleOnly: true })
      .then(function(sub) {
        console.log('[Afaq SW] subscription renewed');
      }).catch(function(err){ console.warn(err); })
  );
});

// ===== الكاش =====
var CACHE = 'afaq-v26';
var CORE = ['/', 'index.html', 'manifest.json', 'icon-192.png', 'vendor/firebase-app-compat.js', 'vendor/firebase-messaging-compat.js', 'vendor/firebase-auth-compat.js'];
var HTML_TIMEOUT = 2500;

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(c) {
      return Promise.all(CORE.map(function(u) { return c.add(u).catch(function(){}); }));
    }).then(function() { return self.skipWaiting(); })
  );
});
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function() { return self.clients.claim(); })
  );
});
function cacheable(res) { return res && res.ok && res.status === 200 && !res.redirected && res.type === 'basic'; }
function putCache(req, res) {
  try { var copy = res.clone(); return caches.open(CACHE).then(function(c){ return c.put(req, copy); }).catch(function(){}); }
  catch(err){ return Promise.resolve(); }
}
self.addEventListener('fetch', function(e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('firebase-messaging-sw.js') >= 0) return;
  var isHTML = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/' || url.pathname.endsWith('/') || url.pathname.endsWith('manifest.json');
  if (isHTML) {
    var fallback = function() {
      return caches.match(req, { ignoreSearch: true }).then(function(h) {
        return h || caches.match('index.html', { ignoreSearch: true });
      });
    };
    var net = fetch(req.url,{cache:'no-store',credentials:'same-origin'}).then(function(res) { if (cacheable(res)) putCache(req, res); return res; });
    e.waitUntil(net.catch(function(){}));
    var timer = new Promise(function(resolve) {
      setTimeout(function(){ fallback().then(function(h){ if(h) resolve(h); }); }, HTML_TIMEOUT);
    });
    e.respondWith(Promise.race([
      net.catch(function(){ return fallback().then(function(h){ return h || Response.error(); }); }),
      timer
    ]));
  } else {
    e.respondWith(
      caches.match(req).then(function(hit) {
        var net = fetch(req).then(function(res){ if(cacheable(res)) putCache(req,res); return res; }).catch(function(){ return null; });
        e.waitUntil(net);
        return hit || net.then(function(r){ return r || Response.error(); });
      })
    );
  }
});