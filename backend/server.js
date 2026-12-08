const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');
const archiver = require('archiver');
require('dotenv').config()
const { configurarAuth, gerarToken, authMiddleware, adminMiddleware } = require('./middleware/auth');

const formatos = require('./formatos.json');
const tiposPorExtensao = new Map(formatos.flatMap(formato => formato.extensoes.map(ext => [ext, formato.id])));

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

app.use(cors({
    origin: (process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5500").split(",").map(origem => origem.trim()).filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'usuario-id']
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));



const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, 'uploads'); 
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const nomeCorrigido = Buffer.from(file.originalname, 'latin1').toString('utf8');
        file.originalname = nomeCorrigido;
        const uniqueName = require('crypto').randomUUID() + '-' + path.basename(nomeCorrigido).replace(/[^\p{L}\p{N} ._-]/gu, '_');
        cb(null, uniqueName);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 1024 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).slice(1).toLowerCase();
        if (tiposPorExtensao.has(ext)) return cb(null, true);
        cb(new Error('Tipo de arquivo não suportado'));
    }
});

const pool = mysql.createPool({
    host: process.env.MYSQL_ADDON_HOST || process.env.DB_HOST,
    allowPublicKeyRetrieval: (process.env.MYSQL_ADDON_HOST || process.env.DB_HOST) === '127.0.0.1',
    user: process.env.MYSQL_ADDON_USER || process.env.DB_USER,
    password: process.env.MYSQL_ADDON_PASSWORD || process.env.DB_PASSWORD,
    database: process.env.MYSQL_ADDON_DB || process.env.DB_NAME,
    port: process.env.MYSQL_ADDON_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    connectTimeout: 10000
});

async function testDatabaseConnection() {
    try {
        const connection = await pool.getConnection();
        await connection.ping();
        connection.release();
        console.log('✅ Conectado ao MySQL com sucesso!');
        
        setInterval(async () => {
            try {
                const conn = await pool.getConnection();
                await conn.ping();
                conn.release();
                console.log('🔄 Keep-alive: conexão MySQL ativa');
            } catch (err) {
                console.error('❌ Keep-alive falhou:', err.message);
                try {
                    await pool.query('SELECT 1');
                    console.log('✅ Reconexão automática bem-sucedida');
                } catch (reconnectErr) {
                    console.error('❌ Falha na reconexão:', reconnectErr.message);
                }
            }
        }, 300000);
    } catch (error) {
        console.error('❌ Erro ao conectar no MySQL:', error.message);
    }
}

configurarAuth(pool);
const permissoes = require('./middleware/permissoes')(pool);
app.post('/api/sessao/encerrar', (req, res) => {
    res.clearCookie('sessao_arquivos', { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/uploads' });
    res.status(204).end();
});
app.get('/uploads/:nome', (req, res, next) => { req.acessoArquivo = true; next(); }, authMiddleware, permissoes.download, (req, res) => {
    const nome = req.params.nome;
    if (nome !== path.basename(nome) || nome.includes('\\') || nome.startsWith('.')) return res.status(404).end();
    const ext = path.extname(nome).toLowerCase();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
    res.setHeader('Cache-Control', 'private, no-store');
    if (!['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.ico', '.avif', '.pdf', '.txt', '.md', '.log'].includes(ext)) res.setHeader('Content-Disposition', 'attachment');
    res.sendFile(nome, { root: path.join(__dirname, 'uploads'), dotfiles: 'deny', cacheControl: false });
});
app.use('/uploads', (req, res) => res.status(404).end());
app.use(express.static(path.join(__dirname, '../frontend')));
testDatabaseConnection();

const lixeira = require('./routes/lixeira')(pool, authMiddleware);
app.use('/api', lixeira.router);
app.use('/api', lixeira.auditar);
const duplicados = require('./routes/duplicados')(pool, authMiddleware);
app.use('/api', duplicados.router);
const versoesLinks = require('./routes/versoesLinks')(pool, authMiddleware, upload, tiposPorExtensao, duplicados.hash);
app.use('/api', versoesLinks.router);

const produtividade = require('./routes/produtividade')(pool, authMiddleware);
app.use('/api/produtividade', produtividade.router);
const linksPastas = require('./routes/linksPastas')(pool, authMiddleware);
app.use('/api', linksPastas.router);
app.use('/api', require('./routes/authRoutes')(pool));

app.post('/api/cadastro', require('express-rate-limit').rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, message: { error: 'Muitas tentativas. Aguarde alguns minutos.' } }), async (req, res) => {
    const { nome, email, senha } = req.body;
    
    if (!nome || !email || !senha) {
        return res.status(400).json({ error: 'Todos os campos são obrigatórios' });
    }
    
    try {
        const [results] = await pool.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        
        if (results.length > 0) {
            return res.status(400).json({ error: 'Email já cadastrado' });
        }
        
        const saltRounds = 10;
        const senhaCriptografada = await bcrypt.hash(senha, saltRounds);
        
        const [result] = await pool.query(
            'INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)',
            [nome, email, senhaCriptografada]
        );
        
        const usuario = { id: result.insertId, nome, email, tipo: 'user' }
        const token = gerarToken(usuario)
        res.status(201).json({ message: 'Usuário cadastrado com sucesso', token, usuario });
    } catch (error) {
        console.error('Erro no cadastro:', error);
        res.status(500).json({ error: 'Erro no servidor' });
    }
});

app.put('/api/admin/usuarios/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { nome, email, senha } = req.body;
        
        const [existe] = await pool.query('SELECT * FROM usuarios WHERE email = ? AND id != ?', [email, id]);
        
        if (existe.length > 0) {
            return res.status(400).json({ error: 'Email já está em uso' });
        }
        
        if (senha) {
            const saltRounds = 10;
            const senhaCriptografada = await bcrypt.hash(senha, saltRounds);
            await pool.query('UPDATE usuarios SET nome = ?, email = ?, senha = ? WHERE id = ?', [nome, email, senhaCriptografada, id]);
        } else {
            await pool.query('UPDATE usuarios SET nome = ?, email = ? WHERE id = ?', [nome, email, id]);
        }
        
        res.json({ message: 'Usuário atualizado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar usuário' });
    }
});

app.put('/api/admin/usuarios/:id/inativar', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { justificativa } = req.body;
        
        await pool.query('UPDATE usuarios SET status = "inativo", inativacao_justificativa = ? WHERE id = ? AND tipo != "admin"', [justificativa, id]);
        
        res.json({ message: 'Usuário inativado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao inativar usuário' });
    }
});

app.put('/api/admin/usuarios/:id/reativar', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        
        await pool.query('UPDATE usuarios SET status = "ativo", inativacao_justificativa = NULL WHERE id = ?', [id]);
        
        res.json({ message: 'Usuário reativado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao reativar usuário' });
    }
});

app.post('/api/login', require('express-rate-limit').rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { error: 'Muitas tentativas. Aguarde alguns minutos.' } }), async (req, res) => {
    const { email, senha } = req.body;
    
    try {
        const [results] = await pool.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        
        if (results.length === 0) {
            return res.status(401).json({ error: 'Usuário não encontrado' });
        }
        
        const usuario = results[0];
        
        if (usuario.status === 'inativo') {
            return res.status(403).json({ error: 'Conta inativada. Entre em contato com o administrador.' });
        }
        
        const senhaCorreta = await bcrypt.compare(senha, usuario.senha);
        
        if (!senhaCorreta) {
            return res.status(401).json({ error: 'Senha incorreta' });
        }
        
        const dadosUsuario = { id: usuario.id, nome: usuario.nome, email: usuario.email, tipo: usuario.tipo }
        const token = gerarToken(usuario)
        res.json({ message: 'Login realizado com sucesso', token, usuario: dadosUsuario });
    } catch (error) {
        console.error('Erro no login:', error);
        res.status(500).json({ error: 'Erro no servidor' });
    }
});

app.post('/api/upload', authMiddleware, upload.single('arquivo'), permissoes.destino, async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Nenhum arquivo enviado' });
        }

        const { pasta_id } = req.body;
        const usuario_id = req.usuario.id;
        const arquivo = req.file;


        const ext = path.extname(arquivo.originalname).slice(1).toLowerCase();
        const tipo = tiposPorExtensao.get(ext) || 'outros';

        const hash = await duplicados.hash(arquivo.path);
        const pastaIdValue = pasta_id && pasta_id !== '' ? pasta_id : null;
        
        const [result] = await pool.query(
            'INSERT INTO arquivos (usuario_id, nome_original, nome_arquivo, tipo_arquivo, tamanho, pasta_id, hash_sha256) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [usuario_id, arquivo.originalname, arquivo.filename, tipo, arquivo.size, pastaIdValue, hash]
        );
        try {
            await pool.query(
                `INSERT INTO arquivos_recentes (usuario_id, arquivo_id, ultimo_acesso)
                 SELECT usuario_id, id, CURRENT_TIMESTAMP FROM arquivos
                 WHERE id = ? AND usuario_id = ?
                 ON DUPLICATE KEY UPDATE ultimo_acesso = CURRENT_TIMESTAMP`,
                [result.insertId, req.usuario.id]
            );
        } catch (erro) {
            console.error('Erro ao registrar arquivo recente:', erro);
        }


        res.json({ 
            message: 'Arquivo enviado com sucesso',
            arquivo: {
                id: result.insertId,
                nome: arquivo.originalname,
                tipo: tipo,
                tamanho: arquivo.size,
                pasta_id: pastaIdValue
            }
        });
    } catch (error) {
        console.error('Erro no upload:', error);
        res.status(500).json({ error: 'Erro ao fazer upload' });
    }
});

app.get('/api/arquivos/:usuario_id/em-pastas', authMiddleware, permissoes.usuario('usuario_id'), async (req, res) => {
    try {
        const [arquivos] = await pool.query(
            'SELECT a.* FROM arquivos a INNER JOIN pastas p ON a.pasta_id = p.id WHERE p.usuario_id = ? AND p.excluido_em IS NULL AND a.excluido_em IS NULL ORDER BY a.data_upload DESC',
            [req.params.usuario_id]
        );
        res.json(arquivos);
    } catch (error) {
        console.error('Erro ao listar arquivos em pastas:', error);
        res.status(500).json({ error: 'Erro ao buscar arquivos em pastas' });
    }
});

app.get('/api/arquivos/:usuario_id', authMiddleware, permissoes.usuario('usuario_id'), async (req, res) => {
    try {
        const [arquivos] = await pool.query(
            'SELECT * FROM arquivos WHERE usuario_id = ? AND excluido_em IS NULL ORDER BY data_upload DESC',
            [req.params.usuario_id]
        );
        res.json(arquivos);
    } catch (error) {
        console.error('Erro ao listar arquivos:', error);
        res.status(500).json({ error: 'Erro ao buscar arquivos' });
    }
});

app.delete('/api/arquivos/:id', authMiddleware, lixeira.excluir('arquivos'));

app.put('/api/arquivos/:id', authMiddleware, permissoes.arquivoGuard('editar'), async (req, res) => {
    try {
        const { nome_original } = req.body;
        const { id } = req.params;
        
        if (!nome_original) {
            return res.status(400).json({ error: 'Nome é obrigatório' });
        }
        
        await pool.query(
            'UPDATE arquivos SET nome_original = ? WHERE id = ?',
            [nome_original, id]
        );
        
        res.json({ message: 'Arquivo renomeado com sucesso' });
    } catch (error) {
        console.error('Erro ao renomear arquivo:', error);
        res.status(500).json({ error: 'Erro ao renomear arquivo' });
    }
});

app.post('/api/arquivos/:id/comentario', authMiddleware, permissoes.arquivoGuard('editar'), async (req, res) => {
    try {
        const { comentario } = req.body;
        const { id } = req.params;
        
        await pool.query(
            'UPDATE arquivos SET comentario = ? WHERE id = ?',
            [comentario, id]
        );
        
        res.json({ message: 'Comentário salvo com sucesso' });
    } catch (error) {
        console.error('Erro ao salvar comentário:', error);
        res.status(500).json({ error: 'Erro ao salvar comentário' });
    }
});

app.get('/api/arquivos/:id/comentario', authMiddleware, permissoes.arquivoGuard('ler'), async (req, res) => {
    try {
        const [arquivos] = await pool.query(
            'SELECT comentario FROM arquivos WHERE id = ?',
            [req.params.id]
        );
        
        if (arquivos.length === 0) {
            return res.status(404).json({ error: 'Arquivo não encontrado' });
        }
        
        res.json({ comentario: arquivos[0].comentario });
    } catch (error) {
        console.error('Erro ao buscar comentário:', error);
        res.status(500).json({ error: 'Erro ao buscar comentário' });
    }
});

const downloadsTemporarios = new Map();
const downloadsEmPreparacao = new Set();
const validadeDownload = 10 * 60 * 1000;
const limiteDownloadsTemporarios = 20;

async function limparDownload(diretorio) {
    await fs.promises.rm(diretorio, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200
    }).catch(erro => {
        console.error('Erro ao limpar download:', erro);
    });
}

setInterval(() => {
    const agora = Date.now();

    for (const [token, download] of downloadsTemporarios) {
        if (download.expiraEm <= agora) {
            downloadsTemporarios.delete(token);
            void limparDownload(download.diretorio);
        }
    }
}, 60000).unref();

app.get('/api/downloads/temporario/:token', async (req, res) => {
    const token = req.params.token;
    const download = downloadsTemporarios.get(token);

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (!download) {
        return res.status(404).send('Download indisponível ou expirado.');
    }

    if (download.expiraEm <= Date.now()) {
        downloadsTemporarios.delete(token);
        await limparDownload(download.diretorio);
        return res.status(410).send('Download expirado.');
    }

    if (req.method === 'HEAD') {
        return res.status(405).end();
    }

    downloadsTemporarios.delete(token);

    try {
        await new Promise((resolve, reject) => {
            res.download(download.caminho, download.nome, {
                acceptRanges: false,
                cacheControl: false,
                lastModified: false
            }, erro => {
                if (erro) reject(erro);
                else resolve();
            });
        });
    } catch (erro) {
        if (!res.headersSent && !res.destroyed) {
            res.status(500).send('Não foi possível concluir o download.');
        } else if (!res.destroyed) {
            res.destroy();
        }
    } finally {
        await limparDownload(download.diretorio);
    }
});

app.post('/api/downloads/lote', authMiddleware, async (req, res) => {
    const usuarioId = req.usuario.id;
    const itens = req.body?.itens;
    const entradas = [];
    const nomes = new Set();
    const visitados = new Set();
    const uploads = path.join(__dirname, 'uploads');

    if (!Array.isArray(itens) || !itens.length || itens.length > 500) {
        return res.status(400).json({ error: 'Seleção inválida' });
    }

    function nomeSeguro(nome) {
        return String(nome)
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
            .replace(/[. ]+$/g, '') || 'item';
    }

    function nomeUnico(diretorio, nome, pasta = false) {
        const seguro = nomeSeguro(nome);
        const extensao = pasta ? '' : path.extname(seguro);
        const base = seguro.slice(0, seguro.length - extensao.length);
        let candidato = diretorio + seguro;
        let contador = 2;

        while (nomes.has(candidato.toLowerCase())) {
            candidato = diretorio + base + ' (' + contador++ + ')' + extensao;
        }

        nomes.add(candidato.toLowerCase());
        return candidato;
    }

    async function adicionarArquivo(arquivo, diretorio) {
        const nome = String(arquivo.nome_arquivo);

        if (nome !== path.basename(nome) || /[/\\]/.test(nome)) {
            throw new Error('Arquivo inválido');
        }

        const origem = path.join(uploads, nome);
        const info = await fs.promises.lstat(origem);

        if (!info.isFile()) {
            throw new Error('Arquivo indisponível');
        }

        entradas.push({
            origem,
            nome: nomeUnico(diretorio, arquivo.nome_original)
        });
    }

    async function adicionarPasta(pasta, diretorio) {
        const id = String(pasta.id);

        if (visitados.has(id)) return;

        visitados.add(id);

        const destino = nomeUnico(diretorio, pasta.nome, true) + '/';

        entradas.push({ nome: destino });

        const [arquivos] = await pool.query(
            'SELECT * FROM arquivos WHERE pasta_id = ? AND usuario_id = ? AND excluido_em IS NULL',
            [pasta.id, usuarioId]
        );

        for (const arquivo of arquivos) {
            await adicionarArquivo(arquivo, destino);
        }

        const [subpastas] = await pool.query(
            'SELECT * FROM pastas WHERE pasta_pai_id = ? AND usuario_id = ? AND excluido_em IS NULL',
            [pasta.id, usuarioId]
        );

        for (const subpasta of subpastas) {
            await adicionarPasta(subpasta, destino);
        }
    }

    if (downloadsEmPreparacao.has(usuarioId)) {
        return res.status(429).json({
            error: 'Já existe um download sendo preparado.'
        });
    }

    if (downloadsTemporarios.size + downloadsEmPreparacao.size >= limiteDownloadsTemporarios) {
        return res.status(503).json({
            error: 'Servidor ocupado. Tente novamente em instantes.'
        });
    }

    downloadsEmPreparacao.add(usuarioId);

    let archive;
    let diretorioTemporario;
    let nomeZip = 'arquivos-selecionados.zip';

    try {
        for (const item of itens) {
            if (!item || !['arquivos', 'pastas'].includes(item.tipo) ||
                !Number.isSafeInteger(item.id) || item.id <= 0) {
                return res.status(400).json({ error: 'Item inválido' });
            }

            const tabela = item.tipo === 'pastas' ? 'pastas' : 'arquivos';

            const [linhas] = await pool.query(
                `SELECT * FROM ${tabela} WHERE id = ? AND usuario_id = ? AND excluido_em IS NULL`,
                [item.id, usuarioId]
            );

            if (!linhas.length) {
                return res.status(403).json({ error: 'Item indisponível ou acesso negado' });
            }

            if (item.tipo === 'pastas') {
                if (itens.length === 1) {
                    nomeZip = nomeSeguro(linhas[0].nome) + '.zip';
                }

                await adicionarPasta(linhas[0], '');
            } else {
                await adicionarArquivo(linhas[0], '');
            }
        }

        const os = require('os');
        const { pipeline } = require('stream/promises');

        diretorioTemporario = await fs.promises.mkdtemp(
            path.join(os.tmpdir(), 'organizador-zip-')
        );

        const caminhoZip = path.join(diretorioTemporario, 'download.zip');

        archive = archiver('zip', {
            zlib: { level: 3 }
        });

        const output = fs.createWriteStream(caminhoZip);

        archive.on('warning', erro => {
            archive.destroy(erro);
        });

        const gravacao = pipeline(archive, output);

        try {
            for (const entrada of entradas) {
                if (entrada.origem) {
                    archive.file(entrada.origem, {
                        name: entrada.nome
                    });
                } else {
                    archive.append(Buffer.alloc(0), {
                        name: entrada.nome,
                        type: 'directory'
                    });
                }
            }

            await Promise.all([
                gravacao,
                archive.finalize()
            ]);
        } catch (erro) {
            archive.destroy();
            output.destroy();
            await gravacao.catch(() => {});
            throw erro;
        }

        const info = await fs.promises.stat(caminhoZip);

        if (res.destroyed) return;

        const token = require('crypto').randomBytes(32).toString('hex');

        downloadsTemporarios.set(token, {
            caminho: caminhoZip,
            diretorio: diretorioTemporario,
            nome: nomeZip,
            usuarioId,
            expiraEm: Date.now() + validadeDownload
        });

        diretorioTemporario = null;

        res.setHeader('Cache-Control', 'private, no-store');

        return res.json({
            url: '/api/downloads/temporario/' + token,
            nome: nomeZip,
            tamanho: info.size,
            validade: validadeDownload
        });

    } catch (erro) {
        console.error('Erro no download ZIP:', erro);

        if (archive && !archive.destroyed) {
            archive.destroy();
        }

        if (!res.headersSent && !res.destroyed) {
            res.removeHeader('Content-Disposition');
            res.removeHeader('Content-Length');
            res.status(500).json({
                error: 'Não foi possível gerar o ZIP'
            });
        } else if (!res.destroyed) {
            res.destroy();
        }
    } finally {
        downloadsEmPreparacao.delete(usuarioId);

        if (diretorioTemporario) {
            await fs.promises.rm(diretorioTemporario, {
                recursive: true,
                force: true
            }).catch(erro => {
                console.error('Erro ao limpar ZIP temporário:', erro);
            });
        }
    }
});

app.get('/api/pastas/:id/download', authMiddleware, permissoes.pastaGuard('id', 'ler'), async (req, res) => {
    const pastaId = req.params.id;
    const usuarioId = req.usuario.id;
    
    try {
        const [pastas] = await pool.query('SELECT * FROM pastas WHERE id = ?', [pastaId]);
        
        if (pastas.length === 0) {
            return res.status(404).json({ error: 'Pasta não encontrada' });
        }
        
        const pasta = pastas[0];
        
        const tempDir = path.join(__dirname, 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }
        
        const tempZipPath = path.join(tempDir, `${Date.now()}_${pasta.nome.replace(/[^a-z0-9]/gi, '_')}.zip`);
        const output = fs.createWriteStream(tempZipPath);
        const archive = archiver('zip', { 
            zlib: { level: 9 },
            store: true 
        });
        
        archive.on('error', (err) => {
            console.error('Archive error:', err);
            if (fs.existsSync(tempZipPath)) {
                fs.unlinkSync(tempZipPath);
            }
            if (!res.headersSent) {
                res.status(500).json({ error: 'Erro ao criar ZIP' });
            }
        });
        
        archive.pipe(output);
        
        const adicionarConteudo = async (pastaIdAtual, caminhoAtual) => {
            const [arquivos] = await pool.query(
                'SELECT * FROM arquivos WHERE pasta_id = ? AND excluido_em IS NULL', 
                [pastaIdAtual]
            );
            
            for (const arquivo of arquivos) {
                const caminhoArquivo = path.join(__dirname, 'uploads', arquivo.nome_arquivo);
                
                if (fs.existsSync(caminhoArquivo)) {
                    try {
                        archive.file(caminhoArquivo, { 
                            name: path.join(caminhoAtual, arquivo.nome_original)
                        });
                        console.log(`Adicionado: ${arquivo.nome_original}`);
                    } catch (err) {
                        console.error(`Erro ao adicionar arquivo ${arquivo.nome_original}:`, err);
                    }
                } else {
                    console.log(`Arquivo não encontrado: ${caminhoArquivo}`);
                }
            }
            
            const [subPastas] = await pool.query(
                'SELECT * FROM pastas WHERE pasta_pai_id = ? AND excluido_em IS NULL', 
                [pastaIdAtual]
            );
            for (const subPasta of subPastas) {
                const novoCaminho = path.join(caminhoAtual, subPasta.nome);
                archive.append('', { name: novoCaminho + '/' });
                await adicionarConteudo(subPasta.id, novoCaminho);
            }
        };
        
        await adicionarConteudo(pastaId, pasta.nome);
        
        await archive.finalize();
        
        output.on('close', () => {
            console.log(`ZIP criado: ${tempZipPath} (${archive.pointer()} bytes)`);
            
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(pasta.nome)}.zip"`);
            res.setHeader('Content-Length', fs.statSync(tempZipPath).size);
            res.setHeader('Cache-Control', 'no-cache');
            
            const fileStream = fs.createReadStream(tempZipPath);
            fileStream.pipe(res);
            
            fileStream.on('end', () => {
                fs.unlink(tempZipPath, (err) => {
                    if (err) console.error('Erro ao remover temp:', err);
                });
            });
            
            fileStream.on('error', (err) => {
                console.error('Erro ao enviar arquivo:', err);
                if (!res.headersSent) {
                    res.status(500).json({ error: 'Erro ao enviar arquivo' });
                }
            });
        });
        
    } catch (error) {
        console.error('Erro ao baixar pasta:', error);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Erro ao baixar pasta: ' + error.message });
        }
    }
});

app.post('/api/pastas', authMiddleware, permissoes.criarPasta, async (req, res) => {
    try {
        const { nome, pasta_pai_id } = req.body;
        let usuario_id = req.usuario.id;

        if (pasta_pai_id) {
            const [pais] = await pool.query(
                'SELECT usuario_id FROM pastas WHERE id = ? AND excluido_em IS NULL',
                [pasta_pai_id]
            );

            if (!pais.length) {
                return res.status(404).json({ error: 'Pasta superior indisponível' });
            }

            usuario_id = pais[0].usuario_id;
        }
        
        if (!usuario_id || !nome) {
            return res.status(400).json({ error: 'Usuário e nome são obrigatórios' });
        }
        
        const [result] = await pool.query(
            'INSERT INTO pastas (usuario_id, nome, pasta_pai_id) VALUES (?, ?, ?)',
            [usuario_id, nome, pasta_pai_id || null]
        );
        
        res.status(201).json({ 
            message: 'Pasta criada com sucesso',
            pasta: { id: result.insertId, nome, pasta_pai_id }
        });
    } catch (error) {
        console.error('Erro ao criar pasta:', error);
        res.status(500).json({ error: 'Erro ao criar pasta' });
    }
});

app.get('/api/pasta/:pasta_id/info', authMiddleware, permissoes.pastaGuard('pasta_id', 'ler'), async (req, res) => {
    try {
        const pasta_id = req.params.pasta_id;
        const usuario_id = req.usuario.id;
        
        const [pastas] = await pool.query(
            'SELECT * FROM pastas WHERE id = ?',
            [pasta_id]
        );
        
        if (pastas.length === 0) {
            return res.status(404).json({ error: 'Pasta não encontrada' });
        }
        
        const pasta = pastas[0];
        const permissao = await permissoes.pasta(pasta_id, usuario_id);

        res.json({ pasta, permissao });
        
    } catch (error) {
        console.error('Erro ao buscar info da pasta:', error);
        res.status(500).json({ error: 'Erro ao buscar informações' });
    }
});

app.get('/api/pastas/:usuario_id', authMiddleware, permissoes.usuario('usuario_id'), async (req, res) => {
    try {
        const [pastas] = await pool.query(
            'SELECT * FROM pastas WHERE usuario_id = ? AND excluido_em IS NULL ORDER BY nome',
            [req.params.usuario_id]
        );
        res.json(pastas);
    } catch (error) {
        console.error('Erro ao listar pastas:', error);
        res.status(500).json({ error: 'Erro ao listar pastas' });
    }
});

app.get('/api/pasta/:pasta_id/conteudo', authMiddleware, permissoes.pastaGuard('pasta_id', 'ler'), async (req, res) => {
    try {
        const pasta_id = req.params.pasta_id;
        const todasSubpastas = [];
        const visitados = new Set([Number(pasta_id)]);
        let fila = [Number(pasta_id)];
        while (fila.length) {
            const proxima = [];
            for (let i = 0; i < fila.length; i += 200) {
                const lote = fila.slice(i, i + 200);
                const [filhas] = await pool.query(`SELECT * FROM pastas WHERE pasta_pai_id IN (${lote.map(() => '?').join(',')}) AND excluido_em IS NULL ORDER BY nome`, lote);
                for (const filha of filhas) {
                    if (visitados.has(Number(filha.id))) continue;
                    visitados.add(Number(filha.id));
                    todasSubpastas.push(filha);
                    proxima.push(filha.id);
                }
            }
            fila = proxima;
        }
        const todosArquivos = [];
        const ids = [...visitados];
        for (let i = 0; i < ids.length; i += 200) {
            const lote = ids.slice(i, i + 200);
            const [arquivos] = await pool.query(`SELECT * FROM arquivos WHERE pasta_id IN (${lote.map(() => '?').join(',')}) AND excluido_em IS NULL`, lote);
            todosArquivos.push(...arquivos);
        }
        todosArquivos.sort((a, b) => new Date(b.data_upload) - new Date(a.data_upload));

        res.json({ pastas: todasSubpastas, arquivos: todosArquivos });
    } catch (error) {
        console.error('Erro ao buscar conteúdo:', error);
        res.status(500).json({ error: 'Erro ao buscar conteúdo' });
    }
});


async function prepararOrdemArquivos() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS ordem_arquivos (
            usuario_id INT NOT NULL,
            pasta_chave VARCHAR(32) NOT NULL,
            ordem LONGTEXT NOT NULL,
            PRIMARY KEY (usuario_id, pasta_chave)
        )
    `);
}

app.get('/api/ordem-arquivos', authMiddleware, async (req, res) => {
    try {
        await prepararOrdemArquivos();

        const [linhas] = await pool.query(
            'SELECT pasta_chave, ordem FROM ordem_arquivos WHERE usuario_id = ?',
            [req.usuario.id]
        );

        res.json(Object.fromEntries(
            linhas.map(linha => [linha.pasta_chave, JSON.parse(linha.ordem)])
        ));
    } catch {
        res.status(500).json({ message: 'Erro ao carregar ordenação' });
    }
});

app.put('/api/ordem-arquivos', authMiddleware, async (req, res) => {
    const { pasta_id, ids } = req.body;
    const usuarioId = req.usuario.id;

    if (
        (pasta_id !== null && (!Number.isSafeInteger(pasta_id) || pasta_id <= 0)) ||
        !Array.isArray(ids) ||
        ids.length > 10000 ||
        ids.some(id => !Number.isSafeInteger(id) || id <= 0) ||
        new Set(ids).size !== ids.length
    ) {
        return res.status(400).json({ message: 'Ordenação inválida' });
    }

    try {
        await prepararOrdemArquivos();

        if (pasta_id !== null) {
            const [pastas] = await pool.query(
                'SELECT id FROM pastas WHERE id = ? AND usuario_id = ? AND excluido_em IS NULL',
                [pasta_id, usuarioId]
            );

            if (!pastas.length) {
                return res.status(403).json({ message: 'Pasta indisponível' });
            }
        }

        const [arquivos] = await pool.query(
            'SELECT id FROM arquivos WHERE usuario_id = ? AND pasta_id <=> ? AND excluido_em IS NULL',
            [usuarioId, pasta_id]
        );

        const permitidos = new Set(arquivos.map(a => Number(a.id)));

        if (ids.some(id => !permitidos.has(id))) {
            return res.status(409).json({ message: 'O conteúdo da pasta foi alterado' });
        }

        await pool.query(
            `INSERT INTO ordem_arquivos (usuario_id, pasta_chave, ordem)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE ordem = VALUES(ordem)`,
            [usuarioId, String(pasta_id ?? 'raiz'), JSON.stringify(ids)]
        );

        res.json({ sucesso: true });
    } catch {
        res.status(500).json({ message: 'Erro ao salvar ordenação' });
    }
});

app.put('/api/arquivos/:id/mover', authMiddleware, permissoes.arquivoGuard('proprietario'), permissoes.destino, async (req, res) => {
    try {
        const { pasta_id } = req.body;
        const { id } = req.params;
        await pool.query('UPDATE arquivos SET pasta_id = ? WHERE id = ?', [pasta_id || null, id]);
        
        res.json({ message: 'Arquivo movido com sucesso' });
    } catch (error) {
        console.error('Erro ao mover arquivo:', error);
        res.status(500).json({ error: 'Erro ao mover arquivo' });
    }
});

app.put('/api/pastas/:id/mover', authMiddleware, async (req, res) => {
    let db;
    try {
        const id = Number(req.params.id);
        const destino = req.body.pasta_id === null ? null : Number(req.body.pasta_id);
        if (!Number.isSafeInteger(id) || id <= 0 || (destino !== null && (!Number.isSafeInteger(destino) || destino <= 0))) return res.status(400).json({error:'Destino inválido'});
        db = await pool.getConnection();
        await db.beginTransaction();
        const [rows] = await db.query('SELECT id, nome, pasta_pai_id, excluido_em FROM pastas WHERE usuario_id=? ORDER BY id FOR UPDATE',[req.usuario.id]);
        const mapa = new Map(rows.map(p=>[p.id,p]));
        const origem = mapa.get(id);
        const vistos = new Set([id]);
        if (!origem || origem.excluido_em) throw Object.assign(new Error('Pasta indisponível'),{status:403});
        for (let atual=destino; atual!==null;) {
            const p=mapa.get(atual);
            if (!p || p.excluido_em || vistos.has(atual)) throw Object.assign(new Error('Destino inválido'),{status:409});
            vistos.add(atual); atual=p.pasta_pai_id;
        }
        if (rows.some(p=>p.id!==id && p.pasta_pai_id===destino && p.nome.toLowerCase()===origem.nome.toLowerCase())) throw Object.assign(new Error('Já existe uma pasta com esse nome'),{status:409});
        await db.query('UPDATE pastas SET pasta_pai_id=? WHERE id=? AND usuario_id=?',[destino,id,req.usuario.id]);
        await db.commit();
        res.json({message:'Pasta movida com sucesso'});
    } catch(e) {
        if(db) await db.rollback().catch(()=>{});
        res.status(e.status || 500).json({error:e.status ? e.message : 'Não foi possível mover a pasta'});
    } finally { if(db) db.release(); }
});

app.put('/api/pastas/:id', authMiddleware, permissoes.pastaGuard('id', 'editar'), async (req, res) => {
    try {
        const { nome } = req.body;
        const { id } = req.params;
        
        await pool.query('UPDATE pastas SET nome = ? WHERE id = ?', [nome, id]);
        
        res.json({ message: 'Pasta renomeada com sucesso' });
    } catch (error) {
        console.error('Erro ao renomear pasta:', error);
        res.status(500).json({ error: 'Erro ao renomear pasta' });
    }
});

app.delete('/api/pastas/:id', authMiddleware, lixeira.excluir('pastas'));

app.put('/api/pastas/:id/favoritar', authMiddleware, permissoes.pastaGuard('id', 'proprietario'), async (req, res) => {
    try {
        const { favorito } = req.body;
        await pool.query('UPDATE pastas SET favorito = ? WHERE id = ?', [favorito, req.params.id]);
        res.json({ message: 'Pasta atualizada com sucesso' });
    } catch (error) {
        console.error('Erro ao favoritar pasta:', error);
        res.status(500).json({ error: 'Erro ao favoritar pasta' });
    }
});

app.put('/api/arquivos/:id/favoritar', authMiddleware, permissoes.arquivoGuard('editar'), async (req, res) => {
    try {
        const { favorito } = req.body;
        await pool.query('UPDATE arquivos SET favorito = ? WHERE id = ?', [favorito, req.params.id]);
        res.json({ message: 'Arquivo atualizado com sucesso' });
    } catch (error) {
        console.error('Erro ao favoritar arquivo:', error);
        res.status(500).json({ error: 'Erro ao favoritar arquivo' });
    }
});

app.post('/api/compartilhar', authMiddleware, permissoes.pastaGuard('pasta_id', 'proprietario'), permissoes.permissaoValida, async (req, res) => {
    try {
        console.log('Body recebido:', req.body);
        
        const { pasta_id, email_compartilhado, permissao } = req.body;
        
        if (!pasta_id || !email_compartilhado || !permissao) {
            return res.status(400).json({ error: 'Dados incompletos', recebido: req.body });
        }
        
        const pastaId = parseInt(pasta_id);
        
        if (isNaN(pastaId)) {
            return res.status(400).json({ error: 'ID da pasta inválido' });
        }
        const [usuarios] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email_compartilhado]);
        
        if (usuarios.length === 0) {
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }
        
        const usuario_compartilhado_id = usuarios[0].id;
        
        const [existente] = await pool.query(
            'SELECT * FROM compartilhamentos WHERE pasta_id = ? AND usuario_compartilhado_id = ?', 
            [pastaId, usuario_compartilhado_id]
        );
        
        if (existente.length > 0) {
            await pool.query(
                'UPDATE compartilhamentos SET permissao = ? WHERE pasta_id = ? AND usuario_compartilhado_id = ?', 
                [permissao, pastaId, usuario_compartilhado_id]
            );
            res.json({ message: 'Permissão atualizada com sucesso' });
        } else {
            await pool.query(
                'INSERT INTO compartilhamentos (pasta_id, usuario_compartilhado_id, permissao) VALUES (?, ?, ?)', 
                [pastaId, usuario_compartilhado_id, permissao]
            );
            res.json({ message: 'Pasta compartilhada com sucesso' });
        }
    } catch (error) {
        console.error('Erro detalhado:', error);
        res.status(500).json({ error: 'Erro interno: ' + error.message });
    }
});

app.get('/api/compartilhados-por-mim/:usuario_id', authMiddleware, permissoes.usuario('usuario_id'), async (req, res) => {
    try {
        const [compartilhamentos] = await pool.query(`
            SELECT 
                c.id,
                c.pasta_id,
                c.permissao,
                p.nome as pasta_nome,
                u.email as usuario_email,
                u.id as usuario_id
            FROM compartilhamentos c
            JOIN pastas p ON c.pasta_id = p.id
            JOIN usuarios u ON c.usuario_compartilhado_id = u.id
            WHERE p.usuario_id = ? AND p.excluido_em IS NULL
            ORDER BY p.nome, u.email
        `, [req.params.usuario_id]);
        
        res.json(compartilhamentos);
    } catch (error) {
        console.error('Erro ao listar compartilhamentos feitos:', error);
        res.status(500).json({ error: 'Erro ao listar compartilhamentos' });
    }
});

app.put('/api/compartilhamentos/:pasta_id/:usuario_id', authMiddleware, permissoes.pastaGuard('pasta_id', 'proprietario'), permissoes.permissaoValida, async (req, res) => {
    try {
        const { pasta_id, usuario_id } = req.params;
        const { permissao } = req.body;
        
        console.log('Atualizando permissão:', { pasta_id, usuario_id, permissao });
        
        const [result] = await pool.query(
            'UPDATE compartilhamentos SET permissao = ? WHERE pasta_id = ? AND usuario_compartilhado_id = ?',
            [permissao, pasta_id, usuario_id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Compartilhamento não encontrado' });
        }
        
        res.json({ message: 'Permissão atualizada com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar compartilhamento' });
    }
});

app.delete('/api/compartilhamentos/id/:id', authMiddleware, permissoes.compartilhamento, async (req, res) => {
    try {
        await req.capturarCompartilhamento?.();
        const { id } = req.params;
        
        const [result] = await pool.query(
            'DELETE FROM compartilhamentos WHERE id = ?', 
            [id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Compartilhamento não encontrado' });
        }
        
        res.json({ message: 'Compartilhamento removido com sucesso' });
    } catch (error) {
        console.error('Erro ao remover compartilhamento:', error);
        res.status(500).json({ error: 'Erro ao remover compartilhamento' });
    }
});

app.get('/api/compartilhados/:us_id', authMiddleware, permissoes.usuario('us_id'), async (req, res) => {
    try {
        const [pastas] = await pool.query(`
            SELECT 
                p.*,
                c.id as compartilhamento_id,
                c.permissao,
                u.email as proprietario_email
            FROM compartilhamentos c
            JOIN pastas p ON c.pasta_id = p.id
            JOIN usuarios u ON p.usuario_id = u.id
            WHERE c.usuario_compartilhado_id = ? AND p.excluido_em IS NULL
        `, [req.params.us_id]);
        
        res.json(pastas);
    } catch (error) {
        console.error('Erro ao listar compartilhados:', error);
        res.status(500).json({ error: 'Erro ao listar compartilhados' });
    }
});

app.delete('/api/compartilhamentos/:pasta_id', authMiddleware, async (req, res) => {
    try {
        await req.capturarCompartilhamento?.();
        const pasta_id = Number(req.params.pasta_id);
        const solicitante = Number(req.usuario.id);
        const usuario_id = Number(req.query.usuario_id ?? solicitante);

        if (
            !Number.isSafeInteger(pasta_id) || pasta_id <= 0 ||
            !Number.isSafeInteger(usuario_id) || usuario_id <= 0
        ) {
            return res.status(400).json({ error: 'Identificação inválida' });
        }

        const [pastas] = await pool.query(
            'SELECT usuario_id FROM pastas WHERE id = ? AND excluido_em IS NULL',
            [pasta_id]
        );

        if (!pastas.length) {
            return res.status(404).json({ error: 'Pasta não encontrada' });
        }

        const proprietario = Number(pastas[0].usuario_id);

        if (solicitante !== proprietario && solicitante !== usuario_id) {
            return res.status(403).json({ error: 'Sem permissão para remover este compartilhamento' });
        }

        const [result] = await pool.query(
            'DELETE FROM compartilhamentos WHERE pasta_id = ? AND usuario_compartilhado_id = ?',
            [pasta_id, usuario_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Compartilhamento não encontrado' });
        }

        res.json({ message: 'Compartilhamento removido com sucesso' });
    } catch (error) {
        console.error('Erro ao remover compartilhamento:', error);
        res.status(500).json({ error: 'Erro ao remover compartilhamento' });
    }
});

app.put('/api/usuarios/:id', authMiddleware, permissoes.usuario('id'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nome, email, senha } = req.body;
        
        const [existe] = await pool.query('SELECT * FROM usuarios WHERE email = ? AND id != ?', [email, id]);
        
        if (existe.length > 0) {
            return res.status(400).json({ error: 'Email já está em uso' });
        }
        
        if (senha) {
            const saltRounds = 10;
            const senhaCriptografada = await bcrypt.hash(senha, saltRounds);
            await pool.query('UPDATE usuarios SET nome = ?, email = ?, senha = ? WHERE id = ?', [nome, email, senhaCriptografada, id]);
        } else {
            await pool.query('UPDATE usuarios SET nome = ?, email = ? WHERE id = ?', [nome, email, id]);
        }
        
        res.json({ message: 'Perfil atualizado com sucesso' });
    } catch (error) {
        console.error('Erro ao atualizar usuário:', error);
        res.status(500).json({ error: 'Erro ao atualizar perfil' });
    }
});

app.get('/api/admin/usuarios', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [usuarios] = await pool.query('SELECT id, nome, email, tipo, status, inativacao_justificativa, data_criacao FROM usuarios');
        res.json(usuarios);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar usuários' });
    }
});

app.get('/api/admin/arquivos', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [arquivos] = await pool.query('SELECT * FROM arquivos');
        res.json(arquivos);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar arquivos' });
    }
});

app.get('/api/admin/pastas', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [pastas] = await pool.query('SELECT * FROM pastas');
        res.json(pastas);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar pastas' });
    }
});

app.put('/api/admin/usuarios/:id/tornar-admin', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        await pool.query('UPDATE usuarios SET tipo = "admin" WHERE id = ?', [req.params.id]);
        res.json({ message: 'Usuário promovido a admin' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao promover usuário' });
    }
});

app.delete('/api/admin/usuarios/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM usuarios WHERE id = ? AND tipo != "admin"', [req.params.id]);
        res.json({ message: 'Usuário deletado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao deletar usuário' });
    }
});

app.use('/api/admin', require('./routes/administracao')(pool, authMiddleware, adminMiddleware));

app.get('/favicon.ico', async (req, res) => {
    try {
        const [config] = await pool.query(
            'SELECT favicon, updated_at FROM configuracoes WHERE id = 1'
        );
        
        if (config.length > 0 && config[0].favicon && config[0].favicon.length > 0) {
            const updatedAt = config[0].updated_at.getTime();
            
            res.setHeader('Content-Type', config[0].favicon.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'image/png' : 'image/x-icon');
            res.setHeader('Cache-Control', 'no-cache, must-revalidate'); 
            res.setHeader('ETag', `"${updatedAt}"`); 
            res.setHeader('Last-Modified', new Date(updatedAt).toUTCString());
            
            return res.send(config[0].favicon);
        } else {
            res.status(204).end();
        }
    } catch (error) {
        console.error('Erro ao servir favicon:', error);
        res.status(500).end();
    }
});

lixeira.iniciar().then(duplicados.iniciar).then(versoesLinks.iniciar).then(linksPastas.iniciar).then(produtividade.iniciar).then(lixeira.iniciarLimpeza).then(() => app.listen(PORT, HOST, () => {
    console.log(`✅ Servidor rodando na porta ${PORT}`);
})).catch(error => { console.error(error); process.exit(1); });
