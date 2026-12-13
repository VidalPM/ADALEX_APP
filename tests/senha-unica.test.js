/* Teste automático: senha única (master) do gestor em TODAS as contas de gestão.
   Rodar ANTES de cada merge que mexa no index.html:   node tests/senha-unica.test.js
   Precisa de Playwright (require('playwright')). Sai com código 1 se algo falhar. */
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium}=require('playwright');
const SRC=path.join(__dirname,'..','index.html');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'adx-su-'));
let html=fs.readFileSync(SRC,'utf8');
if(!html.includes('var A=window.appActions;')){console.error('FALHA: marcador "var A=window.appActions;" não encontrado');process.exit(1);}
html=html.replace('var A=window.appActions;','var A=window.appActions;window.__E=function(c){return eval(c)};');
fs.writeFileSync(path.join(dir,'index.html'),html);
const PW='Teste#9876';let fails=0;const ok=(c,m)=>{if(c) console.log('  ok  '+m);else{fails++;console.log('  FALHA  '+m);}};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:420,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:/,r=>r.abort());
  await p.goto('file://'+path.join(dir,'index.html'));await p.waitForTimeout(2500);
  const E=(c)=>p.evaluate(c=>window.__E(c),c);
  const CLOSE='document.querySelectorAll("dialog").forEach(function(d){d._allowClose=true;try{d.close()}catch(e){}if(d.parentNode) d.parentNode.removeChild(d)});';
  /* v13.0: o index.html não traz mais a lista de membros (vem do servidor depois do login). O teste usa cadastros fictícios. */
  await E('if(!state.users.length){state.users=['+
    '{id:"u1",name:"Gestor Teste",role:"admin_geral",cpf:cpfHash("11144477735"),memberCode:"1",accessPassword:"",functions:[]},'+
    '{id:"u_t2",name:"Membro Teste Um",role:"membro",cpf:cpfHash("52998224725"),memberCode:"1002",accessPassword:"",functions:[]},'+
    '{id:"u_t3",name:"Membro Teste Dois",role:"membro",cpf:"",memberCode:"1003",accessPassword:"",functions:[]},'+
    '{id:"u_t4",name:"Diretor Teste",role:"diretoria",cpf:"",memberCode:"1004",accessPassword:"",functions:[]}];delete state._publico;}0');
  await E('state.church.masterAdminPin=passHash('+JSON.stringify(PW)+');HAS_SERVER=function(){return true};window.__sc="";setSyncCred=function(v){window.__sc=v};syncCred=function(){return window.__sc};0');
  const admin=await E('(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id');
  ok(!!admin,'existe usuário administrador ('+admin+')');
  const opts=await E('accessOptions(findUser("'+admin+'")).map(function(o){return o.k})');
  const accts=opts.filter(k=>k.indexOf('acct:')===0);
  ok(opts[0]==='admin','opção Administrador presente');
  ok(accts.length>=1,'contas de gestão oferecidas ao gestor: '+accts.length);
  const deps=await E('(state.departments||[]).filter(function(d){return deptHasPage(d)}).map(function(d){return "dep:"+d.id})');
  for(const d of deps){const has=await E('accessOptions(findUser("'+admin+'")).some(function(o){return o.acct&&(o.acct.pages||[]).indexOf("'+d+'")>=0})');ok(has,'departamento '+d+' tem opção de entrada');}
  const member=await E('(state.users.filter(function(u){return !isAdminUser(u)&&!isInactive(u)&&roleLevel(u.role)<=1})[0]||{}).id');
  if(member) ok((await E('accessOptions(findUser("'+member+'")).filter(function(o){return o.adm}).length'))===0,'membro comum NÃO recebe as contas do gestor');
  ok(!(await E('accPwOk(accessOptions(findUser("'+admin+'")).filter(function(o){return o.acct})[0],findUser("'+admin+'"),"senhaErrada123")')),'senha errada é recusada');
  for(const k of accts){
    /* entrada nova (sem sessão): escolhe a conta no seletor e digita a senha master */
    await E(CLOSE+'session={role:"visitante",identified:false};window.__sc="";ui.welcomePreview=null;0');
    await E('accChooser(findUser("'+admin+'"),accessOptions(findUser("'+admin+'")),function(){},"t","s");0');await p.waitForTimeout(150);
    const i=opts.indexOf(k);await p.click('dialog[open] [data-acc="'+i+'"]');
    await p.fill('dialog[open] #acc_pass',PW);await p.click('dialog[open] #acc_go');await p.waitForTimeout(400);
    const st=JSON.parse(await E('JSON.stringify({acct:session.acct,auth:session.authBy,pin:isPinSession(),page:ui.page,okp:acctPageOk(ui.page)})'));
    ok(st.acct===k.slice(5)&&st.auth==='acct'&&!st.pin&&st.okp,'entra em '+k+' com a senha master (página '+st.page+', sem PIN de 4 dígitos)');
    /* troca para a próxima conta sem digitar a senha de novo */
    const lbl=opts[(i+1<opts.length)?i+1:0];
    await E(CLOSE+'A.accSwitch();0');await p.waitForTimeout(200);
    const L=await E('(function(){var d=document.querySelectorAll("dialog[open]");d=d[d.length-1];return d?[].map.call(d.querySelectorAll("[data-acc]"),function(b){return b.getAttribute("data-acc")}):[]})()');
    const cur=await E('(function(){var u=findUser(session.userId),O=accessOptions(u),c=session.acct?"acct:"+session.acct:"";return O.filter(function(o){return o.k!==c}).map(function(o){return o.k})})()');
    const idx=cur.indexOf(lbl);let clicked=false;
    if(idx>=0&&L.indexOf(String(idx))>=0){await p.click('dialog[open] [data-acc="'+idx+'"]');clicked=true;}
    await p.waitForTimeout(400);
    const st2=JSON.parse(await E('JSON.stringify({acct:session.acct,master:isMasterSession(),asked:!!document.querySelector("dialog[open] #acc_box[style*=grid]")})'));
    ok(clicked&&!st2.asked&&(lbl==='admin'?st2.master:st2.acct===lbl.slice(5)),'troca '+k+' → '+lbl+' sem pedir a senha de novo');
  }
  /* v10.110: cadastro do gestor que NÃO é admin (ex.: CPF em outro cadastro) — a senha master abre a conta Diretoria */
  if(member){
    await E(CLOSE+'session={role:"visitante",identified:false};window.__sc="";ui.welcomePreview=null;0');
    const dirOk=await E('accPwOk({k:"acct:diretoria",acct:acctById("diretoria")},findUser("'+member+'"),'+JSON.stringify(PW)+')');
    ok(dirOk,'senha master aceita na conta Diretoria mesmo num cadastro sem cargo de admin');
    await E('accEnter({k:"acct:diretoria",acct:acctById("diretoria")},findUser("'+member+'"),'+JSON.stringify(PW)+');0');await p.waitForTimeout(400);
    const st=JSON.parse(await E('JSON.stringify({acct:session.acct,pin:isPinSession(),page:ui.page,n:accessOptions(findUser("'+member+'")).filter(function(o){return o.adm}).length})'));
    ok(st.acct==='diretoria'&&!st.pin&&st.page==='diretoria','entra na Diretoria com a senha master (página '+st.page+', sem PIN)');
    ok(st.n===accts.length,'depois disso, todas as contas de gestão aparecem para trocar ('+st.n+')');
    ok(!(await E('accPwOk({k:"acct:diretoria",acct:acctById("diretoria")},findUser("'+member+'"),"senhaErrada123")')),'senha errada continua recusada');
  }
  /* v10.111: caso real do Edson — cadastro com cargo Tesouraria + senha pessoal (não admin): "Administrador" aparece e abre com a senha master */
  if(member){
    await E(CLOSE+'session={role:"visitante",identified:false};window.__sc="";ui.welcomePreview=null;var __m=findUser("'+member+'");__m.role="tesouraria";__m.accessPassword=passHash("Pessoal#123");0');
    const ks=await E('accessOptions(findUser("'+member+'")).map(function(o){return o.k})');
    ok(ks[0]==='admin','cadastro Tesouraria vê "Administrador" na troca de acesso ('+ks.join(',')+')');
    await E('accChooser(findUser("'+member+'"),accessOptions(findUser("'+member+'")),function(){},"t","s");0');await p.waitForTimeout(150);
    await p.click('dialog[open] [data-acc="0"]');await p.fill('dialog[open] #acc_pass',PW);await p.click('dialog[open] #acc_go');await p.waitForTimeout(500);
    ok(await E('isMasterSession()'),'entra como Administrador com a senha master');
    const pOk=await E('accPwOk(accessOptions(findUser("'+member+'")).filter(function(o){return o.k==="staff"})[0]||{k:"x"},findUser("'+member+'"),"Pessoal#123")');
    ok(pOk,'a senha pessoal continua abrindo o acesso do cargo');
  }
  ok(errs.length===0,'sem erros de JavaScript'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close();
  console.log(fails?('\n'+fails+' FALHA(S) — NÃO fazer merge.'):'\nSenha única OK em todas as contas.');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
