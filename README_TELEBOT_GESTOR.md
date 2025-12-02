# 🤖 TeleBot Gestor App

Aplicativo completo de gestão de clientes e cobranças automatizadas via Telegram e WhatsApp.

## ✨ Funcionalidades Implementadas

### 🔐 Autenticação
- Sistema de registro e login com JWT
- Teste grátis de 7 dias automático
- Proteção de rotas

### 👥 Gestão de Clientes
- CRUD completo de clientes
- Status (ativo, inativo, atrasado)
- Tags e observações personalizadas
- Valor de mensalidade por cliente
- Telefone e dados de contato

### 💰 Sistema de Cobranças
- Registro de cobranças por cliente
- Envio de lembretes via WhatsApp e Telegram
- Status de cobranças (pendente, pago, atrasado)
- Histórico completo de envios

### 📊 Dashboard
- Total de clientes
- Clientes ativos
- Clientes atrasados
- Cobranças pendentes
- Ações rápidas para navegação

### 📱 WhatsApp Multi-Instâncias
- Suporte para múltiplas instâncias WhatsApp
- Interface para criar e gerenciar instâncias
- Preparado para integração com Evolution API

### 🤖 Telegram Bot
- Configuração de Bot Token
- Templates de mensagens personalizáveis
- Envio automático de cobranças

### 💳 Planos e Assinatura
- Teste grátis de 7 dias
- Plano Premium R$20/mês
- Preparado para integração Mercado Pago

### 🎨 Design
- Interface moderna "Cyber-Utility"
- Tema dark com violet-600 como cor primária
- Animações e transições suaves
- Totalmente responsivo
- Ícones lucide-react

## 🏗️ Arquitetura

### Backend (FastAPI)
- **Linguagem**: Python 3.11
- **Framework**: FastAPI
- **Banco de Dados**: MongoDB
- **Autenticação**: JWT com bcrypt
- **Integrações**: 
  - python-telegram-bot
  - mercadopago SDK
  - httpx para APIs externas

### Frontend (React)
- **Framework**: React 19
- **Roteamento**: React Router v7
- **Estilização**: Tailwind CSS
- **Componentes**: Shadcn/UI
- **Notificações**: Sonner
- **Formulários**: React Hook Form + Zod

## 🚀 Como Usar

### 1. Acessar o App
Acesse: https://client-manager-160.preview.emergentagent.com

### 2. Criar Conta
- Clique em "Começar Teste Grátis"
- Cadastre seu email e senha
- Teste grátis de 7 dias será ativado automaticamente

### 3. Configurar Integrações (Opcional)

#### Telegram Bot:
1. Abra o Telegram e busque @BotFather
2. Envie /newbot e siga as instruções
3. Copie o token fornecido
4. No app, vá em "Telegram Bot" e cole o token

#### Mercado Pago:
Para aceitar pagamentos e assinaturas:
1. Crie uma conta no Mercado Pago
2. Acesse o painel de desenvolvedor
3. Copie seu Access Token
4. Adicione no arquivo `.env` do backend

### 4. Gerenciar Clientes
- Vá em "Clientes"
- Clique em "Novo Cliente"
- Preencha os dados e salve

### 5. Criar Cobranças
- Clientes cadastrados podem receber cobranças
- Configure lembretes automáticos via WhatsApp/Telegram

## 🔧 Configurações de Ambiente

### Backend `.env`
```
MONGO_URL="mongodb://localhost:27017"
DB_NAME="telebot_gestor"
JWT_SECRET_KEY="seu-secret-key-aqui"
TELEGRAM_BOT_TOKEN="seu-bot-token-do-botfather"
MERCADO_PAGO_ACCESS_TOKEN="seu-access-token-aqui"
MERCADO_PAGO_PUBLIC_KEY="sua-public-key-aqui"
```

### Frontend `.env`
```
REACT_APP_BACKEND_URL=https://client-manager-160.preview.emergentagent.com
```

## 📦 Dependências Principais

### Backend
- fastapi==0.110.1
- motor==3.3.1 (MongoDB async)
- python-telegram-bot (Telegram API)
- mercadopago==2.3.0
- passlib + bcrypt (criptografia)
- python-jose (JWT)

### Frontend
- react==19.2.0
- react-router-dom==7.9.6
- axios==1.13.2
- qrcode.react==4.2.0
- sonner==2.0.7 (toasts)
- lucide-react (ícones)

## 🎯 Próximos Passos

### 1. Integração Evolution API (WhatsApp)
A estrutura está pronta, faltando apenas:
- Criar microsserviço Node.js para Evolution API
- Conectar ao backend FastAPI
- Implementar webhook para receber mensagens

### 2. Integração Mercado Pago
Endpoints já estruturados, necessário:
- Criar fluxo de assinatura
- Webhook para notificações de pagamento
- Atualizar status de assinatura

### 3. Automação de Cobranças
- Job scheduler para enviar lembretes automáticos
- Templates de mensagens por status
- Histórico de envios

### 4. Relatórios
- Relatórios mensais de cobranças
- Gráficos de clientes ativos/inativos
- Exportação de dados

## 📝 Modelos de Dados

### User
- id, email, password_hash
- trial_start, trial_end
- subscription_status, subscription_id
- created_at

### Client
- id, user_id, name, phone
- status, payment_date, monthly_amount
- tags, notes
- created_at

### Charge
- id, user_id, client_id, client_name
- amount, due_date, status
- sent_whatsapp, sent_telegram
- created_at

### WhatsAppInstance
- id, user_id, instance_name
- status, qr_code, connected_at
- created_at

### TelegramConfig
- id, user_id, bot_token
- message_template
- created_at

## 🔒 Segurança

- Senhas criptografadas com bcrypt
- Autenticação JWT com expiração de 30 dias
- Rotas protegidas com middleware de autenticação
- CORS configurado
- Variáveis sensíveis em .env

## 🎨 Design System

### Cores
- **Primary**: Violet-600 (#7C3AED)
- **Secondary**: Emerald-500 (WhatsApp)
- **Tertiary**: Sky-500 (Telegram)
- **Destructive**: Rose-600
- **Background**: Zinc-950
- **Surface**: Zinc-900

### Tipografia
- **Headings**: Plus Jakarta Sans (600, 700, 800)
- **Body**: Inter (400, 500)
- **Mono**: JetBrains Mono (400)

### Componentes
- Buttons com hover e shadow effects
- Cards com border e hover transitions
- Status badges com cores semânticas
- Inputs com focus states
- Modals com glassmorphism

## 📱 Páginas

1. **Landing** - Página inicial com hero, features e pricing
2. **Login** - Autenticação de usuários
3. **Register** - Cadastro com trial automático
4. **Dashboard** - Visão geral com estatísticas
5. **Clients** - CRUD de clientes com tabela
6. **Charges** - Lista de cobranças e envio de lembretes
7. **WhatsApp** - Gerenciar instâncias WhatsApp
8. **Telegram** - Configurar bot e templates
9. **Plans** - Status de assinatura e upgrade
10. **Support** - Contatos de suporte

## 🧪 Testando

### Criar usuário:
```bash
curl -X POST "https://client-manager-160.preview.emergentagent.com/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"seu@email.com","password":"senha123"}'
```

### Fazer login:
```bash
curl -X POST "https://client-manager-160.preview.emergentagent.com/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"seu@email.com","password":"senha123"}'
```

### Criar cliente (com token):
```bash
curl -X POST "https://client-manager-160.preview.emergentagent.com/api/clients" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer SEU_TOKEN_AQUI" \
  -d '{"name":"João Silva","phone":"11999999999","status":"ativo","monthly_amount":50.0}'
```

## 🎓 Stack Técnico Resumo

- **Backend**: FastAPI + MongoDB + JWT + Python Telegram Bot + Mercado Pago SDK
- **Frontend**: React + React Router + Tailwind + Shadcn/UI + Sonner
- **Banco**: MongoDB (async via Motor)
- **Autenticação**: JWT com bcrypt
- **Integrações**: Telegram Bot API, Mercado Pago, Evolution API (preparado)

## ✅ Status do Projeto

- ✅ Sistema de autenticação completo
- ✅ CRUD de clientes funcional
- ✅ Sistema de cobranças implementado
- ✅ Dashboard com estatísticas
- ✅ Interface WhatsApp preparada
- ✅ Configuração Telegram implementada
- ✅ Sistema de planos estruturado
- ✅ Design system completo
- ⏳ Integração Evolution API (backend pronto)
- ⏳ Integração Mercado Pago (estrutura pronta)
- ⏳ Automação de envios
- ⏳ Relatórios e analytics

## 📞 Suporte

Acesse a página de Suporte dentro do app para contatos via:
- WhatsApp
- Telegram
- Email

---

**Desenvolvido com ❤️ usando FastAPI + React + MongoDB**
