const express = require('express');

module.exports = (pool, authMiddleware) => {
    const router = express.Router();
    const permissoes = require('../middleware/permissoes')(pool);

    async function iniciar() {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS personalizacao_pastas (
                usuario_id INT NOT NULL,
                pasta_id INT NOT NULL,
                cor VARCHAR(7) NULL,
                icone VARCHAR(30) NOT NULL DEFAULT 'pasta',
                fixada TINYINT NOT NULL DEFAULT 0,
                PRIMARY KEY (usuario_id, pasta_id)
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS cores_etiquetas (
                usuario_id INT NOT NULL,
                etiqueta VARCHAR(50) NOT NULL,
                cor VARCHAR(7) NOT NULL,
                PRIMARY KEY (usuario_id, etiqueta)
            ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
        `);
        await pool.query(`
            CREATE TABLE IF NOT EXISTS preferencias_arquivos (
                usuario_id INT PRIMARY KEY,
                visualizacao VARCHAR(10) NOT NULL DEFAULT 'grid',
                ordenacao VARCHAR(20) NOT NULL DEFAULT 'manual',
                fileiras INT NOT NULL DEFAULT 2
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS arquivos_recentes (
                usuario_id INT NOT NULL,
                arquivo_id INT NOT NULL,
                ultimo_acesso TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (usuario_id, arquivo_id)
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS arquivos_etiquetas (
                usuario_id INT NOT NULL,
                arquivo_id INT NOT NULL,
                etiqueta VARCHAR(50) NOT NULL,
                PRIMARY KEY (usuario_id, arquivo_id, etiqueta)
            ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
        `);
    }

    router.use(authMiddleware);

    const executar = fn => async (req, res) => {
        try {
            await fn(req, res);
        } catch (erro) {
            console.error('Erro de produtividade:', erro);
            res.status(500).json({ message: 'Não foi possível concluir a operação' });
        }
    };

    async function arquivoProprio(usuario, arquivo) {
        const [rows] = await pool.query(
            'SELECT id FROM arquivos WHERE id = ? AND usuario_id = ? AND excluido_em IS NULL',
            [arquivo, usuario]
        );

        return rows.length > 0;
    }

    router.get('/preferencias', executar(async (req, res) => {
        const [rows] = await pool.query(
            'SELECT visualizacao, ordenacao, fileiras FROM preferencias_arquivos WHERE usuario_id = ?',
            [req.usuario.id]
        );

        res.json(rows[0] || {
            visualizacao: 'grid',
            ordenacao: 'manual',
            fileiras: 2
        });
    }));

    router.put('/preferencias', executar(async (req, res) => {
        const { visualizacao, ordenacao, fileiras } = req.body;

        if (
            !['grid', 'lista'].includes(visualizacao) ||
            !['manual', 'nome-asc', 'nome-desc', 'data-desc', 'data-asc', 'tamanho-desc', 'tamanho-asc'].includes(ordenacao) ||
            !Number.isInteger(fileiras) || fileiras < 1 || fileiras > 20
        ) {
            return res.status(400).json({ message: 'Preferências inválidas' });
        }

        await pool.query(
            `INSERT INTO preferencias_arquivos (usuario_id, visualizacao, ordenacao, fileiras)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
             visualizacao = VALUES(visualizacao),
             ordenacao = VALUES(ordenacao),
             fileiras = VALUES(fileiras)`,
            [req.usuario.id, visualizacao, ordenacao, fileiras]
        );

        res.json({ sucesso: true });
    }));

    router.get('/recentes', executar(async (req, res) => {
        const [rows] = await pool.query(
            `SELECT r.arquivo_id, r.ultimo_acesso
             FROM arquivos_recentes r
             INNER JOIN arquivos a ON a.id = r.arquivo_id
             WHERE r.usuario_id = ?
             AND a.usuario_id = r.usuario_id
             AND a.excluido_em IS NULL
             ORDER BY r.ultimo_acesso DESC, r.arquivo_id DESC
             LIMIT 30`,
            [req.usuario.id]
        );

        res.json(rows);
    }));

    router.post('/recentes/:id', executar(async (req, res) => {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0 || !await arquivoProprio(req.usuario.id, id)) {
            return res.status(404).json({ message: 'Arquivo indisponível' });
        }

        await pool.query(
            `INSERT INTO arquivos_recentes (usuario_id, arquivo_id, ultimo_acesso)
             VALUES (?, ?, CURRENT_TIMESTAMP)
             ON DUPLICATE KEY UPDATE ultimo_acesso = CURRENT_TIMESTAMP`,
            [req.usuario.id, id]
        );

        res.json({ sucesso: true });
    }));

    router.delete('/recentes', executar(async (req, res) => {
        await pool.query(
            'DELETE FROM arquivos_recentes WHERE usuario_id = ?',
            [req.usuario.id]
        );

        res.json({ sucesso: true });
    }));

    router.get('/etiquetas', executar(async (req, res) => {
        const [rows] = await pool.query(
            `SELECT e.arquivo_id, e.etiqueta
             FROM arquivos_etiquetas e
             INNER JOIN arquivos a ON a.id = e.arquivo_id
             WHERE e.usuario_id = ?
             AND a.usuario_id = e.usuario_id
             AND a.excluido_em IS NULL
             ORDER BY e.etiqueta`,
            [req.usuario.id]
        );

        const resultado = {};

        for (const row of rows) {
            (resultado[row.arquivo_id] ||= []).push(row.etiqueta);
        }

        res.json(resultado);
    }));

    router.put('/etiquetas/:id', executar(async (req, res) => {
        const id = Number(req.params.id);
        const { etiquetas } = req.body;

        if (
            !Number.isSafeInteger(id) || id <= 0 ||
            !Array.isArray(etiquetas) || etiquetas.length > 20 ||
            etiquetas.some(e => typeof e !== 'string' || !e.trim() || e.trim().length > 50)
        ) {
            return res.status(400).json({ message: 'Etiquetas inválidas' });
        }

        if (!await arquivoProprio(req.usuario.id, id)) {
            return res.status(404).json({ message: 'Arquivo indisponível' });
        }

        const valores = [...new Set(etiquetas.map(e => e.trim().toLowerCase()))];
        const conexao = await pool.getConnection();

        try {
            await conexao.beginTransaction();

            await conexao.query(
                'DELETE FROM arquivos_etiquetas WHERE usuario_id = ? AND arquivo_id = ?',
                [req.usuario.id, id]
            );

            for (const etiqueta of valores) {
                await conexao.query(
                    'INSERT INTO arquivos_etiquetas (usuario_id, arquivo_id, etiqueta) VALUES (?, ?, ?)',
                    [req.usuario.id, id, etiqueta]
                );
            }

            await conexao.commit();
            res.json(valores);
        } catch (erro) {
            await conexao.rollback();
            throw erro;
        } finally {
            conexao.release();
        }
    }));

    const corValida = cor => typeof cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cor);

    const iconesPermitidos = [
        'pasta', 'documentos', 'trabalho', 'estudos', 'imagens',
        'musica', 'videos', 'codigo', 'arquivo', 'favorito',
        'pessoal', 'viagem', 'projetos', 'seguranca', 'financas',
        'calendario'
    ];

    router.get('/personalizacao', executar(async (req, res) => {
        const usuario = req.usuario.id;

        const [pastas] = await pool.query(
            `SELECT c.pasta_id, c.cor, c.icone, c.fixada, p.usuario_id
             FROM personalizacao_pastas c
             INNER JOIN pastas p ON p.id = c.pasta_id
             WHERE c.usuario_id = p.usuario_id
             AND p.excluido_em IS NULL`
        );

        const acessiveis = (await Promise.all(pastas.map(async p => {
            const permissao = await permissoes.pasta(p.pasta_id, usuario);

            if (!['proprietario', 'editar', 'visualizar'].includes(permissao)) {
                return null;
            }

            return [
                p.pasta_id,
                {
                    cor: p.cor,
                    icone: p.icone,
                    fixada: permissao === 'proprietario' && !!p.fixada
                }
            ];
        }))).filter(Boolean);

        const [etiquetas] = await pool.query(
            'SELECT etiqueta, cor FROM cores_etiquetas WHERE usuario_id = ?',
            [usuario]
        );

        res.json({
            pastas: Object.fromEntries(acessiveis),
            etiquetas: Object.fromEntries(etiquetas.map(e => [e.etiqueta, e.cor]))
        });
    }));

    router.put('/personalizacao/pastas/:id', executar(async (req, res) => {
        const id = Number(req.params.id);
        const usuario = req.usuario.id;
        const { cor, icone, fixada } = req.body;

        if (
            !Number.isSafeInteger(id) || id <= 0 ||
            (cor !== null && !corValida(cor)) ||
            !iconesPermitidos.includes(icone) ||
            typeof fixada !== 'boolean'
        ) {
            return res.status(400).json({ message: 'Personalização inválida' });
        }

        const permissao = await permissoes.pasta(id, usuario);

        if (!['proprietario', 'editar'].includes(permissao)) {
            return res.status(403).json({ message: 'Acesso negado' });
        }

        if (fixada && permissao !== 'proprietario') {
            return res.status(403).json({ message: 'Somente o proprietário pode fixar a pasta' });
        }

        const [resultado] = await pool.query(
            'SELECT usuario_id FROM pastas WHERE id = ? AND excluido_em IS NULL',
            [id]
        );

        if (!resultado.length) {
            return res.status(404).json({ message: 'Pasta indisponível' });
        }

        const proprietario = resultado[0].usuario_id;
        const propria = permissao === 'proprietario';

        await pool.query(
            `INSERT INTO personalizacao_pastas
             (usuario_id, pasta_id, cor, icone, fixada)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
             cor = VALUES(cor),
             icone = VALUES(icone),
             fixada = IF(?, VALUES(fixada), fixada)`,
            [proprietario, id, cor, icone, propria && fixada ? 1 : 0, propria ? 1 : 0]
        );

        res.json({
            cor,
            icone,
            fixada: propria && fixada
        });
    }));

router.put('/personalizacao/etiquetas', executar(async (req, res) => {
        const { etiqueta, cor } = req.body;

        if (
            typeof etiqueta !== 'string' ||
            !etiqueta.trim() ||
            etiqueta.trim().length > 50 ||
            (cor !== null && !corValida(cor))
        ) {
            return res.status(400).json({ message: 'Cor inválida' });
        }

        const nome = etiqueta.trim().toLowerCase();

        if (cor === null) {
            await pool.query(
                'DELETE FROM cores_etiquetas WHERE usuario_id = ? AND etiqueta = ?',
                [req.usuario.id, nome]
            );
        } else {
            await pool.query(
                `INSERT INTO cores_etiquetas (usuario_id, etiqueta, cor)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE cor = VALUES(cor)`,
                [req.usuario.id, nome, cor]
            );
        }

        res.json({ etiqueta: nome, cor });
    }));

    return { router, iniciar };
};