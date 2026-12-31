/* v27.0 — apagar um lançamento apaga também o comprovante e o recibo no Drive (lixeira); a nota fiscal vai para Cancelados. */
const fs=require('fs'),path=require('path'),vm=require('vm');const {openApp,finish}=require('./_lib.js');
const files={},props={},drive={};let seq=0;
const pasta=n=>({n,createFile(b){const id='f'+(++seq);const f={id,nome:b.nome,onde:n,lixo:false,getId:()=>id,getUrl:()=>'u/'+id,getName(){return this.nome},setName(x){this.nome=x},isTrashed(){return this.lixo},setTrashed(v){this.lixo=v},moveTo(p){this.onde=p.n}};drive[id]=f;return f;},getUrl:()=>'p/'+n});
const ctx={console,Date,Math,JSON,String,Number,Array,Object,RegExp,Error,__f:files,__pasta:pasta,
  DriveApp:{getFileById:id=>{if(!drive[id]) throw new Error('sumiu');return drive[id];}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]}})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  Utilities:{sleep(){},base64Decode:x=>x,newBlob:(b,m,n)=>({nome:n,getAs(){return {setName:x=>({nome:x})}}}),formatDate:d=>d.toISOString()},Logger:{log(){}},Session:{getScriptTimeZone:()=>'America/Sao_Paulo'}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8'),ctx);
vm.runInContext("lerTxt_=function(n){return __f[n]||null};gravarTxt_=function(n,t){__f[n]=t};lerJson_=function(n){return __f[n]?JSON.parse(__f[n]):{church:{}}};autorizado_=function(s,p){return p==='certa'?{name:'T'}:null};pasta_=function(){return __pasta('')};pastaUnica_=function(p,n){return __pasta((p.n?p.n+'/':'')+n)};lancBackup_=function(){};",ctx);
const api=(fn,...a)=>vm.runInContext('apiFns_()',ctx)[fn](...a);
const salva=(c,x)=>api('salvarPrivado','certa',JSON.stringify({contribs:c,expenses:x}),'');
const arq=(chave,h,pastaN)=>api('livroCaixaArquivar','certa',{ym:'2026-12',pasta:pastaN,chave,nome:chave,h:h||'1',b64:'QUJD',mime:'application/pdf'});
(async()=>{const T=await openApp();const {E,ok}=T;
  const a={id:'a'},b={id:'b'},x={id:'x'};salva([a,b],[x]);
  const A1=arq('in:a').id,A2=arq('in:a','2').id,RA=arq('rec:a','1','Recibos').id,B=arq('in:b').id,X=arq('out:x','1','Saídas (débitos)').id,NX=arq('nota:x','1','Notas fiscais').id;
  ok(A1&&A2&&RA&&B&&X&&NX&&A1!==A2,'comprovantes, recibo e nota guardados');
  ok(salva([b],[x]).ok&&drive[A2].lixo&&drive[RA].lixo,'apagou a entrada: comprovante e recibo vão para a lixeira');
  ok(drive[A1].lixo,'a versão antiga do comprovante (editado) também');
  ok(!drive[B].lixo&&!drive[X].lixo&&!drive[NX].lixo,'os outros lançamentos ficam intactos');
  const n=seq;ok(arq('in:a','3').apagado&&seq===n,'outro aparelho com o comprovante na fila não recria o arquivo');
  ok(!('in:a' in api('livroCaixaStatus','certa','2026-12').itens),'não aparece mais no livro caixa');
  salva([a,b],[x]);ok(!drive[A2].lixo&&!drive[RA].lixo&&drive[A1].lixo,'lançamento recuperado: o comprovante e o recibo voltam');
  salva([a,b],[]);ok(drive[X].lixo&&!drive[NX].lixo&&/Cancelados/.test(drive[NX].onde),'apagou a saída: comprovante na lixeira, nota fiscal em Cancelados');
  api('salvarPrivado','certa',JSON.stringify({ebdCalls:[]}),'');ok(!drive[B].lixo&&!drive[A2].lixo,'envio sem a lista de lançamentos não apaga nada');
  const M=[];for(let i=0;i<40;i++) M.push({id:'m'+i});salva(M,[]);const m0=arq('in:m0').id;salva([],[]);ok(!drive[m0].lixo,'muitos de uma vez (importação desfeita, defeito): não apaga arquivos');
  salva([b],[]);files['adalex_livro_caixa.json']='{quebrado';ok(salva([],[]).ok,'erro no índice não impede salvar');
  /* aparelho */
  const r=JSON.parse(await E(`(async function(){var ch=[],oc=openConfirm,m="";var on=lcOn,cr=lcCred,ca=lcCall;lcOn=function(){return true};lcCred=function(){return "x"};lcCall=function(f,a){ch.push(a[1].chave);return Promise.resolve({ok:true})};
    priv().contribs=[{id:"viva",date:"2026-12-01",value:1,type:"Dízimos",name:"A"},{id:"morta",date:"2026-12-01",value:2,type:"Dízimos",name:"B"}];
    openConfirm=function(t){m=t};var el=document.createElement("i");el.setAttribute("data-id","morta");A.contribDel(el);openConfirm=oc;
    LC.busy=true;var bf=function(){return Promise.resolve({blob:new Blob(["x"]),mime:"application/pdf"})};lcPush("in",priv().contribs[1],bf,"h",true);lcPush("in",priv().contribs[0],bf,"h",true);
    priv().contribs=[priv().contribs[0]];LC.busy=false;lcPump();await new Promise(function(r){setTimeout(r,900)});lcOn=on;lcCred=cr;lcCall=ca;return JSON.stringify({ch:ch,m:m});})()`));
  ok(r.ch.includes('in:viva')&&!r.ch.includes('in:morta'),'aparelho não envia comprovante de lançamento apagado '+JSON.stringify(r.ch));
  ok(/comprovante e o recibo/.test(r.m),'a confirmação avisa que o comprovante e o recibo serão apagados');
  await finish(T,'apagar-comprovantes');})();
