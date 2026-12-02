# Proffy API

API do **Proffy**, uma plataforma para conectar alunos e professores. O projeto implementa o backend com cadastro de usuários, autenticação via JWT (cookie `httpOnly` para web e header `Authorization` para mobile), proteção de rotas com hooks do Fastify, persistência em PostgreSQL e documentação interativa OpenAPI.

## Tecnologias

- Node.js e TypeScript
- Fastify (`@fastify/cookie`, `@fastify/cors`, `@fastify/swagger`)
- PostgreSQL
- Drizzle ORM e Drizzle Kit
- Zod (`fastify-type-provider-zod`)
- Argon2 (hash de senhas)
- JSON Web Token (`jsonwebtoken`)
- Docker Compose
- Scalar API Reference (`/docs`)

## Pré-requisitos

- [Node.js](https://nodejs.org/) (versão LTS recomendada)
- npm
- [Docker](https://www.docker.com/) e Docker Compose

## Como executar localmente

1. Clone o repositório e entre na pasta do projeto.

   ```bash
   git clone https://github.com/Oliveirajon23/api-proffy-2026.git
   cd api-proffy-2026
   ```

2. Instale as dependências.

   ```bash
   npm install
   ```

3. Crie seu arquivo de variáveis de ambiente a partir do exemplo.

   **PowerShell:**

   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS/Linux:**

   ```bash
   cp .env.example .env
   ```

4. Inicie o PostgreSQL com Docker.

   ```bash
   docker compose up -d
   ```

5. Aplique as migrações no banco de dados.

   ```bash
   npm run db:migrate
   ```

6. Inicie a API em modo de desenvolvimento.

   ```bash
   npm run dev
   ```

A aplicação ficará disponível em `http://localhost:3333` e reiniciará automaticamente quando os arquivos TypeScript forem alterados.

## Variáveis de ambiente

Configure o arquivo `.env` com os valores necessários (o `.env` não é versionado; utilize `.env.example` como referência):

```env
COOKIE_SECRET="uma-chave-secreta-para-cookies"
DATABASE_URL="postgres://postgres:postgres@localhost:5432/proffy_database"
NODE_ENV="development"
JWT_TOKEN="uma-chave-secreta-para-tokens"
```

O `DATABASE_URL` acima corresponde ao banco criado pelo `docker-compose.yml`.

## Documentação da API

Com o servidor em execução, a documentação interativa OpenAPI pode ser acessada em:

```text
http://localhost:3333/docs
```

## Camada de Autenticação

As rotas protegidas aplicam segurança em camadas utilizando o hook `checkRequestJWT` em `preHandler`:

1. **Validação de schema (Zod):** valida o formato dos dados recebidos.
2. **Hook `checkRequestJWT`:** extrai o token priorizando o cookie (`request.cookies.token ?? request.headers.authorization`), valida a assinatura com `jwt.verify` e popula `request.user`. Em caso de ausência ou invalidez do token, retorna `401 Unauthorized` com corpo vazio.
3. **Função utilitária `getAuthenticateUserFromRequest`:** garante a existência e tipagem de `request.user` (`{ sub, role }`) sem repetição de código.
4. **Handler da rota:** executa a lógica de negócio utilizando `user.sub`.

## Rotas implementadas

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| `POST` | `/users` | Pública | Cadastra um novo usuário com senha criptografada (Argon2). |
| `POST` | `/sessions` | Pública | Autentica o usuário e retorna um token JWT (cookie `httpOnly` para web ou JSON para mobile). |
| `POST` | `/classes` | **Protegida (JWT)** | Cria uma nova aula e seus horários associados ao usuário autenticado. |

---

### Rotas Públicas

#### 1. Criar usuário — `POST /users`

Exemplo de corpo da requisição:

```json
{
  "name": "Maria Silva",
  "email": "maria@example.com",
  "password": "senha-segura",
  "whatsapp": "(34) 99999-9999",
  "bio": "Professora de Geografia",
  "role": "teacher"
}
```

Resposta de sucesso (`201 Created`):

```json
{
  "userId": "uuid-do-usuario"
}
```

#### 2. Autenticar usuário (Login) — `POST /sessions`

Exemplo de corpo da requisição:

```json
{
  "email": "maria@example.com",
  "password": "senha-segura"
}
```

> Quando enviado o header `x-platform: web`, o token também é definido em um cookie `httpOnly`.

Resposta de sucesso (`200 OK`):

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### Rotas Protegidas

#### 3. Criar aula — `POST /classes`

Exige autenticação via cookie `token` ou header `Authorization`.

**Exemplo com token válido:**

```bash
curl -X POST http://localhost:3333/classes \
  -H "Content-Type: application/json" \
  -H "Authorization: SEU_TOKEN_JWT" \
  -d '{
    "subject": "Geografia",
    "cost": 80,
    "schedules": [
      { "week_day": 1, "from": "09:00", "to": "11:00" }
    ]
  }'
```

Resposta de sucesso (`201 Created`):

```json
{
  "classeId": "uuid-da-aula"
}
```

**Exemplo sem token ou com token inválido:**

```bash
curl -X POST http://localhost:3333/classes \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "Geografia",
    "cost": 80,
    "schedules": [
      { "week_day": 1, "from": "09:00", "to": "11:00" }
    ]
  }'
```

Resposta de erro (`401 Unauthorized`): corpo vazio.

---

## Evidências dos Testes (`/docs`)

### 1. `POST /sessions` com credenciais válidas → `200 OK`

![Login válido](<docs/01-login.png>)

### 2. `POST /classes` com token válido → `201 Created`

![Criação de aula com token válido](<docs/02-Criação da Classe.png>)

### 3. `POST /classes` sem token → `401 Unauthorized` (corpo vazio)

![Requisição sem token](<docs/03-Sem Token.png>)

### 4. `POST /classes` com token inválido → `401 Unauthorized` (corpo vazio)

![Requisição com token inválido](<docs/04-Token Invalido.png>)

---

## Scripts úteis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia a API em desenvolvimento, com recarregamento automático. |
| `npm run db:generate` | Gera migrações Drizzle a partir do schema. |
| `npm run db:migrate` | Executa as migrações pendentes no banco. |
| `npm run db:studio` | Abre o Drizzle Studio para inspecionar o banco. |

## Banco de dados

O schema contempla as tabelas `users`, `classes`, `class_schedule` e `connections`. As definições estão em `src/database/schema.ts`, e as migrações geradas ficam na pasta `drizzle/`.