/* v21.2: o livro caixa do mês não é refeito por um aparelho sem lançamentos do mês
   (evita PDF vazio e comprovantes indo para "Cancelados"). Só refaz vazio quando a pessoa confirma (force).
     node tests/livro-caixa-protecao.test.js   (dados de mentira, sem servidor) */
const {openApp,finish}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok,p}=T;
  await E('localStorage.setItem("adalex_upd_gs_seen",UPD_GS_VER);var P=priv();'+
    'P.contribs=(P.contribs||[]).concat([{id:"lp1",date:"2025-05-04",type:"Dízimos",value:100,name:"Teste A"}]);'+
    'window.__lc=[];lcOn=function(){return true;};lcCred=function(){return "x";};'+
    'lcCall=function(fn,a){window.__lc.push({fn:fn,ym:a[1],ids:a[3],force:a[4]});return Promise.resolve({ok:true,url:""});};0');
  await E('lcMonthSoon("2025-06",false);lcMonthSoon("2025-05",true);lcMonthSoon("2025-07",true,true);0');
  await p.waitForTimeout(7000);
  const calls=await E('JSON.stringify(window.__lc)').then(JSON.parse);
  const by=ym=>calls.filter(c=>c.fn==="livroCaixaMes"&&c.ym===ym);
  ok(by("2025-06").length===0,'mês sem lançamentos neste aparelho: livro caixa NÃO é refeito');
  ok(by("2025-05").length===1&&by("2025-05")[0].ids.join()==="lp1"&&by("2025-05")[0].force===false,'mês com lançamentos: refeito com os ids do mês');
  ok(by("2025-07").length===1&&by("2025-07")[0].ids.length===0&&by("2025-07")[0].force===true,'mês vazio só é refeito com confirmação (force)');
  ok(await E('!!(LC.skipped&&LC.skipped["2025-06"])'),'pulo do mês vazio fica registrado');
  await finish(T);})();
