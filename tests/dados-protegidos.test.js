/* Teste automático (v13.0): a lista de membros NÃO vai no index.html nem no link público,
   chega do servidor depois do login, e nada é apagado de aparelhos que já tinham a lista.
   Rodar:  node tests/dados-protegidos.test.js   (Playwright). Sai com código 1 se algo falhar. */
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium}=require('playwright');
const SRC=path.join(__dirname,'..','index.html');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'adx-dp-'));
let html=fs.readFileSync(SRC,'utf8');
html=html.replace('var A=window.appActions;','var A=window.appActions;window.__E=function(c){return eval(c)};');
fs.writeFileSync(path.join(dir,'index.html'),html);
let fails=0;const ok=(c,m)=>{if(c) console.log('  ok  '+m);else{fails++;console.log('  FALHA  '+m);}};
/* 1) o arquivo publicado não traz membros nem códigos de senha */
const emb=JSON.parse(html.match(/var EMBEDDED_STATE=([\s\S]*?);\/\*__CUSTOM_STATE_END__\*\//)[1]);
ok(emb._publico===true&&Array.isArray(emb.users)&&emb.users.length===0,'index.html sem a lista de membros');
ok(!/h1:[0-9a-f]{64}/.test(JSON.stringify(emb)),'index.html sem códigos de senha/CPF');
ok(!/"photo":"data:image/.test(JSON.stringify(emb.users)),'index.html sem fotos de membros');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  /* servidor falso (Apps Script) */
  let FULL=null,PUB=null,calls=[],copias={};
  await p.route(/^https?:/,async r=>{const u=r.request().url();
    if(!/script\.google\.com/.test(u)) return r.abort();
    if(r.request().method()==='GET'){
      if(/api=meta/.test(u)) return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,out:{publishedAt:String(FULL?FULL.publishedAt:0),appVersion:'12.0'}})});
      if(/api=dados/.test(u)) return r.fulfill({contentType:'application/json',body:JSON.stringify(PUB)});
      return r.fulfill({contentType:'application/json',body:'{"ok":false}'});}
    const q=JSON.parse(r.request().postData()||'{}');calls.push(q.fn);let out={ok:false};
    if(q.fn==='dadosCompletos'){const c=q.args[0]||{};
      const okc=(c.tok==='TOK1')||(c.cpfh&&FULL.users.some(x=>x.cpf===c.cpfh))||(c.senha==='Mestre#1');
      out=okc?{ok:true,txt:JSON.stringify(FULL),tok:'TOK1'}:{ok:false,senha:true,msg:'❌ Acesso não reconhecido.'};}
    else if(q.fn==='dadosToken') out={ok:true,tok:'TOK1'};
    else if(q.fn==='pinStatus') out={ok:true,has:false};
    else if(q.fn==='privCopiaAparelho'){copias[q.args[1]]=JSON.parse(q.args[2]);out={ok:true,em:Date.now()};}
    return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,out:out})});});
  await p.goto('file://'+path.join(dir,'index.html'));await p.waitForTimeout(2500);
  const E=(c)=>p.evaluate(c=>window.__E(c),c);
  /* monta os dados "completos" do servidor a partir dos públicos + cadastros fictícios */
  const full=await E('(function(){var o=JSON.parse(JSON.stringify(EMBEDDED_STATE));delete o._publico;o.publishedAt=Number(o.publishedAt)+5000;o.church.masterAdminPin=passHash("Mestre#1");'+
    'o.users=[{id:"u1",name:"Gestor Teste",role:"admin_geral",cpf:"",memberCode:"1",accessPassword:""},{id:"u_t2",name:"Membro Teste",role:"membro",cpf:cpfHash("52998224725"),memberCode:"1002",accessPassword:""}];return o;})()');
  FULL=full;PUB=JSON.parse(JSON.stringify(full));PUB.users=[];PUB.church.masterAdminPin='';PUB._publico=true;
  ok(await E('state.users.length===0&&dadosPrecisa()'),'aparelho novo começa sem a lista de membros');
  /* 2) primeiro acesso com CPF: busca a lista no servidor e segue o login */
  await E('openLogin&&openLogin();0');await p.waitForTimeout(400);
  const hasLk=await E('!!document.getElementById("lk_login")');
  if(hasLk){await p.fill('#lk_login','529.982.247-25');await E('lockSubmit();0');}
  else await E('loginByCpf("52998224725");0');
  await p.waitForTimeout(1500);
  ok(await E('state.users.length===2'),'depois do CPF, a lista chegou do servidor');
  ok(await E('dataTok()==="TOK1"'),'o aparelho guardou a chave para as próximas atualizações');
  ok(await E('!!(ui.welcomePreview&&ui.welcomePreview.user&&ui.welcomePreview.user.id==="u_t2")||(session&&session.userId==="u_t2")'),'o login com CPF continuou e identificou o membro');
  /* 3) atualização pública NÃO apaga a lista deste aparelho */
  await E('applyRemotePub(JSON.parse('+JSON.stringify(JSON.stringify(PUB))+'),false);0');
  ok(await E('state.users.length===2&&!state._publico'),'atualização pública mantém a lista e as senhas do aparelho');
  ok(await E('!!state.church.masterAdminPin'),'senha master continua conferível neste aparelho');
  /* 4) recarregar com o index público mais novo que o aparelho não apaga a lista */
  await E('var __o=JSON.parse(localStorage.getItem(KEY));__o.publishedAt=1;localStorage.setItem(KEY,JSON.stringify(__o));0');
  ok(await E('load().users.length===2'),'abrir o app com versão pública mais nova mantém a lista');
  /* 5) atualização com chave vem completa */
  calls=[];const t=await E('serverGet("dados")');
  ok(calls.indexOf('dadosCompletos')>=0&&JSON.parse(t).users.length===2,'atualizações usam a chave e vêm completas');
  /* 6) cópia dos lançamentos do aparelho */
  await E('state.priv=state.priv||{};state.priv.contribs=(state.priv.contribs||[]).concat([{id:"c_teste",date:"2026-12-13",value:50,name:"Teste"}]);localStorage.removeItem(DEVCP.k);devCopyNow();0');await p.waitForTimeout(700);
  const ids=Object.keys(copias);
  ok(ids.length===1&&copias[ids[0]].contribs.some(x=>x.id==='c_teste'),'lançamentos do aparelho enviados para a cópia no Drive');
  /* 7) juntar cópia: só acrescenta */
  const miss=await E('JSON.stringify(dcMissing({contribs:[{id:"a"}]},{contribs:[{id:"a",v:1},{id:"b"}],updatedAt:5}))');
  ok(miss==='[{"k":"contribs","items":[{"id":"b"}]}]','conferência das cópias acha só o que falta');
  /* 8) exportar index.html não leva a lista */
  ok(await E('var __p=publicState(publishableState());__p.users.length===0&&__p._publico&&!/h1:[0-9a-f]{64}/.test(JSON.stringify(__p.church.accounts||[]))&&!__p.church.masterAdminPin'),'index.html baixado pelo app também sai sem membros e sem senhas');
  ok(errs.length===0,'sem erros de JavaScript'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close();
  console.log(fails?('\n'+fails+' FALHA(S) — NÃO fazer merge.'):'\nDados protegidos OK.');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
