/* v22.0 — sincronização dos lançamentos entre aparelhos (Edson, 31/12):
   o servidor recusa gravar por cima do que outro aparelho acabou de enviar (conflito de versão),
   avisa quando nada mudou (conferência leve) e guarda tudo o que sai do arquivo, para poder devolver. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const files={},props={};let falhas=0;
function ok(c,m){console.log((c?'  ok  ':'  FALHA  ')+m);if(!c) falhas++;}
const ctx={console,Date,Math,JSON,String,Number,Array,Object,RegExp,Error,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]},getProperties:()=>Object.assign({},props)})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  Utilities:{sleep(){},DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(a,x)=>[...require('crypto').createHash('sha256').update(String(x),'utf8').digest()].map(b=>b>127?b-256:b)},Logger:{log(){}},Session:{getScriptTimeZone:()=>'America/Sao_Paulo'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8'),ctx);
vm.runInContext("lerTxt_=function(n){return __f[n]||null};gravarTxt_=function(n,t){__f[n]=t};lerJson_=function(){return {church:{}}};autorizado_=function(st,s){return s==='certa'?{name:'Tesouraria'}:null};",Object.assign(ctx,{__f:files}));
const run=c=>vm.runInContext(c,ctx);
const J=o=>JSON.stringify(JSON.stringify(o));
let r=run("salvarPrivado('certa',"+J({contribs:[{id:'a',value:10}]})+",'')");
ok(r.ok&&r.ver,'primeira gravação devolve a versão');
const v1=r.ver;
r=run("lerPrivado('certa','"+v1+"')");ok(r.ok&&r.mesmo&&!r.txt,'conferência leve: nada mudou, não baixa o arquivo');
r=run("lerPrivado('certa','')");ok(r.ok&&r.txt&&r.ver===v1,'leitura completa traz o arquivo e a versão');
r=run("salvarPrivado('certa',"+J({contribs:[{id:'a',value:10},{id:'b',value:20}]})+",'"+v1+"')");ok(r.ok&&r.ver!==v1,'aparelho 1 grava a partir da versão atual');
const v2=r.ver;
r=run("salvarPrivado('certa',"+J({contribs:[{id:'a',value:10},{id:'c',value:30}]})+",'"+v1+"')");ok(!r.ok&&r.conflito,'aparelho 2 com versão velha é recusado (não apaga o lançamento b)');
ok(JSON.parse(files['adalex_privado.json']).contribs.some(x=>x.id==='b'),'lançamento b continua no Drive');
r=run("salvarPrivado('certa',"+J({contribs:[{id:'b',value:20}]})+",'"+v2+"')");ok(r.ok&&r.removidos===1,'exclusão de verdade é aceita e o registro retirado é guardado');
r=run("privRemovidosLer('certa')");ok(r.ok&&r.lista.length===1&&r.lista[0].grupos[0].itens[0].id==='a','gestor vê o lançamento retirado para devolver');
r=run("salvarPrivado('errada','{}','')");ok(!r.ok&&!r.conflito,'senha errada continua recusada');
r=run("salvarPrivado('certa',"+J({x:1})+")");ok(r.ok,'app antigo (sem versão) continua gravando');
/* v23.0: chave do aparelho sincroniza sem senha, mas só para quem o cadastro autoriza */
run("var __ST={church:{},roles:[{id:'membro',level:1},{id:'tesouraria',level:2},{id:'admin_geral',level:4}],users:[{id:'g',name:'Gestor',role:'admin_geral'},{id:'t',name:'Tes',role:'tesouraria'},{id:'m',name:'Membro',role:'membro'},{id:'x',name:'Saiu',role:'admin_geral',active:false}]};"+
  "tokensLer_=function(){return {'dt"+"a".repeat(40)+"':{uid:'g'},'dt"+"b".repeat(40)+"':{uid:'t'},'dt"+"c".repeat(40)+"':{uid:'m'},'dt"+"d".repeat(40)+"':{uid:'x'}}};");
const tk=c=>"'dt"+c.repeat(40)+"'";
ok(!!run("autorizadoEm_(__ST,"+tk('a')+")"),'chave do aparelho do gestor sincroniza tudo sem senha');
ok(!run("autorizadoEm_(__ST,"+tk('b')+")")&&run("areaDe_(__ST,"+tk('b')+").role")==='tesouraria','chave de quem é da Tesouraria só abre a área da Tesouraria');
ok(!run("autorizadoEm_(__ST,"+tk('c')+")")&&!run("areaDe_(__ST,"+tk('c')+")"),'chave de membro comum não dá acesso aos dados');
ok(!run("autorizadoEm_(__ST,"+tk('d')+")"),'cadastro desativado perde o acesso');
ok(!run("autorizadoEm_(__ST,"+tk('e')+")"),'chave desconhecida é recusada');
/* app: a sincronização envia na hora e junta os dois lados */
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
ok(/gasRun\("salvarPrivado",\[pw,txt,b\?privVerGet\(\):""\]/.test(html),'app manda a versão em que se baseou');
ok(/r\.conflito&&n<5/.test(html),'app junta de novo e reenvia quando há conflito');
ok(/function privPull\(pw,quiet\)\{\n  privSyncPull\(/.test(html),'“Trazer do Drive” junta (não substitui) os lançamentos deste aparelho');
ok(/function syncKey\(\)\{return syncCred\(\)\|\|\(syncTokOk\(\)\?dataTok\(\):""\);\}/.test(html),'app usa a chave do aparelho quando não há senha guardada');
ok(/data-ln-sg=/.test(html)&&/LN\.sg==="falta"/.test(html),'lançamentos têm a marca lançado no Sigloc e o filtro do que falta');
ok(/k:"teslanc"/.test(html)&&/A\.tesLanc=function/.test(html),'ferramenta Todos os lançamentos existe');
console.log(falhas?'\nSincronização: '+falhas+' falha(s).':'\nSincronização: tudo OK.');process.exit(falhas?1:0);
