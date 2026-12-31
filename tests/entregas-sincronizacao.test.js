/* v23.0 (Edson, 31/12: "entreguei mais da metade dos envelopes e se perdeu o registro"):
   marcações de entrega feitas em dois aparelhos se juntam; cópia do aparelho devolve entregas que faltam. */
const {openApp,finish,CLOSE}=require('./_lib.js');
const fs=require('fs'),path=require('path');
(async()=>{const T=await openApp();const {E,ok}=T;
  await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};0');
  const r=JSON.parse(await E('var base={envDeliv:{items:{t1:{p:"2026-12-20"}},hist:[]}};var L={envDeliv:{items:{t1:{p:"2026-12-20",d:"2026-12-28"},t2:{p:"2026-12-20",d:"2026-12-28"}},hist:[]}};var R={envDeliv:{items:{t1:{p:"2026-12-20"},t3:{p:"2026-12-21",d:"2026-12-29"}},hist:[]}};JSON.stringify(syncMerge(sigOf(base),L,R))'));
  const I=r.envDeliv.items;
  ok(I.t1&&I.t1.d&&I.t2&&I.t2.d&&I.t3&&I.t3.d,'entregas marcadas em dois aparelhos se juntam (nenhuma se perde)');
  const m=JSON.parse(await E('priv().tithers=[{id:"t9",name:"Ana Souza",envelope:"9"}];priv().envDeliv={items:{},hist:[]};JSON.stringify(dcMissing(priv(),{envDeliv:{items:{t9:{p:"2026-12-20",d:"2026-12-28"}}}}))'));
  ok(m.length&&m[0].k==="envDeliv"&&m[0].items[0].id==="t9",'cópia do aparelho mostra a entrega que falta');
  const gs=fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8');
  ok(/'envDeliv', 'envTpls'/.test(gs)&&/'gcClosed', 'gcAutoOff'/.test(gs),'senha da Tesouraria sincroniza entregas, modelos de envelope e fechamento do caixa');
  await finish(T,'entregas-sincronizacao');})();
