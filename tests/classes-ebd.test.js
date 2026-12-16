/* v20.1: classes da EBD salvas na hora; quadro não fecha nem perde o que foi digitado */
const {openApp,finish,CLOSE}=require('./_lib');
(async()=>{const T=await openApp();const {p,E,ok}=T;
await E(CLOSE+'var a=(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id;session={role:"admin_geral",realRole:"admin_geral",userId:a,identified:true,authBy:"master"};ui.page="admin-panel";ui.adminTab="ebd_mat";render();0');
let has=await E('!!document.querySelector("[data-ebd-classes]")');
if(!has){const tabs=await E('ADMIN_TABS.map(function(t){return t[0]}).join(",")');console.log(tabs);}
ok(has,'quadro de classes aparece');
await p.click('[data-ebd-classes] summary');
ok(await E('ui.ebdClassesOpen===true'),'abrir o quadro fica lembrado');
const id=await E('document.querySelector("[data-cl]").getAttribute("data-cl")');
ok(await E('!!document.querySelector("[data-cl] [data-act=ebdClassSaveOne]")'),'botão 💾 em cada classe');
await p.fill('[data-cl="'+id+'"] [data-clf=name]','Classe Digitada X');
await p.fill('[data-cl="'+id+'"] [data-clt]','Prof Fulano');
await p.waitForTimeout(900);
await E('render();0'); // simula algo que redesenha a tela (clicar fora)
ok(await E('document.querySelector("[data-ebd-classes]").open'),'quadro continua aberto depois de redesenhar');
ok(await E('priv().ebdClasses.filter(function(c){return c.id=='+JSON.stringify(id)+'})[0].name==="Classe Digitada X"'),'nome salvo na hora');
ok(await E('document.querySelector(\'[data-cl="'+id+'"] [data-clf=name]\').value==="Classe Digitada X"'),'texto continua na tela');
ok(await E('JSON.stringify(JSON.parse(localStorage.getItem(KEY))).indexOf("Prof Fulano")>=0'),'professor gravado no aparelho');
await p.click('[data-cl="'+id+'"] [data-act=ebdClassSaveOne]');
ok(await E('priv().ebdClasses.filter(function(c){return c.id=='+JSON.stringify(id)+'})[0].teacher==="Prof Fulano"'),'💾 salva a classe');
await finish(T,'classes');})();
