//utils.js
export function qs(sel, root=document){ return root.querySelector(sel); }
export function qsa(sel, root=document){ return Array.from(root.querySelectorAll(sel)); }

export function fmtPrice(price, hide){
  if (hide) return 'Call for Price';
  if (!price) return 'Call for Price';
  const m = String(price).match(/([0-9.,]+)/);
  const curr = String(price).match(/\b([A-Z]{3})\b/);
  const num = m ? Number(m[1].replace(/,/g,'')) : NaN;
  const c = curr ? curr[1] : '';
  if (Number.isFinite(num)){
    return `${c} ${num.toLocaleString()}`.trim();
  }
  return String(price);
}

export function firstImage(boat){
  const imgs = boat?.Images;
  if (Array.isArray(imgs) && imgs.length){
    const sorted = [...imgs].sort((a,b)=>Number(a.Priority||0)-Number(b.Priority||0));
    return sorted[0]?.Uri || '';
  }
  return '';
}

export function safeText(v){
  if (v === null || v === undefined || v === '') return '—';
  return String(v);
}

export function decodeApiHtml(str){
  if (!str) return '';
  return String(str)
    .replace(/\\u003C/g,'<')
    .replace(/\\u003E/g,'>')
    .replace(/\\u0022/g,'"')
    .replace(/\\u0026/g,'&');
}

export function normalizeKey(s){
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g,'')
    .trim();
}

export function levenshtein(a, b){
  a = String(a || '');
  b = String(b || '');
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;

  const dp = Array.from({length:m+1}, ()=>Array(n+1).fill(0));
  for (let i=0;i<=m;i++) dp[i][0]=i;
  for (let j=0;j<=n;j++) dp[0][j]=j;

  for (let i=1;i<=m;i++){
    for (let j=1;j<=n;j++){
      const cost = a[i-1] === b[j-1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i-1][j] + 1,
        dp[i][j-1] + 1,
        dp[i-1][j-1] + cost
      );
    }
  }
  return dp[m][n];
}