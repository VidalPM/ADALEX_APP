/* v27.12 — Edson: em paisagem as letras continuavam pequenas; o relatório deve crescer e ocupar a folha deitada */
const {openApp,finish,CLOSE}=require('./_lib');
(async()=>{const T=await openApp();const {p,E,ok,b}=T;
await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};var P=priv();P.cashOpening=100;P.contribs=[];P.expenses=[];for(var i=0;i<45;i++){P.contribs.push({id:"c"+i,date:"2026-12-"+String(1+i%28).padStart(2,"0"),value:100+i,type:i%3?"Dízimos":"Ofertas › Ofertas dos cultos",name:"Ana Teste da Silva Pereira "+i,pay:"Pix"});if(i%3===0)P.expenses.push({id:"e"+i,date:"2026-12-"+String(1+i%28).padStart(2,"0"),value:30+i,cat:"Manutenção do templo › Manutenção e limpeza",desc:"Serviço de limpeza do templo "+i,pay:"Pix"});}Object.keys(localStorage).forEach(function(k){if(/^adalex_rpt/.test(k)) localStorage.removeItem(k);});0');
const N=(pdf)=>(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
/* mede como sai no papel: abre o mesmo HTML numa página, lê o tamanho real da letra e a largura ocupada e gera o PDF */
async function mede(html,nome){const q=await b.newPage({viewport:{width:1200,height:900}});await q.setContent(html);await q.waitForTimeout(250);
  const r=await q.evaluate(()=>{const g=document.getElementById('pg'),R=g.getBoundingClientRect(),z=+getComputedStyle(g).zoom||1;const rg=document.createRange(),pt=[...g.querySelectorAll('td')].filter(x=>x.textContent.trim());
    return {pt:+(Math.min(...pt.map(x=>parseFloat(getComputedStyle(x).fontSize)))*z*.75).toFixed(1),larg:Math.round(R.width/96*25.4),vaza:[...g.querySelectorAll('table')].some(t=>t.getBoundingClientRect().right>R.right+2),info:document.getElementById('pginfo').textContent};});
  const pdf=await q.pdf({preferCSSPageSize:true,printBackground:true,...(process.env.SHOT?{path:'/tmp/'+nome+'.pdf'}:{})});r.folhas=N(pdf);const m=pdf.toString('latin1').match(/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/);r.deitada=!!m&&+m[1]>+m[2];await q.close();return r;}
const shell=(o)=>E('document.querySelector("dialog[open] [data-rp-o='+o+']").click();document.querySelector("dialog[open] [data-rp]").srcdoc');
async function rel(abrir,nome,min){await E(CLOSE+abrir+';0');ok(await E('!!document.querySelector("dialog[open] [data-rp-o=landscape]")'),nome+': abre com a escolha Retrato/Paisagem');
  const r=await mede(await shell('portrait'),nome+'-retrato'),l=await mede(await shell('landscape'),nome+'-paisagem');
  ok(l.pt>=min&&l.pt>r.pt&&l.larg>=277&&l.larg<=280&&!l.vaza&&l.deitada,nome+': letra '+r.pt+'pt → '+l.pt+'pt em paisagem, ocupando '+l.larg+' mm da folha deitada; folhas '+r.folhas+' → '+l.folhas+' ('+l.info+')');
  ok(+(l.info.match(/(\d+) folha/)||[])[1]>=l.folhas-1,nome+': nº de folhas informado');return l;}
await rel('rptExtrato("2026-12-01","2026-12-31")','extrato',10.5);
await rel('rptDizimistasMes("2026-12")','dizimistas',9.5).catch(async e=>{ok(false,'dizimistas: '+e.message.slice(0,200));});
await rel('openReport("Recibos — teste","<table><tr><th>Data</th><th>Nome</th><th class=n>Valor</th></tr><tr><td>01/12/2026</td><td>Ana</td><td class=n>R$ 10,00</td></tr></table>","tesouraria")','curto',11);
/* tabela com muitas colunas: cabe na folha sem vazar */
const cols=Array.from({length:14},(_,i)=>i);
await E(CLOSE+'openReport("Larga — teste",'+JSON.stringify('<table><tr>'+cols.map(i=>'<th>Coluna'+i+'</th>').join('')+'</tr>'+Array.from({length:30},()=>'<tr>'+cols.map(()=>'<td class=n>R$ 1.234,56</td>').join('')+'</tr>').join('')+'</table>')+',"tesouraria");0');
let w=await mede(await shell('landscape'),'larga');ok(!w.vaza&&w.larg<=280&&w.pt>=5.4,'tabela de 14 colunas cabe na folha: '+JSON.stringify(w));
/* caber em 1 folha continua valendo; formato fixo não muda */
let u=await mede(await E('reportShell("x — y","<table>"+"<tr><td>linha</td></tr>".repeat(60)+"</table>","igreja","landscape",{pages:1})'),'uma');ok(u.folhas===1,'“Caber em 1 folha” em paisagem: '+JSON.stringify(u));
const f=await E('reportShell("x","<p>a</p>","igreja","landscape",{fixo:1})+reportShell("x","<div style=\\"width:60mm\\">a</div>","igreja","landscape")');ok(!/function goL/.test(f),'formato fixo e medidas em mm não aumentam');
await finish(T,'relatorio-paisagem');})();
