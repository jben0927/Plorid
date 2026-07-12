const { app, BrowserWindow, protocol, ipcMain, net: electronNet } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const Store = require('electron-store');

const store = new Store({ name: 'plorid-history' });

// plorid:// 를 http처럼 취급(표준 URL 파싱, fetch 허용)하도록 앱 준비 전에 등록
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'plorid',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      allowServiceWorkers: false,
    },
  },
]);

// ---- 검색 결과 캐시 (같은 검색어 재요청 시 DuckDuckGo에 다시 안 물어보도록) ----
const searchCache = new Map(); // query -> items[]

// ---- 로컬 페이지(홈/검색결과/기록)를 서빙하는 plorid:// 커스텀 프로토콜 ----
function registerPloridProtocol() {
  protocol.handle('plorid', (request) => {
    const url = new URL(request.url);
    const host = url.hostname; // home / results / history
    const pageMap = {
      home: 'home.html',
      results: 'results.html',
      history: 'history.html',
    };
    const fileName = pageMap[host] || 'home.html';
    const filePath = path.join(__dirname, 'pages', fileName);
    const data = fs.readFileSync(filePath);
    return new Response(data, {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 760,
    minHeight: 480,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
    },
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.setMenuBarVisibility(false);
}

app.whenReady().then(() => {
  registerPloridProtocol();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ================== 방문기록 IPC ==================
ipcMain.handle('history:add', (event, entry) => {
  const list = store.get('entries', []);
  list.unshift({ ...entry, ts: Date.now() });
  store.set('entries', list.slice(0, 2000)); // 최대 2000건 보관
  return true;
});

ipcMain.handle('history:get', () => {
  return store.get('entries', []);
});

ipcMain.handle('history:clear', () => {
  store.set('entries', []);
  return true;
});

// ================== 검색 IPC (무료, API 키 불필요) ==================
// DuckDuckGo의 공개 HTML 검색 페이지(html.duckduckgo.com)를 가져와서 직접 파싱합니다.
// 공식 API가 아니라 "화면을 그대로 읽어오는" 방식이라 비용/가입이 전혀 없지만,
// DuckDuckGo가 페이지 구조를 바꾸거나 요청이 몰리면 일시적으로 결과가 안 나올 수 있습니다.

function httpGetText(urlStr, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      urlStr,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          Accept: 'text/html',
          ...extraHeaders,
        },
      },
      (res) => {
        // 리다이렉트 한 단계 정도는 따라가준다
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          resolve(httpGetText(res.headers.location, extraHeaders));
          return;
        }
        let raw = '';
        res.setEncoding('utf-8');
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => resolve(raw));
      }
    );
    req.on('error', reject);
  });
}

function decodeEntities(str) {
  if (!str) return '';
  return str
    .replace(/<[^>]+>/g, '') // 내부 태그(<b> 등) 제거
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractRealUrl(rawHref) {
  // DuckDuckGo html 결과의 링크는 //duckduckgo.com/l/?uddg=실제URL&... 형태의 리다이렉트 링크
  try {
    const full = rawHref.startsWith('//') ? 'https:' + rawHref : rawHref;
    const u = new URL(full);
    const target = u.searchParams.get('uddg');
    if (target) return decodeURIComponent(target);
    return full;
  } catch {
    return rawHref;
  }
}

function parseDuckDuckGoHtml(html) {
  const items = [];
  const blockRe = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = blockRe.exec(html)) !== null) {
    const link = extractRealUrl(m[1]);
    const title = decodeEntities(m[2]);
    const snippet = decodeEntities(m[3]);
    if (!link || !title) continue;
    let displayLink = link;
    try { displayLink = new URL(link).hostname; } catch {}
    items.push({ title, link, snippet, displayLink });
  }
  return items;
}

async function fetchSearchResults(query) {
  if (searchCache.has(query)) return searchCache.get(query);
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kp=1`; // kp=1: 세이프서치 강함
  const html = await httpGetText(url);
  const items = parseDuckDuckGoHtml(html);
  searchCache.set(query, items);
  // 캐시가 너무 커지지 않도록 오래된 항목 정리
  if (searchCache.size > 200) {
    const firstKey = searchCache.keys().next().value;
    searchCache.delete(firstKey);
  }
  return items;
}

ipcMain.handle('search:query', async (event, { q, page }) => {
  try {
    const items = await fetchSearchResults(q);
    const p = Math.max(1, page || 1);
    const start = (p - 1) * 10;
    const pageItems = items.slice(start, start + 10);
    return { items: pageItems, totalResults: items.length, page: p };
  } catch (e) {
    return { error: 'NETWORK_ERROR', message: String(e) };
  }
});
