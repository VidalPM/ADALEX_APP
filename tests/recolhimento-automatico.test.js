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
  /* v27.9 — repasse devido no extrato, só mostrado */
  const ext=(a,b)=>E('(function(){var o=reportPreview,h="";reportPreview=function(t,x){h=x;};try{rptExtrato("'+a+'","'+b+'");}finally{reportPreview=o;}return h.replace(/<[^>]*>/g,"|").replace(/\\s+/g," ").replace(/[| ]{2,}/g,"|");})()');
  await E('priv().cashOpening=0;priv().contribs=[{id:"a",date:"2026-12-06",value:200,type:"Dízimos",name:"Ana"},{id:"b",date:"2026-12-13",value:60,type:'+reg+'},{id:"c",date:"2026-12-13",value:500,type:"Ofertas › Oferta missionária"},{id:"d",date:"2026-12-20",value:80,type:"Dízimos",name:"Bia",pend:true},{id:"n",date:"2026-11-20",value:300,type:"Dízimos",name:"Bia"}];priv().expenses=[{id:"m",date:"2026-12-14",value:20,cat:GC_CAT},{id:"l",date:"2026-12-15",value:40,cat:"Água"}];priv().gcClosed={};0');
  const R=v=>'R\\$.'+v,antes=await E('JSON.stringify(expenses())');
  h=await ext('2026-12-01','2026-12-31');
  ok(new RegExp('TOTAIS\\|'+R('760,00')+'\\|'+R('60,00')+'\\|'+R('1\\.000,00')+'\\|\\(−\\) Repasse devido ao Caixa Geral\\|50% de '+R('260,00')+'.*= '+R('130,00')+' • já repassado '+R('20,00')+'\\|'+R('110,00')+'\\|TOTAIS JÁ DESCONTADO O REPASSE\\|'+R('760,00')+'\\|'+R('170,00')+'\\|'+R('890,00')).test(h),'extrato: totais, repasse devido (110) e totais descontados: '+h.slice(h.indexOf('TOTAIS'),h.indexOf('TOTAIS')+420));
  h=h.slice(h.indexOf('Resumo do período'));ok(new RegExp('Saldo anterior\\|'+R('300,00')+'\\|\\(\\+\\) Entrou no período\\|'+R('760,00')+'\\|\\(−\\) Saiu em despesas\\|inclui '+R('20,00')+' de repasse ao Caixa Geral já lançado\\|'+R('60,00')+'\\|TOTAL BRUTO\\|'+R('1\\.000,00')+'\\|\\(−\\) Valor para repasse ao Caixa Geral\\|'+R('110,00')+'\\|TOTAL JÁ DEDUZIDO O REPASSE\\|'+R('890,00')).test(h),'resumo no final: '+h.slice(0,420));
  await E('contribs().push({id:"oe",date:"2026-12-27",value:70,type:"Ofertas › Ofertas especiais"});0');h=await ext('2026-12-01','2026-12-31');
  ok(new RegExp('\\|'+R('110,00')+'\\|TOTAIS JÁ').test(h)&&new RegExp('inclui '+R('70,00')+' de ofertas especiais').test(h)&&new RegExp('TOTAL JÁ DEDUZIDO O REPASSE\\|'+R('960,00')).test(h),'oferta especial entra no total e não gera repasse');
  if(process.env.SHOT){await E('rptExtrato("2026-12-01","2026-12-31");0');await T.p.waitForTimeout(600);await T.p.screenshot({path:'/tmp/ext.png',fullPage:true});await E(CLOSE+'0');}
  await E('priv().contribs=contribs().filter(function(c){return c.id!=="oe"});0');
  ok(await E('JSON.stringify(expenses())')===antes,'o extrato não lança saída');
  h=await ext('2026-12-01','2026-12-10');ok(new RegExp('Repasse devido.*= '+R('100,00')+'\\|'+R('100,00')).test(h),'até o dia 10: só o que entrou até ali');
  await E('expenses().push({id:"g",date:"2026-12-31",value:110,cat:GC_CAT,gcAuto:true,gcYm:"2026-12",gcDone:"x"});priv().gcClosed={"2026-12":{at:"2026-12-31"}};contribs().push({id:"j",date:"2027-01-03",value:100,type:"Dízimos",name:"Ana"});0');
  h=await ext('2026-12-01','2026-12-31');ok(new RegExp('já repassado '+R('130,00')+'\\|'+R('0,00')+'\\|TOTAIS JÁ').test(h),'mês fechado: não desconta o repasse duas vezes');
  h=await ext('2027-01-01','2027-01-31');ok(new RegExp('já repassado '+R('130,00')+'\\|'+R('50,00')+'\\|TOTAIS JÁ').test(h),'janeiro: só os 50 que faltam');
  await E('priv().expenses=expenses().filter(function(x){return x.id!=="g"});priv().gcClosed={};0');h=await ext('2027-01-01','2027-01-31');ok(new RegExp('\\|'+R('160,00')+'\\|TOTAIS JÁ').test(h),'dezembro em aberto continua devido no extrato de janeiro');
  h=await ext('2026-11-01','2026-11-30');ok(!/Repasse devido|para repasse/.test(h)&&/TOTAL BRUTO/.test(h),'meses anteriores a dezembro/2026 ficam como estavam');
  /* v27.10 — retrato ou paisagem */
  const fl=async()=>{await T.p.waitForTimeout(700);return E('(function(){var d=document.querySelector("[data-rp-o]").closest("dialog"),f=d.querySelector("[data-rp]");return (f.srcdoc.match(/@page\\s*\\{[^}]*size:[^;}]*/)||[""])[0]+"|"+d.querySelector("[data-rp-o][aria-pressed=true]").getAttribute("data-rp-o")})()');};
  await E(CLOSE+'localStorage.removeItem("adalex_rpt_folha_extrato");rptExtrato("2026-12-01","2026-12-31");0');const f1=await fl();
  await E('document.querySelector("[data-rp-o=landscape]").click();0');const f2=await fl();if(process.env.SHOT) await T.p.screenshot({path:'/tmp/pais.png'});
  ok(/portrait$/.test(f1)&&/landscape$/.test(f2)&&f1.split('|')[0]!==f2.split('|')[0],'extrato: escolhe retrato ou paisagem: '+f1+' → '+f2);
  await E(CLOSE+'rptExtrato("2026-12-01","2026-12-31");0');ok(await fl()===f2,'a escolha da folha fica lembrada');
  await finish(T,'recolhimento-automatico');})();
