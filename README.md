# Oyá: metas de ano novo

Este app roda de graça no GitHub Pages, com login e dados no Firebase, um serviço do Google. São quatro arquivos:

- `index.html`: a página
- `app.js`: o funcionamento
- `config.js`: as chaves do seu Firebase
- `firestore.rules`: as regras de quem pode ler e editar cada coisa

Leva uns 30 minutos na primeira vez. Use o computador.

## 1. Criar o projeto no Firebase

1. Entre em console.firebase.google.com com a sua conta Google.
2. Toque em **Criar projeto**, dê o nome `metas-2027` e desligue o Google Analytics, que não é necessário.
3. No menu da esquerda, abra **Criação > Authentication** e toque em **Vamos começar**.
4. Na aba **Método de login**, ative **Google** (escolha seu e-mail como e-mail de suporte) e ative **E-mail/senha**.
5. No menu, abra **Criação > Firestore Database**, toque em **Criar banco de dados**, escolha a região `southamerica-east1 (São Paulo)` e o **modo de produção**.

## 2. Colar as regras de segurança

1. Abra o arquivo `firestore.rules` (ele não precisa ir pro GitHub) e troque `SEU-EMAIL@gmail.com` pelo seu e-mail, tudo em minúsculas.
2. No Firestore, abra a aba **Regras**, apague o que estiver lá, cole todo o conteúdo do arquivo e toque em **Publicar**.

## 3. Pegar as chaves do app

1. No Firebase, toque na engrenagem, depois em **Configurações do projeto**.
2. Em **Seus apps**, toque no ícone `</>` (Web), dê o nome `metas` e toque em **Registrar app**. Não precisa ativar o Hosting.
3. Copie os valores de `firebaseConfig` (apiKey, authDomain, projectId e os outros) e cole no arquivo `config.js`, no lugar de cada `COLE_AQUI`.

Essas chaves podem ficar públicas: o que protege os dados são as regras do passo 2.

## 4. Colocar no GitHub Pages

1. No GitHub, crie um repositório novo, **público**, chamado `metas-2027`.
2. Toque em **Add file > Upload files** e envie `index.html`, `app.js` e `config.js`. Não envie o `firestore.rules`, porque ele tem o seu e-mail.
3. Abra **Settings > Pages**. Em **Branch**, escolha `main` e a pasta `/ (root)`, e toque em **Save**.
4. Em um ou dois minutos, o endereço aparece no topo da página, algo como `https://SEU-USUARIO.github.io/oya/`.

## 5. Liberar o endereço no Firebase

1. Volte em **Authentication > Configurações > Domínios autorizados**.
2. Toque em **Adicionar domínio** e coloque `SEU-USUARIO.github.io`, sem o https e sem o resto do caminho.

## 6. Primeiro acesso

1. Abra o endereço do app e entre com o seu e-mail de administradora.
2. Vai aparecer a aba **Administração**. Nela você:
   - convida as pessoas pelo e-mail delas;
   - manda as metas da Duda pro e-mail dela (já estão prontas lá);
   - anota metas de outras pessoas;
   - adiciona as metas dos anos anteriores, que ficam só com você até você marcar "Mostrar pro grupo".
3. Mande o endereço no WhatsApp. Cada pessoa entra com Google ou cria uma conta com e-mail e senha, usando **o mesmo e-mail que você convidou**.

## Como funciona a segurança

- Só entra quem está na lista de convidados.
- Contas com e-mail e senha precisam confirmar o e-mail antes de entrar.
- Cada meta guarda a data de inclusão. A dona pode ajustar a meta quando quiser, e o app guarda a versão original e cada ajuste, com as datas. Quem vê a meta também vê o histórico.
- Pra apagar uma meta, a pessoa toca em **Pedir pra apagar**. O pedido aparece na sua Administração, e você apaga ou responde.
- Subtarefas, progresso, calendário e contador ficam num registro que só a dona lê, mesmo quando a meta está aberta pro grupo.
- Ninguém consegue mexer no app, porque o código fica no seu GitHub.
- "Só eu" fica visível só pra dona da meta, "Algumas pessoas" só pras pessoas escolhidas e "O grupo" pra todos os convidados.
- Você, como dona do projeto no Firebase, consegue tecnicamente abrir qualquer dado pelo painel do Firebase. O app avisa isso às pessoas.

## Custo

No plano gratuito do Firebase (Spark), um grupo de amigos fica muito longe dos limites. O GitHub Pages também é gratuito. Não há IA, então não há chave paga.
