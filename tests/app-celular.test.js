/* Modo aplicativo do membro no celular (v21.12):
     node tests/app-celular.test.js
   Membro e visitante no celular veem a tela nova; gestão no celular e qualquer pessoa no computador
   continuam com as telas e ferramentas de sempre. Usa só dados de mentira. */
const fs=require('fs'),path=require('path');
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{
  const T=await openApp({viewport:{width:390,height:844}});const {E,p,ok}=T;
  const shot=async n=>{if(process.env.ADX_SHOTS) await p.screenshot({path:path.join(process.env.ADX_SHOTS,n+'.png')});};
  const enter=async(role,uid,x)=>{await E(CLOSE+'ui.welcomePreview=null;ui.homeSec=null;ui.page="home";session={role:"'+role+'",realRole:"'+role+'",userId:'+JSON.stringify(uid)+',identified:true'+(x||'')+'};render();0');await p.waitForTimeout(400);await E(CLOSE+'0');};
  const st=()=>p.evaluate(()=>{const v=q=>{const e=document.querySelector(q);return !!e&&e.getClientRects().length>0;};return {mapp:document.body.classList.contains('mapp'),bar:v('#mBar'),top:v('#topNav'),foot:v('#adxFoot'),home:v('[data-mhome]'),tabs:v('#mTabs'),larg:document.documentElement.scrollWidth};});
  /* os avisos automáticos da abertura podem cobrir a tela: fecha antes de tocar */
  const tap=async q=>{for(let i=0;;i++){await E(CLOSE+'0');try{await p.click(q,{timeout:2000});return;}catch(e){if(i>4) throw e;}}};
  const page=()=>E('String(ui.page||"home")+"|"+(ui.homeSec||"")');
  await E('pinApi=function(a,g,cb){cb({ok:true,has:true})};0');

  console.log('\n[1] Membro no celular');
  await enter('membro','u_t2',',authBy:"cpf",pinOk:true');await shot('1-inicio');
  let s=await st();
  ok(s.mapp&&s.bar&&s.home&&s.tabs,'tela de aplicativo: barra em cima, início novo e abas embaixo');
  ok(await E('!document.querySelector("[data-mhome] [data-act=go]")'),'início limpo, sem os botões de departamentos e páginas');
  ok(!s.top&&!s.foot,'faixa, menu e rodapé de site não aparecem');
  ok(s.larg<=390,'nada passa da largura da tela');
  await p.evaluate(()=>window.scrollTo(0,500));await p.waitForTimeout(200);
  ok(await p.evaluate(()=>Math.abs(document.getElementById('mBar').getBoundingClientRect().top)<2),'a barra de cima fica fixa ao rolar');
  /* tudo o que a tela antiga oferecia continua ao alcance no início, no perfil ou no "Mais" */
  const acts=()=>p.evaluate(()=>[...document.querySelectorAll('[data-act]')].filter(e=>e.getClientRects().length).map(e=>e.dataset.act+(e.dataset.page?':'+e.dataset.page:'')+(e.dataset.id?'#'+e.dataset.id:'')));
  let novo=await acts();
  await E('A.mappMe();0');await p.waitForTimeout(400);await shot('2-perfil');novo=novo.concat(await acts());await E(CLOSE+'0');
  await E('A.mobileMore();0');await p.waitForTimeout(400);await shot('3-mais');novo=novo.concat(await acts());await E(CLOSE+'0');
  await p.setViewportSize({width:1200,height:900});await p.waitForTimeout(400);await E('render();0');
  const comp=await st();ok(!comp.mapp&&comp.top&&comp.foot&&!comp.home&&!comp.bar,'no computador o membro continua com a tela de sempre');
  const velho=(await acts()).filter(a=>!/^(profile|nvMenu|installPwa)$/.test(a));
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);await E('render();0');
  const falta=[...new Set(velho)].filter(a=>novo.indexOf(a)<0);
  ok(velho.length>10&&!falta.length,'nenhuma função do membro sumiu ('+new Set(velho).size+' conferidas)'+(falta.length?': falta '+falta.join(', '):''));

  console.log('\n[2] Navegação');
  await p.evaluate(()=>window.scrollTo(0,300));
  await tap('#mTabs [data-page="ebd"]');await p.waitForTimeout(500);await shot('4-ebd');
  ok(await page()==='ebd|','aba EBD abre');
  await p.goBack();await p.waitForTimeout(500);
  ok(await page()==='home|','botão voltar do celular volta ao Início em vez de fechar o app');
  await tap('.mm-row[data-act="homeOpen"]');await p.waitForTimeout(500);await shot('5-secao');
  ok(/^home\|./.test(await page())&&(await st()).bar,'seção abre com a barra do aplicativo');
  ok(await p.evaluate(()=>![...document.querySelectorAll('#appRoot [data-my-area],#appRoot [data-offer-btn],#appRoot [data-util-home]')].some(e=>e.getClientRects().length)),'seção mostra só o conteúdo dela');
  await tap('#mBar [data-act="mappBack"]');await p.waitForTimeout(500);
  ok(await page()==='home|'&&(await st()).home,'seta de voltar fecha a seção');
  await tap('#mTabs [data-page="prayer"]');await p.waitForTimeout(400);await tap('#mTabs [data-page="ebd"]');await p.waitForTimeout(400);await tap('#mTabs [data-page="home"]');await p.waitForTimeout(500);
  ok(await page()==='home|'&&!(await p.evaluate(()=>!!(history.state&&history.state.adxPage))),'trocar de aba não acumula telas no voltar');

  console.log('\n[3] Visitante e telas pequenas');
  await enter('visitante',null,',visitorName:"Visita Teste"');await shot('6-visitante');s=await st();
  ok(s.mapp&&s.home,'visitante também vê o aplicativo');
  await p.setViewportSize({width:320,height:640});await E('document.documentElement.classList.add("fs-2");render();0');await p.waitForTimeout(400);await shot('7-pequeno');
  ok(await p.evaluate(()=>[...document.querySelectorAll('[data-mhome] button')].every(e=>e.getBoundingClientRect().right<=321)),'letra grande em celular pequeno não corta nada');
  await E('document.documentElement.classList.remove("fs-2");0');await p.setViewportSize({width:390,height:844});

  console.log('\n[4] Gestão no celular continua igual');
  for(const [r,u,x,n] of [['admin_geral','u1',',authBy:"master"','gestor'],['diretoria','u_t4',',authBy:"password"','diretoria'],['secretaria','u_t4',',authBy:"password"','secretaria'],['tesouraria','u_t4',',authBy:"password"','tesouraria']]){
    await enter(r,u,x);s=await st();ok(!s.mapp&&!s.bar&&s.top&&s.foot&&!s.home,n+': telas de sempre');}
  await enter('admin_geral','u1',',authBy:"master"');
  await E('ui.page="tesouraria";render();0');
  ok(await E('document.querySelectorAll("#appRoot .tool-tile").length')>10,'ferramentas da Tesouraria presentes ('+(await E('document.querySelectorAll("#appRoot .tool-tile").length'))+')');
  await E('ui.page="home";render();A.mobileMore();0');
  ok(await E('!!document.querySelector("dialog[open] .m-more-row")&&!document.querySelector("dialog.mm-sheet")'),'menu Mais do gestor é o de sempre');

  console.log('\n[5] Instalação e publicação');
  await E(CLOSE+'0');
  const root=path.join(__dirname,'..'),m=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
  ok(m.display==='standalone'&&m.icons.every(i=>fs.existsSync(path.join(root,i.src))),'manifesto do aplicativo e ícones existem');
  ok(await p.evaluate(()=>getComputedStyle(document.getElementById('mSplash')).visibility==='hidden'),'tela de abertura some depois que o app carrega');
  ok(await E('(function(){var h=cleanCloneForExport();return h.indexOf(\'<div id="mSplash"\')>0&&h.indexOf(\'<header id="mBar"\')<0&&!/<html[^>]*adx-on/.test(h)})()'),'arquivo exportado sai limpo');
  await finish(T,'Aplicativo no celular');
})();
