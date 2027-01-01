/* v27.2 — dízimo recebido ou pendente: total, sem pendentes e pendente; nomes na lista mesmo pendentes; caixa só com o recebido. */
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok,p}=T;const w=ms=>p.waitForTimeout(ms);
  await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};var P=priv();P.cashOpening=0;P.expenses=[];P.contribs=[];P.tithers=[{id:"t1",name:"Ana Teste da Silva",userId:"u_t2",envelope:"1",status:"Ativo"},{id:"t2",name:"Bruno Teste Souza",userId:"u_t3",envelope:"2",status:"Ativo"}];window.__rp=[];reportPreview=openReport=reportPreview=function(t,h){window.__rp.push([t,h]);};0');
  const cat=await E('catFlat(finTree("in")).filter(gcIsDiz)[0]');
  const n$=s=>s.replace(/\u00a0/g,' ');
  /* lançar pela ficha */
  const lanca=async(nome,val,pend)=>{await E(CLOSE+'openCollectManual();0');await w(200);
    await E(`(function(){var d=document.querySelector("dialog[open]"),f=function(q,v,ev){var e=d.querySelector(q);e.value=v;e.dispatchEvent(new Event(ev||"input",{bubbles:true}));};f("#cm_who",${JSON.stringify(nome)});f("#cm_val","${val}");f("#cm_date","2026-12-20","change");f("#cm_type",${JSON.stringify(cat)},"change");window.__vis=d.querySelector("[data-st-block]").style.display!=="none";
      if(${pend}){var r=d.querySelector('input[name=dz_st][value=pend]');r.checked=true;r.dispatchEvent(new Event("change",{bubbles:true}));}d.querySelector("[data-cm-save]").click();})()`);await w(500);};
  await lanca('Ana Teste da Silva','100',false);ok(await E('window.__vis&&contribs().length===1&&!("pend" in contribs()[0])'),'opção aparece no dízimo; o padrão é Recebido e grava como antes');
  await lanca('Bruno Teste Souza','60',true);ok(await E('contribs().length===2&&contribs()[1].pend===true'),'lança como pendente');
  ok(await E('(function(){openCollectManual();var d=[].slice.call(document.querySelectorAll("dialog[open]")).pop(),t=d.querySelector("#cm_type");var o=[].filter.call(t.options,function(o){return o.value&&!isDizimo({type:o.value})})[0];t.value=o.value;t.dispatchEvent(new Event("change",{bubbles:true}));return d.querySelector("[data-st-block]").style.display==="none"})()'),'oferta não mostra a opção');
  await E(CLOSE+'0');
  const soma=(h,tot,rec,pen)=>{h=n$(h);return new RegExp('Total geral[^R]*R\\$ '+tot+',00').test(h)&&new RegExp('sem os pendentes[^R]*R\\$ '+rec+',00').test(h)&&new RegExp('Total pendente[^R]*R\\$ '+pen+',00').test(h);};
  const rel=async js=>{await E('window.__rp=[];'+js+';0');return E('window.__rp[0][1]');};
  let h=await rel('rptDizimistas2("2026-12","completo")');ok(soma(h,160,100,60),'dizimistas (completo): total, sem pendentes e pendente');ok((x=>/✅ Devolveram \(2\)/.test(x)&&/Ana Teste/.test(x.split('⏳ Não devolveram')[0])&&/Bruno Teste/.test(x.split('⏳ Não devolveram')[0])&&!/Bruno Teste/.test(x.split('⏳ Não devolveram')[1]))(h.slice(h.indexOf('👥 Membros'))),'nome do pendente sai entre os dizimistas do mês');
  h=await rel('rptDizimistas2("2026-12","devolveram")');ok(soma(h,160,100,60)&&/Bruno Teste/.test(h)&&!/⏳ pendente/.test(h),'lista "só quem devolveu": nomes de todos, sem marcar quem está pendente');
  h=await rel('rptDizimistas2("2026-12","nao")');ok(!/Bruno Teste/.test(h),'pendente não aparece em "não devolveu"');
  h=await rel('dgMonthReport("2026-12")');ok(soma(h,160,100,60)&&/Entradas<b>R\$\s100,00/.test(h),'relatório financeiro do mês: três somas; entradas do caixa só o recebido');
  h=await rel('dgTitheMonth("2026-12",false)');ok(soma(h,160,100,60)&&/Bruno Teste/.test(h),'relatório do dirigente');
  h=await rel('rptExtrato("2026-12-01","2026-12-31")');ok(/Saldo final<b>R\$\s100,00/.test(h)&&soma(h,160,100,60),'extrato: saldo sem o pendente, que sai em quadro próprio');
  ok(await E('lcMonthRows("2026-12").fim===100&&lcMonthRows("2026-12").rows.length===1&&/pendentes/.test(lcMonthInner("2026-12",false))'),'livro caixa só com o recebido');
  ok(await E('gcFalta("2026-12").g.base===100'),'repasse ao Caixa Geral calculado sobre o recebido');
  ok(await E('window.__adxLemb.faltam("2026-12").length===0'),'quem está pendente não recebe a lembrança do dízimo');
  ok(await E('lcOn=function(){return true};lcCred=function(){return "x"};LC.busy=true;LC.q=[];LC.keys={};lcQueue("in",contribs()[1]);var a=LC.q.length;lcQueue("in",contribs()[0]);a===0&&LC.q.length===1'),'comprovante do pendente não vai para o livro caixa do Drive');
  await E('LC.q=[];lcOn=function(){return false};0');
  ok(/PENDENTE/.test(await E('receiptWaText(contribs()[1])')),'mensagem do WhatsApp diz que está pendente');
  /* todos os lançamentos + baixa */
  await E('A.tesLanc();document.querySelector("#ln_from").value="2026-12-01";document.querySelector("#ln_to").value="2026-12-31";document.querySelector("#ln_kind").value="pend";document.querySelector("#ln_kind").dispatchEvent(new Event("change",{bubbles:true}));0');
  ok(await E('var t=document.querySelector("[data-ln-list]").innerText;/Bruno/.test(t)&&!/Ana Teste/.test(t)&&/PENDENTE/.test(t)'),'filtro Só dízimos pendentes');
  await E(CLOSE+'A.dzPendentes();document.querySelector("[data-pd-ok]").click();document.querySelector("#rb_date").value="2027-01-03";document.querySelector("[data-rb-ok]").click();0');await w(500);
  ok(await E('var c=contribs()[1];!("pend" in c)&&c.rec.date==="2027-01-03"&&c.date==="2026-12-20"&&c.ed.length===1&&c.ed[0].antes.pend===true'),'dar baixa: vira recebido, guarda a data e fica no mês do lançamento');
  h=await rel('rptDizimistas2("2026-12","completo")');ok(soma(h,160,160,0)&&await E('lcMonthRows("2026-12").fim===160'),'depois da baixa entra no caixa');
  /* editar volta para pendente */
  await E(CLOSE+'A.tesLanc();document.querySelector("#ln_from").value="2026-12-01";document.querySelector("#ln_to").value="2026-12-31";document.querySelector("#ln_kind").value="";document.querySelector("#ln_kind").dispatchEvent(new Event("change",{bubbles:true}));0');
  await E(`document.querySelector('[data-ln-ed="in:'+contribs()[1].id+'"]').click();var d=[].slice.call(document.querySelectorAll("dialog[open]")).pop(),r=d.querySelector("input[value=pend]");r.checked=true;d.querySelector("[data-le-save]").click();0`);
  ok(await E('contribs()[1].pend===true&&!contribs()[1].rec'),'dá para mudar a situação em Editar');
  /* já lançado pendente: oferece a baixa em vez de lançar outro */
  await E(CLOSE+'0');await lanca('Bruno Teste Souza','60',false);ok(await E('!!document.querySelector("[data-ja-rec]")&&contribs().length===2'),'lançar de novo quem está pendente oferece dar baixa');
  await E('document.querySelector("[data-ja-rec]").click()');await w(700);ok(await E('!!document.querySelector("dialog[data-rb-dlg]")'),'abre a baixa');
  await E('contribs()[1].pend=true;0');await E(CLOSE+'0');if(process.env.SHOT){await E('openCollectManual();var t=document.querySelector("#cm_type");t.value='+JSON.stringify(cat)+';t.dispatchEvent(new Event("change",{bubbles:true}));document.querySelector("dialog[open] input[value=pend]").click();document.querySelector("[data-cm-save]").scrollIntoView();0');await w(400);await p.screenshot({path:'/tmp/s1.png'});}
  await finish(T,'dizimo-pendente');})();
