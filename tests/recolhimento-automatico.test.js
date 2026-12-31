/* v21.5/v22.1: repasse dos 50% ao Caixa Geral. Desde 22.1 (Edson, 31/12): durante o mês é só CALCULADO e mostrado
   (não entra nas saídas nem tira do saldo); no 🔒 Fechar o caixa do mês o repasse é lançado e sai do saldo.
     node tests/recolhimento-automatico.test.js   (dados de mentira, sem servidor) */
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok}=T;
  await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};var P=priv();P.contribs=[];P.expenses=[];delete P.gcAutoOff;delete P.gcClosed;P.gcPct=50;0');
  const auto=ym=>E('JSON.stringify(expenses().filter(function(x){return x.gcAuto&&x.gcYm==="'+ym+'";}))').then(JSON.parse);
  const falta=ym=>E('gcFalta("'+ym+'").need');
  const card=()=>E('gcCardHtml("2026-12",contribs().filter(function(c){return ymOf(c.date)==="2026-12";}),expenses().filter(function(x){return ymOf(x.date)==="2026-12";}))');
  const reg='cmRegCat()';
  /* saída automática antiga (versões até 22.0) de mês aberto é retirada */
  await E('expenses().push({id:"exgcold",date:"2026-12-06",value:999,cat:GC_CAT,desc:"Valor a repassar ao Caixa Geral",gcYm:"2026-12",gcAuto:true});privTouch();0');
  ok((await auto('2026-12')).length===0,'saída automática de mês aberto (versão antiga) sai das saídas');
  await E('newContrib({date:"2026-12-06",value:200,type:"Dízimos",name:"Ana"});0');
  ok((await auto('2026-12')).length===0&&await falta('2026-12')===100,'dízimo de 200: repasse de 100 só calculado, sem saída');
  await E('newContrib({date:"2026-12-13",value:60,type:'+reg+',name:""});0');
  ok(await falta('2026-12')===130,'oferta regular de 60 ajusta o cálculo para 130');
  await E('newContrib({date:"2026-12-13",value:500,type:"Ofertas › Oferta missionária",name:""});0');
  ok(await falta('2026-12')===130,'oferta missionária não entra na base');
  await E('expenses().push({id:"exman",date:"2026-12-14",value:20,cat:GC_CAT,desc:"manual"});privTouch();0');
  ok(await falta('2026-12')===110,'recolhimento manual já lançado é descontado');
  ok(await E('expenses().some(function(x){return x.id==="exman";})'),'recolhimento manual é mantido');
  let h=await card();
  ok(h.indexOf("Valor a repassar ao Caixa Geral")>=0&&h.indexOf("só cálculo")>=0&&h.indexOf("data-gc-close")>=0,'cartão mostra o valor a repassar (só cálculo) e 🔒 Fechar o caixa do mês');
  await E('ui.page="tesouraria";render();0');
  await E('var b=document.createElement("button");b.setAttribute("data-gc-close","2026-12");document.body.appendChild(b);openConfirm=function(m,f){f();};b.click();b.remove();0');
  let c=await auto('2026-12');
  ok(c.length===1&&/^Valor repassado ao Caixa Geral/.test(c[0].desc)&&c[0].value===110&&!!c[0].gcDone,'ao fechar, o repasse de 110 é lançado nas saídas (sai do saldo)');
  await E('newContrib({date:"2026-12-22",value:100,type:"Dízimos",name:"Ana"});0');
  ok((await auto('2026-12'))[0].value===110,'mês fechado não é mais ajustado sozinho');
  ok((await card()).indexOf("Valor repassado ao Caixa Geral")>=0,'cartão mostra valor repassado');
  await E('var b=document.createElement("button");b.setAttribute("data-gc-open","2026-12");document.body.appendChild(b);b.click();b.remove();0');
  ok((await auto('2026-12')).length===0&&await falta('2026-12')===160,'reabrir tira o repasse das saídas e volta a só calcular (160)');
  await E('newContrib({date:"2026-11-20",value:300,type:"Dízimos",name:"Bia"});0');
  ok((await auto('2026-11')).length===0,'meses anteriores a dezembro/2026 não são mexidos');
  ok(await E('expenses().some(function(x){return x.id==="exman";})'),'recolhimento manual continua depois de fechar e reabrir');
  await finish(T,'recolhimento-automatico');})();
