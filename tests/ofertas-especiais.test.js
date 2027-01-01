/* v21.1: ofertas especiais (não dedutíveis) aparecem separadas e os relatórios trazem saldo final COM e SEM elas.
     node tests/ofertas-especiais.test.js   (dados de mentira) */
const {openApp,finish}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok}=T;
  const strip='.replace(/<[^>]+>/g,"|")';
  await E('localStorage.setItem("adalex_upd_gs_seen",UPD_GS_VER);var P=priv();P.cashOpening=100;P.contribs=(P.contribs||[]).concat(['+
    '{id:"oe1",date:"2025-03-02",type:"Dízimos",value:1000,name:"Teste A"},'+
    '{id:"oe2",date:"2025-03-05",type:"Ofertas › Ofertas especiais",value:300,name:"Teste B"},'+
    '{id:"oe3",date:"2025-03-09",type:"Campanhas › Outras campanhas",value:50,name:"Teste C"}]);'+
    'P.expenses=(P.expenses||[]).concat([{id:"ox1",date:"2025-03-10",cat:"Outras despesas",value:200,desc:"x"}]);0');
  const ext=await E('(function(){var o=reportPreview,h="";reportPreview=function(a,b){h=b;};try{rptExtrato("2025-03-01","2025-03-31");}finally{reportPreview=o;}return h'+strip+';})()');
  ok(/Saldo final COM ofertas especiais\|+R\$\s?1\.250,00/.test(ext),'extrato: saldo com = 1.250,00');
  ok(/Saldo final SEM ofertas especiais\|+R\$\s?900,00/.test(ext),'extrato: saldo sem = 900,00');
  ok(/no período\|+R\$\s?350,00/.test(ext),'extrato: ofertas especiais do período = 350,00');
  const lc=await E('lcMonthInner("2025-03",false)'+strip);
  ok(/Saldo final SEM ofertas especiais\|+R\$\s?900,00/.test(lc),'livro caixa: saldo sem = 900,00');
  await finish(T);})();
