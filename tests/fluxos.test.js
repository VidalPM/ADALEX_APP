/* Teste automático dos fluxos principais do app (rodar antes de cada merge):
     node tests/fluxos.test.js
   Cobre: abertura, login (visitante, membro, CPF desconhecido, senha master), todas as páginas e abas
   do Painel Gestor, contribuições (lançar, recibo, listar, excluir), atas (gerar, conferir, imprimir),
   contratos (validação, documento) e o "Backup & Publicar" (o código do app continua inteiro).
   Usa só dados de mentira, numa cópia temporária, sem internet: não toca nos dados reais. */
const {openApp,finish,CLOSE}=require('./_lib.js');
const PW='Teste#9876';
(async()=>{
  const T=await openApp();const {E,p,ok}=T;
  const J=async c=>JSON.parse(await E('JSON.stringify((function(){'+c+'})())'));
  const ERR='Ocorreu um erro ao mostrar esta tela';
  /* servidor fingido: senhas pessoais "não cadastradas", sem rede */
  await E('state.church.masterAdminPin=passHash('+JSON.stringify(PW)+');pinApi=function(a,args,ok){ok({ok:true,has:false})};0');

  const sec=async(name,fn)=>{console.log('\n'+name);try{await fn();}catch(e){ok(false,name+': o teste parou com erro: '+String(e.message).split('\n')[0]);await E(CLOSE+'0').catch(()=>{});}};
  await sec('[1] Abertura',async()=>{
  ok(T.loadMs<15000,'app abriu em '+T.loadMs+' ms');
  ok(await E('typeof APP_VERSION==="string"||typeof APP_VERSION==="number"'),'versão definida: '+(await E('String(APP_VERSION)')));
  ok(await E('!!document.getElementById("lk_login")'),'tela de entrada aparece');
  ok(await E('state.users.length>0&&!!state.church.name'),'dados embutidos carregados ('+(await E('state.users.length'))+' cadastros)');
  });
  await sec('[2] Login',async()=>{
  const reset=CLOSE+'session={role:"visitante",userId:null,realRole:"visitante",identified:false};ui.welcomePreview=null;ui.page="home";render();0';
  const typeLogin=async v=>{await E(reset);await p.waitForTimeout(150);await p.fill('#lk_login',v);await p.click('[data-lock-go]');await p.waitForTimeout(500);};
  /* entra: digita no campo "Entrar", confirma a tela de boas-vindas e devolve a sessão */
  const enter=async v=>{await typeLogin(v);
    const wp=await J('var w=ui.welcomePreview;return w?{t:w.targetRole,adm:!!w.openAdmin}:null');
    if(wp){const b=await E('!!document.querySelector(\'[data-act="confirmEnterApp"]\')');if(b) await p.click('[data-act="confirmEnterApp"]');else await E('A.confirmEnterApp();0');await p.waitForTimeout(400);}
    await E(CLOSE+'0');
    return J('return {wp:'+JSON.stringify(wp)+',id:!!session.identified,role:session.role||"",m:isMasterSession(),page:ui.page,uid:session.userId||""}');};
  let s=await enter('Visitante De Teste');
  ok(s.id&&s.role==='visitante','visitante entra digitando o nome completo');
  s=await enter('00000000000');
  ok(!s.id&&!s.wp,'CPF desconhecido não entra');
  ok(await E('/./.test(document.getElementById("appRoot").innerText)&&!!document.getElementById("lk_login")'),'continua na tela de entrada depois do erro');
  const code=await E('(state.users.filter(function(u){return u.memberCode&&!isInactive(u)&&!isUnder12(u)&&roleLevel(u.role)<=1})[0]||{}).memberCode||""');
  if(code){s=await enter(String(code));
    ok(s.id&&!!s.uid&&!s.m,'membro entra pelo código de membro, sem acesso de gestor');}
  s=await enter(PW);
  ok(s.id&&s.m&&s.page==='admin-panel','senha master entra como gestor no Painel Gestor ('+s.role+', '+s.page+')');
  s=await enter('senhaErrada#000');
  ok(!s.m&&!(s.wp&&s.wp.t==='admin_geral'),'senha errada não dá acesso de gestor');
  });
  await sec('[3] Todas as páginas (como gestor)',async()=>{
  const admin=await E('(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id');
  await E(CLOSE+'ui.welcomePreview=null;session={role:"admin_geral",realRole:"admin_geral",userId:'+JSON.stringify(admin)+',identified:true,authBy:"master"};0');
  ok(await E('isMasterSession()'),'sessão de gestor (master) ativa');
  const pages=await E('["home","prayer","secretaria","tesouraria","ebd","diretoria"].concat((state.departments||[]).map(function(d){return "dep:"+d.id})).concat((state.customPages||[]).map(function(c){return "cp:"+c.id}))');
  const bad=[];
  for(const pg of pages){const r=await J('ui.page='+JSON.stringify(pg)+';ui.inlineTab=null;ui.userModal=false;render();var t=document.getElementById("appRoot").innerText;return {e:t.indexOf('+JSON.stringify(ERR)+')>=0,msg:t.indexOf('+JSON.stringify(ERR)+')>=0?t.slice(0,200):"",n:t.length}');if(r.e||r.n<20) bad.push(pg+' '+r.msg);}
  ok(bad.length===0,'abre as '+pages.length+' páginas sem erro'+(bad.length?': '+bad.join(' | '):''));
  const tabs=await E('ADMIN_TABS.map(function(t){return t[0]})');const badT=[];
  for(const tb of tabs){const r=await J('ui.page="admin-panel";ui.adminTab='+JSON.stringify(tb)+';render();var t=document.getElementById("appRoot").innerText;return {e:t.indexOf('+JSON.stringify(ERR)+')>=0||/Acesso restrito/.test(t),msg:t.slice(0,160)}');if(r.e) badT.push(tb+' '+r.msg);}
  ok(badT.length===0,'abre as '+tabs.length+' abas do Painel Gestor sem erro'+(badT.length?': '+badT.join(' | '):''));
  await E(CLOSE+'ui.page="home";render();0');
  });
  await sec('[3b] Velocidade das telas',async()=>{
  /* v21.10: noticeVisible chamava a si mesma até estourar a pilha — milhares de chamadas por tela */
  const nv=await J('var n=0,a=noticeVisible;noticeVisible=function(){n++;return a.apply(this,arguments)};try{a({id:"x",title:"t",content:"c"});}finally{noticeVisible=a;}return {n:n}');
  ok(nv.n<=2,'conferir um aviso não entra em repetição sem fim ('+nv.n+' chamadas extras)');
  const ms=await J('ui.page="home";render();var t=performance.now();for(var i=0;i<5;i++) render();return {ms:Math.round((performance.now()-t)/5)}');
  ok(ms.ms<400,'tela inicial monta em '+ms.ms+' ms (limite 400 ms)');
  });
  await sec('[4] Contribuições',async()=>{
  const uid=await E('(state.users.filter(function(u){return !isInactive(u)&&!isUnder12(u)})[0]||{}).id');
  await E('priv().tithers.push({id:"tiTESTE",name:findUser('+JSON.stringify(uid)+').name,userId:'+JSON.stringify(uid)+',envelope:"999",since:todayISO(),status:"Ativo"});0');
  const n0=await E('contribs().length');
  await E('openContribForm(priv().tithers.filter(function(t){return t.id==="tiTESTE"})[0]);0');await p.waitForTimeout(250);
  await p.click('dialog[open] [data-cf-save]');await p.waitForTimeout(200);
  ok((await E('contribs().length'))===n0,'sem valor/tipo o lançamento é recusado');
  await p.fill('dialog[open] #cf_val','123,45');
  const firstType=await E('(function(){var o=[].slice.call(document.querySelectorAll("dialog[open] #cf_type option")).filter(function(x){return x.value})[0];return o?o.value:""})()');
  ok(!!firstType,'há tipos de contribuição para escolher ('+firstType+')');
  await p.selectOption('dialog[open] #cf_type',firstType);await p.click('dialog[open] [data-cf-save]');await p.waitForTimeout(900);
  const c=await J('var L=contribs();return L[L.length-1]||{}');
  ok((await E('contribs().length'))===n0+1&&c.value===123.45&&c.type===firstType&&c.titherId==='tiTESTE','lançamento salvo com valor 123,45 e tipo certo');
  ok(c.num>=1,'lançamento recebeu número sequencial ('+c.num+')');
  ok(await E('!!document.querySelector("dialog[open]")'),'recibo aparece depois de salvar');
  ok(await E('contribsHtml().indexOf("123,45")>=0'),'lançamento aparece na lista de contribuições');
  await E(CLOSE+'A.contribDel({getAttribute:function(){return '+JSON.stringify(c.id)+'}});0');await p.waitForTimeout(250);
  const cBtn=await E('(function(){var b=[].slice.call(document.querySelectorAll(\'dialog[open] [data-act="cfYes"]\')).pop();if(b){b.click();return b.textContent}return ""})()');
  await p.waitForTimeout(250);
  ok((await E('contribs().length'))===n0,'lançamento excluído após confirmar ('+cBtn.trim()+')');
  });
  await sec('[5] Atas',async()=>{
  const ata=await J('var pool=memberPool().slice(0,6);var m={id:"mtTESTE",kind:"reuniao",mtype:"ob_ord",date:todayISO(),title:"Reunião Ordinária de Obreiros",present:pool.slice(0,4).map(function(u){return u.id}),scans:{},how:{},notes:"",at:new Date().toISOString(),by:"teste"};meetings().push(m);var A0=ataDefaults(m);A0.ini="19:30";A0.fim="21:00";A0.itens=[{a:"Leitura da ata anterior",d:"aprovada",f:"",c:"",ab:"",r:"",p:""}];var txt=ataGenerate(m,A0);A0.text=txt;var chk=ataCheck(txt,m,A0);var pr=ataPrintHtml(m,A0);return {num:A0.num,txt:String(txt||"").length,chk:Array.isArray(chk)||typeof chk==="object",pr:String(pr||"").length,hasNum:String(pr).indexOf(A0.num)>=0}');
  ok(/^\d{3}\/\d{4}$/.test(ata.num),'ata recebe número no formato 001/ano ('+ata.num+')');
  ok(ata.txt>200,'texto da ata é gerado ('+ata.txt+' caracteres)');
  ok(ata.chk,'conferência da ata roda');
  ok(ata.pr>500&&ata.hasNum,'versão para imprimir/PDF é montada com o número da ata');
  const ataUi=await J('try{ataOpen(meetings().filter(function(x){return x.id==="mtTESTE"})[0]);return {ok:!!document.querySelector("dialog[open]")}}catch(e){return {ok:false,e:e.message}}');
  ok(ataUi.ok,'tela de edição da ata abre'+(ataUi.e?': '+ataUi.e:''));
  await E(CLOSE+'priv().meetings=meetings().filter(function(x){return x.id!=="mtTESTE"});0');
  });
  await sec('[6] Contratos',async()=>{
  const ct=await J('var blank={type:"geral"};var e0=ctIssues(blank);var c={id:"ctTESTE",type:"geral",meiName:"Teste Servicos MEI",meiCnpj:"11222333000181",meiTitular:"Fulano de Teste",meiCpf:"52998224725",meiAddress:"Rua Teste, 1, Paranaguá-PR",repName:"Pastor Teste",repRole:"Presidente",repCpf:"11144477735",objDesc:"Manutenção preventiva do sistema elétrico do templo",start:todayISO(),termN:12,termU:"m",value:500,valueKind:"mensal",payDay:10};var ch=state.church.cnpj;if(!cnpjOk(ch)) state.church.cnpj="11222333000181";var e1=ctIssues(c);state.church.cnpj=ch;var doc=ctDocHtml(c);return {e0:(e0.E||[]).length,e1:(e1.E||[]),doc:doc.length,hasMei:doc.indexOf("Teste Servicos MEI")>=0,hasForo:/FORO/.test(doc)}');
  ok(ct.e0>=5,'contrato em branco é apontado como inválido ('+ct.e0+' pendências)');
  ok(ct.e1.length===0,'contrato completo passa na validação'+(ct.e1.length?': '+ct.e1.join(' | '):''));
  ok(ct.doc>3000&&ct.hasMei&&ct.hasForo,'documento do contrato é montado com as cláusulas e a contratada');
  const ctUi=await J('try{ctForm(null,function(){});return {ok:!!document.querySelector("dialog[open] #ct_os")||!!document.querySelector("dialog[open]")}}catch(e){return {ok:false,e:e.message}}');
  ok(ctUi.ok,'formulário de novo contrato abre'+(ctUi.e?': '+ctUi.e:''));
  await E(CLOSE+'0');
  });
  await sec('[7] Backup & Publicar',async()=>{
  const pub=await J('var src=document.documentElement.outerHTML;var st=publishableState();var js=JSON.stringify(st);return {ok:!!st&&!!st.church&&Array.isArray(st.users),noPass:js.indexOf('+JSON.stringify(PW)+')<0,priv:!st.priv&&js.indexOf("tiTESTE")<0,subs:(st.submissions||[]).length===0,len:js.length}');
  ok(pub.ok,'estado publicável é gerado');
  ok(pub.noPass,'senha master não vai em texto aberto no arquivo publicado');
  ok(pub.priv,'dizimistas e lançamentos (dados privados) não vão no arquivo publicado');
  ok(pub.subs,'registros enviados não vão no arquivo publicado');
  const cl=await J('var h=cleanCloneForExport();return {len:h.length,st:h.indexOf("__CUSTOM_STATE_START__")>=0,fn:h.indexOf("function publishableState")>=0,ver:h.indexOf("APP_VERSION")>=0}');
  ok(cl.st&&cl.fn&&cl.ver,'cópia para publicar mantém o código do app inteiro ('+Math.round(cl.len/1024)+' KB)');
  });
  await finish(T,'Fluxos principais');
})().catch(e=>{console.error(e);process.exit(1);});
