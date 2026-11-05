import {getLanguage,setLanguage,t} from './site-language.js?v=1742b5ab8a';

const root=new URL('../',import.meta.url);
const routes=[['home','Home',''],['team','Our team','team/'],['pricing','Pricing','pricing/'],['demo','App Demo','demo/'],['product','The product','product/']];
const current=routes.find(([, ,path])=>path&&location.pathname.includes('/'+path))?.[0]||'home';
document.documentElement.dataset.ticPage=current;
if(!document.querySelector('link[href*="/shared/site-menu.css"]')){const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('site-menu.css'+new URL(import.meta.url).search,import.meta.url);document.head.append(css);}
class TicSiteMenu extends HTMLElement{
  constructor(){super();this.attachShadow({mode:'open'});}
  connectedCallback(){
    this.render();this.changed=()=>this.render();window.addEventListener('tic-language-change',this.changed);
    this.outside=event=>{if(!event.composedPath().includes(this))this.close();};document.addEventListener('click',this.outside);
  }
  disconnectedCallback(){window.removeEventListener('tic-language-change',this.changed);document.removeEventListener('click',this.outside);}
  close(){this.shadowRoot.querySelector('header')?.classList.remove('open');this.shadowRoot.querySelector('.toggle')?.setAttribute('aria-expanded','false');}
  render(){
    const lang=getLanguage();
    this.shadowRoot.innerHTML=`<style>
      :host{position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:1000;display:block;width:max-content;max-width:calc(100% - 32px);font:13px/1.3 Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#15324d}
      *{box-sizing:border-box}a,button{-webkit-tap-highlight-color:transparent}button{font:inherit;cursor:pointer;color:inherit}a{color:inherit;text-decoration:none}button:focus-visible,a:focus-visible{outline:2px solid #087fe7;outline-offset:3px}
      header{position:relative;display:flex;align-items:center;gap:24px;padding:8px 12px 8px 17px;min-height:58px;border:1px solid rgba(0,0,0,.1);border-radius:18px;background:rgba(255,255,255,.68);backdrop-filter:blur(50px) saturate(1.45);-webkit-backdrop-filter:blur(50px) saturate(1.45);box-shadow:inset 0 4px 4px rgba(255,255,255,.5),0 10px 35px rgba(20,60,90,.09)}
      header::before{content:'';pointer-events:none;position:absolute;inset:0;border-radius:inherit;border:1px solid rgba(255,255,255,.65)}
      .brand{display:flex;align-items:center;gap:8px;flex:none}.symbol,.name{position:relative;overflow:hidden;display:block;flex:none}.symbol{width:23px;height:34px}.name{width:auto;height:auto;font-size:23px;line-height:1;font-weight:700;letter-spacing:-1.2px;color:#15324d}.brand img{position:absolute;max-width:none;filter:url('${new URL('logo-filter.svg#paper-to-alpha',import.meta.url)}')}.symbol img{width:100px;height:100px;left:-39px;top:-20px}.name img{width:154px;height:154px;left:-22px;top:-88px}
      nav{display:flex;gap:4px;align-items:center}.nav-link{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:10px;padding:12px 14px;border-radius:12px;white-space:nowrap;color:#4e677b;transition:color .2s,box-shadow .2s}.nav-link::before{content:'';position:absolute;inset:-30%;border-radius:50%;background:rgba(255,255,255,.85);z-index:-1;transform:translateY(80%) scale(.5);transition:transform .4s cubic-bezier(.22,1,.36,1)}.nav-link:hover::before,.nav-link:focus-visible::before{transform:translateY(0) scale(1)}.nav-link:hover{color:#15324d}.nav-link[aria-current]{color:#087fe7;background:rgba(255,255,255,.56);box-shadow:inset 0 2px 3px #fff9,0 1px 6px #15324d0a}.arrow{display:none}
      .languages{display:flex;align-items:center;gap:2px;border-left:1px solid #15324d18;padding-left:12px}.languages button{padding:7px 8px;border:0;background:transparent;border-radius:9px;font-size:11px;color:#62798b}.languages [aria-pressed=true]{background:#fff9;color:#15324d;box-shadow:inset 0 2px 3px #fff9}.toggle{display:none;border:0;background:#ffffff50;border-radius:10px;width:36px;height:36px;align-items:center;justify-content:center}.toggle svg{width:19px;height:19px}
      @media(max-width:800px){:host{width:calc(100% - 28px);max-width:480px;top:14px}header{gap:10px;padding:8px 11px 8px 15px}.brand{margin-right:auto}.languages{padding-left:7px}.toggle{display:flex}nav{display:none;position:absolute;left:0;right:0;top:calc(100% + 10px);padding:8px;flex-direction:column;background:rgba(245,251,255,.98);border:1px solid #15324d15;border-radius:18px;box-shadow:inset 0 4px 4px #fff8,0 12px 35px #15324d18}.open nav{display:flex}.nav-link{width:100%;justify-content:space-between;padding:13px 16px}.arrow{display:block}.languages button{min-height:32px}}
      @media(prefers-reduced-motion:reduce){*{transition:none!important}}
    </style><header><a class="brand" href="${root}" aria-label="${t('Tic Tic home')}"><span class="symbol"><img src="${new URL('conphoto.png',import.meta.url)}" alt=""/></span><span class="name" data-no-translate>TicTic</span></a><nav aria-label="${t('Main navigation')}">${routes.map(([id,label,path])=>`<a class="nav-link" href="${new URL(path,root)}" ${current===id?'aria-current="page"':''}>${t(label)}<span class="arrow" aria-hidden="true">↗</span></a>`).join('')}</nav><div class="languages" role="group" aria-label="${t('Language')}"><button data-lang="en" aria-pressed="${lang==='en'}" lang="en">EN</button><button data-lang="zh" aria-pressed="${lang==='zh'}" lang="zh-Hans">中文</button></div><button class="toggle" aria-label="${t('Open navigation')}" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></header>`;
    this.shadowRoot.querySelectorAll('[data-lang]').forEach(button=>button.addEventListener('click',()=>{setLanguage(button.dataset.lang);this.shadowRoot.querySelector(`[data-lang="${button.dataset.lang}"]`)?.focus();}));
    this.shadowRoot.querySelector('.toggle').addEventListener('click',event=>{const open=this.shadowRoot.querySelector('header').classList.toggle('open');event.currentTarget.setAttribute('aria-expanded',String(open));});
    this.shadowRoot.onkeydown=event=>{if(event.key==='Escape'){this.close();this.shadowRoot.querySelector('.toggle')?.focus();}};
  }
}
if(!customElements.get('tic-site-menu'))customElements.define('tic-site-menu',TicSiteMenu);
// Only presentation cards opt in. The mini-program keeps its own source motion.
function markCards(){
  // Pricing already reveals its contents. Stacking another opacity animation on
  // its tall cards leaves their text washed out until the whole card is in view.
  if(current==='pricing')return;
  document.querySelectorAll('article,.feature-card,.glass-card,.reuse-card,.company-card,.impact-card').forEach(el=>el.setAttribute('data-scroll-reveal',''));
}
function mountMenu(){
  if(!document.querySelector('tic-site-menu'))document.body.prepend(document.createElement('tic-site-menu'));
  markCards();new MutationObserver(markCards).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountMenu,{once:true});else mountMenu();
