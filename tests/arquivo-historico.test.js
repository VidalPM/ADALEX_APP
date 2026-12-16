/* Teste automático do arquivo histórico da tesouraria (v20.7 e v20.8 — nota em cada lançamento e conferência):
     node tests/arquivo-historico.test.js
   - lê o índice (.csv e .xlsx) e guarda só a lista e os links nos dados privados;
   - filtros por ano, pasta, tipo e busca; soma só notas, comprovantes e recibos;
   - relatório para imprimir; trocar a lista pede confirmação e não mexe nos lançamentos.
   Dados de mentira (nenhum dado real da igreja neste arquivo). */
const fs=require('fs'),os=require('os'),path=require('path'),zlib=require('zlib');
const {openApp,finish,CLOSE}=require('./_lib.js');
const H=['Ano','Mês','Data','Pasta','Tipo','Nº documento','Valor (R$)','Descrição','Arquivo','Link','Linha da planilha antiga'];
const U=i=>'https://drive.google.com/file/d/TESTE'+i+'/view';
const R=[
  [2022,'Abril','','Livros caixa e relatórios','Livro caixa','','','Livro Caixa - Abril 2022','2022-04 Livro Caixa - Abril 2022','https://docs.google.com/spreadsheets/d/TESTE1'],
  [2025,'Outubro','01/10/2025','Notas, recibos e comprovantes','Nota fiscal','123','1.105,00','Bolo de teste','2025-10-01 NF nº 123 - R$ 1.105,00 - Bolo de teste.pdf',U(2)],
  [2026,'Janeiro','19/01/2026','Notas, recibos e comprovantes','Nota fiscal','9043','200,00','Gás de teste','2026-01-19 NF nº 9043 - R$ 200,00 - Gás de teste.pdf',U(3),40],
  [2026,'Janeiro','20/01/2026','Notas, recibos e comprovantes','Comprovante','','58,37','Água de teste','2026-01-20 Comprovante - R$ 58,37 - Água de teste.jpeg',U(4)],
  [2026,'','','Notas, recibos e comprovantes','Para impressão (todas as notas do ano)','','','Notas fiscais 2026 - para impressão','00 - Notas fiscais 2026 - para impressão.pdf',U(5)],
  [2026,'Março','','Notas, recibos e comprovantes','Nota fiscal','','','sem link','x.pdf','']];
function csvOf(){return [H].concat(R).map(r=>r.map(x=>{x=String(x);return /[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;}).join(',')).join('\r\n');}
function colL(i){let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;}
function xesc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function sheetXml(rows){return '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((v,ci)=>{if(v===''||v==null) return '';const ref=colL(ci)+(ri+1);
  return typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+xesc(v)+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';}
function zip(files){const parts=[],cd=[];let off=0;
  for(const [name,txt] of files){const raw=Buffer.from(txt,'utf8'),comp=zlib.deflateRawSync(raw),nb=Buffer.from(name,'utf8');
    const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(20,4);lh.writeUInt16LE(8,8);lh.writeUInt32LE(comp.length,18);lh.writeUInt32LE(raw.length,22);lh.writeUInt16LE(nb.length,26);
    parts.push(lh,nb,comp);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(comp.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(nb.length,28);c.writeUInt32LE(off,42);
    cd.push(c,nb);off+=30+nb.length+comp.length;}
  const cdb=Buffer.concat(cd),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(cdb.length,12);e.writeUInt32LE(off,16);
  return Buffer.concat(parts.concat([cdb,e]));}
function xlsxOf(){const rows=[H].concat(R.map(r=>r.map((v,i)=>i===6&&v?Number(v.replace('.','').replace(',','.')):v)));
  const res=[['Ano','Pasta'],['Pasta principal no Drive:','https://drive.google.com/drive/folders/PASTATESTE']];
  return zip([['xl/workbook.xml','<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Índice" sheetId="1" r:id="rId1"/><sheet name="Resumo por ano" sheetId="2" r:id="rId2"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="x" Target="worksheets/sheet2.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml',sheetXml(rows)],['xl/worksheets/sheet2.xml',sheetXml(res)]]);}
(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'adx-aq-'));
  const fCsv=path.join(dir,'indice.csv'),fX=path.join(dir,'indice.xlsx'),fBad=path.join(dir,'outro.csv');
  fs.writeFileSync(fCsv,'﻿'+csvOf());fs.writeFileSync(fX,xlsxOf());fs.writeFileSync(fBad,'a,b,c\n1,2,3\n');
  const T=await openApp();const {E,p,ok}=T;
  const J=async c=>JSON.parse(await E('JSON.stringify((function(){'+c+'})())'));
  const sec=async(name,fn)=>{console.log('\n'+name);try{await fn();}catch(e){ok(false,name+': o teste parou com erro: '+String(e.message).split('\n')[0]);await E(CLOSE+'0').catch(()=>{});}};
  const txt=()=>E('(document.querySelector("dialog[open]")||{}).innerText||""');
  const pick=async f=>{await p.setInputFiles('dialog[open] [data-aq-file]',f);await p.waitForTimeout(700);};
  await E('localStorage.setItem("adalex_upd_gs_seen",UPD_GS_VER);contribs().push({id:"ctX",date:"2026-01-04",value:10,type:"Dízimos",name:"Teste"});save();'+
    'session={role:"tesouraria",realRole:"tesouraria",userId:"u1",identified:true,since:Date.now()};var _o=nvLs("adalex_terms_ok")||{};_o[termsKey()]={v:termsVer(),at:Date.now()};nvLs("adalex_terms_ok",_o);ui.page="tesouraria";render();0');
  await sec('[1] Ferramenta aparece na Tesouraria',async()=>{
    ok(await E('!!toolByK("tesarquivo")'),'ferramenta 🗂️ no catálogo');
    ok(await E('pageToolKeys("tesouraria").indexOf("tesarquivo")>=0'),'ferramenta listada na página Tesouraria');
    ok(await E('pageToolKeys("tesouraria").indexOf("tesconf")>=0&&!!toolByK("tesconf")'),'ferramenta ✅ Conferir lançamentos na página Tesouraria (v20.9)');
  });
  await sec('[2] Arquivo errado é recusado',async()=>{
    await E(CLOSE+'A.tesArquivo();0');await p.waitForTimeout(300);ok(/Carregar o índice/.test(await txt()),'sem lista, pede o índice');
    ok(await E('!!document.querySelector("dialog[open] [data-aq-conf]")'),'mesmo sem índice, o botão Conferir lançamentos aparece');
    await pick(fBad);ok(/não parece o índice/.test(await txt()),'avisa que o arquivo não é o índice');ok(await E('!priv().arqFin'),'nada foi gravado');
  });
  await sec('[3] Carregar .csv',async()=>{
    await pick(fCsv);await p.waitForTimeout(400);
    const D=await J('return priv().arqFin;');
    ok(D&&D.items.length===5,'5 documentos com link (linha sem link ignorada)');
    const nf=D.items.find(i=>i.n==='9043');ok(nf&&nf.v===200&&nf.d==='2026-01-19'&&nf.m===1&&nf.a===2026,'valor, data, mês e ano lidos');
    ok(D.items[0].a===2022,'ordem por ano');
    ok(/Arquivo histórico/.test(await txt())&&/5 documento/.test(await txt()),'abre a lista depois de carregar');
    ok(await E('contribs().length===1&&contribs()[0].id==="ctX"'),'lançamentos do app não mudam');
  });
  await sec('[4] Filtros e soma',async()=>{
    await E('var s=document.querySelector("dialog[open] [data-aq-k=a]");s.value="2026";s.dispatchEvent(new Event("change"));0');
    let t=await txt();ok(/3 documento\(s\)/.test(t)&&/258,37/.test(t),'ano 2026: 3 documentos, soma R$ 258,37 (sem o PDF de impressão)');
    await E('var q=document.querySelector("dialog[open] [data-aq-k=q]");q.value="agua";q.dispatchEvent(new Event("input"));0');
    t=await txt();ok(/1 documento\(s\)/.test(t)&&/58,37/.test(t),'busca sem acento acha "Água"');
    ok(await E('document.querySelectorAll("dialog[open] a[href^=\'https://drive.google.com/file\']").length===1'),'botão Abrir com o link do Drive');
  });
  await sec('[5] Relatório',async()=>{
    await E('document.querySelector("dialog[open] [data-aq-rep]").click();0');await p.waitForTimeout(500);
    const h=await E('document.body.innerText');ok(/Arquivo histórico — livros caixa e notas fiscais/.test(h)&&/Água de teste/.test(h),'relatório abre com o título e o documento');
    await E(CLOSE+'0');
  });
  await sec('[6] Trocar a lista pelo .xlsx',async()=>{
    await E(CLOSE+'A.tesArquivo();0');await p.waitForTimeout(300);
    await E('document.querySelector("dialog[open] [data-aq-imp]").click();0');await p.waitForTimeout(400);
    await pick(fX);ok(/Trocar a lista atual \(5/.test(await E('[].map.call(document.querySelectorAll("dialog[open]"),function(d){return d.innerText;}).join(" ")')),'pede confirmação antes de trocar');
    await E('document.querySelector("dialog[open] [data-act=cfYes]").click();0');await p.waitForTimeout(600);
    const D=await J('return {n:priv().arqFin.items.length,root:priv().arqFin.root,prev:priv().arqFinPrev,v:(priv().arqFin.items.find(function(i){return i.n==="123";})||{}).v};');
    ok(D.n===5&&D.v===1105,'xlsx: 5 documentos, valor numérico lido');
    ok(D.root==='https://drive.google.com/drive/folders/PASTATESTE','link da pasta principal lido da aba Resumo');
    ok(D.prev&&D.prev.n===5,'guarda o registro da lista anterior');
    ok(/Pasta no Drive/.test(await txt()),'botão da pasta no Drive');
    ok(await E('contribs().length===1'),'lançamentos do app continuam iguais');
  });
  await sec('[7] Nota ligada ao lançamento (v20.8)',async()=>{
    await E(CLOSE+'expenses().push({id:"exL",date:"2026-01-19",value:200,cat:"Outras despesas",desc:"Gás (importado)",impLine:40,impBatch:"pa1",anexos:["https://drive.google.com/open?id=ORIG1"]});'+
      'expenses().push({id:"exV",date:"2026-01-20",value:58.37,cat:"Outras despesas",desc:"Água (lançada no app)"});'+
      'expenses().push({id:"exS",date:"2026-02-02",value:33,cat:"Outras despesas",desc:"Sem nota",recibo:{num:1}});'+
      'expenses().push({id:"exG",date:"2026-02-05",value:99,cat:"Repasses › Recolhimento ao Caixa Geral",gcYm:"2026-01",desc:"Recolhimento"});save();0');
    const L=await J('return {l:__aqDocs(expenses().filter(function(x){return x.id==="exL";})[0]),v:__aqDocs(expenses().filter(function(x){return x.id==="exV";})[0]),s:__aqDocs(expenses().filter(function(x){return x.id==="exS";})[0]),ln:(priv().arqFin.items.filter(function(i){return i.n==="9043";})[0]||{}).ln};');
    ok(L.ln===40,'coluna "Linha da planilha antiga" lida');
    ok(L.l.length===2&&L.l[0].u.indexOf('TESTE3')>0&&/ORIG1/.test(L.l[1].u),'lançamento importado: nota pela linha + anexo original');
    ok(L.v.length===1&&L.v[0].u.indexOf('TESTE4')>0,'lançamento feito no app: nota achada por data e valor');
    ok(L.s.length===0,'lançamento sem nota fica sem documento');
    await E(CLOSE+'A.lcExpReceipt({getAttribute:function(){return "exL";}});0');await p.waitForTimeout(500);
    ok(await E('!!document.querySelector("dialog[open] [data-aq-docs] a[href*=TESTE3]")'),'comprovante da saída mostra o botão da nota');
    await E(CLOSE+'0');
  });
  await sec('[8] Conferência desde nov/2024',async()=>{
    await E(CLOSE+'A.tesArquivo();0');await p.waitForTimeout(300);
    await E('document.querySelector("dialog[open] [data-aq-conf]").click();0');await p.waitForTimeout(400);
    const t=await E('[].map.call(document.querySelectorAll("dialog[open]"),function(d){return d.innerText;}).join(" ")');
    ok(/3 saídas/.test(t)&&/nota ou comprovante: 2/.test(t)&&/sem documento: 1/.test(t)&&/com recibo: 1/.test(t),'contagem: 3 saídas (sem o recolhimento), 2 com nota, 1 sem, 1 com recibo');
    await E('document.querySelector("dialog[open] [data-aq-cr]").click();0');await p.waitForTimeout(800);
    const h=await E('[].map.call(document.querySelectorAll("dialog[open] iframe[data-rp]"),function(f){return f.srcdoc||"";}).join(" ")');ok(/Conferência dos lançamentos/.test(h)&&/Sem nota/.test(h)&&!/Gás \(importado\)/.test(h),'relatório lista a saída sem nota');
    await E(CLOSE+'0');
  });
  await finish(T,'arquivo-historico');
})();
