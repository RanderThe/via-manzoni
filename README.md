# Via Manzoni

Sistema web para gestão do Condomínio Via Manzoni. A aplicação usa React, Vite, Firebase Authentication e Cloud Firestore.

## Requisitos

- Node.js 22.12 ou superior
- npm
- Acesso ao projeto Firebase `viamanzoni-5040f`

## Preparar o ambiente

No PowerShell, na pasta do projeto:

```powershell
npm ci
Copy-Item .env.example .env.local
notepad .env.local
```

Preencha no `.env.local` os valores da configuração da Web App Firebase. Para buscar essa configuração pelo CLI, siga os comandos abaixo. Depois rode:

```powershell
npm run dev
```

O endereço local é `http://localhost:3000`.

## Conectar o Firebase pelo terminal

Instale e autentique o Firebase CLI:

```powershell
npm install -g firebase-tools
firebase login
firebase projects:list
firebase use --add
```

Na seleção do projeto, escolha `viamanzoni-5040f`. O `.firebaserc` deste repositório já aponta o alias `default` para esse projeto.

Liste os apps Web existentes:

```powershell
firebase apps:list WEB --project viamanzoni-5040f
```

Se ainda não houver um app Web, crie um:

```powershell
firebase apps:create WEB "Via Manzoni" --project viamanzoni-5040f
```

Copie o ID do app Web exibido e consulte sua configuração:

```powershell
$appId = "COLE_AQUI_O_ID_DO_APP_WEB"
firebase apps:sdkconfig WEB $appId --project viamanzoni-5040f
```

Coloque os campos retornados no `.env.local` com estes nomes:

```dotenv
VITE_FIREBASE_API_KEY=apiKey
VITE_FIREBASE_AUTH_DOMAIN=authDomain
VITE_FIREBASE_PROJECT_ID=viamanzoni-5040f
VITE_FIREBASE_STORAGE_BUCKET=storageBucket
VITE_FIREBASE_MESSAGING_SENDER_ID=messagingSenderId
VITE_FIREBASE_APP_ID=appId
```

Substitua cada valor de exemplo pelo valor correspondente retornado pelo CLI. O arquivo `.env.local` é ignorado pelo Git.

## Firestore e primeiro administrador

As regras em `firestore.rules` permitem que usuários autenticados leiam os meses e as finanças; apenas perfis com `autorization` igual a `1` podem alterar esses dados. Novos cadastros recebem `autorization: "0"`.

Antes de publicar as regras, confirme no Firestore que existe pelo menos um documento `users/{uid}` de administrador com `autorization` igual a `1` ou `"1"`. O primeiro administrador precisa ser definido pelo Firebase Console; o formulário público de cadastro não concede esse acesso.

## Build e publicação

Para gerar e revisar a versão de produção:

```powershell
npm run build
npm run preview
```

Para publicar Hosting e regras no projeto selecionado:

```powershell
firebase deploy --only hosting,firestore:rules --project viamanzoni-5040f
```

Os workflows do GitHub também precisam dos secrets `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` e `VITE_FIREBASE_APP_ID`. O deploy do Firebase Hosting precisa ainda de `FIREBASE_SERVICE_ACCOUNT_VIAMANZONI_5040F`. O deploy do Azure precisa do token já usado pelo workflow.
