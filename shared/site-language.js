import {dictionary,translateDynamic} from './translations.js?v=1742b5ab8a';
const lowerDictionary=Object.fromEntries(Object.entries(dictionary).map(([key,value])=>[key.toLowerCase(),value]));
const key='tic-tic-language';
let language='en';try{language=localStorage.getItem(key)==='zh'?'zh':'en';}catch{}
const originals=new WeakMap(),attributes=new WeakMap();
export const getLanguage=()=>language;
export function t(text){if(language!=='zh')return text;const clean=text.replace(/\s+/g,' ').trim();const translated=dictionary[clean]??lowerDictionary[clean.toLowerCase()]??translateDynamic(clean);return translated?text.replace(text.trim(),translated):text;}
function translate(root=document.body){
  if(!root)return;observer.disconnect();
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:node=>node.parentElement?.closest('script,style,code,pre,textarea,[data-no-translate],.material-symbols-outlined')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let node;while(node=walk.nextNode()){
    const previous=originals.get(node);
    const original=previous&&node.nodeValue===previous.rendered?previous.original:node.nodeValue;
    const rendered=t(original);originals.set(node,{original,rendered});if(node.nodeValue!==rendered)node.nodeValue=rendered;
  }
  root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(element=>{
    let saved=attributes.get(element)||{};
    for(const name of ['aria-label','placeholder','title'])if(element.hasAttribute(name)){
      const current=element.getAttribute(name),previous=saved[name];const original=previous&&current===previous.rendered?previous.original:current;
      const rendered=t(original);saved[name]={original,rendered};if(current!==rendered)element.setAttribute(name,rendered);
    }attributes.set(element,saved);
  });
  if(document.body)observer.observe(document.body,{childList:true,subtree:true,characterData:true});
}
const observer=new MutationObserver(()=>translate());
export function setLanguage(next){language=next==='zh'?'zh':'en';try{localStorage.setItem(key,language);}catch{}document.documentElement.lang=language==='zh'?'zh-Hans':'en';translate();window.dispatchEvent(new CustomEvent('tic-language-change',{detail:language}));document.querySelectorAll('iframe').forEach(frame=>frame.contentWindow?.postMessage({type:'tic-language',language},location.origin));}
window.addEventListener('storage',event=>{if(event.key===key)setLanguage(event.newValue)});
window.addEventListener('message',event=>{if(event.origin===location.origin&&event.data?.type==='tic-language')setLanguage(event.data.language)});
document.documentElement.lang=language==='zh'?'zh-Hans':'en';
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>translate(),{once:true});else translate();
