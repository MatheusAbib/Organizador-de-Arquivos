const archiver = require('archiver');
const os = require('os');
const { pipeline } = require('stream/promises');

const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { rateLimit } = require('express-rate-limit');

module.exports = (pool, auth) => {
    const router = express.Router();

    const chaveLinks = () => {
        const segredo = process.env.LINKS_ENCRYPTION_KEY;

        if (!segredo || !/^[a-f0-9]{64}$/i.test(segredo)) {
            throw new Error('LINKS_ENCRYPTION_KEY inválida ou ausente');
        }

        return Buffer.from(segredo, 'hex');
    };

    const criptografarToken = token => {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv('aes-256-gcm', chaveLinks(), iv);
        const dados = Buffer.concat([
            cipher.update(token, 'utf8'),
            cipher.final()
        ]);

        return [
            iv.toString('hex'),
            cipher.getAuthTag().toString('hex'),
            dados.toString('hex')
        ].join(':');
    };

    const recuperarToken = valor => {
        if (!valor) return null;

        try {
            const [iv, tag, dados] = valor.split(':');
            const decipher = crypto.createDecipheriv(
                'aes-256-gcm',
                chaveLinks(),
                Buffer.from(iv, 'hex')
            );

            decipher.setAuthTag(Buffer.from(tag, 'hex'));

            const token = Buffer.concat([
                decipher.update(Buffer.from(dados, 'hex')),
                decipher.final()
            ]).toString('utf8');

            return /^[a-f0-9]{64}$/.test(token) ? token : null;
        } catch {
            return null;
        }
    };

    const iniciar = async () => {
        chaveLinks();
        await pool.query(`
            CREATE TABLE IF NOT EXISTS links_pastas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                pasta_id INT NOT NULL,
                token_hash CHAR(64) CHARACTER SET ascii NOT NULL UNIQUE,
                permitir_download TINYINT NOT NULL DEFAULT 0,
                expira_em DATETIME NULL,
                revogado TINYINT NOT NULL DEFAULT 0,
                criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (pasta_id) REFERENCES pastas(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        const [colunas] = await pool.query(
            "SHOW COLUMNS FROM links_pastas LIKE 'token_criptografado'"
        );

        if (!colunas.length) {
            await pool.query(
                'ALTER TABLE links_pastas ADD COLUMN token_criptografado VARCHAR(255) NULL AFTER token_hash'
            );
        }

    };

    const digest = token => crypto.createHash('sha256').update(token).digest('hex');

    const falhar = (status, message) => {
        throw Object.assign(new Error(message), { status });
    };

    const tratar = fn => async (req, res) => {
        res.set({
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
            'X-Content-Type-Options': 'nosniff'
        });

        try {
            await fn(req, res);
        } catch (e) {
            if (!res.headersSent) {
                res.status(e.status || 500).json({
                    error: e.status ? e.message : 'Não foi possível concluir a operação'
                });
            }
        }
    };

    const dono = async req => {
        const [r] = await pool.query(
            'SELECT id, nome, usuario_id FROM pastas WHERE id=? AND usuario_id=? AND excluido_em IS NULL',
            [req.params.id, req.usuario.id]
        );

        if (!r.length) falhar(404, 'Pasta indisponível');

        return r[0];
    };

    const configuracao = body => {
        const dias = body.dias;

        if (![null, 1, 7, 30].includes(dias)) {
            falhar(400, 'Validade inválida');
        }

        if (typeof body.permitir_download !== 'boolean') {
            falhar(400, 'Permissão inválida');
        }

        return [Number(body.permitir_download), dias];
    };

    router.get('/links-pastas/:id', auth, tratar(async (req, res) => {
        const pasta = await dono(req);

        const [links] = await pool.query(
            'SELECT id, permitir_download, expira_em, revogado, criado_em, token_criptografado FROM links_pastas WHERE pasta_id=? ORDER BY id DESC',
            [pasta.id]
        );

        res.json(links.map(({ token_criptografado, ...link }) => ({
            ...link,
            token: link.revogado ? null : recuperarToken(token_criptografado)
        })));
    }));

    router.post('/links-pastas/:id', auth, tratar(async (req, res) => {
        const pasta = await dono(req);
        const [download, dias] = configuracao(req.body || {});
        const token = crypto.randomBytes(32).toString('hex');

        const [resultado] = await pool.query(
            'INSERT INTO links_pastas (pasta_id, token_hash, token_criptografado, permitir_download, expira_em) VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
            [pasta.id, digest(token), criptografarToken(token), download, dias]
        );

        res.status(201).json({
            id: resultado.insertId,
            token
        });
    }));

    router.put('/links-pastas/:id/:link', auth, tratar(async (req, res) => {
        const pasta = await dono(req);
        const [download, dias] = configuracao(req.body || {});

        const [resultado] = await pool.query(
            'UPDATE links_pastas SET permitir_download=?, expira_em=DATE_ADD(NOW(), INTERVAL ? DAY) WHERE id=? AND pasta_id=? AND revogado=0',
            [download, dias, req.params.link, pasta.id]
        );

        if (!resultado.affectedRows) falhar(404, 'Link indisponível');

        res.json({ message: 'Permissões atualizadas' });
    }));

    router.delete('/links-pastas/:id/:link', auth, tratar(async (req, res) => {
        const pasta = await dono(req);

        await pool.query(
            'UPDATE links_pastas SET revogado=1, token_criptografado=NULL WHERE id=? AND pasta_id=?',
            [req.params.link, pasta.id]
        );

        res.json({ message: 'Link revogado' });
    }));

    const limite = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 300,
        standardHeaders: true,
        legacyHeaders: false
    });

    const validarLink = async req => {
        const token = req.params.token;

        if (!/^[a-f0-9]{64}$/.test(token)) {
            falhar(404, 'Link indisponível');
        }

        const [r] = await pool.query(`
            SELECT l.pasta_id, l.permitir_download, l.expira_em,
                   p.usuario_id, p.nome, u.nome AS responsavel
            FROM links_pastas l
            JOIN pastas p ON p.id=l.pasta_id
            JOIN usuarios u ON u.id=p.usuario_id
            WHERE l.token_hash=?
              AND l.revogado=0
              AND (l.expira_em IS NULL OR l.expira_em>NOW())
              AND p.excluido_em IS NULL
              AND u.status='ativo'
        `, [digest(token)]);

        if (!r.length) falhar(404, 'Link inválido, expirado ou revogado');

        return r[0];
    };

    const validarPasta = async (link, id) => {
        const caminho = [];
        const vistos = new Set();
        let atual = Number(id);

        while (Number.isSafeInteger(atual) && atual > 0 && !vistos.has(atual)) {
            vistos.add(atual);

            const [r] = await pool.query(
                'SELECT id, nome, pasta_pai_id FROM pastas WHERE id=? AND usuario_id=? AND excluido_em IS NULL',
                [atual, link.usuario_id]
            );

            if (!r.length) break;

            caminho.unshift({ id: r[0].id, nome: r[0].nome });

            if (String(atual) === String(link.pasta_id)) {
                return caminho;
            }

            atual = Number(r[0].pasta_pai_id);
        }

        falhar(403, 'Pasta fora do compartilhamento');
    };

    router.get('/pasta-publica/:token', limite, tratar(async (req, res) => {
        const link = await validarLink(req);
        const id = req.query.pasta ?? link.pasta_id;
        const caminho = await validarPasta(link, id);

        const [pastas] = await pool.query(
            'SELECT id, nome FROM pastas WHERE pasta_pai_id=? AND usuario_id=? AND excluido_em IS NULL ORDER BY nome',
            [id, link.usuario_id]
        );

        const [arquivos] = await pool.query(
            'SELECT id, nome_original, tipo_arquivo, tamanho FROM arquivos WHERE pasta_id=? AND usuario_id=? AND excluido_em IS NULL ORDER BY nome_original',
            [id, link.usuario_id]
        );

        res.json({
            nome: link.nome,
            responsavel: link.responsavel,
            expira_em: link.expira_em,
            permitir_download: Boolean(link.permitir_download),
            caminho,
            pastas,
            arquivos
        });
    }));

    router.get('/pasta-publica/:token/arquivo/:arquivo', limite, tratar(async (req, res) => {
        const link = await validarLink(req);

        const [r] = await pool.query(
            'SELECT id, pasta_id, nome_arquivo, nome_original FROM arquivos WHERE id=? AND usuario_id=? AND excluido_em IS NULL',
            [req.params.arquivo, link.usuario_id]
        );

        if (!r.length) falhar(404, 'Arquivo indisponível');

        const arquivo = r[0];

        await validarPasta(link, arquivo.pasta_id);

        const nome = arquivo.nome_arquivo;

        if (!nome || nome !== path.basename(nome) || /[\\/]/.test(nome) || nome.startsWith('.')) {
            falhar(404, 'Arquivo indisponível');
        }

        const origem = path.join(__dirname, '../uploads', nome);
        const info = await fs.promises.lstat(origem).catch(() => null);

        if (!info || !info.isFile()) falhar(404, 'Arquivo indisponível');

        if (req.query.download === '1') {
            if (!link.permitir_download) {
                falhar(403, 'Download não permitido');
            }

            return res.download(origem, arquivo.nome_original, {
                cacheControl: false,
                lastModified: false
            });
        }

        const tipos = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.webp': 'image/webp',
            '.pdf': 'application/pdf',
            '.txt': 'text/plain; charset=utf-8',
            '.csv': 'text/plain; charset=utf-8',
            '.bmp': 'image/bmp',
            '.avif': 'image/avif',
            '.ico': 'image/x-icon',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            '.xls': 'application/vnd.ms-excel',
            '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            '.json': 'text/plain; charset=utf-8',
            '.xml': 'text/plain; charset=utf-8',
            '.md': 'text/plain; charset=utf-8',
            '.log': 'text/plain; charset=utf-8'
        };

        const tipo = tipos[path.extname(nome).toLowerCase()];

        if (!tipo) falhar(415, 'Formato sem visualização pública disponível');

        res.set({
            'Content-Type': tipo,
            'Content-Disposition': 'inline',
            'Content-Security-Policy': "default-src 'none'; sandbox"
        });

        res.sendFile(origem, {
            cacheControl: false,
            lastModified: false
        });
    }));

    const preparacoesZip = new Set();
    const downloadsZip = new Map();
    const validadeZip = 10 * 60 * 1000;

    const limparZip = async diretorio => {
        await fs.promises.rm(diretorio, {
            recursive: true,
            force: true,
            maxRetries: 3,
            retryDelay: 500
        }).catch(() => {});
    };

    const intervaloZip = setInterval(() => {
        for (const [token, item] of downloadsZip) {
            if (item.expira <= Date.now()) {
                downloadsZip.delete(token);
                void limparZip(item.diretorio);
            }
        }
    }, 60000);

    intervaloZip.unref();

    const nomeSeguro = nome => {
        const seguro = String(nome)
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
            .replace(/[. ]+$/g, '');

        return seguro || 'item';
    };

    router.post('/pasta-publica/:token/zip', limite, tratar(async (req, res) => {
        const link = await validarLink(req);

        if (!link.permitir_download) {
            falhar(403, 'Download não permitido');
        }

        const pastaId = Number(req.body?.pasta ?? link.pasta_id);
        const caminho = await validarPasta(link, pastaId);
        const pasta = caminho[caminho.length - 1];
        const chave = digest(req.params.token);

        if (preparacoesZip.has(chave)) {
            falhar(429, 'Já existe um download em preparação');
        }

        if (preparacoesZip.size + downloadsZip.size >= 20) {
            falhar(503, 'Limite de downloads atingido. Tente novamente.');
        }

        preparacoesZip.add(chave);

        let diretorio = null;

        try {
            const entradas = [];
            const visitados = new Set();
            const nomes = new Set();
            const uploads = path.join(__dirname, '../uploads');

            function nomeUnico(base, nome, pasta = false) {
                const seguro = nomeSeguro(nome);
                const ext = pasta ? '' : path.extname(seguro);
                const prefixo = seguro.slice(0, seguro.length - ext.length);

                let resultado = base + seguro;
                let contador = 2;

                while (nomes.has(resultado.toLowerCase())) {
                    resultado = base + prefixo + ' (' + contador++ + ')' + ext;
                }

                nomes.add(resultado.toLowerCase());

                return resultado;
            }

            async function adicionarPasta(id, base, profundidade = 0) {
                if (profundidade > 100) {
                    falhar(400, 'Limite de subpastas excedido');
                }

                if (visitados.has(String(id))) return;

                visitados.add(String(id));

                if (entradas.length >= 10000) {
                    falhar(400, 'Limite de itens excedido');
                }

                await validarPasta(link, id);

                const [arquivos] = await pool.query(
                    'SELECT id, nome_arquivo, nome_original FROM arquivos WHERE pasta_id=? AND usuario_id=? AND excluido_em IS NULL',
                    [id, link.usuario_id]
                );

                for (const arquivo of arquivos) {
                    if (entradas.length >= 10000) {
                        falhar(400, 'Limite de itens excedido');
                    }

                    const nome = String(arquivo.nome_arquivo);

                    if (
                        nome !== path.basename(nome) ||
                        /[\\/]/.test(nome) ||
                        nome.startsWith('.')
                    ) {
                        falhar(404, 'Arquivo indisponível');
                    }

                    const origem = path.join(uploads, nome);
                    const info = await fs.promises.lstat(origem).catch(() => null);

                    if (!info || !info.isFile()) {
                        falhar(404, 'Arquivo indisponível');
                    }

                    entradas.push({
                        origem,
                        nome: nomeUnico(base, arquivo.nome_original)
                    });
                }

                const [subpastas] = await pool.query(
                    'SELECT id, nome FROM pastas WHERE pasta_pai_id=? AND usuario_id=? AND excluido_em IS NULL',
                    [id, link.usuario_id]
                );

                for (const subpasta of subpastas) {
                    if (entradas.length >= 10000) {
                        falhar(400, 'Limite de itens excedido');
                    }

                    const destino = nomeUnico(base, subpasta.nome, true) + '/';

                    entradas.push({ nome: destino });

                    await adicionarPasta(
                        subpasta.id,
                        destino,
                        profundidade + 1
                    );
                }
            }

            const raiz = nomeUnico('', pasta.nome, true) + '/';

            entradas.push({ nome: raiz });

            await adicionarPasta(pastaId, raiz);

            diretorio = await fs.promises.mkdtemp(
                path.join(os.tmpdir(), 'organizador-publico-')
            );

            const destino = path.join(diretorio, 'download.zip');

            const archive = archiver('zip', {
                zlib: { level: 3 }
            });

            const saida = fs.createWriteStream(destino);

            archive.on('warning', erro => archive.destroy(erro));

            const gravacao = pipeline(archive, saida);

            for (const entrada of entradas) {
                if (entrada.origem) {
                    archive.file(entrada.origem, {
                        name: entrada.nome
                    });
                } else {
                    archive.append(Buffer.alloc(0), {
                        name: entrada.nome
                    });
                }
            }

            await Promise.all([
                gravacao,
                archive.finalize()
            ]);

            const atualizado = await validarLink(req);

            if (!atualizado.permitir_download) {
                falhar(403, 'Download não permitido');
            }

            await validarPasta(atualizado, pastaId);

            if (res.destroyed) return;

            const token = crypto.randomBytes(32).toString('hex');
            const nome = nomeSeguro(pasta.nome) + '.zip';

            downloadsZip.set(token, {
                diretorio,
                caminho: destino,
                nome,
                pastaId,
                chave,
                expira: Date.now() + validadeZip
            });

            diretorio = null;

            res.json({
                url: `/api/pasta-publica/${req.params.token}/zip?download=${token}`,
                nome
            });
        } finally {
            preparacoesZip.delete(chave);

            if (diretorio) {
                await limparZip(diretorio);
            }
        }
    }));

    router.head('/pasta-publica/:token/zip', (req, res) => {
        res.sendStatus(405);
    });

    router.get('/pasta-publica/:token/zip', limite, tratar(async (req, res) => {
        const token = req.query.download;

        if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
            falhar(404, 'Download indisponível');
        }

        const item = downloadsZip.get(token);

        if (!item || item.chave !== digest(req.params.token)) {
            falhar(404, 'Download indisponível');
        }

        if (item.expira <= Date.now()) {
            downloadsZip.delete(token);
            await limparZip(item.diretorio);
            falhar(410, 'Download expirado');
        }

        try {
            const link = await validarLink(req);

            if (!link.permitir_download) {
                falhar(403, 'Download não permitido');
            }

            await validarPasta(link, item.pastaId);
        } catch (erro) {
            downloadsZip.delete(token);
            await limparZip(item.diretorio);
            throw erro;
        }

        if (downloadsZip.get(token) !== item) {
            falhar(404, 'Download indisponível');
        }

        downloadsZip.delete(token);

        res.download(item.caminho, item.nome, {
            acceptRanges: false,
            cacheControl: false,
            lastModified: false
        }, erro => {
            void limparZip(item.diretorio);

            if (erro && !res.headersSent) {
                res.status(500).json({
                    error: 'Não foi possível baixar a pasta'
                });
            } else if (erro && !res.destroyed) {
                res.destroy();
            }
        });
    }));

    return { router, iniciar };
};