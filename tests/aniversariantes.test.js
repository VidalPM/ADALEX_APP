/* Teste automático dos aniversariantes do dia (v19.0):
     node tests/aniversariantes.test.js
   - o aniversariante recebe a mensagem "Feliz aniversário" ao abrir (uma vez por dia) e não vê aviso de si mesmo;
   - os demais veem o aviso "Aniversariante do dia" com o nome, a mensagem e o botão de parabéns;
   - cartão no início; lista vinda do servidor guardada no aparelho; 29/02 em ano não bissexto. */
const {openApp,finish,CLOSE}=require('./_lib.js');
(async()=>{
  const T=await openApp();const {E,p,ok}=T;
  const J=async c=>JSON.parse(await E('JSON.stringify((function(){'+c+'})())'));
  const sec=async(name,fn)=>{console.log('\n'+name);try{await fn();}catch(e){ok(false,name+': o teste parou com erro: '+String(e.message).split('\n')[0]);await E(CLOSE+'0').catch(()=>{});}};
  /* Ana (u_t2) faz aniversário hoje; Bruno (u_t3) não; Carla (u_t4) só aparece pela lista do servidor */
  await E('var _t=nfToday();priv().memberBirth=priv().memberBirth||{};priv().memberBirth.u_t2="1990-"+_t.slice(5);priv().memberBirth.u_t3="1985-01-0"+(_t.slice(5)==="01-02"?"3":"2");localStorage.removeItem("adalex_aniv_v1");localStorage.removeItem("adalex_aniv_eu_u_t2");0');
  const login=async uid=>{await E(CLOSE+'ui.welcomePreview=null;session={role:"membro",realRole:"membro",userId:'+JSON.stringify(uid)+',identified:true,authBy:"cpf",since:Date.now()};ui.page="home";render();0');await p.waitForTimeout(200);};

  await sec('[1] Outros membros veem o aniversariante do dia',async()=>{
    await login('u_t3');
    const L=await J('return todayItems().filter(function(x){return x.kind==="aniv"}).map(function(x){return {uid:x.uid,t:x.title,x:x.text}})');
    ok(L.length===1&&L[0].uid==='u_t2','aviso do aniversariante do dia aparece para Bruno ('+L.length+')');
    ok(L.length&&/Ana Teste da Silva/.test(L[0].t)&&/lembrou/.test(L[0].x),'aviso traz o nome e a mensagem para lembrar e dar parabéns');
    ok(await E('todayItems()[0].kind==="aniv"'),'aniversariante vem primeiro nos avisos de hoje');
    ok(await E('!!document.querySelector("[data-bd-card]")&&/Ana Teste da Silva/.test(document.querySelector("[data-bd-card]").innerText)'),'cartão de aniversariante no início');
    await E('todayDialog(true);0');await p.waitForTimeout(500);
    ok(await E('!document.querySelector("dialog[data-bd-self]")'),'Bruno não recebe a mensagem de aniversário dele');
    ok(await E('!!document.querySelector("dialog[open] [data-bd-dm=\'u_t2\']")'),'janela de avisos tem o botão de mandar parabéns');
    await E(CLOSE+'0');
  });
  await sec('[2] O aniversariante recebe "Feliz aniversário"',async()=>{
    await login('u_t2');
    ok(await E('todayItems().filter(function(x){return x.kind==="aniv"}).length===0'),'aniversariante não vê aviso de si mesmo');
    await E('todayDialog(true);0');await p.waitForTimeout(500);
    ok(await E('!!document.querySelector("dialog[open][data-bd-self]")&&/Feliz aniversário, Ana!/.test(document.querySelector("dialog[open][data-bd-self]").innerText)'),'mensagem "Feliz aniversário, Ana!" aparece');
    ok(await E('/Hoje é o seu aniversário/.test((document.querySelector("[data-bd-card]")||{}).innerText||"")'),'cartão do início dá os parabéns a ela');
    await E('document.querySelector("dialog[open] [data-bd-ok]").click();0');await p.waitForTimeout(400);
    ok(await E('!document.querySelector("dialog[open][data-bd-self]")'),'"Amém" fecha a mensagem');
    await E(CLOSE+'0');await E('todayDialog(true);0');await p.waitForTimeout(400);
    ok(await E('!document.querySelector("dialog[open][data-bd-self]")'),'só uma vez por dia');
    await E(CLOSE+'0');
  });
  await sec('[3] Lista do servidor e 29 de fevereiro',async()=>{
    await E('localStorage.setItem("adalex_aniv_v1",JSON.stringify({d:nfToday(),l:[{id:"u_t4",nome:"Carla Teste Lima"}]}));0');
    await login('u_t3');
    const ids=await J('return bdList().map(function(x){return x.id})');
    ok(ids.indexOf('u_t4')>=0&&ids.indexOf('u_t2')>=0,'junta a lista do servidor com as datas do aparelho ('+ids.join(',')+')');
    await E('localStorage.setItem("adalex_aniv_v1",JSON.stringify({d:"2000-01-01",l:[{id:"u_t4",nome:"x"}]}));0');
    ok(await E('bdList().every(function(x){return x.id!=="u_t4"})'),'lista de outro dia é ignorada');
    ok(await E('(function(){var o=nfToday;nfToday=function(){return "2027-02-28"};var r=bdIsToday("1992-02-29");nfToday=function(){return "2028-02-28"};var r2=bdIsToday("1992-02-29");nfToday=o;return r&&!r2;})()'),'nascido em 29/02 comemora em 28/02 nos anos não bissextos');
    await E('session={role:"visitante",userId:null,realRole:"visitante",identified:false};render();0');
    ok(await E('!document.querySelector("[data-bd-card]")'),'sem cartão para quem não entrou');
  });
  await sec('[4] Em todas as páginas, menos para visitantes (19.2)',async()=>{
    await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};0');
    const pages=await E('["home","prayer","secretaria","tesouraria","ebd","diretoria","admin-panel"].concat((state.departments||[]).map(function(d){return "dep:"+d.id}))');
    await E('priv().ebdEnroll.push({id:"enTB",userId:"u_t2",name:"Ana Teste da Silva",classId:"",status:"Ativo"});0');
    const sem=[];for(const pg of pages){const r=await E('ui.page='+JSON.stringify(pg)+';render();!!document.querySelector("#appRoot [data-bd-card]")');if(!r) sem.push(pg);}
    ok(sem.length===0,'cartão do aniversariante aparece nas '+pages.length+' páginas'+(sem.length?' (faltou: '+sem.join(', ')+')':''));
  });
  await sec('[5] Página da EBD: só alunos matriculados (20.0)',async()=>{
    await E(CLOSE+'localStorage.setItem("adalex_aniv_v1",JSON.stringify({d:nfToday(),l:[{id:"u_t4",nome:"Carla Teste Lima",ebd:false}]}));session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};0');
    const txt=async pg=>E('ui.page='+JSON.stringify(pg)+';render();var c=document.querySelector("#appRoot [data-bd-card]");c?c.innerText:""');
    let t=await txt('ebd');
    ok(/Ana Teste da Silva/.test(t)&&!/Carla Teste Lima/.test(t),'na EBD aparece só a aluna matriculada (Ana), não a Carla');
    t=await txt('home');
    ok(/Ana Teste da Silva/.test(t)&&/Carla Teste Lima/.test(t),'no início aparecem os dois');
    await E('priv().ebdEnroll=priv().ebdEnroll.filter(function(e){return e.id!=="enTB"});0');
    t=await txt('ebd');
    ok(t==="",'sem aluno aniversariante, a EBD não mostra o cartão');
    await E('localStorage.setItem("adalex_aniv_v1",JSON.stringify({d:nfToday(),l:[{id:"u_t4",nome:"Carla Teste Lima",ebd:true}]}));0');
    t=await txt('ebd');
    ok(/Carla Teste Lima/.test(t)&&!/Ana Teste da Silva/.test(t),'aluno marcado pelo servidor aparece na EBD');
    await E(CLOSE+'session={role:"visitante",userId:null,realRole:"visitante",identified:true,visitorName:"Visitante De Teste"};ui.page="home";render();0');
    ok(await E('!document.querySelector("[data-bd-card]")'),'visitante não vê o cartão');
    ok(await E('todayItems().every(function(x){return x.kind!=="aniv"})'),'visitante não vê o aviso do aniversariante');
    await E('ui.page="prayer";render();0');
    ok(await E('!document.querySelector("[data-bd-card]")'),'visitante não vê o cartão em outras páginas');
  });
  await finish(T,'aniversariantes');
})();
