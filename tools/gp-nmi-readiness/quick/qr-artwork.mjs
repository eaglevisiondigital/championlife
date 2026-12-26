// Offline build helper. Only the three SVGs are served. No outbound requests.
import {readFile,writeFile} from 'node:fs/promises';
import qr from '../../../assets/js/vendor/qrcode-generator.js';
import {destination} from './watch-slot.mjs';

const streams = [
  ['soul-fuel','draft-soul.svg','SowGo Outreach One Time 21131'],
  ['soul-partner','draft-partner.svg','SowGo Outreach Monthly Partner 21132'],
  ['soul-thomas','draft-thomas.svg','St Thomas Missions Payments 4144']
];
for (const [stream,filename,title] of streams) {
  // 41 data modules plus a four-module white quiet zone on each edge.
  const symbol=qr(6,'M');
  symbol.addData(destination(stream,'scan'),'Byte');
  symbol.make();
  const n=symbol.getModuleCount();
  if (n !== 41) throw Error('Unexpected Soul Fuel QR dimensions');
  const lines=[];
  for (let y=0;y<n;y++) {
    for (let x=0;x<n;) {
      if (!symbol.isDark(y,x)) { x++; continue; }
      const start=x;
      while(x<n && symbol.isDark(y,x)) x++;
      lines.push('M'+(4+start)+' '+(4+y)+'h'+(x-start)+'v1h-'+(x-start)+'Z');
    }
  }
  const artwork=`<svg xmlns="http://www.w3.org/2000/svg" width="784" height="784" viewBox="0 0 49 49" shape-rendering="crispEdges">
<title>TEST Soul Fuel · ${title}</title>
<rect width="49" height="49" fill="#fff"/>
<path fill="#000" d="${lines.join('')}"/>
</svg>\n`;
  const file=new URL(filename,import.meta.url);
  if(process.argv.includes('--write')) await writeFile(file,artwork);
  if(await readFile(file,'utf8')!==artwork) throw Error('Regenerate '+filename+' with node qr-artwork.mjs --write');
}
