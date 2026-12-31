/* Gera o robo-sigloc.js (o que o favorito do Sigloc baixa) a partir da função ADALEX_SIGLOC_ROBO do index.html.
   Rode sempre que mudar o robô ou a versão: node tests/gerar-robo.js — o teste robo-sigloc confere se está igual. */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');
function gerar(){const h=fs.readFileSync(path.join(R,'index.html'),'utf8'),i=h.indexOf('function ADALEX_SIGLOC_ROBO(){'),j=h.indexOf('\n}\n',i),v=h.match(/var APP_VERSION="([^"]+)"/)[1];
  return '/* GERADO por tests/gerar-robo.js — não edite aqui, edite ADALEX_SIGLOC_ROBO no index.html */\nif(window.__adxRoboPode&&window.__adxRoboPode()){window.__ADXV="v'+v+'";('+h.slice(i,j+2)+')();}\n';}
module.exports=gerar;
if(require.main===module){fs.writeFileSync(path.join(R,'robo-sigloc.js'),gerar());console.log('robo-sigloc.js gerado');}
