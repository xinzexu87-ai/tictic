import {getLanguage,setLanguage,t} from './site-language.js?v=3604f906ae';

/* Shared chrome for all five pages: a quiet fixed header (logo left, spaced
   uppercase links right, full-screen menu on small screens) and one footer. */
const root=new URL('../',import.meta.url);
const routes=[['home','Home',''],['team','Our team','team/'],['pricing','Pricing','pricing/'],['demo','App Demo','demo/'],['product','The product','product/']];
const current=routes.find(([, ,path])=>path&&location.pathname.includes('/'+path))?.[0]||'home';
document.documentElement.dataset.ticPage=current;
if(!document.querySelector('link[href*="/shared/site-menu.css"]')){
  const css=document.createElement('link');css.rel='stylesheet';
  css.href=new URL('site-menu.css'+new URL(import.meta.url).search,import.meta.url);document.head.append(css);
}
// Web fonts, requested without blocking rendering. Pages may already carry the same <link data-fonts>.
if(!document.querySelector('link[data-fonts]')){const fonts=document.createElement('link');fonts.rel='stylesheet';fonts.dataset.fonts='';fonts.href='https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,100..900&family=Inter:opsz,wght@14..32,400..700&display=swap';document.head.append(fonts);}
const symbol=new URL('conphoto.png',import.meta.url),filter=new URL('logo-filter.svg#paper-to-alpha',import.meta.url);
const logo=label=>`<a class="brand" href="${root}" aria-label="${label}"><span class="symbol"><img src="${symbol}" alt=""></span><span class="word" data-no-translate>Tic Tic</span></a>`;

class TicSiteMenu extends HTMLElement{
  constructor(){
    super();this.attachShadow({mode:'open'});this.open=false;this.lastY=0;this.focused=false;
    // Keyboard users always see the header they are tabbing through.
    this.shadowRoot.addEventListener('focusin',()=>{this.focused=true;this.shadowRoot.querySelector('.bar')?.classList.remove('tucked');});
    this.shadowRoot.addEventListener('focusout',()=>{this.focused=false;});
  }
  connectedCallback(){
    this.render();
    this.changed=()=>this.render();
    window.addEventListener('tic-language-change',this.changed);
    this.onScroll=()=>{
      const y=window.scrollY,bar=this.shadowRoot.querySelector('.bar');
      if(!bar||this.open)return;
      // Interactive areas marked data-header-clear (the 3D explorer, the phone
      // demo) are never covered: the header steps aside while they reach the top.
      const h=bar.offsetHeight||64;
      const covering=!this.focused&&[...document.querySelectorAll('[data-header-clear]')].some(el=>{const r=el.getBoundingClientRect();return r.top<h&&r.bottom>h;});
      // Otherwise hide while reading downwards and return as soon as the reader scrolls up.
      if(covering)bar.classList.add('tucked');
      else if(y<140||y<this.lastY-2)bar.classList.remove('tucked');
      else if(y>this.lastY+2&&!this.focused)bar.classList.add('tucked');
      bar.classList.toggle('scrolled',y>12);
      this.lastY=y;
    };
    window.addEventListener('scroll',this.onScroll,{passive:true});
    window.addEventListener('resize',this.onScroll,{passive:true});
    this.keys=e=>{if(e.key==='Escape'&&this.open)this.toggle(false);};
    document.addEventListener('keydown',this.keys);
  }
  disconnectedCallback(){
    window.removeEventListener('tic-language-change',this.changed);
    window.removeEventListener('scroll',this.onScroll);
    window.removeEventListener('resize',this.onScroll);
    document.removeEventListener('keydown',this.keys);
  }
  toggle(force){
    this.open=force??!this.open;
    const s=this.shadowRoot;
    s.querySelector('.overlay').toggleAttribute('hidden',!this.open);
    s.querySelector('.bar').classList.toggle('is-open',this.open);
    const button=s.querySelector('.menu-toggle');
    button.setAttribute('aria-expanded',String(this.open));
    button.textContent=t(this.open?'Close':'Menu');
    document.documentElement.classList.toggle('tt-menu-open',this.open);
    if(this.open)s.querySelector('.overlay a')?.focus();else button.focus();
  }
  render(){
    const lang=getLanguage(),open=this.open;
    const links=cls=>routes.map(([id,label,path])=>`<a class="${cls}" href="${new URL(path,root)}"${current===id?' aria-current="page"':''}>${t(label)}</a>`).join('');
    const languages=`<div class="lang" role="group" aria-label="${t('Language')}"><button data-lang="en" aria-pressed="${lang==='en'}" lang="en">EN</button><button data-lang="zh" aria-pressed="${lang==='zh'}" lang="zh-Hans">中文</button></div>`;
    this.shadowRoot.innerHTML=`<style>
      :host{position:fixed;inset:0 0 auto 0;z-index:1000;display:block;color:var(--tt-ink,#181520);font-family:var(--tt-text,Inter,sans-serif)}
      *{box-sizing:border-box}
      a,button{color:inherit;-webkit-tap-highlight-color:transparent}
      a{text-decoration:none}
      button{font:inherit;background:none;border:0;padding:0;cursor:pointer}
      :focus-visible{outline:2px solid currentColor;outline-offset:4px}
      .bar{position:relative;z-index:2;display:flex;align-items:center;gap:32px;padding:22px var(--tt-pad,20px);transition:transform .55s var(--tt-ease,cubic-bezier(.22,1,.36,1)),background-color .3s}
      .bar.tucked{transform:translateY(-110%)}
      /* Once the page moves, the header gets its own glass so it never sits bare on top of text. */
      .bar.scrolled:not(.is-open){background:rgba(201,210,231,.84);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2)}
      .brand{display:flex;align-items:center;gap:8px;flex:none;margin-right:auto}
      .symbol{position:relative;overflow:hidden;display:block;width:18px;height:27px;flex:none}
      .symbol img{position:absolute;max-width:none;width:79px;height:79px;left:-31px;top:-16px;filter:url('${filter}')}
      .word{font-family:var(--tt-display,sans-serif);font-stretch:118%;font-weight:640;font-size:20px;line-height:1;letter-spacing:.01em;text-transform:uppercase;white-space:nowrap}
      .links{display:flex;align-items:center;justify-content:space-between;gap:28px;width:min(56vw,760px)}
      .link{position:relative;padding:4px 0 5px;font-size:14px;line-height:14px;font-weight:500;letter-spacing:.02em;text-transform:uppercase;white-space:nowrap}
      .link::after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:currentColor;transform:scaleX(0);transform-origin:right;transition:transform .45s var(--tt-ease,cubic-bezier(.22,1,.36,1))}
      .link:hover::after,.link:focus-visible::after,.link[aria-current]::after{transform:scaleX(1);transform-origin:left}
      .lang{display:flex;align-items:center;gap:12px;flex:none}
      .lang button{font-size:12px;letter-spacing:.02em;font-weight:500;opacity:.45;transition:opacity .2s}
      .lang button:hover,.lang [aria-pressed=true]{opacity:1}
      .menu-toggle{display:none;font-size:14px;font-weight:500;letter-spacing:.02em;text-transform:uppercase}
      .overlay{position:fixed;inset:0;z-index:1;display:flex;flex-direction:column;justify-content:space-between;padding:110px var(--tt-pad,20px) 32px;background:var(--tt-bg-2,#dde3ef);animation:in .45s var(--tt-ease,cubic-bezier(.22,1,.36,1))}
      .overlay[hidden]{display:none}
      .overlay nav{display:flex;flex-direction:column;gap:6px}
      .big{font-family:var(--tt-display,sans-serif);font-stretch:118%;font-weight:360;font-size:clamp(30px,8.6vw,56px);line-height:1.12;text-transform:uppercase}
      .big[aria-current]{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:8px}
      .overlay .lang{gap:18px}.overlay .lang button{font-size:14px}
      @keyframes in{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}
      @media(max-width:900px){
        .links,.bar>.lang{display:none}
        .menu-toggle{display:block;min-height:40px;min-width:44px;text-align:right}
        .bar{padding-block:16px}
      }
      @media(prefers-reduced-motion:reduce){.bar,.link::after,.overlay{transition:none;animation:none}}
    </style>
    <header class="bar${open?' is-open':''}">
      ${logo(t('Tic Tic home'))}
      <nav class="links" aria-label="${t('Main navigation')}">${links('link')}</nav>
      ${languages}
      <button class="menu-toggle" aria-expanded="${open}" aria-controls="tt-overlay">${t(open?'Close':'Menu')}</button>
    </header>
    <div class="overlay" id="tt-overlay"${open?'':' hidden'}>
      <nav aria-label="${t('Main navigation')}">${links('big')}</nav>
      ${languages}
    </div>`;
    const s=this.shadowRoot;
    s.querySelectorAll('[data-lang]').forEach(button=>button.addEventListener('click',()=>{
      setLanguage(button.dataset.lang);
      s.querySelector(`.bar [data-lang="${button.dataset.lang}"],.overlay:not([hidden]) [data-lang="${button.dataset.lang}"]`)?.focus();
    }));
    s.querySelector('.menu-toggle').addEventListener('click',()=>this.toggle());
    s.querySelectorAll('.overlay a').forEach(a=>a.addEventListener('click',()=>this.toggle(false)));
  }
}
if(!customElements.get('tic-site-menu'))customElements.define('tic-site-menu',TicSiteMenu);

/* Light-DOM footer so the language observer translates it like page copy. */
class TicSiteFooter extends HTMLElement{
  connectedCallback(){
    if(this.dataset.ready)return;this.dataset.ready='1';
    const link=([id,label,path])=>`<a href="${new URL(path,root)}"${current===id?' aria-current="page"':''}>${label}</a>`;
    this.innerHTML=`<footer class="tt-footer">
      <nav class="tt-footer-links" aria-label="Footer">${routes.map(link).join('')}</nav>
      <div class="tt-footer-credits">
        <p>Reuse films from Pexels by <a href="https://www.pexels.com/video/video-of-person-watering-the-plants-4725528/" target="_blank" rel="noopener">Kaboompics</a> and <a href="https://www.pexels.com/video/floor-being-mopped-6195524/" target="_blank" rel="noopener">Tima Miroshnichenko</a>, used under the <a href="https://www.pexels.com/license/" target="_blank" rel="noopener">Pexels License</a>.</p>
        <p>Product images are renders of a device in development.</p>
      </div>
      <div class="tt-footer-note">
        <p>Every drop counts.</p>
        <p>Tic Tic is a water-saving shower attachment in development. Orders are not open yet.</p>
      </div>
      <div class="tt-footer-base">
        ${logo('Tic Tic home')}
        <svg class="tt-pixel-drop" viewBox="0 0 7 9" aria-hidden="true"><path d="M3 0h1v1h1v2h1v2h1v3H6v1H1V8H0V5h1V3h1V1h1z"/></svg>
      </div>
    </footer>`;
  }
}
if(!customElements.get('tic-site-footer'))customElements.define('tic-site-footer',TicSiteFooter);

function mountMenu(){
  if(!document.body)return;
  if(!document.querySelector('tic-site-menu'))document.body.prepend(document.createElement('tic-site-menu'));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountMenu,{once:true});else mountMenu();
