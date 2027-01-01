/* v23.2 — Robô do Sigloc (Edson, 31/12): favorito que preenche as telas de Dízimo, Oferta e Despesa do Sigloc
   com os lançamentos pendentes. Testado numa imitação das telas descritas pelo Edson (rótulos dos campos). */
const {openApp,finish,CLOSE}=require('./_lib.js');
const CC='<label for="cc">Centro de Custo*</label><select id="cc"><option>Adkids</option><option>Lançamentos Dízimos</option><option>Lançamentos Ofertas</option><option>Despesas diversas</option><option>Luz</option><option>Administração</option></select>';
const FORMA='<label>Forma</label><select id="forma"><option>Dinheiro</option><option>Cartão de Crédito</option><option>Pix</option><option>Transferência</option></select>';
const CULTO='<label>Dia ou na liderança do(a):</label><select id="culto"><option>Culto Mensal Do Círculo De Oração</option><option>Dizimo</option><option>Domingo Culto Publico</option><option>Ofertas Dos Cultos</option></select>';
/* imitação do autocompletar do Sigloc: ao digitar, abre uma lista ul.ui-autocomplete com os cadastros de lá */
const AC='<script>function ac(id,L){var el=document.getElementById(id);el.addEventListener("keyup",function(){var u=document.getElementById(id+"_ac");if(u)u.remove();var v=el.value.toLowerCase();if(!v)return;var M=L.filter(function(x){return x.toLowerCase().indexOf(v)>=0;});if(!M.length)return;u=document.createElement("ul");u.id=id+"_ac";u.className="ui-autocomplete";M.forEach(function(x){var li=document.createElement("li");li.textContent=x;li.addEventListener("click",function(){el.value=x;el.setAttribute("data-ok",x);u.remove();});u.appendChild(li);});document.body.appendChild(u);});}'+
  'if(document.getElementById("forn"))ac("forn",["COPEL DISTRIBUIÇÃO S.A.","SANEPAR","MERCADO BOM PREÇO"]);if(document.getElementById("tdesp"))ac("tdesp",["2.2.1. - Energia","2.6.1845.3 - Conta de Luz","2.2.2. - Água/Esgoto"]);if(document.getElementById("membro"))ac("membro",["000555 - JOSE SOUZA","000123 - MARIA DA SILVA","000456 - MARIA SOUZA","000789 - MARIA DA SILVA SANTOS"]);</script>';
const TELAS={
  dizimo:'<div><label>Nota Fiscal/Doc/recibo</label><input id="nf"></div><div><label>Membro*</label><input id="membro"></div><div>'+CULTO+'</div><div><label>Tipo Dízimo:</label><select id="td"><option>1.1.1. - Dízimos</option><option>1.1.5. - Dízimos em espécie</option><option>1.1.6. - Dízimos depositados em conta</option></select></div><div>'+CC+'</div><div><label>Obs:</label><input id="obs"></div><div><label>Valor*</label><input id="valor"></div><div><label>Data Cadastro</label><input id="data"></div><div>'+FORMA+'</div>',
  oferta:'<div>'+CULTO+'</div><div><label>Tipo Oferta:</label><select id="to"><option>Ofertas e contribuições</option><option>Ofertas destinadas para missões</option></select></div><div>'+CC+'</div><div><label>Obs:</label><input id="obs"></div><div><label>Valor*</label><input id="valor"></div><div>'+FORMA+'</div><div><label>Data Cadastro</label><input id="data"></div><div><label>Nota Fiscal/Doc/recibo</label><input id="nf"></div>',
  saida:'<div><label>Cod Fornecedor (Preenchido automático ao selecionar um fornecedor válido)</label><input id="codf"></div><div class="row"><div><label>Nota Fiscal / Doc</label><input id="nf"></div><label>Fornecedor / Empresa*</label><button type="button">🔍</button><input id="forn" placeholder="Digite para buscar Fornecedor"><button type="button">+Fornecedor</button><label>Descrição</label><input id="desc" placeholder="Digite uma descrição"></div><div>'+CC+'</div><div><label>Tipo Despesa*</label><input id="tdesp"></div><div><label>Data Vencimento*</label><input id="venc"></div><div><label>Valor*</label><input id="valor" value="0.00"></div><div><label>Valor Total*</label><input id="tot" value="0.00"></div><div><label>Foi Recebido?</label><input type="checkbox" id="rec" checked></div><div><label>Forma Pgto</label><select id="forma"><option>Dinheiro</option><option>Pix</option></select></div>'};
/* servidor de mentira: o Codigo.gs de verdade num vm, com o Drive/propriedades em memória */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const files={},props={};
const ctx={console,Date,Math,JSON,String,Number,Array,Object,RegExp,Error,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]},getProperties:()=>Object.assign({},props)})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  Utilities:{sleep(){},getUuid:()=>crypto.randomUUID()},Logger:{log(){}},Session:{getScriptTimeZone:()=>'America/Sao_Paulo'}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8'),ctx);
vm.runInContext("lerTxt_=function(n){return __f[n]||null};gravarTxt_=function(n,t){__f[n]=t};lerJson_=function(){return {church:{}}};autorizado_=function(st,s){return s==='certa'?{name:'Tesouraria'}:null};areaDe_=function(){return null};",Object.assign(ctx,{__f:files}));
const api=(fn,args)=>{const f=vm.runInContext('apiFns_()',ctx)[fn];return f?{ok:true,out:f.apply(null,args)}:{ok:false,msg:'Função não permitida.'};};
const PRIV=()=>JSON.parse(files['adalex_privado.json']);
(async()=>{const T=await openApp();const {E,ok,b}=T;
  files['adalex_privado.json']=JSON.stringify({sgDesde:'2026-12-27',contribs:[
    {id:'c0',date:'2026-12-20',value:9,type:'Dízimos',name:'Antigo'},
    {id:'c1',num:1,date:'2026-12-27',value:50,type:'Dízimos',name:'Maria da Silva',pay:'Pix'},
    {id:'c3',num:3,date:'2026-12-28',value:40,type:'Dízimos',name:'José Souza',pay:'Dinheiro'},
    {id:'c4',num:4,date:'2026-12-28',value:100,type:'Ofertas › Ofertas especiais',name:'Fulano',pay:'Pix'},
    {id:'c2',num:2,date:'2026-12-27',value:80,type:'Ofertas › Oferta missionária',name:'',pay:'Dinheiro (envelope)'}],
    expenses:[{id:'e1',num:7,date:'2026-12-28',value:120.5,cat:'Despesas › Luz',desc:'Conta de luz',forn:'Copel',pay:'Pix',doc:'NF 99',nota:{name:'nf.pdf'}},
      {id:'e2',num:8,date:'2026-12-29',value:30,cat:'Despesas › Água',desc:'Sanepar',pay:'Pix',doc:'123'},
      {id:'g1',date:'2026-12-29',value:500,cat:'Repasses › Recolhimento ao Caixa Geral',gcAuto:true,gcYm:'2026-12'}]});
  const ch=api('siglocChave',['certa']).out;ok(ch.ok&&/^rb[0-9a-f]{40}$/.test(ch.chave),'gestor/tesouraria gera a chave do robô');
  ok(!api('siglocChave',['errada']).out.ok,'senha errada não gera chave');
  const pend=api('siglocPendentes',[ch.chave]).out;
  ok(pend.ok&&pend.itens.length===6&&!pend.itens.some(x=>x.id==='in:c0'||x.id==='out:g1'),'pendentes: só a partir da data escolhida e sem repasse ainda não fechado');
  ok(pend.itens.find(x=>x.id==='out:e1').nf==='NF 99'&&pend.itens.find(x=>x.id==='out:e2').nf===''&&pend.itens.filter(x=>x.k==='in').every(x=>!x.nf),'Nota Fiscal/Doc só quando há anexo');
  ok(!api('siglocPendentes',['rb'+'0'.repeat(40)]).out.ok,'chave inventada é recusada');
  const q=await b.newPage();
  await q.route(/script\.google\.com/,async rt=>{const j=JSON.parse(rt.request().postData()||'{}');await rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(api(j.fn,j.args||[]))});});
  const src=await E('ADALEX_SIGLOC_ROBO.toString()');
  const URL='https://script.google.com/macros/s/X/exec';
  await q.route(/^https:\/\/sigloc\.invalid\//,async rt=>{const t=rt.request().url().split('/').pop();await rt.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8"><form onsubmit="this.reset();return false">'+TELAS[t]+'<button>Salvar</button></form>'+AC});});
  /* abre a tela, clica no robô uma vez e lê o formulário (dentro da moldura do robô); salvar = quantas vezes clicar em Salvar,
     lendo o formulário de novo depois de cada uma (o robô deve trazer o próximo sozinho) */
  async function tela(t,salvar){await q.goto('https://sigloc.invalid/'+t);
    return q.evaluate(async([src,URL,k,salvar])=>{var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);
      window.__R();var ta=document.querySelector('#adxRobo textarea');if(ta){ta.value=JSON.stringify({adalexRobo:1,u:URL,k:k});[...document.querySelectorAll('#adxRobo button')].filter(x=>/Guardar/.test(x.textContent))[0].click();}
      const P=()=>document.getElementById('adxRobo').innerText,R=()=>{var f=document.getElementById('adxRoboFr');return (f&&f.contentDocument&&f.contentDocument.querySelector('form'))?f.contentDocument:document;};
      async function esperar(antes){for(let i=0;i<120;i++){var p=P();if(/Confira|Nesta tela|Tudo|Próximo/.test(p)&&p!==antes&&!/Procurando/.test(p)) return;await new Promise(r=>setTimeout(r,100));}}
      function ler(){var o={painel:P(),moldura:!!document.getElementById('adxRoboFr')};R().querySelectorAll('input,select').forEach(e=>{if(e.closest('#adxRobo')||!e.id) return;o[e.id]=e.tagName==='SELECT'?e.options[e.selectedIndex].text:(e.type==='checkbox'?e.checked:e.value);});return o;}
      await esperar('');var out=[ler()];
      for(let n=0;n<(salvar||0);n++){var antes=P();[...R().querySelectorAll('form button')].filter(x=>/Salvar/.test(x.textContent))[0].click();await new Promise(r=>setTimeout(r,400));await esperar(antes);out.push(ler());}
      return salvar?out:out[0];},[src,URL,ch.chave,salvar]);}
  let L=await tela('dizimo',2),d=L[0];
  ok(d.moldura,'o robô abre o Sigloc dentro dele e fica aberto');
  ok(/Pendentes: 2 dízimo\(s\) · 1 oferta\(s\)/.test(d.painel),'ofertas especiais não entram no Sigloc');
  ok(d.membro==="000123 - MARIA DA SILVA"&&d.valor==='50.00'&&d.data==='27/12/2026'&&d.forma==='Pix'&&d.cc==='Lançamentos Dízimos'&&d.nf===''&&d.obs==='','tela de dízimo preenchida direto do ADALEX, sem códigos genéricos: '+JSON.stringify(d).slice(0,240));
  await new Promise(r=>setTimeout(r,500));
  ok(!!PRIV().contribs.find(x=>x.id==='c1').sg,'ao clicar em Salvar no Sigloc, o ADALEX marca ✅ Sigloc sozinho');
  ok(L[1].membro==='000555 - JOSE SOUZA'&&L[1].valor==='40.00'&&/José Souza/.test(L[1].painel),'depois de salvar, o robô já preenche o próximo sem clicar de novo (nome sem acento e com matrícula): '+JSON.stringify(L[1]).slice(0,240));
  ok(!!PRIV().contribs.find(x=>x.id==='c3').sg&&/Nesta tela não há nada pendente/.test(L[2].painel),'o segundo também é marcado e o robô avisa que acabou nesta tela');
  d=await tela('saida',false);
  ok(d.forn==='COPEL DISTRIBUIÇÃO S.A.'&&d.nf==='NF 99'&&d.cc==='Administração'&&d.tdesp==='2.6.1845.3 - Conta de Luz'&&d.venc==='28/12/2026'&&d.valor==='120.50'&&d.desc==='Conta de luz'&&d.codf==='','saída: fornecedor (campo próprio, não a descrição), Administração e tipo escolhidos da lista do Sigloc e nº da nota (anexo): '+JSON.stringify(d).slice(0,200));
  d=await tela('dizimo',false);
  ok(/Nesta tela não há nada pendente/.test(d.painel),'sem dízimos pendentes, o robô indica outra tela');
  const r2=api('siglocMarcar',[ch.chave,['in:c1'],true]).out;ok(r2.n===1&&!PRIV().contribs.find(x=>x.id==='c1').sg,'desfazer tira a marca (quando o Sigloc não salvou)');
  ok(/data-robo-key/.test(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')),'janela do robô tem o botão Copiar a chave do robô');
  await q.close();
  /* v27.3 — o robô não mostra o mesmo lançamento de novo */
  const cx=await b.newContext(),z=await cx.newPage();let surdo=true,marcas=0;z.on('pageerror',e=>T.errs.push('robô: '+e.message));
  files['adalex_privado.json']=JSON.stringify({sgDesde:'2026-12-27',expenses:[],contribs:[{id:'n1',num:1,date:'2026-12-27',value:50,type:'Dízimos',name:'Maria da Silva',pay:'Pix'},{id:'n2',num:2,date:'2026-12-28',value:40,type:'Dízimos',name:'José Souza',pay:'Dinheiro'}]});
  await z.route(/script\.google\.com/,async rt=>{const j=JSON.parse(rt.request().postData()||'{}');if(j.fn==='siglocMarcar'){marcas++;if(surdo) return rt.fulfill({status:200,contentType:'text/html',body:'erro de conta'});}await rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(api(j.fn,j.args||[]))});});
  await z.route(/^https:\/\/sigloc\.invalid\//,rt=>rt.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8"><form onsubmit="return false">'+TELAS.dizimo+'<button type="button" id="ok1" onclick="location.reload()">OK</button><button type="button" id="sv">Salvar</button></form>'+AC}));
  const abre=async()=>{await z.goto('https://sigloc.invalid/dizimo');await z.evaluate(([src,U,k])=>{localStorage.setItem('adalexRoboCfg',JSON.stringify({u:U,k:k}));var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);window.__R();},[src,URL,ch.chave]);};
  const pn=()=>z.evaluate(()=>document.getElementById('adxRobo').innerText);
  const espera=async re=>{for(let i=0;i<120;i++){const t=await pn();if(re.test(t)) return t;await z.waitForTimeout(100);}return pn();};
  const bt=re=>z.evaluate(s=>{[...document.querySelectorAll('#adxRobo button')].filter(x=>new RegExp(s).test(x.textContent))[0].click();},re);
  const noSg=s=>z.evaluate(s=>{document.getElementById('adxRoboFr').contentDocument.querySelector(s).click();},s);
  const val=()=>z.evaluate(()=>document.getElementById('adxRoboFr').contentDocument.getElementById('valor').value);
  await abre();await espera(/Confira/);ok(await val()==='50.00','começa pelo primeiro');
  await noSg('#ok1');let t=await espera(/O Sigloc salvou este/);ok(/O Sigloc salvou este[^]*Maria/.test(t)&&await val()==='','página trocou sem o robô ver o Salvar: pergunta, não preenche o mesmo outra vez');
  await bt('Sim, salvou');t=await espera(/José Souza[^]*Confira/);ok(await val()==='40.00','respondeu que salvou: vem o próximo');
  ok(!PRIV().contribs[0].sg,'(neste teste o ADALEX ainda não recebeu a marca)');
  await abre();t=await espera(/José Souza[^]*Confira/);ok(await val()==='40.00'&&!/Preenchido[^]*Maria/.test(t),'robô aberto de novo antes de o ADALEX registrar: não repete o que já foi salvo');
  surdo=false;const m0=marcas;await abre();await espera(/José Souza[^]*Confira/);await z.waitForTimeout(400);ok(marcas>m0&&!!PRIV().contribs[0].sg,'reenvia a marca sozinho até o ADALEX registrar');
  /* Salvar recusado pelo Sigloc → desfazer → corrigir → Salvar */
  await noSg('#sv');await espera(/Último salvo[^]*José/);await z.waitForTimeout(500);ok(!!PRIV().contribs[1].sg,'marcou ao clicar em Salvar');
  t=await espera(/desfazer/);await bt('desfazer');await z.waitForTimeout(700);ok(!PRIV().contribs[1].sg&&await val()==='40.00','desfazer mantém a ficha preenchida');
  await noSg('#sv');await z.waitForTimeout(700);ok(!!PRIV().contribs[1].sg,'o segundo Salvar da mesma ficha é reconhecido');
  /* marca perdida no ADALEX depois de confirmada */
  await z.evaluate(()=>{var F=JSON.parse(localStorage.getItem('adalexRoboFeitos'));Object.keys(F).forEach(k=>{F[k]={at:Date.now()-3600000,ok:1};});localStorage.setItem('adalexRoboFeitos',JSON.stringify(F));});
  api('siglocMarcar',[ch.chave,['in:n1'],true]);await abre();t=await espera(/já salvou este lançamento/);ok(/já salvou este lançamento/.test(t)&&await val()==='','desmarcado no ADALEX, mas já salvo por este robô: avisa em vez de preencher');
  await bt('só marcar');await z.waitForTimeout(700);ok(!!PRIV().contribs[0].sg,'só marcar');
  await cx.close();
  /* v27.4 — despesa do print do Edson: favorecido na descrição, "MEI" não é nome, centro de custo sempre Administração */
  const cy=await b.newContext(),y=await cy.newPage();y.on('pageerror',e=>T.errs.push('robô: '+e.message));
  await y.route(/script\.google\.com/,async rt=>{const j=JSON.parse(rt.request().postData()||'{}');await rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(api(j.fn,j.args||[]))});});
  let FORN=[],TD=['2.1.27. Serviços de manutenção e reformas','2.1.40. Material de limpeza','2.1.28. Serviços de limpeza e conservação','2.2.2. Água/Esgoto','2.6.1845.162 Casa Da Limpeza','2.6.1845.8 Limpeza De Fossa','2.6.1845.80 Serviço De Limpeza Da Congregação','2.6.1845.81 Limpeza Do Terreno'];
  await y.route(/^https:\/\/sigloc\.invalid\//,rt=>rt.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8"><form onsubmit="return false">'+TELAS.saida+'<button type="button">Adicionar Despesa</button></form>'+AC.replace(/ac\("forn",\[.*?\]\)/,'ac("forn",'+JSON.stringify(FORN)+')').replace(/ac\("tdesp",\[.*?\]\)/,'ac("tdesp",'+JSON.stringify(TD)+')')+
    '<script>document.addEventListener("click",function(e){if(e.target.tagName==="LI") document.getElementById("cc").value="Despesas diversas";});</script>'}));
  async function desp(x,forn){FORN=forn;files['adalex_privado.json']=JSON.stringify({sgDesde:'2026-12-01',contribs:[],expenses:[Object.assign({id:'d'+Math.random(),num:9,date:'2026-12-16',value:800,pay:'Pix',cat:'Manutenção do templo › Manutenção e limpeza'},x)]});
    await y.goto('https://sigloc.invalid/saida');return y.evaluate(async([src,U,k])=>{localStorage.setItem('adalexRoboCfg',JSON.stringify({u:U,k}));var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);window.__R();
      for(let i=0;i<250&&!/Confira, escolha/.test(document.getElementById('adxRobo').textContent);i++) await new Promise(r=>setTimeout(r,100));
      const D=document.getElementById('adxRoboFr').contentDocument,v=i=>D.getElementById(i).value;return {forn:v('forn'),desc:v('desc'),cc:v('cc'),td:v('tdesp'),p:document.getElementById('adxRobo').textContent};},[src,URL,ch.chave]);}
  const J='JOSIANE NERI DOS SANTOS DUARTE 12345678900',MB='DISTRIBUIDORA DE BEBIDAS MEIRA LTDA',s1=r=>JSON.stringify(r).slice(0,330);
  let e=await desp({desc:'Josiane Neri dos Santos Duarte  - MEI'},[MB,J,'SANTOS E FILHOS']);
  ok(e.forn===J&&e.cc==='Administração'&&e.desc==='Manutenção e limpeza do templo'&&e.td==='2.6.1845.80 Serviço De Limpeza Da Congregação','despesa do print: fornecedor, Administração, descrição e tipo certos: '+s1(e));
  e=await desp({desc:'Josiane Neri dos Santos Duarte  - MEI'},[MB]);
  ok(e.forn===''&&/não achei "Josiane/.test(e.p)&&e.cc==='Administração','fornecedor sem cadastro no Sigloc: deixa em branco e avisa, não põe outro: '+s1(e));
  e=await desp({desc:'Josiane Neri dos Santos Duarte'},[MB,J]);
  ok(e.forn===J&&e.desc==='Manutenção e limpeza do templo','só o nome, sem MEI: acha o fornecedor e descreve pela categoria');
  e=await desp({desc:'Limpeza da calha — dez/2026 (Josiane Neri dos Santos Duarte)'},[MB,J]);
  ok(e.forn===J&&/^Limpeza da calha/.test(e.desc),'credor entre parênteses (contas a pagar) e a descrição própria é mantida: '+s1(e));
  e=await desp({desc:'Conta de água',forn:'Sanepar',cat:'Contas de consumo › Água'},['SANEPAR LITORAL','SANEPAR CURITIBA']);
  ok(e.forn===''&&/mais de um parecido/.test(e.p)&&e.desc==='Conta de água'&&e.td==='2.2.2. Água/Esgoto','dois parecidos: pede para escolher: '+s1(e));
  /* v27.5 — lista completa de tipos e a conta certa que não existe */
  const lst=await y.evaluate(async()=>{const D=document.getElementById('adxRoboFr').contentDocument,td=D.getElementById('tdesp'),b=D.createElement('button');b.type='button';b.textContent='🔍';b.onclick=()=>{const m=D.createElement('table');m.innerHTML=[['2.6.1845.80','Serviço De Limpeza Da Congregação'],['2.6.1845.3','Conta De Luz'],['2.1.','Despesas com pessoal'],['2.2.1.','Energia'],['2.2.2.','Água'],['9','x']].map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td></tr>').join('');D.body.appendChild(m);};td.parentElement.insertBefore(b,td);
    [...document.querySelectorAll('#adxRobo button')].find(x=>/Copiar a lista/.test(x.textContent)).click();for(let i=0;i<80&&!document.querySelector('#adxRobo [data-tipos]');i++) await new Promise(r=>setTimeout(r,100));const x=document.querySelector('#adxRobo [data-tipos] textarea');return x?x.value:'';});
  ok(lst.split('\n').length===5&&/2\.6\.1845\.80 Serviço De Limpeza Da Congregação/.test(lst),'copia a lista de tipos do Sigloc: '+JSON.stringify(lst));
  TD=['2.1.27. Serviços de manutenção e reformas','2.1.28. Serviços de limpeza e conservação'];
  e=await desp({desc:'Josiane Neri dos Santos Duarte  - MEI'},[J]);
  ok(e.td===''&&/2\.6\.1845\.80/.test(e.p),'sem a conta certa na lista: não põe outra, avisa');
  e=await desp({desc:'Josiane Neri dos Santos Duarte  - MEI'},['JOSIANE NERI DOS SANTOS DUARTE','JOSIANE NERI DOS SANTOS DUARTE (MEI)']);
  ok(e.forn==='JOSIANE NERI DOS SANTOS DUARTE (MEI)','dois cadastros da Josiane: escolhe o (MEI), como no ADALEX: '+e.forn);
  TD=['2.6.1845.162 Casa Da Limpeza','2.1.27. Serviços de manutenção e reformas','2.6.1845.9 Conta De Água','2.2.2. Água/Esgoto'];
  e=await desp({desc:'Sanepar',cat:'Contas de consumo › Água'},['SANEPAR']);ok(e.td==='2.6.1845.9 Conta De Água','outras categorias: prefere a conta cadastrada pela igreja: '+e.td);
  /* painel móvel */
  const cx0=()=>y.evaluate(()=>{const r=document.getElementById('adxRobo').getBoundingClientRect();return {x:r.left,y:r.top,h:r.height,w:r.width};});
  let c0=await cx0();ok(c0.x<20&&c0.x+c0.w<=310,'painel começa à esquerda, longe do botão de salvar');
  const hb=await y.evaluate(()=>{const r=document.querySelector('#adxRobo .adxH b').getBoundingClientRect();return {x:r.left+20,y:r.top+8};});
  await y.mouse.move(hb.x,hb.y);await y.mouse.down();await y.mouse.move(hb.x+200,30,{steps:6});await y.mouse.move(hb.x+400,40,{steps:6});await y.mouse.up();
  let c1=await cx0();ok(Math.abs(c1.x-c0.x-400)<3&&c1.y<60,'arrasta pelo título, por cima da tela do Sigloc: '+JSON.stringify([c0,c1]));
  await y.click('#adxRobo .adxH button[title=Minimizar]');let c2=await cx0();ok(c2.h<70,'minimiza: '+JSON.stringify(c2));
  e=await desp({desc:'Sanepar',cat:'Contas de consumo › Água'},['SANEPAR']);c2=await cx0();ok(Math.abs(c2.x-c1.x)<3&&c2.h<70&&e.forn==='SANEPAR','posição e minimizado ficam guardados e o robô segue preenchendo');
  await y.click('#adxRobo .adxH button[title=Abrir]');await y.screenshot({path:'/tmp/painel.png'});ok((await cx0()).h>100,'abre de novo');
  /* v27.6 — contas informadas pelo Edson */
  TD=['2.6.1845.17 Mensalidade','2.6.1845.170 Mensalidade','2.2.9. Seguros','2.6.1845.55 Seguros','2.6.1845.107 Fundo P/ Convenção','2.6.1845.10 Convenção'];
  for(const [cat,certo] of [['Repasses › Repasse UNIAADPAR','2.6.1845.170 Mensalidade'],['Repasses › Repasse UMADPAR','2.6.1845.170 Mensalidade'],['Repasses › Repasse ADKIDS','2.6.1845.170 Mensalidade'],['Repasses › Repasse EBEM','2.6.1845.170 Mensalidade'],['Dirigente / ministério › Seguro do dirigente','2.2.9. Seguros'],['Repasses › Fundo da convenção','2.6.1845.107 Fundo P/ Convenção']]){
    e=await desp({desc:'Sanepar',cat},['SANEPAR']);ok(e.td===certo,cat+' → '+e.td);}
  TD=['2.6.1845.30 Ajuda De Custo Dirigente','2.6.1845.31 Ajuda De Custo','2.1.9. Ajuda de custo'];
  e=await desp({desc:'Sanepar',cat:'Repasses › Repasse EBD local'},['SANEPAR']);ok(e.td==='2.6.1845.31 Ajuda De Custo','Repasse EBD local → '+e.td);
  TD=['2.6.1845.30 Ajuda De Custo Dirigente'];
  e=await desp({desc:'Sanepar',cat:'Repasses › Repasse EBD local'},['SANEPAR']);ok(e.td===''&&/Ajuda De Custo/.test(e.p),'sem a conta Ajuda de Custo: não usa a do dirigente, avisa');
  /* favorito que se atualiza sozinho */
  ok(fs.readFileSync(path.join(__dirname,'..','robo-sigloc.js'),'utf8')===require('./gerar-robo.js')(),'robo-sigloc.js igual ao robô do index.html (senão: node tests/gerar-robo.js)');
  const fav=await E(`(function(){__adxRoboDlg([],null);return document.querySelector('[data-robo-link]').getAttribute('href')})()`);
  let site=true,pediu=0;await y.route(/adalexapp\.vercel\.app/,rt=>{pediu++;return site?rt.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(path.join(__dirname,'..','robo-sigloc.js'),'utf8')}):rt.abort();});
  const clicaFav=async()=>{await y.goto('https://sigloc.invalid/saida');await y.evaluate(h=>{const s=document.createElement('script');s.textContent=decodeURIComponent(h.slice(11));document.head.appendChild(s);},fav);await y.waitForSelector('#adxRobo .adxH',{timeout:9000});await y.waitForTimeout(300);return y.evaluate(()=>document.querySelectorAll('#adxRobo').length+' '+document.querySelector('.adxH').textContent);};
  let f1=await clicaFav();ok(pediu===1&&/^1 .*Sigloc v[\d.]+[^(]*$/.test(f1),'favorito usa o robô mais novo do site: '+f1);
  site=false;f1=await clicaFav();ok(/^1 .*\(cópia\)/.test(f1),'sem o site, usa a cópia de dentro do favorito: '+f1);
  await cy.close();
  /* v27.11 — membro: busca pelo primeiro nome + primeiro sobrenome. O Sigloc de mentira mostra só 3 nomes por busca. */
  const caso=async([nome,lista,certo,aviso])=>{const cm=await b.newContext(),m=await cm.newPage();m.on('pageerror',e=>T.errs.push('robô: '+e.message));
    await m.route(/script\.google\.com/,rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,out:{ok:true,itens:[{id:'in:m1',k:'in',diz:true,hist:nome,nome:nome,valor:50,data:'2026-12-27',date:'2026-12-27',pay:'Pix',cat:'Dízimos',cc:'Dízimos'}]}})}));
    await m.route(/^https:\/\/sigloc\.invalid\//,rt=>rt.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8"><form onsubmit="return false">'+TELAS.dizimo+'<button>Salvar</button></form>'+AC.replace(/ac\("membro",\[.*?\]\)/,'ac("membro",'+JSON.stringify(lista)+')').replace('if(!M.length)return;','(window.top.__bus=window.top.__bus||[]).push(el.value);M=M.slice(0,3);if(!M.length)return;')}));
    await m.goto('https://sigloc.invalid/dizimo');const r=await m.evaluate(async([src,U,k])=>{localStorage.setItem('adalexRoboCfg',JSON.stringify({u:U,k}));var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);window.__R();
      for(let i=0;i<300&&!/Confira/.test(document.getElementById('adxRobo').textContent);i++) await new Promise(r=>setTimeout(r,100));
      const D=document.getElementById('adxRoboFr').contentDocument;return {m:D.getElementById('membro').value,bus:window.__bus||[],p:document.getElementById('adxRobo').textContent};},[src,URL,ch.chave]);await cm.close();
    ok(r.m===certo&&(!aviso||aviso.test(r.p))&&r.bus[0]!==nome.split(' ')[0]&&r.bus.indexOf(nome.split(' ')[0])<0,nome+' → '+(r.m||'(pede para escolher)')+' | buscas: '+r.bus.join(', ')+(r.m===certo?'':' | '+r.p.slice(0,500)));};
  const MM=['1 - MARIA APARECIDA LIMA','2 - MARIA BENEDITA ROCHA','3 - MARIA CLARA NEVES','4 - MARIA DA SILVA','5 - MARIA DA SILVA COSTA','6 - MARIA DA SILVA PEREIRA','7 - MARIA DA SILVA SANTOS','8 - MARIA SOUZA LIMA','9 - ANA SOUZA'];
  await Promise.all([
    ['Maria Souza Lima',MM,'8 - MARIA SOUZA LIMA'],['Maria da Silva',MM,'4 - MARIA DA SILVA'],
    ['Maria da Silva Santos',MM,'7 - MARIA DA SILVA SANTOS'],/* a 1ª busca mostra só 3 e não traz a certa: não pode ficar com a "MARIA DA SILVA" */
    ['Maria Souza',MM,'8 - MARIA SOUZA LIMA'],['Pr. João Alves',['1 - JOAO BATISTA','2 - JOÃO ALVES DIAS'.normalize('NFD').replace(/[\u0300-\u036f]/g,'')],'2 - JOAO ALVES DIAS'],
    ['Maria Silva',['1 - MARIA DA SILVA PEREIRA','2 - ANA SILVA'],'1 - MARIA DA SILVA PEREIRA'],
    ['José Carlos Souza Lima',['1 - JOSE CARLOS SOUZA','2 - JOSE SOUZA LIMA'],'1 - JOSE CARLOS SOUZA'],
    ['Maria Silva',['1 - MARIA SILVA COSTA','2 - MARIA SILVA ROCHA'],'',/mais de um parecido/],
    ['Maria Souza Dias',['1 - MARIA SOUZA LIMA','2 - MARIA DIAS'],'',/parecido\(s\): 1 - MARIA SOUZA LIMA/]].map(caso));
  await finish(T,'robo-sigloc');})();
