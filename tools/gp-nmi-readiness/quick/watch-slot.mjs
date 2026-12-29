// Embed in the existing Watch slot or an app WebView. No live site DOM is changed.
const streams=new Map([['soul-fuel','21131'],['soul-partner','21132'],['soul-thomas','4144']]);
const base='https://deploy-preview-268--championlifechurch.netlify.app';
export function destination(stream,kind='scan'){
  const code=streams.get(stream);
  if(!code || !['scan','app','embed'].includes(kind))throw Error('Unknown Soul Fuel stream');
  const url=new URL(kind==='app'?'/q/app/':'/q/',base);
  url.searchParams.set('stream',stream);
  url.searchParams.set('fund',code);
  if(kind==='embed')url.searchParams.set('view','embed');
  return url.href;
}
export function mountWatch(root,stream){
  const doc=root.ownerDocument||root;
  const slot=root.querySelector('#soul-fuel-slot[data-soul-fuel-slot="held"]');
  const host=slot?.querySelector('[data-soul-fuel-quick-giving]');
  const player=root.querySelector('#player-shell');
  if(doc.location.origin!==base||!host||!player||!slot.hidden)throw Error('No held Watch mount');
  const frame=doc.createElement('iframe');
  frame.src=destination(stream,'embed');
  frame.title='Soul Fuel for SowGo Outreach · TEST';
  frame.setAttribute('sandbox','allow-scripts');
  frame.style.cssText='width:100%;height:460px;border:0';
  const old=slot.previousSibling, parent=slot.parentNode;
  const image=doc.createElement('img');
  image.src='/q/'+({'soul-fuel':'qr','soul-partner':'partner','soul-thomas':'thomas'}[stream])+'.svg';
  image.alt='TEST Soul Fuel link for this stream'; image.width=image.height=116;
  image.style.cssText='position:absolute;top:1rem;right:1rem;z-index:2';
  player.append(image);
  player.after(slot);
  host.replaceChildren(frame);
  slot.hidden=false;
  return ()=>{slot.hidden=true;host.replaceChildren();image.remove();parent.insertBefore(slot,old?.nextSibling??null);};
}
