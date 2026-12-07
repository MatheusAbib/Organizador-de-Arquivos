# 📁 Organizador de Arquivos

O **Organizador de Arquivos** é uma plataforma web completa para gerenciamento de arquivos, desenvolvida para oferecer uma solução robusta e intuitiva para organização, compartilhamento e colaboração. Com suporte a diversos formatos de arquivo, o sistema permite que usuários organizem seus documentos em pastas, personalizem seu ambiente, compartilhem conteúdos, gerenciem versões e acessem seus arquivos em um ambiente seguro.

> 🔗 **Acesse online:** (https://organizadordearquivos.vercel.app)

---

### 🎯 Propósito

Criado para resolver problemas comuns de organização digital, o sistema oferece:

- ✅ Organização hierárquica de arquivos em pastas e subpastas
- ✅ Compartilhamento seguro com níveis de permissão
- ✅ Compartilhamento de arquivos e pastas por links públicos
- ✅ Sistema de favoritos para acesso rápido
- ✅ Comentários e anotações em arquivos
- ✅ Busca avançada com filtros e ordenação
- ✅ Visualização em diferentes modos de exibição
- ✅ Visualizadores embutidos para documentos, mídias, códigos e fontes
- ✅ Histórico de versões de arquivos
- ✅ Lixeira com recuperação de itens excluídos
- ✅ Personalização de pastas com cores e ícones
- ✅ Organização de arquivos por etiquetas coloridas
- ✅ Histórico de arquivos recentes
- ✅ Seleção múltipla e operações em lote
- ✅ Download de arquivos e pastas compactados
- ✅ Atalhos de teclado
- ✅ Painel administrativo completo
- ✅ Autenticação JWT e integração com Google
- ✅ Recuperação de senha por email
- ✅ Tema claro/escuro persistente
- ✅ Preferências de visualização persistentes

---

## 🚀 Tecnologias Utilizadas

### Frontend

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![CSS](https://img.shields.io/badge/CSS_Puro-000000?style=for-the-badge&logo=css3&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
![React Icons](https://img.shields.io/badge/React_Icons-E91E63?style=for-the-badge&logo=react&logoColor=white)

### Backend

![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-5-404D59?style=for-the-badge&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-005C84?style=for-the-badge&logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=JSON%20web%20tokens&logoColor=white)
![Multer](https://img.shields.io/badge/Multer-upload-FF6B6B?style=for-the-badge)
![bcrypt](https://img.shields.io/badge/bcrypt-senha-8B4513?style=for-the-badge)
![Archiver](https://img.shields.io/badge/Archiver-ZIP-D97706?style=for-the-badge)
![Rate Limit](https://img.shields.io/badge/Express_Rate_Limit-404D59?style=for-the-badge)

### Bibliotecas de Visualização

![mammoth](https://img.shields.io/badge/mammoth-Word-2B579A?style=for-the-badge&logo=microsoftword&logoColor=white)
![xlsx](https://img.shields.io/badge/xlsx-Excel-217346?style=for-the-badge&logo=microsoftexcel&logoColor=white)
![pptx-preview](https://img.shields.io/badge/pptx--preview-PowerPoint-D24726?style=for-the-badge&logo=microsoftpowerpoint&logoColor=white)
![Highlight.js](https://img.shields.io/badge/Highlight.js-Código-F7DF1E?style=for-the-badge)
![React Markdown](https://img.shields.io/badge/React_Markdown-000000?style=for-the-badge&logo=markdown&logoColor=white)
![Remark GFM](https://img.shields.io/badge/Remark_GFM-333333?style=for-the-badge&logo=markdown&logoColor=white)

### Integrações e Hospedagem

![Google](https://img.shields.io/badge/Google_OAuth-4285F4?style=for-the-badge&logo=google&logoColor=white)
![Brevo](https://img.shields.io/badge/Brevo-Email-0B996E?style=for-the-badge)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

---

## ✨ Funcionalidades

### 🔐 Autenticação

- Login com JWT (expiração de 7 dias)
- Cadastro de usuários
- Login automático após o cadastro
- Login e cadastro com conta Google
- Vinculação de conta Google a um perfil existente
- Recuperação de senha por email
- Redefinição de senha por link temporário
- Validação de links de recuperação expirados ou inválidos
- Encerramento automático de sessões expiradas
- Notificação de expiração de sessão
- Rotas protegidas no frontend e no backend
- Middleware de admin para rotas restritas
- Logout com confirmação

### 📂 Gerenciamento de Arquivos

- Upload de múltiplos arquivos (até 1GB)
- Upload por seleção ou arrastar e soltar
- Acompanhamento individual do progresso de upload
- Criação de pastas e subpastas (hierarquia ilimitada)
- Renomear, mover e excluir arquivos
- Adicionar arquivos existentes a uma pasta
- Download individual de arquivos
- Download de múltiplos itens em formato ZIP
- Seleção múltipla de arquivos e pastas
- Movimentação, exclusão e gerenciamento de favoritos em lote
- Diferentes modos de visualização de arquivos
- Miniaturas de imagens, vídeos e fontes
- Personalização da miniatura de vídeos
- Filtros por tipo de arquivo com contagem
- Ordenação de arquivos
- Paginação configurável
- Painel lateral com detalhes e ações do arquivo
- Exibição de informações como formato, tamanho e data de envio
- Catálogo de formatos suportados

### 📁 Gerenciamento de Pastas

- Árvore de pastas com expandir/recolher
- Contador de arquivos por pasta (recursivo)
- Navegação com breadcrumb clicável
- Renomear e mover pastas
- Movimentação de pastas por arrastar e soltar
- Exclusão recursiva de pastas (com aviso de conteúdo)
- Subpastas visíveis dentro da pasta pai
- Download de pastas completas em formato ZIP
- Personalização de pastas com diferentes cores e ícones
- Fixação de pastas na barra lateral
- Seção dedicada às pastas fixadas
- Barra lateral de navegação recolhível

### 🔗 Compartilhamento

- Compartilhar pastas com outros usuários por email
- Permissões: `visualizar` ou `editar`
- Gerenciar compartilhamentos feitos e recebidos
- Editar e revogar permissões
- Respeitar permissões (bloqueia ações quando apenas visualizar)
- Geração de links públicos para arquivos e pastas
- Compartilhamento externo sem necessidade de cadastro
- Configuração de validade dos links
- Controle de permissão para download
- Revogação de links de compartilhamento
- Gerenciamento dos links existentes
- Página pública dedicada à visualização de conteúdos compartilhados
- Navegação entre pastas e subpastas compartilhadas
- Download de conteúdos compartilhados conforme as permissões

### ⭐ Favoritos

- Marcar arquivos como favoritos
- Gerenciamento de favoritos em lote
- Modal dedicado com todos os favoritos
- Contador de arquivos favoritos
- Acesso pelo menu do usuário
- Abertura dos detalhes de arquivos diretamente pelo modal
- Identificação visual de arquivos favoritados

### 💬 Comentários

- Adicionar comentários aos arquivos
- Editar ou remover comentários
- Ícone destacado quando o arquivo tem comentário
- Gerenciamento de comentários pelo painel de detalhes

### 🔍 Busca Avançada

- Busca em tempo real por nome
- Busca global entre arquivos e pastas
- Filtros por categoria e formato de arquivo
- Filtros por etiquetas
- Ordenação dos resultados
- Contagem de itens por filtro
- Painel dedicado de filtros avançados
- Botão para limpar busca e filtros

### 🏷️ Etiquetas e Personalização

- Adicionar múltiplas etiquetas aos arquivos
- Editar e remover etiquetas
- Personalização das cores das etiquetas
- Identificação visual das etiquetas nos arquivos
- Busca e filtragem por etiquetas
- Personalização de cores e ícones de pastas
- Preferências individuais persistentes

### 🕒 Arquivos Recentes

- Histórico de arquivos acessados recentemente
- Seção dedicada na barra lateral
- Registro automático de acessos
- Acesso rápido aos arquivos recentes
- Opção para limpar o histórico

### 📚 Versionamento de Arquivos

- Envio de novas versões de um arquivo existente
- Histórico de versões
- Consulta de informações de cada versão
- Download de versões anteriores
- Restauração de versões
- Exclusão de versões
- Recuperação de versões excluídas pela lixeira
- Gerenciamento de versões pelo painel de detalhes

### 🗑️ Lixeira

- Exclusão lógica de arquivos, pastas e versões
- Recuperação de itens excluídos
- Preservação da localização original dos itens
- Restauração de estruturas de pastas
- Identificação do tipo e nome de cada item
- Contagem de conteúdos em pastas excluídas
- Exclusão permanente de itens
- Opção para esvaziar a lixeira
- Confirmação para ações irreversíveis
- Acesso pelo menu do usuário

### 🔔 Notificações

- Central de notificações acessível pelo menu do usuário
- Identificação visual dos arquivos e pastas envolvidos
- Feedback de operações realizadas no sistema
- Notificações de sucesso, erro, aviso e informação
- Notificações relacionadas à autenticação e sessão

### 🖼️ Visualizadores Embutidos

- **Imagem** — visualizador ampliado com zoom
- **PDF** — visualização de documentos com opções de download
- **Word** (.docx) — renderização HTML via mammoth
- **Excel** (.xlsx) — tabela interativa com múltiplas abas
- **PowerPoint** (.pptx) — renderização de slides via pptx-preview
- **Texto** (.txt) — exibição monoespaçada com opções de cópia
- **Vídeo** — reprodução integrada com controles de mídia
- **Áudio** — reprodução integrada com controles de mídia
- **Código** — visualização com destaque de sintaxe
- **Markdown** (.md, .markdown) — renderização de conteúdo formatado e código-fonte
- **JSON** — visualização de dados estruturados
- **XML** — visualização de conteúdo estruturado
- **Fontes** (.ttf, .otf, .woff, .woff2) — pré-visualização tipográfica
- **Arquivos de configuração** — visualização de formatos como YAML, TOML, INI e CFG

Os visualizadores também oferecem, conforme o formato:

- Busca dentro do conteúdo do arquivo
- Alternância entre conteúdo formatado e código-fonte
- Destaque de sintaxe
- Cópia de conteúdo
- Download do arquivo
- Tratamento de erros de visualização
- Carregamento sob demanda

### ⌨️ Produtividade

- Atalhos de teclado para operações do sistema
- Modal informativo com os atalhos disponíveis
- Seleção múltipla de itens
- Operações em lote
- Preferências de visualização persistentes
- Preferências de ordenação persistentes
- Acesso rápido a arquivos recentes
- Fixação de pastas importantes
- Organização por etiquetas
- Acompanhamento do progresso de uploads

### 👤 Perfil de Usuário

- Editar nome, email e senha
- Vincular conta Google
- Tema claro/escuro persistente
- Preferências individuais de organização
- Modal de perfil acessível pelo menu do usuário
- Gerenciamento da sessão
- Acesso aos favoritos, notificações e lixeira

### 👑 Painel Administrativo

- Estatísticas do sistema (usuários, arquivos, pastas, espaço)
- Tabela de usuários com paginação
- Ver/editar qualquer usuário
- Inativar/reativar usuário (com justificativa)
- Promover usuário a administrador
- Excluir usuário (com cascade de arquivos e pastas)

### 🎨 Interface

- Design responsivo (mobile, tablet, desktop)
- Tema claro/escuro com persistência
- Identidade visual compartilhada entre as páginas
- Componentes reutilizáveis e estilos centralizados
- Interface com superfícies translúcidas e efeito de vidro
- Fundo decorativo com arcos, linhas e pontos animados
- Animação de centralização dos formulários de login e cadastro
- Elementos decorativos animados durante a interação com formulários
- Movimento do fundo sincronizado com a centralização do formulário
- Painéis laterais com animações de entrada e saída
- Painel inferior animado com informações sobre o sistema
- Modais com gerenciamento de sobreposição
- Sistema de notificações (toast)
- Loaders e spinners durante operações
- Modal de confirmação para ações destrutivas
- Validação de formulários com feedback visual
- Suporte à preferência por movimento reduzido

---

## 📊 Formatos Suportados

| Categoria | Formatos |
|-----------|----------|
| 📄 Documentos | PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, RTF, MD, MARKDOWN |
| 🖼️ Imagens | JPG/JPEG, PNG, GIF, BMP, SVG, WEBP, ICO |
| 🎵 Áudio | MP3, WAV, FLAC, AAC, OGG, M4A, WMA, OPUS |
| 🎬 Vídeo | MP4, AVI, MOV, WMV, MKV, WEBM, FLV, M4V |
| 📦 Compactados | ZIP, RAR, 7Z, TAR, GZ, BZ2, XZ |
| 💻 Código | HTML, CSS, JS, TS, PHP, PY, JAVA, C/C++, SQL |
| 📋 Dados e Configurações | JSON, XML, YAML, YML, TOML, INI, CFG, CONF, CONFIG |
| 🗃️ Banco de Dados | Arquivos de bancos de dados e scripts SQL |
| 🎨 Design | PSD, AI, EPS, CDR |
| 📐 CAD | DWG, DXF |
| 🔤 Fontes | TTF, OTF, WOFF, WOFF2 |
| 📝 LibreOffice | ODT, ODS, ODP |
| 📚 Livros Digitais | Arquivos de livros digitais |
| ⚙️ Executáveis | Arquivos executáveis e instaladores |
| 💿 Imagens de Disco | Arquivos de imagens de disco |
| 🔏 Certificados | Arquivos de certificados digitais |
| 📁 Outros | Demais formatos classificados pelo catálogo do sistema |

> O suporte ao armazenamento de um formato não implica necessariamente sua visualização embutida. A reprodução de mídias também depende da compatibilidade do navegador.

---

## 🔒 Segurança

- Senhas protegidas com hash **bcrypt** (10 rounds)
- Autenticação via **JWT** (expiração de 7 dias)
- Validação automática de sessões expiradas
- Middleware de autenticação nas rotas privadas
- Middleware de admin em rotas `/api/admin/*`
- Validação de propriedade de recursos
- Controle de permissões de compartilhamento
- Autenticação integrada ao Google
- Tokens temporários para recuperação de senha
- Limitação de requisições com Express Rate Limit
- Links públicos com controle de validade e revogação
- Proteção dos tokens de compartilhamento
- Criptografia AES-256-GCM para armazenamento recuperável dos tokens de links de pastas
- Validação de permissões para visualização e download
- Tokens temporários para downloads compactados
- Validação de acesso a arquivos, pastas e versões
- Proteção contra movimentação circular de pastas
- Exclusão lógica com possibilidade de recuperação
- Confirmação para exclusões permanentes
- Variáveis sensíveis em `.env` (nunca versionadas)
- CORS configurado com origem controlada

---

## 🛠️ Qualidade e Manutenção

- Separação entre frontend e backend
- Arquitetura baseada em componentes reutilizáveis
- Centralização de serviços de comunicação com a API
- Contextos e hooks para gerenciamento de estados compartilhados
- Tipagem de dados com TypeScript
- Catálogo centralizado de formatos de arquivo
- Carregamento sob demanda de visualizadores
- Testes automatizados no backend
- Script de backup
- Gerenciamento de dependências com npm
- Compilação de produção com Vite
- Configuração de ambiente por variáveis de ambiente