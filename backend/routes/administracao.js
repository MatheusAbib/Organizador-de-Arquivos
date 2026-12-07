const express = require('express');
const fs = require('fs/promises');
const path = require('path');

module.exports = function criarAdministracao(pool, authMiddleware, adminMiddleware) {
    const router = express.Router();

    const diretorioUploads = path.join(__dirname, '..', 'uploads');

    async function medirDiretorio(diretorio) {
        let total = 0;
        const pendentes = [diretorio];

        while (pendentes.length > 0) {
            const atual = pendentes.pop();
            const entradas = await fs.readdir(atual, { withFileTypes: true });

            for (const entrada of entradas) {
                const caminho = path.join(atual, entrada.name);

                if (entrada.isSymbolicLink()) continue;

                if (entrada.isDirectory()) {
                    pendentes.push(caminho);
                } else if (entrada.isFile()) {
                    try {
                        const info = await fs.stat(caminho);
                        total += info.size;
                    } catch (erro) {
                        if (erro.code !== 'ENOENT') throw erro;
                    }
                }
            }
        }

        return total;
    }

    async function registrarMedicao() {
        const armazenamento = await medirDiretorio(diretorioUploads);
        await pool.query(`
            CREATE TABLE IF NOT EXISTS historico_metricas (
                dia DATE PRIMARY KEY,
                usuarios INT UNSIGNED NOT NULL,
                armazenamento BIGINT UNSIGNED NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        await pool.query(`
            INSERT INTO historico_metricas (dia, usuarios, armazenamento)
            SELECT CURRENT_DATE(),
                (SELECT COUNT(*) FROM usuarios),
                ?
            ON DUPLICATE KEY UPDATE
                usuarios = VALUES(usuarios),
                armazenamento = VALUES(armazenamento)
        `, [armazenamento]);

        return armazenamento;
    }

    let registrando = false;

    async function atualizarMetricas() {
        if (registrando) return;
        registrando = true;
        try {
            await registrarMedicao();
        } catch (erro) {
            console.error('Erro ao registrar metricas:', erro.message);
        } finally {
            registrando = false;
        }
    }

    void atualizarMetricas();
    const intervalo = setInterval(atualizarMetricas, 60 * 60 * 1000);
    intervalo.unref();

    router.use(authMiddleware, adminMiddleware);

    router.get('/monitoramento', async (req, res) => {
        try {
            const armazenamento = await registrarMedicao();

            const dias = [7, 30, 180, 365].includes(Number(req.query.dias))
                ? Number(req.query.dias)
                : 30;

            const disco = await fs.statfs(diretorioUploads);
            const total = disco.blocks * disco.bsize;
            const disponivel = disco.bavail * disco.bsize;
            const usado = (disco.blocks - disco.bfree) * disco.bsize;

            const [historico] = await pool.query(`
                SELECT DATE_FORMAT(dia, '%Y-%m-%d') AS dia,
                    usuarios, armazenamento
                FROM historico_metricas
                WHERE dia >= DATE_SUB(CURRENT_DATE(), INTERVAL ? DAY)
                ORDER BY dia
            `, [dias - 1]);

            const [[arquivos]] = await pool.query(`
                SELECT COALESCE(SUM(tamanho), 0) AS tamanho FROM arquivos
            `);

            res.json({
                disco: { total, usado, disponivel },
                organizador: armazenamento,
                arquivosCadastrados: Number(arquivos.tamanho),
                ambiente: process.env.NODE_ENV === 'production' ? 'producao' : 'local',
                historico: historico.map(item => ({
                    dia: item.dia,
                    usuarios: Number(item.usuarios),
                    armazenamento: Number(item.armazenamento)
                }))
            });
        } catch (erro) {
            console.error('Erro no monitoramento:', erro.message);
            res.status(500).json({ erro: 'Nao foi possivel carregar o monitoramento' });
        }
    });

    router.get('/configuracoes', async (req, res) => {
        try {
            const [registros] = await pool.query(`
                SELECT site_nome, favicon IS NOT NULL AS possui_favicon,
                    updated_at
                FROM configuracoes WHERE id = 1
            `);

            res.json(registros[0] || {
                site_nome: null,
                possui_favicon: false,
                updated_at: null
            });
        } catch {
            res.status(500).json({ erro: 'Nao foi possivel carregar as configuracoes' });
        }
    });

    router.put('/configuracoes', async (req, res) => {
        try {
            const nome = typeof req.body.site_nome === 'string'
                ? req.body.site_nome.trim()
                : '';

            if (!nome || nome.length > 100) {
                return res.status(400).json({ erro: 'Nome invalido' });
            }

            let favicon = null;

            if (req.body.favicon !== undefined) {
                const valor = req.body.favicon;

                if (typeof valor !== 'string' || valor.length > 700000 ||
                    !/^[A-Za-z0-9+/]+={0,2}$/.test(valor)) {
                    return res.status(400).json({ erro: 'Arquivo invalido' });
                }

                favicon = Buffer.from(valor, 'base64');

                const png = favicon.length >= 24 &&
                    favicon.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));

                const ico = favicon.length >= 22 &&
                    favicon.subarray(0, 4).equals(Buffer.from('00000100', 'hex'));

                if ((!png && !ico) || favicon.length > 524288) {
                    return res.status(400).json({ erro: 'Utilize PNG ou ICO de ate 512 KB' });
                }

                if (png && (favicon.readUInt32BE(16) > 512 || favicon.readUInt32BE(20) > 512)) {
                    return res.status(400).json({ erro: 'Dimensoes maximas de 512 x 512' });
                }
            }

            await pool.query(`
                INSERT INTO configuracoes (id, site_nome, favicon)
                VALUES (1, ?, ?)
                ON DUPLICATE KEY UPDATE
                    site_nome = VALUES(site_nome),
                    favicon = COALESCE(VALUES(favicon), favicon),
                    updated_at = CURRENT_TIMESTAMP
            `, [nome, favicon]);

            res.json({ sucesso: true });
        } catch (erro) {
            console.error('Erro nas configuracoes:', erro.message);
            res.status(500).json({ erro: 'Nao foi possivel salvar as configuracoes' });
        }
    });

    return router;
};