/* v27.1 — entradas e saídas na mesma tela "Movimento de caixa", um botão só na Tesouraria. */
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok,p}=T;
  const S=r=>E('session={role:"'+r+'",realRole:"'+r+'",userId:"u1",identified:true,authBy:"'+(r==="admin_geral"?"master":"password")+'"};0');
  const q=s=>E('!!document.querySelector('+JSON.stringify('dialog[open] '+s)+')'),clk=async s=>{await E('document.querySelector('+JSON.stringify('dialog[open] '+s)+').click()');await p.waitForTimeout(300);};
  const tiles=()=>E('JSON.stringify(pageTiles("tesouraria").map(function(x){return [x.k,x.t,x.act]}))').then(JSON.parse);
  await S('admin_geral');await E('var P=priv();P.contribs=[];P.expenses=[];0');
  let t=await tiles();ok(t.filter(x=>x[1]==='Movimento de caixa').length===1&&!t.some(x=>/^Lan[çc]ar|Ler QR do diz/.test(x[1])),'Tesouraria: um botão só, Movimento de caixa');
  const h=await E('tesourariaHtml()');ok((h.match(/data-act="tiCollect"/g)||[]).length===1&&!/data-act="(tesExpense|tiScan)"/.test(h),'a página mostra só ele para lançar');
  await E('L().toolsHidden=Object.assign({},L().toolsHidden,{tesouraria:["collect"]});0');ok(/data-act="tiCollect"/.test(await E('tesourariaHtml()')),'quem tinha escondido só "entradas" não perde o botão');await E('L().toolsHidden.tesouraria=[];0');
  await E('A.tiCollect()');ok(await q('[data-mv="in"]')&&await q('[data-mv="out"]')&&!await q('[data-co]'),'abre perguntando Entrada ou Saída');
  await clk('[data-mv="in"]');ok(await q('[data-co="qr"]')&&await q('[data-co="man"]')&&await q('[data-mv="in"][aria-pressed="true"]'),'Entrada: QR ou manual, como antes, na mesma janela');
  await clk('[data-co="man"]');ok(await q('#cm_who')&&await q('[data-mv="out"]'),'ficha de entrada com o seletor no topo');
  await E('document.querySelector("#cm_val").value="123,45";document.querySelector("#cm_date").value="2026-12-20";0');
  await clk('[data-mv="out"]');ok(await q('#ex_cat')&&!await q('#cm_who')&&await E('document.querySelector("#ex_val").value+"|"+document.querySelector("#ex_date").value')==='123,45|2026-12-20','troca para Saída levando data e valor');
  await E('document.querySelector("#ex_desc").value="Luz";document.querySelector("dialog[open] [data-ex-save]").click();0');await p.waitForTimeout(400);
  ok(await E('expenses().length===1&&expenses()[0].value===123.45&&expenses()[0].date==="2026-12-20"&&contribs().length===0'),'salva a saída como antes');
  /* v27.8 — "Deseja lançar outra despesa?" depois do comprovante e do recibo */
  await p.waitForTimeout(400);ok(await q('[data-rx="exit"]')&&!await q('[data-ex-outra]'),'primeiro o comprovante, como antes');
  await clk('[data-rx="exit"]');await p.waitForTimeout(300);ok(await q('[data-ar="no"]'),'depois a pergunta do recibo, como antes');
  await clk('[data-ar="no"]');await p.waitForTimeout(300);ok(await q('[data-ex-outra]')&&/Deseja lançar outra despesa\?/.test(await E('document.querySelector("[data-ex-outra]").innerText')),'pergunta se deseja lançar outra despesa');
  if(process.env.SHOT) await p.screenshot({path:'/tmp/s3.png'});
  await clk('[data-ox="sim"]');await p.waitForTimeout(300);ok(await q('#ex_cat')&&await E('document.querySelector("#ex_desc").value+document.querySelector("#ex_val").value')==='','Sim: abre uma ficha de despesa em branco');
  await E('document.querySelector("#ex_val").value="5";document.querySelector("dialog[open] [data-ex-save]").click();0');await p.waitForTimeout(700);
  await clk('[data-rx="exit"]');await p.waitForTimeout(300);await clk('[data-ar="yes"]');await p.waitForTimeout(300);ok(await q('[data-rb-save]'),'recibo aberto');
  await E('(function(){var d=document.querySelector("[data-rb-save]").closest("dialog");d._guard=null;guardedClose(d)})();0');await p.waitForTimeout(400);ok(await q('[data-ex-outra]')&&/2 despesas/.test(await E('document.querySelector("[data-ex-outra]").innerText')),'desistiu do recibo: pergunta do mesmo jeito, com o total do dia');
  await clk('[data-ex-outra] [data-close]');ok(!await q('[data-ex-outra],dialog[open] [data-rx],dialog[open] [data-ar],dialog[open] #ex_cat'),'Não: fecha');
  await E('A.tesExpense({getAttribute:function(){return expenses()[0].id}});document.querySelector("dialog[open] [data-ex-save]").click();0');await p.waitForTimeout(700);await clk('[data-rx="exit"]');await p.waitForTimeout(500);ok(!await q('[data-ex-outra],dialog[open] [data-rx],dialog[open] [data-ar],dialog[open] #ex_cat'),'ao editar uma despesa, não pergunta');
  await E('priv().expenses.splice(1);0');
  await E(CLOSE+'A.tesExpense();document.querySelector("#ex_desc").value="Algo";0');await clk('[data-mv="in"]');
  ok(await q('#ex_desc')&&await E('[].some.call(document.querySelectorAll("dialog[open]"),function(d){return /Só a data e o valor/.test(d.innerText)})'),'com texto digitado, pergunta antes de trocar');
  await E(CLOSE+'A.tesExpense({getAttribute:function(){return expenses()[0].id}});0');ok(await q('#ex_desc')&&!await q('[data-mv]'),'editar uma saída não mostra o seletor');
  await E(CLOSE+'A.tiCollect();0');await clk('[data-mv="in"]');await clk('[data-co="man"]');await E('document.querySelector("#cm_anon").click();document.querySelector("#cm_val").value="10";document.querySelector("[data-cm-save]").click();0');await p.waitForTimeout(400);
  ok(await E('contribs().length===1&&contribs()[0].value===10'),'salva a entrada como antes');
  /* permissões: conta da tesouraria sem "Lançar saídas" */
  await E(CLOSE+'0');await S('tesouraria');t=await tiles();ok(t.filter(x=>x[1]==='Movimento de caixa').length===1,'conta da Tesouraria também vê o botão único');
  await E('tpOf("expense").block={roles:["tesouraria"]};0');t=await tiles();ok(t.some(x=>x[0]==='collect')&&!t.some(x=>x[0]==='expense'),'saída bloqueada: só entradas');
  await E('A.tiCollect()');ok(await q('[data-co="man"]')&&!await q('[data-mv="out"]'),'saída bloqueada não aparece na tela');
  await E(CLOSE+'delete tpOf("expense").block;tpOf("collect").block={roles:["tesouraria"]};A.tiCollect();0');ok(await q('#ex_cat')&&!await q('[data-mv="in"]'),'entrada bloqueada: abre direto a saída');
  await E(CLOSE+'delete tpOf("collect").block;0');await S('admin_geral');await E('A.tiCollect();0');await p.waitForTimeout(400);if(process.env.SHOT){await p.screenshot({path:'/tmp/s1.png'});await clk('[data-mv="out"]');await p.waitForTimeout(400);await p.screenshot({path:'/tmp/s2.png'});}
  await finish(T,'movimento-caixa');})();
