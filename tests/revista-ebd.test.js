/* Teste automático do pedido de revistas da EBD (v19.1):
     node tests/revista-ebd.test.js
   Gestor configura revistas/valores/capa → membro vê o cartão na tela inicial, monta o pedido
   (mais de uma, ampliada, capa dura, outra classe) → total e prazo de 30 dias → registro enviado
   → equipe vê o pedido, marca pago e gera o relatório. Servidor fingido, sem internet. */
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{
  const T=await openApp();const {E,p,ok}=T;
  const J=async c=>JSON.parse(await E('JSON.stringify((function(){'+c+'})())'));
  const sec=async(name,fn)=>{console.log('\n'+name);try{await fn();}catch(e){ok(false,name+': o teste parou com erro: '+String(e.message).split('\n')[0]);await E(CLOSE+'0').catch(()=>{});}};
  /* servidor fingido: guarda os registros enviados */
  await E('window.__REG=[];HAS_SERVER=function(){return true};gasRun=function(fn,args,okf,fail){if(fn==="registrar"){window.__REG.push(JSON.parse(args[0]));okf({ok:true});return;}if(fn==="listarRegistros"){okf({ok:true,registros:window.__REG.slice()});return;}okf({ok:false});};syncCred=function(){return "x"};openReport=function(t,inner){window.__REP={t:t,inner:inner};};0');
  const gestor=CLOSE+'ui.welcomePreview=null;session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};';
  const membro=CLOSE+'ui.welcomePreview=null;session={role:"membro",realRole:"membro",userId:"u_t2",identified:true};';

  await sec('[1] Sem configuração',async()=>{
    await E(membro+'ui.page="home";render();0');
    ok(await E('!document.querySelector("[data-rv-home]")'),'membro não vê o cartão enquanto os pedidos estão fechados');
    await E(gestor+'ui.page="ebd";render();0');
    ok(await E('!!document.querySelector("[data-rv-card]")'),'gestor vê o cartão "Pedidos de revista" na página da EBD');
  });
  await sec('[2] Configurar',async()=>{
    await E(CLOSE+'A.revPainel();0');await p.click('[data-rp="cfg"]');await p.waitForTimeout(200);
    await p.fill('#rv_tr','1º trimestre de 2027');
    await E('var d=document.querySelector("dialog[open]");while(d.querySelectorAll("[data-rv-i]").length<2) d.querySelector("[data-rv-addit]").click();0');
    const rows=await p.$$('[data-rv-i]');
    const fill=async(r,k,v)=>{const i=await r.$('[data-k="'+k+'"]');await i.fill(v);};
    await fill(rows[0],'nome','Adultos');await fill(rows[0],'preco','15,00');await fill(rows[0],'amp','20,00');await fill(rows[0],'dura','8,00');
    await fill(rows[1],'nome','Juniores');await fill(rows[1],'preco','12,50');await fill(rows[1],'amp','');await fill(rows[1],'dura','');
    await E('var d=document.querySelector("dialog[open]");d.querySelectorAll("[data-rv-i]").forEach(function(r,k){if(k>1) r.querySelector("[data-k=nome]").value="";});d.querySelectorAll("[data-rv-i] [data-k=nome]").forEach(function(i){i.dispatchEvent(new Event("input",{bubbles:true}))});0');
    await p.check('#rv_ab');
    await p.click('[data-rv-save]');await p.waitForTimeout(200);
    const r=await J('return state.church.ebdRev');
    ok(r.trim==='1º trimestre de 2027'&&r.aberto&&r.prazo===30,'trimestre, aberto e prazo de 30 dias salvos');
    ok(r.itens.length===2&&r.itens[0].preco===15&&r.itens[0].amp===20&&r.itens[0].dura===8&&r.itens[1].amp==='','valores das revistas salvos ('+JSON.stringify(r.itens.map(i=>[i.nome,i.preco,i.amp,i.dura]))+')');
    await E('state.church.ebdRev.itens[0].capa="data:image/jpeg;base64,AAAA";save();0');
  });
  await sec('[3] Novo trimestre apaga as capas',async()=>{
    await E(CLOSE+'A.revPainel();0');await p.click('[data-rp="cfg"]');await p.waitForTimeout(200);
    await p.click('[data-rv-novotri]');await p.waitForTimeout(200);
    await E('var b=[].slice.call(document.querySelectorAll("dialog[open] button")).filter(function(x){return /^(Sim|Confirmar|OK)/i.test(x.textContent.trim())})[0];if(b) b.click();0');
    await p.waitForTimeout(200);
    await p.fill('#rv_tr','1º trimestre de 2027');await p.click('[data-rv-save]');await p.waitForTimeout(200);
    ok(await E('state.church.ebdRev.itens.every(function(i){return !i.capa})&&state.church.ebdRev.itens.length===2'),'capas antigas apagadas, revistas e valores mantidos');
  });
  await sec('[4] Pedido do membro',async()=>{
    await E(membro+'ui.page="home";render();0');
    ok(await E('!!document.querySelector("[data-rv-home]")'),'membro vê o cartão "Revista da EBD" na tela inicial');
    await E(CLOSE+'A.revPedir();0');await p.waitForTimeout(200);
    let L=await p.$$('[data-rv-l]');
    await (await L[0].$('[data-k="q"]')).fill('2');
    await (await L[0].$('[data-k="f"]')).selectOption('A');await p.waitForTimeout(100);
    L=await p.$$('[data-rv-l]');await (await L[0].$('[data-k="d"]')).click();await p.waitForTimeout(100);
    await p.click('[data-rv-add]');await p.waitForTimeout(100);
    L=await p.$$('[data-rv-l]');
    const cid=await E('state.church.ebdRev.itens[1].id');
    await (await L[1].$('[data-k="c"]')).selectOption(cid);await p.waitForTimeout(100);
    L=await p.$$('[data-rv-l]');await (await L[1].$('[data-k="para"]')).fill('Pedro (filho)');
    const tot=await E('document.querySelector("[data-rv-tot]").textContent');
    ok(/R\$\s*68,50/.test(tot),'total ao vivo = 2×(20+8) + 12,50 = R$ 68,50 ('+tot+')');
    await p.fill('#rv_wh','41999990000');
    await p.click('[data-rv-fim]');await p.waitForTimeout(200);
    const conf=await E('[].slice.call(document.querySelectorAll("dialog[open]")).pop().innerText');
    const prazo=await E('(function(){var d=new Date();d.setDate(d.getDate()+30);return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+d.getFullYear()})()');
    ok(/68,50/.test(conf)&&conf.indexOf(prazo)>=0,'confirmação mostra o total e o prazo de 30 dias ('+prazo+')');
    await p.click('[data-rv-ok]');await p.waitForTimeout(300);
    const reg=await J('return window.__REG');
    ok(reg.length===1&&reg[0].type==='Pedido de revista EBD'&&reg[0].data.total==='68.5'&&reg[0].data.uid==='u_t2','pedido enviado ao servidor como registro');
    ok(await E('JSON.parse(localStorage.getItem("adalex_rev_meus")||"[]").length===1'),'pedido guardado em "Meus pedidos" no aparelho');
    await E(CLOSE+'render();0');
    ok(await E('/Pedido feito/.test((document.querySelector("[data-rv-home]")||{}).innerText||"")'),'cartão da tela inicial mostra "Pedido feito"');
  });
  await sec('[5] Equipe vê, marca pago e imprime',async()=>{
    await E(gestor+'localStorage.removeItem("adalex_rev_meus");A.revPainel();0');await p.click('[data-rp="ver"]');await p.waitForTimeout(400);
    const t=await E('document.querySelector("dialog[open]").innerText');
    ok(/Ana Teste da Silva/.test(t)&&/68,50/.test(t)&&/Pedro \(filho\)/.test(t),'pedido aparece na lista da EBD');
    await p.click('[data-vr-pay]');await p.waitForTimeout(150);
    ok(await E('Object.keys(priv().ebdRevPag||{}).length===1'),'pagamento marcado');
    await p.click('[data-vr-print]');await p.waitForTimeout(150);
    const rep=await J('return window.__REP||{}');
    ok(/Resumo por revista/.test(rep.inner||'')&&/Adultos/.test(rep.inner)&&/Ampliada/.test(rep.inner)&&/Pago/.test(rep.inner),'relatório com resumo por revista e situação');
    await E(CLOSE+'0');
  });
  await sec('[6] Convite',async()=>{
    await E(CLOSE+'A.revPainel();0');await p.click('[data-rp="conv"]');await p.waitForTimeout(200);
    ok(await E('document.querySelectorAll("dialog[open] [data-cv]").length>=3'),'lista de membros para enviar o convite');
    await E('window.__WA=null;waSendTo=function(o){window.__WA=o};0');
    await p.click('[data-cv="u_t3"]');await p.waitForTimeout(150);
    const wa=await J('return window.__WA||{}');
    ok(/Bruno/.test(wa.text||'')&&/\?rev=1/.test(wa.text||'')&&/1º trimestre de 2027/.test(wa.text||''),'convite com nome, trimestre e link do pedido');
    ok(await E('!!(priv().ebdRevConv&&priv().ebdRevConv["1º trimestre de 2027"]["u_t3"])'),'convite marcado como enviado');
    await E(CLOSE+'0');
  });
  await sec('[7] Caixa das lições',async()=>{
    await E(gestor+'A.revPainel();0');await p.click('[data-rp="precos"]');await p.waitForTimeout(200);
    const setv=async(k,f,v)=>{await p.fill('[data-cx="'+k+'"][data-f="'+f+'"]',v);};
    await setv(0,'cn','10,00');await setv(0,'ca','14,00');await setv(0,'cd','5,00');await setv(1,'cn','9,00');
    const lu=await E('document.querySelector("[data-lu=\\"0rn\\"]").textContent');
    ok(/5,00/.test(lu),'lucro ao vivo da revista normal = 15 − 10 = R$ 5,00 ('+lu+')');
    await p.click('[data-cx-save]');await p.waitForTimeout(200);
    ok(await E('var c=priv().ebdCx.custo[state.church.ebdRev.itens[0].id];c.n===10&&c.a===14&&c.d===5'),'custos salvos no caixa privado');
    ok(await E('!JSON.stringify(state.church).includes("ebdCx")'),'custo não vai para os dados públicos');
    await E(CLOSE+'A.revCaixa();0');await p.waitForTimeout(400);
    let t=await E('[].slice.call(document.querySelectorAll("dialog[open]")).pop().innerText');
    /* pedido: 2× Adultos ampliada capa dura (28 → custo 19) + 1× Juniores (12,50 → custo 9) = vendido 68,50, custo 47, lucro 21,50 */
    ok(/68,50/.test(t)&&/47,00/.test(t)&&/21,50/.test(t),'resumo: vendido R$ 68,50, custo R$ 47,00, lucro R$ 21,50');
    await p.click('[data-cx-ent]');await p.waitForTimeout(150);
    ok(await E('Object.keys(priv().ebdCx.entregas).length===1'),'entrega marcada no checklist');
    t=await E('[].slice.call(document.querySelectorAll("dialog[open]")).pop().innerText');
    ok(/Confirmado \(pago\)/.test(t),'pedido pago aparece como confirmado');
    await p.click('[data-cx-tab="mov"]');await p.waitForTimeout(100);
    await p.click('[data-cx-add="s"]');await p.waitForTimeout(150);
    await p.fill('#cx_h','Compra das revistas na editora');await p.fill('#cx_v','47,00');await p.click('[data-cx-ok]');await p.waitForTimeout(200);
    t=await E('[].slice.call(document.querySelectorAll("dialog[open]")).pop().innerText');
    ok(/Compra das revistas/.test(t)&&/Saldo: R\$\s*21,50/.test(t),'saída lançada e saldo do caixa = 68,50 − 47,00 = R$ 21,50');
    await p.click('[data-cx-rel]');await p.waitForTimeout(150);
    const rep=await J('return window.__REP||{}');
    ok(/Caixa das lições/.test(rep.t||'')&&/Movimentação do caixa/.test(rep.inner||'')&&/Entregas/.test(rep.inner)&&/Preço por tipo/.test(rep.inner)&&/Pagamento de Ana/.test(rep.inner),'relatório final com tipos, entregas e movimentação');
    await E(CLOSE+'0');
  });
  if(process.env.SHOT){await E('A.revCaixa();0');await p.waitForTimeout(400);await p.screenshot({path:'/tmp/cx.png'});await E(CLOSE+'A.revPainel();0');await p.click('[data-rp="precos"]');await p.waitForTimeout(200);await p.screenshot({path:'/tmp/pr.png'});await E(CLOSE+'0');}
  await finish(T,'revista-ebd');
})();
