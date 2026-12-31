/* v23.2 — Robô do Sigloc (Edson, 31/12): favorito que preenche as telas de Dízimo, Oferta e Despesa do Sigloc
   com os lançamentos pendentes. Testado numa imitação das telas descritas pelo Edson (rótulos dos campos). */
const {openApp,finish,CLOSE}=require('./_lib.js');
const CC='<label for="cc">Centro de Custo*</label><select id="cc"><option>Adkids</option><option>Lançamentos Dízimos</option><option>Lançamentos Ofertas</option><option>Despesas diversas</option><option>Luz</option></select>';
const FORMA='<label>Forma</label><select id="forma"><option>Dinheiro</option><option>Cartão de Crédito</option><option>Pix</option><option>Transferência</option></select>';
const CULTO='<label>Dia ou na liderança do(a):</label><select id="culto"><option>Culto Mensal Do Círculo De Oração</option><option>Dizimo</option><option>Domingo Culto Publico</option><option>Ofertas Dos Cultos</option></select>';
const TELAS={
  dizimo:'<div><label>Nota Fiscal/Doc/recibo</label><input id="nf"></div><div><label>Membro*</label><input id="membro"></div><div>'+CULTO+'</div><div><label>Tipo Dízimo:</label><select id="td"><option>1.1.1. - Dízimos</option><option>1.1.5. - Dízimos em espécie</option><option>1.1.6. - Dízimos depositados em conta</option></select></div><div>'+CC+'</div><div><label>Obs:</label><input id="obs"></div><div><label>Valor*</label><input id="valor"></div><div><label>Data Cadastro</label><input id="data"></div><div>'+FORMA+'</div>',
  oferta:'<div>'+CULTO+'</div><div><label>Tipo Oferta:</label><select id="to"><option>Ofertas e contribuições</option><option>Ofertas destinadas para missões</option></select></div><div>'+CC+'</div><div><label>Obs:</label><input id="obs"></div><div><label>Valor*</label><input id="valor"></div><div>'+FORMA+'</div><div><label>Data Cadastro</label><input id="data"></div><div><label>Nota Fiscal/Doc/recibo</label><input id="nf"></div>',
  saida:'<div><label>Nota Fiscal / Doc</label><input id="nf"></div><div><label>Fornecedor / Empresa*</label><input id="forn"></div><div><label>Descrição</label><input id="desc"></div><div>'+CC+'</div><div><label>Tipo Despesa*</label><input id="tdesp"></div><div><label>Data Vencimento*</label><input id="venc"></div><div><label>Valor*</label><input id="valor"></div><div><label>Valor Total*</label><input id="tot" value="0.00"></div><div><label>Foi Recebido?</label><input type="checkbox" id="rec" checked></div><div><label>Forma Pgto</label><select id="forma"><option>Dinheiro</option><option>Pix</option></select></div>'};
(async()=>{const T=await openApp();const {E,ok,p,b}=T;
  await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};var P=priv();P.contribs=[];P.expenses=[];P.tithers=[{id:"tz1",name:"Maria da Silva",envelope:"12",status:"Ativo"}];'+
    'newContrib({titherId:"tz1",name:"Maria da Silva",date:"2026-12-27",value:50,type:"Dízimos",pay:"Pix"});newContrib({name:"",date:"2026-12-27",value:80,type:"Ofertas › Oferta missionária",pay:"Dinheiro (envelope)"});'+
    'expenses().push({id:"ex1",num:7,date:"2026-12-28",value:120.5,cat:"Despesas › Luz",desc:"Copel",pay:"Pix",doc:"NF 99"});privTouch();0');
  const fila=JSON.parse(await E('JSON.stringify(window.__adxRoboItems(contribs().map(function(c){return {k:"in",id:c.id,sg:c.sg}}).concat(expenses().map(function(x){return {k:"out",id:x.id,sg:x.sg,auto:!!x.gcAuto}}))))'));
  ok(fila.length===3,'3 lançamentos pendentes vão para o robô');
  const src=await E('ADALEX_SIGLOC_ROBO.toString()');
  const q=await b.newPage();
  async function tela(t,idx){await q.setContent('<meta charset="utf-8"><h3>'+t+'</h3>'+TELAS[t]+'<button>Salvar</button>');
    return q.evaluate(([src,item])=>{var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);
      try{localStorage.setItem('adalexRoboSigloc',JSON.stringify({fila:[item],feitos:[],i:0}));}catch(e){}
      window.__R();var b=[...document.querySelectorAll('#adxRobo button')].filter(x=>/Preencher/.test(x.textContent))[0];if(!b) return {erro:document.getElementById('adxRobo').innerText};b.click();
      var o={};document.querySelectorAll('input,select').forEach(e=>{if(e.closest('#adxRobo')||!e.id) return;o[e.id]=e.tagName==='SELECT'?e.options[e.selectedIndex].text:(e.type==='checkbox'?e.checked:e.value);});return o;},[src,fila[idx]]);}
  /* sem localStorage (página em branco), o robô começa vazio: injeta a fila pelo campo de colar */
  async function telaCola(t,idx){await q.setContent('<meta charset="utf-8">'+TELAS[t]);
    return q.evaluate(([src,item])=>{var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);window.__R();
      var ta=document.querySelector('#adxRobo textarea');if(ta){ta.value=JSON.stringify({fila:[item]});[...document.querySelectorAll('#adxRobo button')].filter(x=>/Carregar/.test(x.textContent))[0].click();}
      var b=[...document.querySelectorAll('#adxRobo button')].filter(x=>/Preencher/.test(x.textContent))[0];if(!b) return {erro:document.getElementById('adxRobo').innerText};b.click();
      var o={};document.querySelectorAll('input,select').forEach(e=>{if(e.closest('#adxRobo')||!e.id) return;o[e.id]=e.tagName==='SELECT'?e.options[e.selectedIndex].text:(e.type==='checkbox'?e.checked:e.value);});return o;},[src,fila[idx]]);}
  const iD=fila.findIndex(x=>x.diz),iO=fila.findIndex(x=>x.k==='in'&&!x.diz),iS=fila.findIndex(x=>x.k==='out');
  let d=await telaCola('dizimo',iD);
  ok(d.membro==='Maria da Silva'&&d.valor==='50.00'&&d.data==='27/12/2026'&&d.forma==='Pix'&&d.cc==='Lançamentos Dízimos'&&/depositados/.test(d.td)&&d.culto==='Dizimo','tela de dízimo preenchida: '+JSON.stringify(d));
  d=await telaCola('oferta',iO);
  ok(/miss/.test(d.to)&&d.valor==='80.00'&&d.forma==='Dinheiro'&&d.cc==='Lançamentos Ofertas','tela de oferta preenchida: '+JSON.stringify(d));
  d=await telaCola('saida',iS);
  ok(d.forn==='Copel'&&d.nf==='NF 99'&&d.cc==='Luz'&&d.tdesp==='Luz'&&d.venc==='28/12/2026'&&d.valor==='120.50'&&d.forma==='Pix'&&d.rec===true,'tela de despesa preenchida: '+JSON.stringify(d));
  d=await telaCola('oferta',iS);
  ok(d.erro&&/Abra no Sigloc a tela/.test(d.erro),'na tela errada, o robô pede a tela certa');
  await E('var r=JSON.stringify({adalexSiglocFeitos:["in:"+contribs()[0].id,"out:ex1"]});window.__adxRoboDlg([],null);var d=[].slice.call(document.querySelectorAll("dialog[open]")).pop();d.querySelector("[data-robo-ret]").value=r;d.querySelector("[data-robo-mark]").click();0');
  ok(await E('!!contribs()[0].sg&&!contribs()[1].sg&&!!expenses().filter(function(x){return x.id==="ex1"})[0].sg'),'retorno do robô marca ✅ Sigloc só no que foi salvo');
  await q.close();await finish(T,'robo-sigloc');})();
