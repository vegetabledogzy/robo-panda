// UI language is a presentation choice. The simulation does not depend on it.
const runQuery=typeof location==='undefined'?'':location.search||(location.hash||'').slice(1);
const locale=(()=>{
 const explicit=new URLSearchParams(runQuery).get('lang');
 if(['en','zh'].includes(explicit))return explicit;
 try{const saved=localStorage.getItem('robo-panda-lang');if(['en','zh'].includes(saved))return saved}catch{}
 return typeof document!=='undefined'&&document.documentElement&&typeof navigator!=='undefined'&&!/^zh/i.test(navigator.language||'zh')?'en':'zh';
})();
const en=locale==='en';
const bi=(zh,english)=>en?english:zh;
function applyLocale(dictionary){
 if(typeof document==='undefined'||!document.documentElement)return;
 document.documentElement.lang=en?'en':'zh-CN';
 if(en){
  const translate=text=>Object.hasOwn(dictionary,text.trim())?text.replace(text.trim(),()=>dictionary[text.trim()]):text;
  const nodes=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
  while(nodes.nextNode()){
   const n=nodes.currentNode;
   if(!['SCRIPT','STYLE','TEMPLATE'].includes(n.parentElement?.tagName)&&n.length<5000){
    const translated=translate(n.data);
    if(translated!==n.data)n.data=translated;
   }
  }
  for(const e of document.querySelectorAll('[title],[aria-label],[placeholder],meta[name=description]')){
   for(const name of ['title','aria-label','placeholder','content'])if(e.hasAttribute(name))e.setAttribute(name,translate(e.getAttribute(name)));
  }
 }
 for(const a of document.querySelectorAll('a[href]')){
  if(!/^(bench|tasks|platform)\.html/.test(a.getAttribute('href')))continue;
  const url=new URL(a.href);url.searchParams.set('lang',locale);a.href=url;
 }
 for(const key of document.querySelectorAll('[data-language]')){
  key.textContent=bi('English','中文');key.lang=bi('en','zh');
  key.onclick=()=>{
   const next=bi('en','zh');
   try{localStorage.setItem('robo-panda-lang',next)}catch{}
   const url=new URL(location.href);
   if(url.hash.includes('=')&&!url.search){
    const p=new URLSearchParams(url.hash.slice(1));p.set('lang',next);
    url.hash=p.toString();location.replace(url);location.reload();
   }else{url.searchParams.set('lang',next);location.replace(url)}
  };
 }
}
