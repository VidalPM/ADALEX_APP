/* v22.1: "Para lançar no SIGLOC" em Relatórios da Tesouraria: só dízimos e ofertas regulares do período,
   por data, com a matrícula do Sigloc de cada dizimista.
     node tests/relatorio-sigloc.test.js   (dados de mentira, sem servidor) */
const {openApp,finish}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok,p}=T;
  await E('localStorage.setItem("adalex_upd_gs_seen",UPD_GS_VER);var P=priv();P.tithers=P.tithers||[];'+
    'P.tithers.push({id:"tiS1",name:"Ana Teste da Silva",userId:"u_t2",status:"Ativo"});'+
    'var C=contribs();C.push({id:"cS1",date:"2026-12-06",value:100,type:"Dízimos",pay:"Pix",titherId:"tiS1",name:"Ana Teste da Silva"});'+
    'C.push({id:"cS2",date:"2026-12-06",value:40,type:"Ofertas"+CAT_SEP+"Ofertas dos cultos",pay:"Dinheiro",name:""});'+
    'C.push({id:"cS3",date:"2026-12-06",value:500,type:"Ofertas"+CAT_SEP+"Campanha do templo",pay:"Pix",name:"X"});0');
  const R=await E('JSON.stringify(siglocRows("2026-12-01","2026-12-31").map(function(r){return [r.mat,r.tipo,r.v];}))').then(JSON.parse);
  ok(R.length===2,'só dízimo e oferta regular entram (campanha fica de fora)');
  ok(R[0][0]==="1002"&&R[0][1]==="Dízimo","dízimo sai com a matrícula do Sigloc do membro");
  ok(R[1][1]==="Oferta regular","oferta dos cultos sai como oferta regular");
  await E('A.tesReports();0');await p.waitForTimeout(400);
  ok(await E('!!document.querySelector("dialog[open] [data-tr=sig]")'),'botão "Gerar lista para o SIGLOC" nos Relatórios da Tesouraria');
  const h=await E('var H="";var o=openReport;openReport=function(t,x){H=t+"|"+x;};rptSigloc("2026-12-01","2026-12-31");openReport=o;H');
  ok(/SIGLOC/.test(h)&&/R\$ 140,00/.test(h)&&!/Campanha/.test(h),'relatório abre com o total de R$ 140,00');
  await finish(T,'relatorio-sigloc');})();
