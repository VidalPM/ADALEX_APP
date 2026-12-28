/* Lista e modelo para o Editor de Envelopes AD Paranaguá: PDF com foto, nome e código; modelo sem chave PIX */
const fs=require('fs'),{openApp,finish}=require('./_lib');
(async()=>{
  const T=await openApp(),{p,E,ok}=T;
  await E('canCollect=function(){return true;};var c=document.createElement("canvas");c.width=30;c.height=40;c.getContext("2d").fillRect(0,0,30,40);findUser("u_t2").photo=c.toDataURL("image/jpeg");priv().tithers=[{id:"tz1",name:"Ana Teste da Silva",userId:"u_t2",envelope:"007",status:"Ativo"}];priv().envTpls=[{id:"et1",name:"Dízimo",w:114,h:229,bg:"",perTither:{tz1:{}},fields:[{id:"f1",kind:"pix",x:1,y:1,size:28,key:"chave-secreta",pname:"X"},{id:"f2",kind:"t",text:"{nome}",x:9,y:9}]}];0');
  ok(await E('pageToolKeys("tesouraria").indexOf("envlista")>=0'),'botão aparece na Tesouraria');
  const antes=await E('JSON.stringify(priv().envTpls)');
  await E('A.envLista();0');
  const baixa=async s=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click(s)]);return fs.readFileSync(await d.path(),'latin1');};
  const pdf=await baixa('[data-el=pdf]'),m=pdf.match(/%LISTA-MEMBROS-1 (.*?) %FIM-LISTA/),L=m&&JSON.parse(m[1]).membros;
  ok(L&&L.length===4,'PDF traz todos os membros');
  const a=L.filter(x=>x.n==='Ana Teste da Silva')[0];
  ok(a&&a.c==='1002'&&!('e' in a)&&!('q' in a)&&a.f&&pdf.charCodeAt(a.f[0])===0xff&&pdf.charCodeAt(a.f[0]+1)===0xd8,'código de membro e foto certos, sem número de envelope');
  ok(!/cpf|accessPassword/i.test(m[1]),'sem CPF nem senha no PDF');
  const mod=await baixa('[data-el=mod]');ok(!/chave-secreta|perTither/.test(mod)&&JSON.parse(mod).modelos[0].fields.length===2,'modelo sai sem chave PIX e sem dados de membros');
  ok(await E('JSON.stringify(priv().envTpls)')===antes,'os modelos salvos no app não mudam');
  const ler=c=>E('(function(){var r,o=openQrScanner;openQrScanner=function(f){r=f('+JSON.stringify(c)+');return null;};try{A.tiScan();}finally{openQrScanner=o;}return r;})()');
  ok((await ler('1002')).name==='Ana Teste da Silva','leitor aceita o QR só com o código de membro');
  ok((await ler('?dz=tz1&de=007')).ok&&(await ler('ADXDIZ|tz1|007|Ana')).ok,'envelopes já impressos continuam funcionando');
  ok(!(await ler('1003')).ok&&!(await ler('9999')).ok,'código fora do rol de dizimistas é recusado');
  await finish(T,'Lista para o editor de envelopes');
})().catch(e=>{console.error(e);process.exit(1);});
