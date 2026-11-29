/* Auto-update: detects a new deploy of the site and refreshes the page.
   - Page hidden (student switched tab/app) -> reloads silently.
   - Page in use -> shows a "please refresh" banner so no work is lost. */
(function(){
  if(window.__siUpdate) return; window.__siUpdate=1;
  var base=null, shown=false, busy=false;
  function urls(){
    var u=[location.pathname];
    [].forEach.call(document.querySelectorAll('script[src],link[rel=stylesheet][href]'),function(e){
      var s=e.getAttribute('src')||e.getAttribute('href');
      try{var a=new URL(s,location.href); if(a.origin===location.origin) u.push(a.pathname);}catch(_){}
    });
    return u.filter(function(x,i,a){return a.indexOf(x)===i});
  }
  function sig(){
    return Promise.all(urls().map(function(p){
      return fetch(p,{method:'HEAD',cache:'no-store'}).then(function(r){
        return p+'|'+(r.headers.get('etag')||'')+'|'+(r.headers.get('last-modified')||'');
      }).catch(function(){return p+'|err'});
    })).then(function(a){return a.join('\n')});
  }
  function banner(){
    if(shown) return; shown=true;
    var d=document.createElement('div');
    d.setAttribute('role','alert');
    d.style.cssText='position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;background:#0c2a5e;color:#fff;border:2px solid #f6b91c;border-radius:14px;padding:10px 14px;display:flex;gap:12px;align-items:center;font:600 15px/1.3 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.35);max-width:92vw';
    d.innerHTML='<span>Please refresh, there is a new update.</span><button style="background:#f6b91c;color:#0c2a5e;border:0;border-radius:10px;padding:8px 14px;font:700 15px system-ui,sans-serif;cursor:pointer">Refresh</button>';
    d.querySelector('button').onclick=function(){location.reload()};
    document.body.appendChild(d);
  }
  function check(){
    if(busy||!navigator.onLine) return; busy=true;
    sig().then(function(s){
      busy=false;
      if(base===null){base=s;return}
      if(s===base||/\|err/.test(s)) return;
      if(document.hidden) location.reload(); else banner();
    });
  }
  function start(){
    check();
    setInterval(check,60000);
    document.addEventListener('visibilitychange',function(){
      if(document.hidden){ if(shown) location.reload(); } else check();
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
