# Empacotamento Windows (.exe) — InuGest Offline-First

O InuGest foi construído para funcionar **100% offline** no computador do balcão (Windows `.exe`) e **sincronizar automaticamente com o painel do Gerente Principal** (acessível no telemóvel ou computador) assim que houver ligação à internet.

## Opção 1 (Mais Fácil): Gerar o `.exe` automaticamente pelo GitHub

1. Crie um repositório no seu GitHub e envie os ficheiros deste projeto (`git push`).
2. Abra o repositório no GitHub e clique no separador **Actions**.
3. Clique em **Build Windows Installer (.exe)** → **Run workflow** (ou aguarde após o push).
4. Quando terminar, baixe o ficheiro **`InuGest-Windows-Installer`** (`InuGest-Setup-*.exe`) e instale no computador do escritório.

## Opção 2: Gerar o `.exe` diretamente num computador Windows

Com o Node.js 22+ instalado:

```bash
npm install --legacy-peer-deps
npm install --save-dev --legacy-peer-deps electron electron-builder
```

Em PowerShell (ou Git Bash):

```bash
$env:ELECTRON_BUILD="true"; $env:VITE_DESKTOP_CLERK_ONLY="true"; npm run build
npx electron-builder --win nsis --publish never
```

## Como funciona a sincronização Balcão ↔ Gerente

- **No computador do funcionário (`.exe`)**:
  - Todas as vendas, despesas (táxi, compras) e saídas de stock ficam guardadas localmente no computador mesmo sem internet.
  - Em **Definições → Sincronização**, ligue uma conta Google (a do gerente ou o email autorizado do funcionário).
  - Sempre que o computador tiver internet, os registos pendentes sobem automaticamente para a nuvem.
- **No telemóvel do Gerente Principal**:
  - Aceda à versão web do InuGest no navegador do telemóvel, entre com a sua conta Google em **Admin** e acompanhe lucros, gastos, stock e relatórios em tempo real.

---
**© 2026 Costatec, Lda.** Todos os direitos reservados. O instalador inclui o logotipo oficial, direitos autorais e instruções básicas no assistente de instalação.
