/* Roda TODOS os testes automáticos, um depois do outro. Use antes de cada merge:
     node tests/rodar-todos.js
   Sai com código 1 (e escreve "NÃO fazer merge") se qualquer teste falhar. */
const {spawnSync}=require('child_process');const fs=require('fs'),path=require('path');
const files=fs.readdirSync(__dirname).filter(f=>/\.test\.js$/.test(f)).sort();
let bad=[];
for(const f of files){
  console.log('\n===== '+f+' =====');
  const r=spawnSync(process.execPath,[path.join(__dirname,f)],{stdio:'inherit',timeout:10*60*1000});
  if(r.status!==0) bad.push(f);
}
console.log('\n'+(bad.length?('FALHOU: '+bad.join(', ')+' — NÃO fazer merge.'):('Todos os '+files.length+' testes passaram.')));
process.exit(bad.length?1:0);
