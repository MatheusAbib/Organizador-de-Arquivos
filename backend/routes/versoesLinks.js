const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');
const { rateLimit } = require('express-rate-limit');
module.exports = (pool, auth, upload, tipos, hash) => {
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
        await pool.query('CREATE TABLE IF NOT EXISTS arquivo_versoes (id INT AUTO_INCREMENT PRIMARY KEY, arquivo_id INT NOT NULL, nome_arquivo VARCHAR(255) NOT NULL, nome_original VARCHAR(255) NOT NULL, tipo_arquivo VARCHAR(50) NOT NULL, tamanho INT NOT NULL, hash_sha256 CHAR(64) NULL, data TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (arquivo_id) REFERENCES arquivos(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        const [colunasVersoes] = await pool.query('SHOW COLUMNS FROM arquivo_versoes');
        if (!colunasVersoes.some(c => c.Field === 'excluido_em')) await pool.query('ALTER TABLE arquivo_versoes ADD COLUMN excluido_em DATETIME NULL');
        await pool.query('CREATE TABLE IF NOT EXISTS links_arquivos (id INT AUTO_INCREMENT PRIMARY KEY, arquivo_id INT NOT NULL, token_hash CHAR(64) CHARACTER SET ascii NOT NULL UNIQUE, senha VARCHAR(255) NULL, expira_em DATETIME NOT NULL, revogado TINYINT NOT NULL DEFAULT 0, FOREIGN KEY (arquivo_id) REFERENCES arquivos(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        chaveLinks();
        const [colunasLinks] = await pool.query("SHOW COLUMNS FROM links_arquivos LIKE 'token_criptografado'");
        if (!colunasLinks.length) {
            await pool.query('ALTER TABLE links_arquivos ADD COLUMN token_criptografado VARCHAR(255) NULL AFTER token_hash');
        }
        await pool.query(`
            CREATE TABLE IF NOT EXISTS capas_videos (
                arquivo_id INT NOT NULL PRIMARY KEY,
                nome_arquivo VARCHAR(255) NOT NULL,
                segundo DOUBLE NOT NULL,
                FOREIGN KEY (arquivo_id) REFERENCES arquivos(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
    };
    const falhar = (status,message) => { throw Object.assign(new Error(message),{status}); };
    const dono = async (db,req,lock=false) => {
        const [r] = await db.query('SELECT * FROM arquivos WHERE id = ? AND usuario_id = ? AND excluido_em IS NULL'+(lock?' FOR UPDATE':''),[req.params.id,req.usuario.id]);
        if (!r.length) falhar(404,'Arquivo indisponível');
        return r[0];
    };
    const tratar = fn => async (req, res, next) => {
        try {
            await fn(req, res, next);
        } catch (e) {
            if (!e.status || e.status >= 500) {
                console.error('[Versões, links e capas]', req.method, req.path, {
                    codigo: e.code,
                    mensagem: e.message
                });
            }

            if (!res.headersSent) {
                res.status(e.status || 500).json({
                    error: e.status ? e.message : 'Não foi possível concluir a operação'
                });
            }
        }
    };
    const fisico = nome => { if (!nome || nome!==path.basename(nome)||/[\\/]/.test(nome)||nome.startsWith('.')) falhar(404,'Arquivo indisponível'); return path.join(__dirname,'../uploads',nome); };
    const nomeVersao = (base, original) => {
        const ext = path.extname(original);
        if(typeof base !== 'string') falhar(400,'Nome inválido');
        const nome = base.trim();
        if(!nome || nome === '.' || nome === '..' || /[<>:"/\\|?*\x00-\x1f]/.test(nome) || /[. ]$/.test(nome) || /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(nome) || Array.from(nome+ext).length>255) falhar(400,'Nome inválido');
        return nome+ext;
    };
    const guardar = (db,a) => db.query('INSERT INTO arquivo_versoes (arquivo_id,nome_arquivo,nome_original,tipo_arquivo,tamanho,hash_sha256) VALUES (?,?,?,?,?,?)',[a.id,a.nome_arquivo,a.nome_original,a.tipo_arquivo,a.tamanho,a.hash_sha256]);
    const registrar = (db,req,acao) => db.query('INSERT INTO historico_atividades (usuario_id,acao,tipo,item_id) VALUES (?,?,?,?)',[req.usuario.id,acao,'arquivos',req.params.id]);
    const trocar = (db,a,v) => db.query('UPDATE arquivos SET nome_arquivo=?,nome_original=?,tipo_arquivo=?,tamanho=?,hash_sha256=? WHERE id=?',[v.nome_arquivo,v.nome_original,v.tipo_arquivo,v.tamanho,v.hash_sha256,a.id]);
    const transacao = fn => tratar(async(req,res) => {
        let db, confirmado=false;
        try { db=await pool.getConnection(); await db.beginTransaction(); await fn(db,req); await db.commit(); confirmado=true; res.json({message:'Operação concluída'}); }
        catch(e) { if(db) await db.rollback().catch(()=>{}); throw e; }
        finally { if(db) db.release(); if(req.file&&!confirmado) await fs.promises.unlink(req.file.path).catch(()=>{}); }
    });
    router.get('/versoes/:id',auth,tratar(async(req,res)=>{await dono(pool,req); const [r]=await pool.query('SELECT id,nome_original,tamanho,data FROM arquivo_versoes WHERE arquivo_id=? AND excluido_em IS NULL ORDER BY id DESC',[req.params.id]); res.json(r);}));
    router.post('/versoes/:id',auth,tratar(async(req,res,next)=>{await dono(pool,req); next();}),upload.single('arquivo'),transacao(async(db,req)=>{
        const a=await dono(db,req,true); if(!req.file) falhar(400,'Selecione um arquivo');
        const f=req.file; const ext=path.extname(f.originalname).slice(1).toLowerCase();
        if(ext!==path.extname(a.nome_original).slice(1).toLowerCase()) falhar(400,'Use a mesma extensão do arquivo atual');
        await guardar(db,a); await trocar(db,a,{nome_arquivo:f.filename,nome_original:nomeVersao(req.body.nome ?? path.basename(f.originalname,path.extname(f.originalname)),a.nome_original),tipo_arquivo:tipos.get(ext),tamanho:f.size,hash_sha256:await hash(f.path)}); await registrar(db,req,'Nova versão');
    }));
    router.post('/versoes/:id/:versao/restaurar',auth,transacao(async(db,req)=>{
        const a=await dono(db,req,true); const [r]=await db.query('SELECT * FROM arquivo_versoes WHERE id=? AND arquivo_id=? AND excluido_em IS NULL FOR UPDATE',[req.params.versao,a.id]); if(!r.length) falhar(404,'Versão indisponível'); await fs.promises.access(fisico(r[0].nome_arquivo)); await guardar(db,a); await trocar(db,a,r[0]); await db.query('DELETE FROM arquivo_versoes WHERE id=?',[r[0].id]); await registrar(db,req,'Versão restaurada');
    }));
    router.get('/versoes/:id/:versao/baixar',auth,tratar(async(req,res)=>{const a=await dono(pool,req); const [r]=await pool.query('SELECT * FROM arquivo_versoes WHERE id=? AND arquivo_id=? AND excluido_em IS NULL',[req.params.versao,a.id]); if(!r.length) falhar(404,'Versão indisponível'); res.set('Cache-Control','no-store'); res.download(fisico(r[0].nome_arquivo),r[0].nome_original);}));
    router.put('/versoes/:id/:versao',auth,transacao(async(db,req)=>{
        const a=await dono(db,req,true);
        const [r]=await db.query('SELECT * FROM arquivo_versoes WHERE id=? AND arquivo_id=? AND excluido_em IS NULL FOR UPDATE',[req.params.versao,a.id]);
        if(!r.length) falhar(404,'Versão indisponível');
        const nome=nomeVersao(req.body.nome,r[0].nome_original);
        await db.query('UPDATE arquivo_versoes SET nome_original=? WHERE id=? AND arquivo_id=?',[nome,r[0].id,a.id]);
        await registrar(db,req,'Versão renomeada');
    }));
    router.delete('/versoes/:id/:versao',auth,transacao(async(db,req)=>{
        const a=await dono(db,req,true);
        const [r]=await db.query('SELECT * FROM arquivo_versoes WHERE id=? AND arquivo_id=? AND excluido_em IS NULL FOR UPDATE',[req.params.versao,a.id]);
        if(!r.length) falhar(404,'Versão indisponível');
        await db.query('UPDATE arquivo_versoes SET excluido_em=NOW() WHERE id=? AND arquivo_id=?',[r[0].id,a.id]);
        await registrar(db,req,'Versão enviada à lixeira');
    }));
    const digest = token => crypto.createHash('sha256').update(token).digest('hex');
    router.get('/links-arquivos/:id',auth,tratar(async(req,res)=>{
        await dono(pool,req);
        const [links] = await pool.query('SELECT id,expira_em,revogado,token_criptografado,senha IS NOT NULL AS protegido FROM links_arquivos WHERE arquivo_id=? ORDER BY id DESC',[req.params.id]);
        res.set('Cache-Control','no-store');
        res.json(links.map(({token_criptografado,...link})=>({
            ...link,
            token: link.revogado ? null : recuperarToken(token_criptografado)
        })));
    }));
    router.post('/links-arquivos/:id',auth,tratar(async(req,res)=>{const a=await dono(pool,req); const dias=Number(req.body.dias); const senha=req.body.senha||''; if(![1,7,30].includes(dias)||typeof senha!=='string'||Buffer.byteLength(senha)>72) falhar(400,'Validade ou senha inválida'); const token=crypto.randomBytes(32).toString('hex'); await pool.query('INSERT INTO links_arquivos (arquivo_id,token_hash,token_criptografado,senha,expira_em) VALUES (?,?,?,?,DATE_ADD(NOW(), INTERVAL ? DAY))',[a.id,digest(token),criptografarToken(token),senha?await bcrypt.hash(senha,12):null,dias]); await registrar(pool,req,'Link criado'); res.json({token});}));
    router.delete('/links-arquivos/:id/:link',auth,tratar(async(req,res)=>{const a=await dono(pool,req); await pool.query('UPDATE links_arquivos SET revogado=1,token_criptografado=NULL WHERE id=? AND arquivo_id=?',[req.params.link,a.id]); await registrar(pool,req,'Link revogado'); res.json({message:'Link revogado'});}));
    router.put('/links-arquivos/:id/:link',auth,tratar(async(req,res)=>{
        const a = await dono(pool,req);
        const dias = Number(req.body.dias);
        if (![1,7,30].includes(dias)) falhar(400,'Validade inválida');
        const senha = req.body.senha;
        if (senha !== undefined && (typeof senha !== 'string' || Buffer.byteLength(senha)>72)) falhar(400,'Senha inválida');
        const parametros = [dias];
        let sql = 'UPDATE links_arquivos SET expira_em=DATE_ADD(NOW(), INTERVAL ? DAY)';
        if (senha !== undefined) {
            sql += ',senha=?';
            parametros.push(senha ? await bcrypt.hash(senha,12) : null);
        }
        sql += ' WHERE id=? AND arquivo_id=? AND revogado=0';
        parametros.push(req.params.link,a.id);
        const [resultado] = await pool.query(sql,parametros);
        if (!resultado.affectedRows) falhar(404,'Link indisponível');
        res.json({message:'Link atualizado'});
    }));

    router.get('/capas-videos',auth,tratar(async(req,res)=>{
        const [capas] = await pool.query(`
            SELECT c.arquivo_id,c.nome_arquivo,c.segundo
            FROM capas_videos c
            JOIN arquivos a ON a.id=c.arquivo_id AND a.nome_arquivo=c.nome_arquivo
            WHERE a.usuario_id=? AND a.excluido_em IS NULL AND a.tipo_arquivo='video'
        `,[req.usuario.id]);
        res.set('Cache-Control','no-store');
        res.json(capas);
    }));

    router.put('/capas-videos/:id',auth,tratar(async(req,res)=>{
        const a = await dono(pool,req);
        if (a.tipo_arquivo !== 'video') falhar(400,'Formato inválido');
        const segundo = req.body.segundo;
        if (typeof segundo !== 'number' || !Number.isFinite(segundo) || segundo < 0 || segundo > 604800) falhar(400,'Posição inválida');
        if (req.body.nome_arquivo !== a.nome_arquivo) falhar(409,'O vídeo foi alterado');
        await pool.query(`
            INSERT INTO capas_videos (arquivo_id,nome_arquivo,segundo)
            VALUES (?,?,?)
            ON DUPLICATE KEY UPDATE nome_arquivo=VALUES(nome_arquivo),segundo=VALUES(segundo)
        `,[a.id,a.nome_arquivo,segundo]);
        res.json({arquivo_id:a.id,nome_arquivo:a.nome_arquivo,segundo});
    }));

    router.delete('/capas-videos/:id',auth,tratar(async(req,res)=>{
        const a = await dono(pool,req);
        await pool.query('DELETE FROM capas_videos WHERE arquivo_id=?',[a.id]);
        res.json({message:'Capa automática restaurada'});
    }));
    const limite=rateLimit({windowMs:15*60*1000,limit:30});
    router.get('/link-publico/:token',limite,tratar(async(req,res)=>{
        if(!/^[a-f0-9]{64}$/.test(req.params.token)) falhar(404,'Link indisponível');
        const [r]=await pool.query("SELECT a.nome_original,a.tamanho,l.expira_em,u.nome AS responsavel,l.senha IS NOT NULL AS protegido FROM links_arquivos l JOIN arquivos a ON a.id=l.arquivo_id JOIN usuarios u ON u.id=a.usuario_id WHERE l.token_hash=? AND l.revogado=0 AND l.expira_em>NOW() AND a.excluido_em IS NULL AND u.status='ativo'",[digest(req.params.token)]);
        if(!r.length) falhar(404,'Link indisponível ou expirado');
        res.set('Cache-Control','no-store'); res.json(r[0]);
    }));
    router.post('/link-publico/:token',limite,tratar(async(req,res)=>{
        if(!/^[a-f0-9]{64}$/.test(req.params.token)) falhar(404,'Link indisponível');
        const [r]=await pool.query('SELECT a.nome_arquivo,a.nome_original,l.senha FROM links_arquivos l JOIN arquivos a ON a.id=l.arquivo_id JOIN usuarios u ON u.id=a.usuario_id WHERE l.token_hash=? AND l.revogado=0 AND l.expira_em>NOW() AND a.excluido_em IS NULL AND u.status=\'ativo\'',[digest(req.params.token)]);
        if(!r.length) falhar(404,'Link indisponível ou expirado'); const a=r[0];
        if(a.senha&&(typeof req.body.senha!=='string'||Buffer.byteLength(req.body.senha)>72||!await bcrypt.compare(req.body.senha,a.senha))) falhar(403,'Senha incorreta');
        res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'"}); res.download(fisico(a.nome_arquivo),a.nome_original);
    }));
    return {router,iniciar};
};