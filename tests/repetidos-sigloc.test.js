const {openApp,finish}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok}=T;
 await E(`(function(){var P=priv();P.sgDesde="2026-12-01";P.contribs=(P.contribs||[]).concat([{id:"r1",date:"2026-12-07",value:50,type:"Dízimos",name:"Maria da Silva"},{id:"r2",date:"2026-12-21",value:50,type:"Dízimos",name:"MARIA DA SILVA"},{id:"r3",date:"2026-12-21",value:60,type:"Dízimos",name:"Maria da Silva"}]);})()`);
 let g=await E('window.__adxRepGroups?1:0');
 if(!g){await E('A.tesLanc&&A.tesLanc()');}
 g=await E('JSON.stringify(window.__adxRepGroups().map(function(x){return x.map(function(o){return o.r.id;})}))');
 ok(/\["r1","r2"\]/.test(g)&&!/r3/.test(g),'repetidos: mesmo nome e valor no mês '+g);
 await E('window.__adxRepDlg()');
 await E('document.querySelector("[data-rp-ign=\\"in:r2\\"]").click()');
 ok(await E('!!(contribs().filter(function(c){return c.id==="r2"})[0].sg.ign)'),'⛔ marca para não ir ao Sigloc');
 ok(await E('window.__adxRepGroups().length===0'),'grupo resolvido sai da lista');
 await finish(T,'repetidos-sigloc');})();
