/* 학생부 활동 기록 – 서비스 워커
   - papers.json(약 2.8MB)은 처음 쓸 때 받아서 저장해 둠 (설치할 때 미리 받지 않음)
   - 앱 화면 파일과 Firebase SDK 파일을 저장해 두어 오프라인에서도 열리게 함
   - 기록 데이터 동기화는 Firestore가 알아서 처리하므로 여기서는 건드리지 않음
   - 코드를 고친 뒤에는 CACHE 이름의 숫자를 올려 주세요 (v1 → v2) */
const CACHE = "hs-record-v3";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./books.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 화면 이동(앱 열기): 인터넷 먼저 → 실패하면 저장본
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); return res; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // 같은 주소의 파일 + Firebase SDK(gstatic): 저장본을 먼저 보여주고 뒤에서 새로 받기
  if (url.origin === self.location.origin || url.hostname === "www.gstatic.com") {
    e.respondWith(
      caches.match(req).then(cached => {
        const net = fetch(req).then(res => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
  // 그 외(Firestore, 로그인 등)는 브라우저 기본 동작
});
