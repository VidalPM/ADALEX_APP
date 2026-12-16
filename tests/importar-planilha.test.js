/* Teste automático da importação da planilha antiga da tesouraria (v20.5):
     node tests/importar-planilha.test.js
   - lê a aba BANCO DE DADOS em .csv e em .xlsx (com o saldo anterior do CONTROLE GERAL);
   - categorias antigas viram as categorias do app; contribuinte ligado ao rol de dizimistas;
   - recolhimento mensal ao Caixa Geral como saída separada;
   - nada do app é apagado; linhas que já existem no app e reimportação são puladas;
   - saldo inicial só muda quando marcado; "Desfazer" tira só o que veio da importação.
   - v21.0: busca pelo link da planilha (servidor de mentira) e aviso quando o Codigo.gs é antigo.
   Dados de mentira (nenhum dado real da igreja neste arquivo). */
const fs=require('fs'),os=require('os'),path=require('path'),zlib=require('zlib');
const {openApp,finish,CLOSE}=require('./_lib.js');
const HEAD=['Carimbo de data/hora','DATA','MÊS','ANO','TIPO','CATEGORIA DE ENTRADA','DESCRIÇÃO','CATEGORIA DE SAÍDA','MÊS SAÍDA','ANO SAÍDA','DESCRIÇÃO:','VALOR TOTAL','REPASSE AO CAIXA GERAL','REFERÊNCIA:','MODALIDADE','OBSERVAÇÃO:','ANEXAR DOCUMENTO FISCAL','Nº DOCUMENTO FISCAL','ANEXAR COMPROVANTES?','ANEXAR ARQUIVO NÃO FISCAL:','SENHA DE ACESSO'];
/* [carimbo, data, tipo, catEntrada, desc, catSaida, descSaida, valor, repasse, referencia, modalidade, obs, nº nf] */
const L=[
  ['15/12/2025 10:00:00','14/12/2025','CRÉDITO','DÍZIMOS','Dízimo regular.','','',100,50,'ANA TESTE DA SILVA','PIX','-',''],
  ['05/01/2026 10:00:00','04/01/2026','CRÉDITO','DÍZIMOS','Dizimo regular ','','',300,150,'ANA TESTE DA SILVA','Dinheiro','-',''],
  ['05/01/2026 10:05:00','04/01/2026','CRÉDITO','DÍZIMOS','Dízimo regular.','','',200,100,'BRUNO TESTE SOUZA','PIX','-',''],
  ['05/01/2026 10:06:00','04/01/2026','CRÉDITO','OFERTAS','Culto de ensino','','',51.3,25.65,'OFERTA REGULAR','Soma dos valores em dinheiro e PIX.','-',''],
  ['05/01/2026 10:07:00','05/01/2026','CRÉDITO','OFERTAS ESPECIAIS','Gratidão a Deus','','',80,0,'PESSOA DE FORA DO ROL','PIX','-',''],
  ['05/01/2026 10:08:00','06/01/2026','CRÉDITO','CAMPANHA','Oferta especial para campanha realizada.','','',150,0,'CARLA TESTE LIMA','PIX','Oferta para pintura e reforma igreja',''],
];
/* linha de saída montada à parte para ficar claro o que vai em cada coluna */
const OUT=[['10/01/2026 09:00:00','10/01/2026','DÉBITO','','','ÁGUA','Água igreja - janeiro',58.37,0,'','Débito automático','Fatura paga em dia.',310659],
           ['11/01/2026 09:00:00','11/01/2026','DÉBITO','','','OUTRAS DESPESAS','Despesa diversa',40,0,'','Dinheiro','-',''],
           ['12/01/2026 09:00:00','12/01/2026','DÉBITO','','','REPASSE UMADPAR','Mensalidade',50,0,'','PIX','-','']];
const ROWS=L.filter(r=>r.length).concat(OUT);
function full(r){const [ts,dt,tipo,ci,di,co,dso,v,rep,ref,mod,obs,nf]=r;const m=dt.split('/');
  return [ts,dt,'',m[2],tipo,ci,di,co,'',m[2],dso,v,rep,ref,mod,obs,tipo==='DÉBITO'?'https://drive.google.com/open?id=TESTE':'',nf,'','','segredo'];}
function csvOf(rows){return [HEAD].concat(rows.map(full)).map(r=>r.map(x=>{x=typeof x==='number'?String(x).replace('.',','):String(x);return /[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;}).join(',')).join('\r\n');}
/* .xlsx mínimo (zip com deflate) com as abas BANCO DE DADOS e CONTROLE GERAL */
function colL(i){let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;}
function xesc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function serial(dmy){const [d,t]=dmy.split(' ');const [D,M,Y]=d.split('/').map(Number);let v=(Date.UTC(Y,M-1,D)/86400000)+25569;if(t){const [h,mi,se]=t.split(':').map(Number);v+=(h*3600+mi*60+se)/86400;}return v;}
function sheetXml(rows){return '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((v,ci)=>{if(v===''||v==null) return '';const ref=colL(ci)+(ri+1);
  return typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+xesc(v)+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';}
function zip(files){const parts=[],cd=[];let off=0;
  for(const [name,txt] of files){const raw=Buffer.from(txt,'utf8'),comp=zlib.deflateRawSync(raw),nb=Buffer.from(name,'utf8');
    const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(20,4);lh.writeUInt16LE(8,8);lh.writeUInt32LE(0,14);lh.writeUInt32LE(comp.length,18);lh.writeUInt32LE(raw.length,22);lh.writeUInt16LE(nb.length,26);
    parts.push(lh,nb,comp);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(comp.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(nb.length,28);c.writeUInt32LE(off,42);
    cd.push(c,nb);off+=30+nb.length+comp.length;}
  const cdb=Buffer.concat(cd),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(cdb.length,12);e.writeUInt32LE(off,16);
  return Buffer.concat(parts.concat([cdb,e]));}
function xlsxOf(rows){const banco=[HEAD].concat(rows.map(full).map(r=>r.map((v,i)=>i<2&&v?serial(v):v)));
  const ctl=[[2026],['MOVIMENTO DE CAIXA'],[],[],['CRÉDITOS','','janeiro'],['','SALDO ANTERIOR',1000],['','DÍZIMOS',500],['','ÁGUA',58.37],['','REPASSE UMADPAR',50],['','SALDO LÍQUIDO EM CAIXA: ',2000]];
  return zip([['xl/workbook.xml','<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="PAINEL" sheetId="1" r:id="rId1"/><sheet name="BANCO DE DADOS" sheetId="2" r:id="rId2"/><sheet name="CONTROLE GERAL" sheetId="3" r:id="rId3"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="x" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="x" Target="/xl/worksheets/sheet3.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml',sheetXml([['RESUMO']])],['xl/worksheets/sheet2.xml',sheetXml(banco)],['xl/worksheets/sheet3.xml',sheetXml(ctl)]]);}
(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'adx-pa-'));
  const fCsv=path.join(dir,'banco.csv'),fX=path.join(dir,'planilha.xlsx');
  fs.writeFileSync(fCsv,'﻿'+csvOf(ROWS));fs.writeFileSync(fX,xlsxOf(ROWS));
  const T=await openApp();const {E,p,ok}=T;
  const J=async c=>JSON.parse(await E('JSON.stringify((function(){'+c+'})())'));
  const sec=async(name,fn)=>{console.log('\n'+name);try{await fn();}catch(e){ok(false,name+': o teste parou com erro: '+String(e.message).split('\n')[0]);await E(CLOSE+'0').catch(()=>{});}};
  const txt=()=>E('(document.querySelector("dialog[open]")||{}).innerText||""');
  const pick=async f=>{await E(CLOSE+'A.tesImportOld();0');await p.waitForTimeout(300);await p.setInputFiles('dialog[open] [data-pa-file]',f);
    await p.waitForFunction(()=>!!document.querySelector('dialog[open] [data-pa-go]')||/inválid|Não encontrei|não tem/.test((document.querySelector('dialog[open]')||{}).innerText||''),null,{timeout:15000});};
  const go=async()=>{await E('document.querySelector("dialog[open] [data-pa-go]").click();0');await p.waitForTimeout(300);await E('document.querySelector("dialog[open] [data-act=cfYes]").click();0');await p.waitForTimeout(800);};
  /* app com dados que já existiam: rol de dizimistas, saldo inicial, um dízimo já lançado e uma saída depois */
  await E('localStorage.setItem("adalex_upd_gs_seen",UPD_GS_VER);priv().tithers=[{id:"tiA",name:"Ana Teste da Silva",userId:"u_t2",envelope:"5",status:"Ativo"}];priv().cashOpening=777;'+
    'contribs().push({id:"ctJa",date:"2026-01-04",value:200,type:"Dízimos",titherId:"",userId:"u_t3",name:"Bruno Teste Souza"});expenses().push({id:"exJa",date:"2026-02-01",value:10,cat:"Outras despesas",desc:"já no app"});save();'+
    'session={role:"tesouraria",realRole:"tesouraria",userId:"u1",identified:true,since:Date.now()};var _o=nvLs("adalex_terms_ok")||{};_o[termsKey()]={v:termsVer(),at:Date.now()};nvLs("adalex_terms_ok",_o);ui.page="tesouraria";render();0');
  await sec('[1] Ferramenta na Tesouraria',async()=>{
    ok(await E('!!toolByK("tesimport")&&pageToolKeys("tesouraria").indexOf("tesimport")>=0'),'"📥 Importar planilha antiga" aparece na Tesouraria');
  });
  await sec('[2] .xlsx: conferência antes de importar',async()=>{
    await pick(fX);let t=await txt();
    ok(/BANCO DE DADOS/.test(t)&&/9 linhas/.test(t),'acha a aba BANCO DE DADOS no meio das outras abas ('+(t.match(/\d+ linhas/)||[''])[0]+')');
    ok(await E('document.querySelector("#pa_from").value')==='2025-12-14','por padrão importa desde o primeiro lançamento da planilha');
    ok(/ajuste de R\$ 950,00/.test(t)&&/Vão entrar 10 lançamento/.test(t)&&/Importar 11/.test(await E('document.querySelector("dialog[open] [data-pa-go]").textContent')),'período inteiro: oferece 1 ajuste de conciliação (R$ 950,00) para o saldo de 01/01/2026 bater com o CONTROLE GERAL');
    await E('var d=document.querySelector("dialog[open]");d.querySelector("#pa_from").value="2026-01-01";d.querySelector("#pa_from").dispatchEvent(new Event("change"));0');t=await txt();
    ok(await E('document.querySelector("#pa_conf").value')==='1000,00'&&await E('document.querySelector("#pa_setopen").checked'),'a partir de 01/01/2026 traz o saldo anterior do CONTROLE GERAL (R$ 1.000,00)');
    ok(await E('document.querySelector("[data-pa-ajbox]").style.display==="none"'),'sem ajuste quando o período começa em 01/01/2026');
    ok(/Vão entrar 8 lançamento/.test(t),'8 lançamentos novos (7 linhas + 1 recolhimento ao Caixa Geral)');
    ok(/1 que já existem no app/.test(t),'pula o dízimo que já está no app (mesma data, valor e pessoa)');
    ok(/OUTRAS DESPESAS \(R\$ 40,00\)/.test(t),'avisa a categoria que o relatório antigo não somava');
  });
  await sec('[3] Importar',async()=>{
    await go();
    ok(/Planilha importada/.test(await txt()),'mensagem de importação concluída');
    const R=await J('var C=contribs(),E=expenses(),f=function(L){return L.filter(function(x){return x.impBatch;});};return {c:C.length,e:E.length,ci:f(C),ei:f(E),open:priv().cashOpening,ja:C.some(function(c){return c.id==="ctJa";})&&E.some(function(x){return x.id==="exJa";})};');
    ok(R.ja&&R.c===5&&R.e===5,'nada do app foi apagado (5 entradas e 5 saídas: 1+4 e 1+4)');
    const ana=R.ci.filter(c=>c.value===300)[0]||{};
    ok(ana.titherId==='tiA'&&ana.envelope==='5'&&ana.type==='Dízimos'&&ana.note==='Dízimo regular'&&ana.pay==='Dinheiro (envelope)','dízimo ligado ao rol de dizimistas, descrição padronizada e forma de pagamento');
    const of=R.ci.filter(c=>c.value===51.3)[0]||{};
    ok(of.type==='Ofertas › Ofertas dos cultos'&&of.name===''&&of.pay==='Dinheiro e Pix','oferta do culto sem contribuinte, categoria do app');
    ok((R.ci.filter(c=>c.value===150)[0]||{}).type==='Campanhas › Campanha de construção / reforma','campanha de pintura/reforma vai para construção / reforma');
    ok((R.ci.filter(c=>c.value===150)[0]||{}).userId==='u_t4','contribuinte encontrado na lista de membros');
    ok((R.ci.filter(c=>c.value===80)[0]||{}).name==='Pessoa de Fora do Rol','nome fora do rol fica com o nome da planilha, formatado');
    const ag=R.ei.filter(x=>x.value===58.37)[0]||{};
    ok(ag.cat==='Contas de consumo › Água'&&ag.doc==='310659'&&ag.pay==='Débito automático'&&/Obs\.: Fatura paga em dia/.test(ag.desc)&&ag.anexos&&ag.anexos.length===1&&ag.num>0,'saída com categoria, nº do documento fiscal, observação, comprovante e número');
    const gc=R.ei.filter(x=>x.gcYm==='2026-01');
    ok(gc.length===1&&gc[0].value===275.65&&gc[0].cat==='Repasses › Recolhimento ao Caixa Geral','recolhimento de janeiro ao Caixa Geral: R$ 275,65 (inclui o do dízimo que já estava no app)');
    ok(R.ei.every(x=>x.at<'2026-12-01')&&R.ci.every(x=>x.at<'2026-12-01'),'data de registro = carimbo da planilha (não sobe comprovantes antigos ao livro caixa)');
    ok(R.open===1000,'saldo inicial ajustado para R$ 1.000,00 (o que foi conferido)');
    ok(!R.ci.some(c=>c.date<'2026-01-01'),'linha de 2025 ficou de fora (fora do período)');
  });
  await sec('[4] Reimportar não duplica',async()=>{
    await pick(fX);await E('var d=document.querySelector("dialog[open]");d.querySelector("#pa_from").value="2026-01-01";d.querySelector("#pa_from").dispatchEvent(new Event("change"));0');ok(/Nada novo/.test(await E('document.querySelector("dialog[open] [data-pa-go]").textContent')),'segunda vez: nada novo para importar');
    await pick(fCsv);await E('var d=document.querySelector("dialog[open]");d.querySelector("#pa_from").value="2026-01-01";d.querySelector("#pa_from").dispatchEvent(new Event("change"));0');ok(/Nada novo/.test(await E('document.querySelector("dialog[open] [data-pa-go]").textContent')),'mesmos dados em .csv também são reconhecidos como já importados');
  });
  await sec('[5] Desfazer',async()=>{
    await E(CLOSE+'A.tesImportOld();0');await p.waitForTimeout(300);
    await E('document.querySelector("dialog[open] [data-pa-undo]").click();0');await p.waitForTimeout(300);await E('document.querySelector("dialog[open] [data-act=cfYes]").click();0');await p.waitForTimeout(500);
    const R=await J('return {c:contribs().map(function(c){return c.id;}),e:expenses().map(function(x){return x.id;}),open:priv().cashOpening,h:priv().impHist[0]};');
    ok(R.c.join()==='ctJa'&&R.e.join()==='exJa','tira só o que veio da importação');
    ok(R.open===777,'saldo inicial volta ao que era');
    ok(R.h&&R.h.undoneAt,'histórico guarda que a importação foi desfeita');
  });
  await sec('[6] .csv com período inteiro e sem mexer no saldo',async()=>{
    await pick(fCsv);    await E('var d=document.querySelector("dialog[open]");d.querySelector("#pa_setopen").checked=false;d.querySelector("#pa_from").value="2025-12-01";d.querySelector("#pa_from").dispatchEvent(new Event("change"));0');
    ok(/Vão entrar 10 lançamento/.test(await txt()),'csv: 8 linhas novas + 2 recolhimentos (dez e jan)');
    await go();
    ok(await E('priv().cashOpening')===777,'saldo inicial não muda quando não marcado');
    ok(await E('contribs().some(function(c){return c.date==="2025-12-14"&&c.titherId==="tiA";})'),'dízimo de dezembro/2025 entrou');
  });
  await sec('[7] .xlsx com o período inteiro: ajuste de conciliação',async()=>{
    await E('priv().contribs=contribs().filter(function(c){return !c.impBatch;});priv().expenses=expenses().filter(function(x){return !x.impBatch;});save();0');
    await pick(fX);await go();
    const R=await J('var a=contribs().filter(function(c){return c.ik==="pa:aj:2026";})[0]||{};var bal=(Number(priv().cashOpening)||0);contribs().concat([]).forEach(function(c){if(c.date<"2026-01-01"&&c.id!=="ctJa") bal+=c.value;});expenses().forEach(function(x){if(x.date<"2026-01-01") bal-=x.value;});return {a:a,bal:Math.round(bal*100)/100,open:priv().cashOpening};');
    ok(R.a.value===950&&R.a.date==='2025-12-31'&&/Ajuste de conciliação/.test(R.a.type)&&/CONTROLE GERAL/.test(R.a.note),'entrada de ajuste de R$ 950,00 em 31/12/2025, explicada');
    ok(R.open===0&&R.bal===1000,'saldo em 01/01/2026 = R$ 1.000,00, igual ao conferido');
  });
  await sec('[8] Pelo link da planilha do Google (servidor)',async()=>{
    await E('priv().contribs=contribs().filter(function(c){return !c.impBatch;});priv().expenses=expenses().filter(function(x){return !x.impBatch;});save();0');
    /* servidor de mentira: devolve a aba sem a coluna de senhas, como o Codigo.gs 21.0 */
    const rows=[HEAD.slice(0,-1)].concat(ROWS.map(full).map(r=>r.slice(0,-1).map(x=>typeof x==='number'?'R$ '+x.toFixed(2).replace('.',','):String(x))));
    await E('HAS_SERVER=function(){return true};lcCred=function(){return "pw"};window.__PA_OLD=false;gasRun=function(fn,a,ok){setTimeout(function(){if(window.__PA_OLD||fn!=="planilhaAntigaLer") return ok({ok:false,msg:"Função não permitida."});window.__PA_ARGS=a;ok({ok:true,nome:"Planilha teste",banco:'+JSON.stringify(rows)+',ctl:{year:2026,open:1000,closing:2000,labels:["SALDO ANTERIOR","DIZIMOS","AGUA"]}});},30);};0');
    const L='https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=123';
    await E(CLOSE+'window.__PA_OLD=true;A.tesImportOld();0');await p.waitForTimeout(300);
    await E('document.querySelector("dialog[open] #pa_link").value='+JSON.stringify(L)+';document.querySelector("dialog[open] [data-pa-link]").click();0');await p.waitForTimeout(400);
    ok(/Codigo\.gs precisa ser atualizado para a versão 21\.0/.test(await txt()),'servidor antigo: avisa que o Codigo.gs precisa da versão 21.0');
    await E('window.__PA_OLD=false;document.querySelector("dialog[open] [data-pa-link]").click();0');
    await p.waitForFunction(()=>!!document.querySelector('dialog[open] [data-pa-go]'),null,{timeout:8000});
    const t=await txt();
    ok(/Planilha teste \(link\)/.test(t)&&/9 linhas/.test(t),'lê a planilha pelo link (9 linhas)');
    ok(await E('window.__PA_ARGS[0]==="pw"&&window.__PA_ARGS[1]==='+JSON.stringify(L)),'manda a senha da tesouraria e o link ao servidor');
    ok(/ajuste de R\$ 950,00/.test(t),'usa o saldo do CONTROLE GERAL que veio do servidor');
    ok(await E('localStorage.getItem("adalex_pa_link")')===L,'guarda o link para a próxima vez');
    await go();
    ok(await E('contribs().filter(function(c){return c.impBatch;}).length')===6,'importou as entradas pelo link (5 linhas novas + ajuste)');
    await E(CLOSE+'A.tesImportOld();0');await p.waitForTimeout(300);
    ok(await E('document.querySelector("dialog[open] #pa_link").value')===L,'o link já aparece preenchido');
    await E('document.querySelector("dialog[open] [data-pa-link]").click();0');await p.waitForFunction(()=>!!document.querySelector('dialog[open] [data-pa-go]'),null,{timeout:8000});
    ok(/Nada novo/.test(await E('document.querySelector("dialog[open] [data-pa-go]").textContent')),'buscar de novo pelo link não duplica');
  });
  await finish(T,'importar-planilha');
})();
