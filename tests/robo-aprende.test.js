/* v27.13 — Edson: "faça com que o robô aprenda com minha escolha e que nos outros lançamentos já acerte".
   Sigloc de mentira; as escolhas são feitas com o mouse e o teclado de verdade, dentro da moldura do robô. */
const {openApp,finish}=require('./_lib');
const MEM=['1 - JOSE SOUZA','10 - MARIA DA SILVA','11 - MARIA DA SILVA','12 - MARIA DA SILVA COSTA'],FORN=['COPEL DISTRIBUIÇÃO S.A.','PAPELARIA CENTRAL LTDA','CASA DO PAPEL','MERCADO BOM PREÇO'],TD=['2.1.5. Material de expediente','2.2.1. Energia Elétrica','2.6.1845.80 Serviço De Limpeza Da Congregação','2.6.1845.9 Gêneros Alimentícios'];
const CC='<div><label>Centro de Custo*</label><select id="cc"><option>Lançamentos Dízimos</option><option>Administração</option></select></div>',FORMA='<div><label>Forma</label><select id="forma"><option>Dinheiro</option><option>Pix</option></select></div>';
const TELA={dizimo:'<div><label>Membro*</label><input id="membro"></div><div><label>Tipo Dízimo:</label><select id="td"><option>1.1.1. - Dízimos</option></select></div>'+CC+'<div><label>Valor*</label><input id="valor"></div><div><label>Data Cadastro</label><input id="data"></div>'+FORMA,
  saida:'<div><label>Fornecedor / Empresa*</label><input id="forn"></div><div><label>Descrição</label><input id="desc"></div>'+CC+'<div><label>Tipo Despesa*</label><input id="tdesp"></div><div><label>Data Vencimento*</label><input id="venc"></div><div><label>Valor*</label><input id="valor"></div>'+FORMA};
/* ids = número do item da lista; curto = ao escolher, o campo mostra só o nome, sem a matrícula */
const pagina=(t,curto)=>'<meta charset="utf-8"><form onsubmit="return false">'+TELA[t]+'<button type="button" id="ok1" onclick="location.reload()">OK</button><button type="button" id="sv" onclick="setTimeout(function(){location.reload()},50)">Salvar</button></form><script>function ac(id,L){var el=document.getElementById(id);if(!el)return;el.addEventListener("keyup",function(){var u=document.getElementById(id+"_ac");if(u)u.remove();var v=el.value.toLowerCase();if(!v)return;var M=L.filter(function(x){return x.toLowerCase().indexOf(v)>=0;});if(!M.length)return;u=document.createElement("ul");u.id=id+"_ac";u.className="ui-autocomplete";M.forEach(function(x){var li=document.createElement("li");li.textContent=x;li.addEventListener("mousedown",function(e){e.preventDefault();});li.addEventListener("click",function(){el.value='+(curto?'x.replace(/^\\d+ - /,"")':'x')+';u.remove();});u.appendChild(li);});el.parentElement.appendChild(u);});}ac("membro",'+JSON.stringify(MEM)+');ac("forn",'+JSON.stringify(FORN)+');ac("tdesp",'+JSON.stringify(TD)+');</script>';
(async()=>{const T=await openApp();const {E,ok,b}=T,src=await E('ADALEX_SIGLOC_ROBO.toString()');
async function sessao(t,itens,curto){const cx=await b.newContext(),z=await cx.newPage();z.on('pageerror',e=>T.errs.push('robô: '+e.message));const S={itens,z,cx};
  await z.route(/script\.google\.com/,rt=>{const j=JSON.parse(rt.request().postData()||'{}');if(j.fn==='siglocMarcar') S.itens=S.itens.filter(x=>j.args[1].indexOf(x.id)<0);rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,out:{ok:true,itens:S.itens}})});});
  await z.route(/^https:\/\/sigloc\.invalid\//,rt=>rt.fulfill({status:200,contentType:'text/html; charset=utf-8',body:pagina(t,curto)}));
  S.abre=async()=>{await z.goto('https://sigloc.invalid/'+t);await z.evaluate(src=>{localStorage.setItem('adalexRoboCfg',JSON.stringify({u:'https://script.google.com/macros/s/X/exec',k:'rb1'}));var s=document.createElement('script');s.textContent='window.__R='+src;document.head.appendChild(s);window.__R();},src);};
  S.txt=()=>z.evaluate(()=>document.getElementById('adxRobo').innerText);
  S.f=()=>z.frames().find(f=>f!==z.mainFrame());
  S.v=id=>S.f().evaluate(i=>document.getElementById(i).value,id);
  S.ate=async(re)=>{for(let i=0;i<300;i++){const x=await S.txt().catch(()=>'');if(re.test(x)) return x;await z.waitForTimeout(100);}return S.txt();};
  S.pronta=(valor)=>S.ate(new RegExp('Preenchido[^]*R\\$ '+valor+'[^]*Confira, escolha'));
  S.escolhe=async(id,digita,item)=>{await z.evaluate(()=>{document.getElementById('adxRobo').style.left='900px';});await S.f().fill('#'+id,'');await S.f().locator('#'+id).pressSequentially(digita);await S.f().locator('#'+id+'_ac li',{hasText:item}).first().click();};
  S.bt=re=>z.evaluate(s=>{[...document.querySelectorAll('#adxRobo button')].find(x=>new RegExp(s).test(x.textContent)).click();},re);
  await z.setViewportSize({width:1300,height:800});await S.abre();return S;}
const diz=(id,v,n)=>({id:'in:'+id,k:'in',diz:true,hist:n,v,date:'2026-12-27',pay:'Pix',cat:'Dízimos'}),out=(id,v,desc,cat,forn)=>({id:'out:'+id,k:'out',hist:desc,desc,forn:forn||'',cat:'Despesas › '+cat,sub:cat,v,date:'2026-12-27',pay:'Pix'});
await Promise.all([
(async()=>{/* membro que o robô não acha; o Salvar NÃO é reconhecido (a página só troca) */
  const S=await sessao('dizimo',[diz('a',10,'José Carlos Souza'),diz('b',20,'José Carlos Souza'),diz('c',30,'Pr. José Carlos Souza')]);
  await S.pronta('10,00');ok(await S.v('membro')==='','membro: 1º lançamento em dúvida fica em branco');
  await S.escolhe('membro','souza','JOSE SOUZA');let t=await S.ate(/Aprendi/);ok(/Aprendi:.*Membro.*JOSE SOUZA/.test(t),'membro: avisa na hora que aprendeu, antes de salvar');
  await S.f().click('#ok1');await S.ate(/Sigloc salvou este/);await S.bt('Sim, salvou');
  t=await S.pronta('20,00');ok(await S.v('membro')==='1 - JOSE SOUZA'&&/sua escolha/.test(t),'membro: 2º lançamento já vem certo, mesmo sem o robô ver o Salvar: '+await S.v('membro'));
  await S.abre();await S.pronta('20,00');ok(await S.v('membro')==='1 - JOSE SOUZA','membro: continua lembrando ao abrir o robô de novo');
  await S.f().click('#sv');await S.pronta('30,00');ok(await S.v('membro')==='1 - JOSE SOUZA','membro: vale também com "Pr." na frente do nome');await S.cx.close();})(),
(async()=>{/* dois cadastros com o mesmo nome; o campo mostra só o nome depois de escolher */
  const S=await sessao('dizimo',[diz('a',10,'Maria da Silva'),diz('b',20,'Maria da Silva')],true);
  await S.pronta('10,00');ok(await S.v('membro')==='','mesmo nome duas vezes: pergunta');
  await S.escolhe('membro','maria da silva','11 - MARIA DA SILVA');await S.ate(/Aprendi/);await S.f().click('#sv');
  await S.z.waitForTimeout(600);await S.z.evaluate(()=>{});const t=await S.pronta('20,00');ok(/✓ Membro: 11 - MARIA DA SILVA/.test(t),'mesmo nome duas vezes: lembra a matrícula escolhida: '+(t.match(/. Membro:.*/)||[''])[0]);await S.cx.close();})(),
(async()=>{/* despesas: fornecedor pela descrição sem o mês; tipo pela categoria; corrigir o que o robô pôs */
  const S=await sessao('saida',[out('a',10,'Conta de energia dez/2026','Energia da igreja'),out('b',20,'Conta de energia jan/2027','Energia da igreja'),out('c',30,'Cadernos','Energia da igreja','Casa do Papel'),out('d',40,'Lanche','Gêneros Alimentícios','Mercado Bom Preço'),out('e',50,'Lanche 2','Gêneros Alimentícios','Mercado Bom Preço')]);
  await S.pronta('10,00');ok(await S.v('forn')==='','despesa: fornecedor não informado fica em branco');
  await S.escolhe('forn','copel','COPEL');await S.escolhe('tdesp','energia','2.2.1');await S.ate(/Aprendi:.*Tipo Despesa/);await S.f().click('#sv');
  await S.pronta('20,00');ok(await S.v('forn')===FORN[0]&&await S.v('tdesp')===TD[1],'despesa: mesma conta de outro mês já vem com fornecedor e tipo: '+await S.v('forn')+' / '+await S.v('tdesp'));
  await S.f().click('#sv');await S.pronta('30,00');ok(await S.v('forn')==='CASA DO PAPEL'&&await S.v('tdesp')===TD[1],'despesa: outro fornecedor da mesma categoria usa o tipo escolhido, sem herdar o fornecedor: '+await S.v('forn')+' / '+await S.v('tdesp'));
  await S.f().click('#sv');await S.pronta('40,00');ok(await S.v('tdesp')===TD[3]&&!/Aprendi:.*Gêneros/.test(await S.txt()),'o que o próprio robô colocou não conta como escolha');
  await S.escolhe('forn','papelaria','PAPELARIA');await S.escolhe('tdesp','material','2.1.5');await S.ate(/Aprendi:.*2\.1\.5/);await S.f().click('#sv');
  await S.pronta('50,00');ok(await S.v('forn')===FORN[1]&&await S.v('tdesp')===TD[0],'corrigiu o robô: no próximo ele usa a correção: '+await S.v('forn')+' / '+await S.v('tdesp'));await S.cx.close();})()
]);
await finish(T,'robo-aprende');})();
