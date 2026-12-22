# ADALEX DIGITAL — Igreja Conectada

Aplicativo web (PWA) da **Igreja Evangélica Assembleia de Deus - Alexandra**.
O site fica no **GitHub** e é publicado pela **Vercel**. Os dados ficam no **Google Drive**,
através de um **Google Apps Script** que funciona como servidor.

## Como as peças se encaixam

| Peça | Onde fica | O que faz |
| ----- | ----- | ----- |
| `index.html`, `sw.js`, `logo.png` | GitHub → Vercel | O aplicativo que as pessoas abrem no celular ou no computador. |
| `manifest.webmanifest`, `icon-*.png` | GitHub → Vercel | Nome e ícones usados quando o app é instalado no celular. |
| `Codigo.gs` | Google Apps Script | O servidor: lê e grava os dados no Google Drive e confere as senhas. |
| `vercel.json` | GitHub → Vercel | Faz o `sw.js` e o `index.html` sempre chegarem atualizados (sem cache velho). |
| `.vercelignore` | GitHub → Vercel | Não publica o `Codigo.gs` nem este README no site. |
| `.nojekyll` | GitHub Pages | Só é usado se um dia publicar também pelo GitHub Pages. |

O `index.html` chama o Apps Script pelo link `/exec` guardado em `DEFAULT_SERVER_URL`
(também pode ser trocado dentro do app, no Painel Gestor).

## Publicar na Vercel

1. Em [vercel.com](https://vercel.com), clique em **Add New → Project** e escolha o repositório `ADALEX_APP`.
2. Em **Framework Preset**, deixe **Other**. Não precisa de comando de build nem de pasta de saída.
3. Clique em **Deploy**.
4. A partir daí, cada alteração enviada para a branch `main` é publicada sozinha em 1 ou 2 minutos.

## Atualizar o servidor (Apps Script)

Sempre que o `Codigo.gs` mudar:

1. Abra o projeto no [Apps Script](https://script.google.com) e cole o conteúdo novo do `Codigo.gs`.
2. Vá em **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar**.
3. O link `/exec` continua o mesmo, então não precisa mexer no `index.html`.

## Testes automáticos

Antes de cada publicação rode, na pasta do repositório:

```
node tests/rodar-todos.js
```

Ele abre uma cópia do app num navegador sem internet (com dados de teste, sem tocar nos dados reais) e confere:
entrada (visitante, membro, senha master, senha errada), todas as páginas e abas do Painel Gestor,
contribuições, atas, contratos, o "Backup & Publicar", a senha única do gestor e o peso do app.
Se aparecer **FALHA**, não publique. O GitHub também roda esses testes sozinho em cada pull request
(aba **Actions**).

## Atualizar o aplicativo

Quando personalizar o app pelo **Painel Gestor**, use a aba **Backup & Publicar** para baixar o
`index.html` atualizado e substitua o arquivo no GitHub. A Vercel publica a nova versão sozinha.

---
Programação e design: Claude AI • Créditos: Cooperador Edson Vidal
