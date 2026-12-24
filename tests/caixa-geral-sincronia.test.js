/* v22.0: o caixa do mês fechado (gcClosed) e o liga/desliga do repasse automático (gcAutoOff) também são gravados no
   servidor por quem entra com a senha da Tesouraria; e o repasse é refeito logo depois de juntar dados de outro aparelho.
     node tests/caixa-geral-sincronia.test.js   (só lê os arquivos, sem navegador) */
const fs=require('fs'),path=require('path');
const gs=fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8'),ix=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let f=0;const ok=(c,m)=>{console.log((c?'  ok  ':'  FALHA  ')+m);if(!c)f++;};
const lin=gs.split('\n').find(l=>/'contribs'/.test(l)&&/'gcPct'/.test(l))||'';
ok(/'gcClosed'/.test(lin)&&/'gcAutoOff'/.test(lin),'Tesouraria grava gcClosed e gcAutoOff no servidor');
ok((ix.match(/gcAutoSync\(\)[^\n]*v22\.0/g)||[]).length===2,'repasse refeito depois de juntar dados (gestor e senha da área)');
const cv=(gs.match(/CODIGO_VERSAO = '([\d.]+)'/)||[])[1],uv=(ix.match(/UPD_GS_VER="([\d.]+)"/)||[])[1];
ok(cv&&cv===uv,'versão do Codigo.gs igual ao aviso de atualização do app ('+cv+')');
process.exit(f?1:0);
