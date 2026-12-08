const express = require('express');
const { randomUUID } = require('crypto');
module.exports = (pool, auth) => {
    const router = express.Router();
    const identificar = async (db, usuario, tipo, id) => {
        if (!id) return {};
        let consulta;
        if (tipo === 'pastas') {
            consulta = 'SELECT nome, localizacao_original FROM pastas WHERE id=? AND usuario_id=?';
        } else if (tipo === 'arquivos' || tipo === 'upload') {
            consulta = 'SELECT nome_original AS nome, localizacao_original FROM arquivos WHERE id=? AND usuario_id=?';
        } else if (tipo === 'versoes') {
            consulta = 'SELECT v.nome_original AS nome FROM arquivo_versoes v JOIN arquivos a ON a.id=v.arquivo_id WHERE v.id=? AND a.usuario_id=?';
        } else {
            return {};
        }
        const [rows] = await db.query(consulta, [id, usuario]);
        return rows[0] || {};
    };

    const registrar = async (db, usuario, acao, tipo, id, detalhes = null) => {
        const item = detalhes || await identificar(db, usuario, tipo, id);
        await db.query(
            'INSERT INTO historico_atividades (usuario_id, acao, tipo, item_id, nome_item, localizacao_item) VALUES (?, ?, ?, ?, ?, ?)',
            [usuario, acao, tipo, id, item.nome || null, item.localizacao_original || null]
        );
    };
    const registrarColaborador = async (ator, proprietario, tipo, item, acao, pastas) => {
        if (Number(ator) === Number(proprietario)) return;

        const mapa = new Map(pastas.map(p => [Number(p.id), p]));
        const ancestrais = new Set();
        let atual = tipo === 'pastas' ? Number(item.id) : Number(item.pai);

        while (atual && !ancestrais.has(atual)) {
            const pasta = mapa.get(atual);
            if (!pasta) break;
            ancestrais.add(atual);
            atual = Number(pasta.pasta_pai_id);
        }

        if (!ancestrais.size) return;

        const ids = [...ancestrais];

        const [shares] = await pool.query(
            `SELECT pasta_id FROM compartilhamentos
             WHERE usuario_compartilhado_id = ?
             AND permissao = 'editar'
             AND pasta_id IN (${ids.map(() => '?').join(',')})`,
            [ator, ...ids]
        );

        for (const share of shares) {
            await pool.query(
                `INSERT INTO atividades_colaboradores
                 (proprietario_id, colaborador_id, pasta_id, tipo, item_id, nome_item, acao, localizacao_item)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    proprietario,
                    ator,
                    share.pasta_id,
                    tipo,
                    item.id,
                    item.nome,
                    acao,
                    montarLocalizacao(item.pai, pastas)
                ]
            );
        }
    };

    router.get('/compartilhamentos/:pastaId/:colaboradorId/atividades', auth, async (req, res) => {
        try {
            const pastaId = Number(req.params.pastaId);
            const colaboradorId = Number(req.params.colaboradorId);

            if (!Number.isSafeInteger(pastaId) || pastaId <= 0 ||
                !Number.isSafeInteger(colaboradorId) || colaboradorId <= 0) {
                return res.status(400).json({ error: 'Identificação inválida' });
            }

            const [acessos] = await pool.query(
                `SELECT p.nome AS pasta_nome, u.nome AS usuario_nome,
                        u.email AS usuario_email, c.permissao
                 FROM compartilhamentos c
                 JOIN pastas p ON p.id = c.pasta_id
                 JOIN usuarios u ON u.id = c.usuario_compartilhado_id
                 WHERE c.pasta_id = ?
                 AND c.usuario_compartilhado_id = ?
                 AND p.usuario_id = ?
                 AND p.excluido_em IS NULL`,
                [pastaId, colaboradorId, req.usuario.id]
            );

            if (!acessos.length) {
                return res.status(403).json({ error: 'Acesso indisponível' });
            }

            const [atividades] = await pool.query(
                `SELECT id, tipo, item_id, nome_item, acao, localizacao_item, data
                 FROM atividades_colaboradores
                 WHERE proprietario_id = ?
                 AND colaborador_id = ?
                 AND pasta_id = ?
                 ORDER BY id DESC`,
                [req.usuario.id, colaboradorId, pastaId]
            );

            res.json({ colaborador: acessos[0], atividades });
        } catch (erro) {
            console.error('Erro ao consultar atividades:', erro);
            res.status(500).json({ error: 'Não foi possível consultar as atividades' });
        }
    });

    const iniciar = async () => {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS atividades_colaboradores (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                proprietario_id INT NOT NULL,
                colaborador_id INT NOT NULL,
                pasta_id INT NOT NULL,
                tipo VARCHAR(40) NOT NULL,
                item_id INT NOT NULL,
                nome_item VARCHAR(255) NOT NULL,
                acao VARCHAR(80) NOT NULL,
                localizacao_item TEXT NULL,
                data TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_colaborador_pasta (proprietario_id, colaborador_id, pasta_id, id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
        for (const tabela of ['arquivos', 'pastas']) {
            const [colunas] = await pool.query(`SHOW COLUMNS FROM ${tabela}`);
            for (const [nome, tipo] of [['excluido_em', 'DATETIME NULL'], ['lote_lixeira', 'CHAR(36) NULL'], ['raiz_lixeira', 'TINYINT NOT NULL DEFAULT 0'], ['localizacao_original', 'TEXT NULL']]) {
                if (!colunas.some(c => c.Field === nome)) await pool.query(`ALTER TABLE ${tabela} ADD COLUMN ${nome} ${tipo}`);
            }
        }
        await pool.query('CREATE TABLE IF NOT EXISTS historico_atividades (id INT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, acao VARCHAR(80) NOT NULL, tipo VARCHAR(40) NOT NULL, item_id INT NULL, data DATETIME NOT NULL, INDEX (usuario_id, id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'.replace('data DATETIME NOT NULL', 'data TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP'));
        const [colunasHistorico] = await pool.query('SHOW COLUMNS FROM historico_atividades');
        if (!colunasHistorico.some(c => c.Field === 'descricao_notificacao')) {
            await pool.query('ALTER TABLE historico_atividades ADD COLUMN descricao_notificacao TEXT NULL');
        }

        if (!colunasHistorico.some(c => c.Field === 'compartilhado_por')) {
            await pool.query('ALTER TABLE historico_atividades ADD COLUMN compartilhado_por VARCHAR(255) NULL');
        }

        if (!colunasHistorico.some(c => c.Field === 'nome_item')) {
            await pool.query('ALTER TABLE historico_atividades ADD COLUMN nome_item VARCHAR(255) NULL');
        }
        if (!colunasHistorico.some(c => c.Field === 'localizacao_item')) {
            await pool.query('ALTER TABLE historico_atividades ADD COLUMN localizacao_item TEXT NULL');
        }
        if (!colunasHistorico.some(c => c.Field === 'oculta')) await pool.query('ALTER TABLE historico_atividades ADD COLUMN oculta TINYINT NOT NULL DEFAULT 0');
        if (!colunasHistorico.some(c => c.Field === 'lida')) {
            await pool.query('ALTER TABLE historico_atividades ADD COLUMN lida TINYINT NOT NULL DEFAULT 1');
            await pool.query('ALTER TABLE historico_atividades ALTER COLUMN lida SET DEFAULT 0');
        }
    };
    const transacao = fn => async (req, res) => {
        let db;
        try {
            db = await pool.getConnection();
            await db.beginTransaction();
            const resultado = await fn(db, req);
            await db.commit();
            res.json(resultado);
        } catch (e) {
            if (db) await db.rollback().catch(() => {});
            res.status(e.status || 500).json({error: e.status ? e.message : 'Não foi possível concluir a operação'});
        } finally { if (db) db.release(); }
    };
    const falhar = (status, message) => { throw Object.assign(new Error(message), {status}); };
    const montarLocalizacao = (pastaId, pastas) => {
        if (pastaId === null || pastaId === undefined) return 'Raiz principal';

        const mapa = new Map(pastas.map(p => [Number(p.id), p]));
        const nomes = [];
        const vistos = new Set();
        let atual = Number(pastaId);

        while (atual !== null) {
            if (vistos.has(atual)) return ['Localização parcial', ...nomes].join(' / ');

            vistos.add(atual);

            const pasta = mapa.get(atual);

            if (!pasta) return ['Localização indisponível', ...nomes].join(' / ');

            nomes.unshift(pasta.nome);

            atual = pasta.pasta_pai_id === null
                ? null
                : Number(pasta.pasta_pai_id);
        }

        return ['Raiz principal', ...nomes].join(' / ');
    };

    const excluir = tabela => transacao(async (db, req) => {
        const permissoes = require('../middleware/permissoes')(db);
        const permissao = tabela === 'pastas'
            ? await permissoes.pasta(req.params.id, req.usuario.id)
            : null;

        if (tabela === 'pastas' && permissao !== 'proprietario') {
            falhar(403, 'Sem permissão para excluir esta pasta');
        }

        const filtroProprietario = tabela === 'pastas' ? '' : ' AND usuario_id = ?';
        const parametros = tabela === 'pastas'
            ? [req.params.id]
            : [req.params.id, req.usuario.id];
        const [rows] = await db.query(`SELECT * FROM ${tabela} WHERE id = ?${filtroProprietario} AND excluido_em IS NULL FOR UPDATE`, parametros);
        if (!rows.length) falhar(403, 'Somente o proprietário pode enviar este item à lixeira');
        const proprietario = rows[0].usuario_id;

        if (tabela === 'arquivos' && rows[0].pasta_id) {
            const acesso = await permissoes.pasta(rows[0].pasta_id, req.usuario.id);

            if (acesso !== 'proprietario') {
                falhar(403, 'Somente o proprietário da pasta pode excluir seu conteúdo');
            }
        }
        const lote = randomUUID();

        const [pastasUsuario] = await db.query(
            'SELECT id, nome, pasta_pai_id FROM pastas WHERE usuario_id = ?',
            [proprietario]
        );

        const pastaSuperior = tabela === 'pastas'
            ? rows[0].pasta_pai_id
            : rows[0].pasta_id;

        const localizacao = montarLocalizacao(pastaSuperior, pastasUsuario);
        if (tabela === 'pastas') {
            const ids = [rows[0].id];
            const vistos = new Set(ids);
            for (let i = 0; i < ids.length; i++) {
                const [filhas] = await db.query('SELECT id, usuario_id FROM pastas WHERE pasta_pai_id = ? FOR UPDATE', [ids[i]]);
                for (const f of filhas) {
                    if (String(f.usuario_id) !== String(proprietario)) falhar(409, 'A pasta contém subpastas de outro proprietário');
                    if (!vistos.has(f.id)) { vistos.add(f.id); ids.push(f.id); }
                }
            }
            await db.query('UPDATE arquivos SET excluido_em = NOW(), lote_lixeira = ? WHERE pasta_id IN (?) AND excluido_em IS NULL', [lote, ids]);
            await db.query('UPDATE pastas SET excluido_em = NOW(), lote_lixeira = ? WHERE id IN (?) AND excluido_em IS NULL', [lote, ids]);
        }
        await db.query(
            `UPDATE ${tabela} SET excluido_em = NOW(), lote_lixeira = ?, raiz_lixeira = 1, localizacao_original = ? WHERE id = ?`,
            [lote, localizacao, req.params.id]
        );
        const detalhes = {
            nome: tabela === 'pastas' ? rows[0].nome : rows[0].nome_original,
            localizacao_original: localizacao
        };

        await registrar(db, req.usuario.id, 'Enviado à lixeira', tabela, req.params.id, detalhes);

        if (String(proprietario) !== String(req.usuario.id)) {
            await registrar(db, proprietario, 'Enviado à lixeira por colaborador', tabela, req.params.id, detalhes);
        }
        return {message: 'Item enviado à lixeira'};
    });
    router.get('/lixeira', auth, async (req,res) => {
        try {
            const [arquivos] = await pool.query('SELECT id, nome_original AS nome, tamanho, excluido_em, pasta_id, localizacao_original FROM arquivos WHERE usuario_id = ? AND raiz_lixeira = 1 AND excluido_em IS NOT NULL', [req.usuario.id]);
            const [pastas] = await pool.query('SELECT p.id, p.nome, p.excluido_em, p.pasta_pai_id, p.localizacao_original, (SELECT COUNT(*) FROM arquivos a WHERE a.lote_lixeira=p.lote_lixeira AND a.usuario_id=p.usuario_id) AS total_arquivos, (SELECT COUNT(*) FROM pastas f WHERE f.lote_lixeira=p.lote_lixeira AND f.usuario_id=p.usuario_id AND f.id<>p.id) AS total_subpastas FROM pastas p WHERE usuario_id = ? AND raiz_lixeira = 1 AND excluido_em IS NOT NULL', [req.usuario.id]);
            const [versoes] = await pool.query('SELECT v.id,v.nome_original AS nome,v.tamanho,v.excluido_em,a.nome_original AS arquivo_principal,a.excluido_em IS NOT NULL AS principal_excluido FROM arquivo_versoes v JOIN arquivos a ON a.id=v.arquivo_id WHERE a.usuario_id=? AND v.excluido_em IS NOT NULL',[req.usuario.id]);
            const [pastasUsuario] = await pool.query(
                'SELECT id, nome, pasta_pai_id FROM pastas WHERE usuario_id = ?',
                [req.usuario.id]
            );

            res.json([
                ...arquivos.map(a => ({
                    ...a,
                    tipo: 'arquivos',
                    localizacao_original: a.localizacao_original || montarLocalizacao(a.pasta_id, pastasUsuario)
                })),
                ...pastas.map(p => ({
                    ...p,
                    tipo: 'pastas',
                    localizacao_original: p.localizacao_original || montarLocalizacao(p.pasta_pai_id, pastasUsuario)
                })),
                ...versoes.map(v => ({
                    ...v,
                    tipo: 'versoes'
                }))
            ].sort((a,b) => new Date(b.excluido_em) - new Date(a.excluido_em)));
        } catch { res.status(500).json({error:'Erro ao consultar lixeira'}); }
    });
    router.post('/lixeira/:tipo/:id/restaurar', auth, transacao(async (db,req) => {
        const {tipo,id} = req.params;
        if (tipo === 'versoes') {
            const [v] = await db.query('SELECT v.id,a.excluido_em AS principal_excluido FROM arquivo_versoes v JOIN arquivos a ON a.id=v.arquivo_id WHERE v.id=? AND a.usuario_id=? AND v.excluido_em IS NOT NULL FOR UPDATE',[id,req.usuario.id]);
            if (!v.length) falhar(404,'Versão indisponível');
            if (v[0].principal_excluido) falhar(409,'Restaure primeiro o arquivo principal');
            await db.query('UPDATE arquivo_versoes SET excluido_em=NULL WHERE id=?',[id]);
            await registrar(db,req.usuario.id,'Restaurado','versoes',id);
            return {message:'Versão restaurada ao histórico'};
        }
        if (!['arquivos','pastas'].includes(tipo)) falhar(400,'Tipo inválido');
        const [rows] = await db.query(`SELECT * FROM ${tipo} WHERE id = ? AND usuario_id = ? AND raiz_lixeira = 1 AND excluido_em IS NOT NULL FOR UPDATE`, [id,req.usuario.id]);
        if (!rows.length) falhar(404,'Item não encontrado');
        const item = rows[0];
        const pai = tipo === 'pastas' ? item.pasta_pai_id : item.pasta_id;
        if (pai) {
            const [p] = await db.query('SELECT id FROM pastas WHERE id = ? AND excluido_em IS NULL FOR UPDATE',[pai]);
            if (!p.length) falhar(409,'Restaure primeiro a pasta superior');
        }
        for (const tabela of ['pastas','arquivos']) await db.query(`UPDATE ${tabela} SET excluido_em = NULL, lote_lixeira = NULL, raiz_lixeira = 0, localizacao_original = NULL WHERE lote_lixeira = ?`,[item.lote_lixeira]);
        await registrar(db,req.usuario.id,'Restaurado',tipo,id,{nome:tipo==='pastas'?item.nome:item.nome_original,localizacao_original:item.localizacao_original});
        return {message:'Item restaurado'};
    }));
    const apagar = async (tipo, id, usuario, expirado = false) => {
        if (!['arquivos','pastas','versoes'].includes(tipo)) falhar(400,'Tipo inválido');
        const db = await pool.getConnection();
        try {
            await db.beginTransaction();
            if (tipo === 'versoes') {
                const [v] = await db.query(`SELECT v.id,v.nome_arquivo,v.nome_original FROM arquivo_versoes v JOIN arquivos a ON a.id=v.arquivo_id WHERE v.id=? AND a.usuario_id=? AND v.excluido_em IS NOT NULL ${expirado ? 'AND v.excluido_em <= DATE_SUB(NOW(), INTERVAL 30 DAY)' : ''} FOR UPDATE`,[id,usuario]);
                if (!v.length) falhar(404,'Versão indisponível');
                await db.query('INSERT IGNORE INTO limpeza_arquivos (nome_arquivo) VALUES (?)',[v[0].nome_arquivo]);
                await db.query('DELETE FROM arquivo_versoes WHERE id=?',[id]);
                await registrar(db,usuario,expirado?'Expirado na lixeira':'Excluído definitivamente','versoes',id,{nome:v[0].nome_original});
                await db.commit();
                return;
            }
            const [r] = await db.query(`SELECT * FROM ${tipo} WHERE id=? AND usuario_id=? AND raiz_lixeira=1 AND excluido_em IS NOT NULL ${expirado ? 'AND excluido_em <= DATE_SUB(NOW(), INTERVAL 30 DAY)' : ''} FOR UPDATE`,[id,usuario]);
            if (!r.length) falhar(404,'Item indisponível');
            const item = r[0];
            let arquivos = tipo === 'arquivos' ? [item] : [];
            let pastas = [];
            if (tipo === 'pastas') {
                pastas = [item.id];
                const vistos = new Set(pastas);
                for (let i=0;i<pastas.length;i++) {
                    const [filhas] = await db.query('SELECT * FROM pastas WHERE pasta_pai_id=? FOR UPDATE',[pastas[i]]);
                    for (const f of filhas) {
                        if (!f.excluido_em || f.usuario_id !== usuario || vistos.has(f.id)) falhar(409,'A pasta contém itens que não podem ser excluídos');
                        vistos.add(f.id); pastas.push(f.id);
                    }
                }
                [arquivos] = await db.query('SELECT * FROM arquivos WHERE pasta_id IN (?) FOR UPDATE',[pastas]);
                if (arquivos.some(a => !a.excluido_em || a.usuario_id !== usuario)) falhar(409,'A pasta contém arquivos de outro proprietário ou ativos');
            }
            const ids = arquivos.map(a=>a.id);
            if (ids.length) {
                const [versoes] = await db.query('SELECT nome_arquivo FROM arquivo_versoes WHERE arquivo_id IN (?) FOR UPDATE',[ids]);
                for (const a of [...arquivos,...versoes]) await db.query('INSERT IGNORE INTO limpeza_arquivos (nome_arquivo) VALUES (?)',[a.nome_arquivo]);
                await db.query('DELETE FROM arquivos WHERE id IN (?)',[ids]);
            }
            if (pastas.length) await db.query('DELETE FROM pastas WHERE id IN (?)',[pastas]);
            await registrar(db,usuario,expirado?'Expirado na lixeira':'Excluído definitivamente',tipo,id,{nome:tipo==='pastas'?item.nome:item.nome_original,localizacao_original:item.localizacao_original});
            await db.commit();
        } catch(e) { await db.rollback(); throw e; } finally { db.release(); }
    };
    let limpando = false;
    const limpar = async () => {
        if (limpando) return;
        limpando = true;
        try {
            for (const tipo of ['arquivos','pastas']) {
                const [r] = await pool.query(`SELECT id,usuario_id FROM ${tipo} WHERE raiz_lixeira=1 AND excluido_em <= DATE_SUB(NOW(), INTERVAL 30 DAY) LIMIT 100`);
                for (const a of r) await apagar(tipo,a.id,a.usuario_id,true).catch(e=>console.error(e.message));
            }
            const [versoesExpiradas] = await pool.query('SELECT v.id,a.usuario_id FROM arquivo_versoes v JOIN arquivos a ON a.id=v.arquivo_id WHERE v.excluido_em <= DATE_SUB(NOW(), INTERVAL 30 DAY) LIMIT 100');
            for (const v of versoesExpiradas) await apagar('versoes',v.id,v.usuario_id,true).catch(e=>console.error(e.message));
            const [fila] = await pool.query('SELECT nome_arquivo FROM limpeza_arquivos LIMIT 200');
            const path = require('path');
            for (const {nome_arquivo:n} of fila) {
                if (!n || n!==path.basename(n) || n.includes('\\') || n.startsWith('.')) continue;
                const [refs] = await pool.query('SELECT 1 FROM arquivos WHERE nome_arquivo=? UNION ALL SELECT 1 FROM arquivo_versoes WHERE nome_arquivo=? LIMIT 1',[n,n]);
                if (refs.length) continue;
                try { await require('fs').promises.unlink(path.join(__dirname,'../uploads',n)); } catch(e) { if(e.code!=='ENOENT') continue; }
                await pool.query('DELETE FROM limpeza_arquivos WHERE nome_arquivo=?',[n]);
            }
        } finally { limpando=false; }
    };
    const iniciarLimpeza = async () => {
        await pool.query('CREATE TABLE IF NOT EXISTS limpeza_arquivos (nome_arquivo VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL, PRIMARY KEY(nome_arquivo(190))) ENGINE=InnoDB');
        const executar = () => limpar().catch(console.error);
        executar(); setInterval(executar,3600000).unref();
    };
    router.delete('/lixeira/:tipo/:id',auth,async(req,res)=>{
        try { await apagar(req.params.tipo,req.params.id,req.usuario.id); res.json({message:'Item excluído definitivamente'}); void limpar().catch(console.error); }
        catch(e) { res.status(e.status||500).json({error:e.status?e.message:'Não foi possível excluir o item'}); }
    });
    router.get('/historico',auth,async(req,res) => {
        try { const [rows] = await pool.query('SELECT id, acao, tipo, item_id, data, nome_item, localizacao_item FROM historico_atividades WHERE usuario_id = ? ORDER BY id DESC LIMIT 100',[req.usuario.id]); res.json(rows); }
        catch { res.status(500).json({error:'Erro ao consultar histórico'}); }
    });
    router.get('/notificacoes',auth,async(req,res)=>{
        try {
            const [itens] = await pool.query(`
                SELECT h.id, h.acao, h.tipo, h.item_id, h.data, h.lida,
                       COALESCE(NULLIF(h.nome_item, ''), p.nome) AS nome_item,
                       h.localizacao_item,
                       COALESCE(h.compartilhado_por, u.nome) AS compartilhado_por,
                       h.descricao_notificacao
                FROM historico_atividades h
                LEFT JOIN compartilhamentos c
                    ON c.pasta_id = h.item_id
                    AND c.usuario_compartilhado_id = h.usuario_id
                    AND h.tipo IN ('pastas', 'compartilhar', 'compartilhamentos')
                    AND h.acao IN ('Pasta compartilhada', 'Permissões atualizadas')
                LEFT JOIN pastas p
                    ON p.id = c.pasta_id
                    AND p.excluido_em IS NULL
                    AND p.usuario_id <> h.usuario_id
                LEFT JOIN usuarios u ON u.id = p.usuario_id
                WHERE h.usuario_id = ? AND h.oculta = 0
                ORDER BY h.lida ASC, h.id DESC
                LIMIT 100
            `, [req.usuario.id]);
            const [total] = await pool.query('SELECT COUNT(*) AS naoLidas FROM historico_atividades WHERE usuario_id=? AND oculta=0 AND lida=0',[req.usuario.id]);
            res.json({itens,naoLidas:Number(total[0].naoLidas)});
        } catch { res.status(500).json({error:'Erro ao consultar notificações'}); }
    });
    router.delete('/notificacoes',auth,async(req,res)=>{
        try { await pool.query('UPDATE historico_atividades SET oculta=1,lida=1 WHERE usuario_id=? AND oculta=0',[req.usuario.id]); res.json({message:'Notificações limpas'}); }
        catch { res.status(500).json({message:'Não foi possível limpar as notificações'}); }
    });
    router.put('/notificacoes/lidas',auth,async(req,res)=>{
        try {
            await pool.query('UPDATE historico_atividades SET lida=1 WHERE usuario_id=? AND oculta=0 AND lida=0',[req.usuario.id]);
            res.json({message:'Notificações lidas'});
        } catch { res.status(500).json({error:'Erro ao marcar notificações'}); }
    });
    router.put('/notificacoes/:id/lida',auth,async(req,res)=>{
        try {
            await pool.query('UPDATE historico_atividades SET lida=1 WHERE usuario_id=? AND id=?',[req.usuario.id,req.params.id]);
            res.json({message:'Notificação lida'});
        } catch { res.status(500).json({error:'Erro ao marcar notificação'}); }
    });
    const auditar = async (req, res, next) => {
        const rota = req.path.match(/^\/(upload|arquivos|pastas|compartilhar|compartilhamentos|produtividade\/personalizacao\/pastas)(?:\/(id|\d+))?(?:\/(mover|comentario|favoritar|\d+))?$/);

        if (!rota || !['POST', 'PUT', 'DELETE'].includes(req.method)) return next();

        let resposta;
        let compartilhamentoRemovido = null;

        const json = res.json;

        res.json = function (dados) {
            resposta = dados;
            return json.call(this, dados);
        };

        req.capturarCompartilhamento = async () => {
            if (rota[1] !== 'compartilhamentos' || req.method !== 'DELETE') return;

            const porId = rota[2] === 'id';

            const [rows] = await pool.query(
                `SELECT c.pasta_id, c.usuario_compartilhado_id,
                        p.usuario_id AS proprietario, p.nome
                 FROM compartilhamentos c
                 JOIN pastas p ON p.id = c.pasta_id
                 WHERE ${porId
                    ? 'c.id = ?'
                    : 'c.pasta_id = ? AND c.usuario_compartilhado_id = ?'}`,
                porId
                    ? [rota[3]]
                    : [rota[2], req.query.usuario_id ?? req.usuario.id]
            );

            compartilhamentoRemovido = rows[0] || null;
        };

        res.once('finish', () => {
            if (!req.usuario || res.statusCode < 200 || res.statusCode >= 300) return;

            const executar = async () => {
                const ator = Number(req.usuario.id);
                const [usuarios] = await pool.query(
                    'SELECT nome FROM usuarios WHERE id = ?',
                    [ator]
                );

                const nomeAtor = usuarios[0]?.nome || 'Usuário';

                async function notificar(destinatario, acao, tipo, id, nome, descricao) {
                    if (!destinatario || Number(destinatario) === ator) return;

                    await pool.query(
                        `INSERT INTO historico_atividades
                         (usuario_id, acao, tipo, item_id, nome_item,
                          compartilhado_por, descricao_notificacao)
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [destinatario, acao, tipo, id, nome, nomeAtor, descricao]
                    );
                }

                let tipo = rota[1];
                let id = rota[2] || null;
                let acao = rota[3] || (req.method === 'POST' ? 'Criado' : 'Renomeado');

                if (tipo === 'compartilhamentos' && req.method === 'DELETE') {
                    const c = compartilhamentoRemovido;

                    if (!c) return;

                    const proprio = ator === Number(c.proprietario);

                    await notificar(
                        proprio ? c.usuario_compartilhado_id : c.proprietario,
                        proprio ? 'Acesso removido' : 'Compartilhamento desvinculado',
                        'pastas',
                        c.pasta_id,
                        c.nome,
                        proprio
                            ? `${nomeAtor} removeu seu acesso à pasta.`
                            : `${nomeAtor} desvinculou-se da pasta.`
                    );

                    await registrar(pool, ator, 'Compartilhamento removido', 'pastas', c.pasta_id, { nome: c.nome });

                    return;
                }

                if (tipo === 'compartilhar' || tipo === 'compartilhamentos') {
                    id = req.body?.pasta_id || rota[2];

                    const [destinatarios] = await pool.query(
                        `SELECT c.usuario_compartilhado_id, c.permissao, p.nome
                         FROM compartilhamentos c
                         JOIN pastas p ON p.id = c.pasta_id
                         JOIN usuarios u ON u.id = c.usuario_compartilhado_id
                         WHERE c.pasta_id = ?
                         AND p.usuario_id = ?
                         AND ${tipo === 'compartilhar' ? 'u.email = ?' : 'u.id = ?'}`,
                        [id, ator, tipo === 'compartilhar' ? req.body.email_compartilhado : rota[3]]
                    );

                    const atualizada = req.method === 'PUT' ||
                        /atualizada/i.test(resposta?.message || '');

                    acao = atualizada ? 'Permissões atualizadas' : 'Pasta compartilhada';

                    for (const c of destinatarios) {
                        const permissao = c.permissao === 'editar' ? 'edição' : 'visualização';

                        await notificar(
                            c.usuario_compartilhado_id,
                            acao,
                            'pastas',
                            id,
                            c.nome,
                            atualizada
                                ? `${nomeAtor} alterou sua permissão para ${permissao}.`
                                : `${nomeAtor} compartilhou esta pasta com você.`
                        );

                        await registrar(pool, ator, acao, 'pastas', id, { nome: c.nome });
                    }

                    return;
                }

                if (req.method === 'DELETE') return;

                if (tipo === 'upload') {
                    tipo = 'arquivos';
                    id = resposta?.arquivo?.id;
                    acao = 'Arquivo enviado';
                } else if (tipo === 'pastas' && req.method === 'POST' && !id) {
                    id = resposta?.pasta?.id;
                    acao = 'Pasta criada';
                } else if (tipo === 'produtividade/personalizacao/pastas') {
                    tipo = 'pastas';
                    acao = 'Personalização atualizada';
                }

                if (!id || !['arquivos', 'pastas'].includes(tipo)) return;

                const colunaNome = tipo === 'pastas' ? 'nome' : 'nome_original';
                const colunaPai = tipo === 'pastas' ? 'pasta_pai_id' : 'pasta_id';

                const [rows] = await pool.query(
                    `SELECT id, usuario_id, ${colunaNome} AS nome,
                            ${colunaPai} AS pai
                     FROM ${tipo} WHERE id = ?`,
                    [id]
                );

                const item = rows[0];

                if (!item) return;

                let proprietario = Number(item.usuario_id);
                let nomePasta = null;

                if (item.pai) {
                    const [pais] = await pool.query(
                        'SELECT usuario_id, nome FROM pastas WHERE id = ?',
                        [item.pai]
                    );

                    if (pais.length) {
                        proprietario = Number(pais[0].usuario_id);
                        nomePasta = pais[0].nome;
                    }
                }

                const [pastas] = await pool.query(
                    'SELECT id, nome, pasta_pai_id FROM pastas WHERE usuario_id = ?',
                    [proprietario]
                );

                await registrarColaborador(ator, proprietario, tipo, item, acao, pastas);

                await registrar(pool, ator, acao, tipo, id, {
                    nome: item.nome,
                    localizacao_original: montarLocalizacao(item.pai, pastas)
                });

                if (acao === 'Personalização atualizada') {
                    await pool.query(
                        `UPDATE historico_atividades
                         SET compartilhado_por = ?,
                             descricao_notificacao = ?
                         WHERE usuario_id = ?
                           AND item_id = ?
                           AND tipo = ?
                           AND acao = ?
                         ORDER BY id DESC
                         LIMIT 1`,
                        [
                            nomeAtor,
                            `Personalização atualizada por ${nomeAtor}`,
                            ator,
                            id,
                            tipo,
                            acao
                        ]
                    );
                }

                const descricoes = {
                    'Arquivo enviado': `enviou o arquivo "${item.nome}"`,
                    'Pasta criada': `criou a subpasta "${item.nome}"`,
                    'Renomeado': `renomeou ${tipo === 'pastas' ? 'a pasta' : 'o arquivo'} para "${item.nome}"`,
                    'Personalização atualizada': `alterou a personalização da pasta "${item.nome}"`,
                    'comentario': `atualizou o comentário de "${item.nome}"`,
                    'mover': `moveu o item "${item.nome}"`,
                    'favoritar': `alterou o favorito de "${item.nome}"`
                };

                const descricao = descricoes[acao] || `atualizou "${item.nome}"`;

                await notificar(
                    proprietario,
                    acao,
                    tipo,
                    id,
                    item.nome,
                    `${nomeAtor} ${descricao}${nomePasta ? ` em "${nomePasta}"` : ''}.`
                );
            };

            executar().catch(erro => console.error('Erro ao registrar atividade:', erro));
        });

        next();
    };
    return {router,iniciar,excluir,auditar,iniciarLimpeza};
};
