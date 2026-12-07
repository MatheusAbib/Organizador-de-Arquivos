const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
module.exports = (pool, auth) => {
    const router = express.Router();
    const hash = async arquivo => {
        const digest = crypto.createHash('sha256');
        for await (const bloco of fs.createReadStream(arquivo)) digest.update(bloco);
        return digest.digest('hex');
    };
    const iniciar = async () => {
        const [cols] = await pool.query('SHOW COLUMNS FROM arquivos');
        if (!cols.some(c => c.Field === 'hash_sha256')) await pool.query('ALTER TABLE arquivos ADD COLUMN hash_sha256 CHAR(64) CHARACTER SET ascii NULL');
    };
    router.post('/duplicados', auth, async (req,res) => {
        try {
            const [rows] = await pool.query('SELECT id,nome_original,nome_arquivo,tamanho,pasta_id,hash_sha256 FROM arquivos WHERE usuario_id = ? AND excluido_em IS NULL ORDER BY id', [req.usuario.id]);
            const grupos = new Map();
            let indisponiveis = 0;
            for (const a of rows) {
                if (!a.hash_sha256) {
                    if (a.nome_arquivo !== path.basename(a.nome_arquivo) || /[\\/]/.test(a.nome_arquivo)) { indisponiveis++; continue; }
                    try { a.hash_sha256 = await hash(path.join(__dirname,'../uploads',a.nome_arquivo)); }
                    catch { indisponiveis++; continue; }
                    await pool.query('UPDATE arquivos SET hash_sha256 = ? WHERE id = ? AND usuario_id = ? AND nome_arquivo = ?', [a.hash_sha256,a.id,req.usuario.id,a.nome_arquivo]);
                }
                const chave = a.hash_sha256;
                if (!grupos.has(chave)) grupos.set(chave,[]);
                grupos.get(chave).push({id:a.id,nome:a.nome_original,tamanho:a.tamanho,pasta_id:a.pasta_id});
            }
            res.json({grupos:[...grupos.values()].filter(g => g.length > 1),indisponiveis});
        } catch { res.status(500).json({error:'Não foi possível verificar duplicados'}); }
    });
    return {router,iniciar,hash};
};
