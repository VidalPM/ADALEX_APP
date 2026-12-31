/* v21.15: chave Pix e nome de quem recebe abaixo da categoria ao lançar saída de repasse.
     node tests/pix-repasse.test.js   (dados de mentira, sem servidor) */
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{const T=await openApp();const {E,ok,p}=T;const KIDS='Repasses › Repasse ADKIDS',EBEM='Repasses › Repasse EBEM';
  await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};var P=priv();P.expenses=[];P.contribs=[];P.payables=[];if(P.finCats) delete P.finCats.pix;copyText=function(t,cb){window.__cp=t;cb(true);};A.tesExpense();0');
  const box=()=>p.locator('dialog[open] [data-ex-pix]');const txt=()=>box().innerText();
  const pick=v=>p.selectOption('#ex_cat',v);
  await pick('Contas de consumo › Água');ok((await txt()).trim()==='','categoria comum não mostra o campo de Pix');
  await pick(KIDS);ok(/Nenhuma chave Pix/.test(await txt()),'repasse sem chave avisa e oferece cadastrar');
  await p.fill('#ex_val','50,00');
  await box().locator('[data-rx=edit]').click();
  await box().locator('[data-rx-k]').fill('kids@teste.com');await box().locator('[data-rx=save]').click();
  ok(await E('!repPixList().length'),'não salva a chave sem o nome de quem recebe');
  await box().locator('[data-rx-n]').fill('Maria <b>Teste');await box().locator('[data-rx=save]').click();
  let t=await txt();ok(/Maria <b>Teste/.test(t)&&/kids@teste\.com/.test(t),'mostra a chave e o nome logo após cadastrar');
  ok(await p.inputValue('#ex_val')==='50,00','o valor digitado na saída continua lá');
  await box().locator('[data-rx=copy]').click();
  ok(await E('window.__cp==="kids@teste.com"&&priv().expenses.length===0'),'copia a chave antes de salvar a saída');
  await pick(EBEM);ok(!/kids@teste/.test(await txt()),'trocar a categoria troca a chave');
  await E('payables().push({id:"pg1",active:true,cat:"'+EBEM+'",desc:"EBEM mensal",creditor:"José Teste",pixKey:"41999990000"},{id:"pg2",active:false,cat:"'+EBEM+'",desc:"Velha",creditor:"Antigo",pixKey:"velha@x"});0');
  await pick(KIDS);await pick(EBEM);t=await txt();
  ok(/José Teste/.test(t)&&/41999990000/.test(t)&&!/velha@x/.test(t),'sem cadastro próprio, usa a conta a pagar ativa da mesma categoria');
  await pick(KIDS);
  if(process.env.SHOT) await p.screenshot({path:process.env.SHOT});
  await p.click('[data-ex-save]');await p.waitForTimeout(1200);
  ok(await E('expenses().length===1&&expenses()[0].cat==="'+KIDS+'"&&expenses()[0].value===50'),'a saída é salva normalmente');
  for(let i=0;i<3;i++){await E(CLOSE+'0');await p.waitForTimeout(700);} /* recibo e pergunta do recibo */
  await E('finCatsEditor("out");0');
  await p.locator('dialog[open] input[value="Repasse ADKIDS"]').fill('Repasse AD Kids');await p.click('[data-fc-save]');
  ok(await E('repPixFind("Repasses › Repasse AD Kids")[0].key==="kids@teste.com"'),'renomear a categoria leva a chave junto');
  await E(CLOSE+'A.repPix();0');
  t=await p.locator('dialog[open]').innerText();ok(/Repasse AD Kids/.test(t)&&/Recolhimento ao Caixa Geral/.test(t)&&/kids@teste/.test(t),'ferramenta lista todos os repasses, com o Caixa Geral');
  if(process.env.SHOT) await p.screenshot({path:process.env.SHOT.replace('.png','-lista.png')});
  ok(await E('pageToolKeys("tesouraria").indexOf("reppix")>=0'),'ferramenta aparece na Tesouraria');
  ok(await E('JSON.stringify(publishableState()).indexOf("kids@teste.com")<0'),'a chave não vai para os dados públicos');
  /* a conta da Tesouraria só sincroniza as partes liberadas no Codigo.gs: a chave precisa estar numa delas */
  const gs=require('fs').readFileSync(require('path').join(__dirname,'..','Codigo.gs'),'utf8'),lib=gs.slice(gs.indexOf('tesouraria: { pub'),gs.indexOf('ebd:        { pub'));
  const onde=await E('Object.keys(priv()).filter(function(k){return JSON.stringify(priv()[k]).indexOf("kids@teste.com")>=0;}).join()');
  ok(onde&&onde.split(',').every(k=>lib.includes("'"+k+"'")),'a chave sincroniza também com a conta da Tesouraria ('+onde+')');
  await finish(T,'pix-repasse');})();
