/* v21.2: "Oferta Regular" no lançamento manual de contribuições, abaixo de "Contribuição anônima":
   sem nome de contribuinte e na categoria que o Caixa Geral conta como oferta regular (entra nos 50%).
     node tests/oferta-regular.test.js   (dados de mentira, sem servidor) */
const {openApp,finish}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok,p}=T;
  await E('localStorage.setItem("adalex_upd_gs_seen",UPD_GS_VER);showReceipt=function(){};openCollectManual();0');
  await p.waitForTimeout(400);
  const Q='document.querySelector("dialog[open] ';
  ok(await E('(function(){var a='+Q+'#cm_anon"),r='+Q+'#cm_reg");return !!(a&&r&&(a.compareDocumentPosition(r)&Node.DOCUMENT_POSITION_FOLLOWING));})()'),'Oferta Regular aparece logo abaixo de Contribuição anônima');
  await E('var r='+Q+'#cm_reg");r.checked=true;r.dispatchEvent(new Event("change",{bubbles:true}));0');
  ok(await E(Q+'#cm_who").disabled&&'+Q+'#cm_type").disabled'),'marcar Oferta Regular trava o nome e o tipo');
  ok(await E('gcIsReg('+Q+'#cm_type").value)'),'tipo escolhido conta como oferta regular no Caixa Geral');
  await E(Q+'#cm_val").value="40,00";'+Q+'[data-cm-save]").click();0');
  await p.waitForTimeout(500);
  const c=await E('JSON.stringify(contribs()[contribs().length-1])').then(JSON.parse);
  ok(c.value===40&&c.name===""&&!c.titherId,'lançada sem nome de contribuinte');
  ok(await E('gcCalc([contribs()[contribs().length-1]]).ofr===40&&gcCalc([contribs()[contribs().length-1]]).val===Math.round(40*gcPct())/100'),'entra na base dos 50% do Caixa Geral');
  await finish(T);})();
