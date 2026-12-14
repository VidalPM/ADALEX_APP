/* Teste automático: SENHA ÚNICA.
   Regras do Edson:
   - 13/12/2026: a senha master do gestor abre tudo (nunca pode voltar a falhar).
   - 14/12/2026: quem participa de uma ou mais equipes vê UMA opção "Equipes", que abre de uma vez todas as
     páginas liberadas para as equipes dele, com uma senha só (pessoal, de qualquer das contas dele ou a master).
     A conta administrativa fica separada ("Administrador", senha master). Gestor = 2 opções (+ membro com PIN).
   Rodar antes de cada merge:   node tests/rodar-todos.js   (ou só este arquivo) */
const {openApp,finish}=require('./_lib');
const PW='Teste#9876',PP='Pessoal#123',PS='Secr#4567';
(async()=>{const T=await openApp();const {p,E,ok,CLOSE}=T;
  await E('state.church.masterAdminPin=passHash('+JSON.stringify(PW)+');HAS_SERVER=function(){return true};window.__sc="";setSyncCred=function(v){window.__sc=v};syncCred=function(){return window.__sc};0');
  const RESET=CLOSE+'session={role:"visitante",identified:false};window.__sc="";ui.welcomePreview=null;0';
  const keys=(uid)=>E('accessOptions(findUser("'+uid+'")).map(function(o){return o.k})');
  async function choose(uid,k,pw){await E('accChooser(findUser("'+uid+'"),accessOptions(findUser("'+uid+'")),function(){},"t","s");0');await p.waitForTimeout(150);
    const i=(await keys(uid)).indexOf(k);if(i<0) return false;await p.click('dialog[open] [data-acc="'+i+'"]');await p.waitForTimeout(100);
    if(await p.$('dialog[open] #acc_pass:visible')){await p.fill('dialog[open] #acc_pass',pw);await p.click('dialog[open] #acc_go');}
    await p.waitForTimeout(500);return true;}
  const st=()=>E('JSON.stringify({acct:session.acct,auth:session.authBy,pin:isPinSession(),page:ui.page,master:isMasterSession(),role:session.role})').then(JSON.parse);
  const allMain=await E('["secretaria","tesouraria","ebd","diretoria"]');
  const deps=await E('(state.departments||[]).filter(function(d){return deptHasPage(d)}).map(function(d){return "dep:"+d.id})');

  /* A. gestor (admin): só 2 opções — Administrador e Minhas equipes */
  const admin=await E('(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id');
  ok(!!admin,'existe usuário administrador ('+admin+')');
  const ka=await keys(admin);
  ok(ka.length===2&&ka[0]==='admin'&&ka[1]==='acct:multi:'+admin,'gestor vê só 2 opções: Administrador e Minhas equipes ('+ka.join(',')+')');
  const pagesA=await E('acctById("multi:'+admin+'")&&accessOptions(findUser("'+admin+'"))[1].acct.pages');
  ok(allMain.concat(deps).every(x=>pagesA.indexOf(x)>=0),'Minhas equipes do gestor abre todas as páginas ('+pagesA.length+')');
  ok(!(await E('accPwOk(accessOptions(findUser("'+admin+'"))[1],findUser("'+admin+'"),"senhaErrada123")')),'senha errada é recusada');
  await E(RESET);await choose(admin,'acct:multi:'+admin,PW);let s=await st();
  ok(s.acct==='multi:'+admin&&!s.pin,'gestor entra em Minhas equipes com a senha master (página '+s.page+', sem PIN)');
  let okAll=true;for(const pg of allMain.concat(deps)){if(!(await E('acctPageOk("'+pg+'")'))){okAll=false;console.log('    página bloqueada: '+pg);}}
  ok(okAll,'todas as páginas de gestão e departamentos abrem nessa entrada');
  await E(CLOSE+'A.accSwitch();0');await p.waitForTimeout(200);
  const sw=await E('(function(){var u=findUser(session.userId),O=accessOptions(u),c=session.acct?"acct:"+session.acct:"";return O.filter(function(o){return o.k!==c}).map(function(o){return o.k})})()');
  const ia=sw.indexOf('admin');if(ia>=0) await p.click('dialog[open] [data-acc="'+ia+'"]');await p.waitForTimeout(500);
  s=await st();ok(s.master&&!(await p.$('dialog[open] #acc_pass:visible')),'troca para Administrador sem pedir a senha de novo');
  await E(RESET);await choose(admin,'admin',PW);ok((await st()).master,'gestor entra como Administrador com a senha master');

  /* B. membro comum: nenhuma opção de gestão */
  const member=await E('(state.users.filter(function(u){return !isAdminUser(u)&&!isInactive(u)&&roleLevel(u.role)<=1})[0]||{}).id');
  ok(!!member&&(await keys(member)).length===0,'membro comum NÃO recebe opções de gestão');

  /* C. pessoa em VÁRIAS equipes: cargo Tesouraria com senha pessoal + equipe da Secretaria (diretoria) + líder de um departamento */
  const dep0=deps[0]?deps[0].slice(4):'';
  await E('var __m=findUser("'+member+'");__m.role="tesouraria";__m.accessPassword=passHash("'+PP+'");'+
    'state.directorate=(state.directorate||[]).concat([{id:"t_sec",name:__m.name,role:"1º Secretário"}]);'+
    'var __a=acctById("secretaria");if(__a){__a.pass=passHash("'+PS+'");__a.active=true;__a.teamOnly=true;}'+
    (dep0?'var __d=state.departments.filter(function(d){return d.id==="'+dep0+'"})[0];__d.team=(__d.team||[]).concat([{name:__m.name}]);':'')+'0');
  const km=await keys(member);
  ok(km.length===2&&km[0]==='admin'&&km[1]==='acct:multi:'+member,'pessoa de várias equipes vê 2 opções: Administrador e Minhas equipes ('+km.join(',')+')');
  const pm=await E('accessOptions(findUser("'+member+'"))[1].acct.pages');
  ok(pm.indexOf('tesouraria')>=0&&pm.indexOf('secretaria')>=0&&(!dep0||pm.indexOf('dep:'+dep0)>=0),'Minhas equipes junta Tesouraria, Secretaria'+(dep0?' e o departamento':'')+' ('+pm.join(',')+')');
  for(const [pw,lbl] of [[PP,'senha pessoal'],[PS,'senha da conta Secretaria']]){
    await E(RESET);await choose(member,'acct:multi:'+member,pw);s=await st();
    const c=await E('JSON.stringify({sec:can("verPaginaSecretaria"),tes:can("verPaginaTesouraria"),okS:acctPageOk("secretaria"),okT:acctPageOk("tesouraria"),okD:'+(dep0?'acctPageOk("dep:'+dep0+'")':'true')+'})').then(JSON.parse);
    ok(s.acct==='multi:'+member&&c.okS&&c.okT&&c.okD&&c.sec&&c.tes,'entra com a '+lbl+' e abre todas as equipes de uma vez');
    if(pw===PP) ok(!s.pin,'com a senha pessoal não pede o PIN de 4 dígitos');
  }
  ok(!(await E('accPwOk(accessOptions(findUser("'+member+'"))[1],findUser("'+member+'"),"senhaErrada123")')),'senha errada continua recusada');
  await E(RESET);await choose(member,'acct:multi:'+member,PW);
  const okM=await E('['+allMain.concat(deps).map(x=>'acctPageOk("'+x+'")').join(',')+'].every(Boolean)');
  ok(okM&&!(await st()).pin,'com a senha master, Minhas equipes abre TODAS as páginas (gestor em outro cadastro)');
  await E(RESET);await choose(member,'admin',PW);ok((await st()).master,'Administrador separado abre com a senha master');
  finish(T,'Senha única');
})().catch(e=>{console.error(e);process.exit(1);});
