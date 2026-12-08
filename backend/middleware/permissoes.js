module.exports = function criarPermissoes(pool) {
    const negar = (res) => res.status(403).json({ error: 'Acesso negado' });
    const proteger = (fn) => async (req, res, next) => {
        try {
            if (await fn(req)) return next();
            if (req.file) await require('fs').promises.unlink(req.file.path).catch(() => {});
            return negar(res);
        } catch (error) {
            if (req.file) await require('fs').promises.unlink(req.file.path).catch(() => {});
            console.error('Erro ao verificar permissões:', error.code || error.name);
            return res.status(500).json({ error: 'Não foi possível verificar as permissões' });
        }
    };
    const mesmo = (a, b) => String(a) === String(b);
    async function pasta(id, usuario) {
        const vistos = new Set();
        let atual = id;
        let permissao = null;
        while (atual && !vistos.has(String(atual))) {
            vistos.add(String(atual));
            const [linhas] = await pool.query('SELECT id, usuario_id, pasta_pai_id FROM pastas WHERE id = ? AND excluido_em IS NULL', [atual]);
            const p = linhas[0];
            if (!p) return null;
            if (mesmo(p.usuario_id, usuario)) return 'proprietario';
            const [shares] = await pool.query('SELECT permissao FROM compartilhamentos WHERE pasta_id = ? AND usuario_compartilhado_id = ?', [atual, usuario]);
            if (shares.some(s => s.permissao === 'editar')) permissao = 'editar';
            else if (!permissao && shares.some(s => s.permissao === 'visualizar')) permissao = 'visualizar';
            atual = p.pasta_pai_id;
        }
        return permissao;
    }
    async function arquivo(a, usuario, modo) {
        if (!a || a.excluido_em) return false;
        if (mesmo(a.usuario_id, usuario)) return true;
        if (modo === 'proprietario') return false;
        const p = await pasta(a.pasta_id, usuario);
        return modo === 'ler' ? Boolean(p) : p === 'editar' || p === 'proprietario';
    }
    const usuario = (campo) => proteger(req => mesmo(req.params[campo], req.usuario.id));
    const pastaGuard = (campo, modo) => proteger(async req => {
        const p = await pasta(req.params[campo] ?? req.body[campo], req.usuario.id);
        return modo === 'ler' ? Boolean(p) : modo === 'editar' ? p === 'editar' || p === 'proprietario' : p === 'proprietario';
    });
    const arquivoGuard = (modo) => proteger(async req => {
        const [linhas] = await pool.query('SELECT * FROM arquivos WHERE id = ?', [req.params.id]);
        return arquivo(linhas[0], req.usuario.id, modo);
    });
    const destino = proteger(async req => {
        if (!req.body.pasta_id) return true;
        const p = await pasta(req.body.pasta_id, req.usuario.id);
        return p === 'editar' || p === 'proprietario';
    });
    const criarPasta = proteger(async req => {
        if (!req.body.pasta_pai_id) return true;
        const permissao = await pasta(req.body.pasta_pai_id, req.usuario.id);
        return permissao === 'proprietario' || permissao === 'editar';
    });
    const compartilhamento = proteger(async req => {
        const [linhas] = await pool.query('SELECT p.usuario_id FROM compartilhamentos c JOIN pastas p ON p.id = c.pasta_id WHERE c.id = ?', [req.params.id]);
        return linhas.length && mesmo(linhas[0].usuario_id, req.usuario.id);
    });
    const permissaoValida = (req, res, next) => ['visualizar', 'editar'].includes(req.body.permissao) ? next() : res.status(400).json({ error: 'Permissão inválida' });
    const download = proteger(async req => {
        const [linhas] = await pool.query('SELECT * FROM arquivos WHERE nome_arquivo = ? AND excluido_em IS NULL', [req.params.nome]);
        return linhas.length && (req.usuario.tipo === 'admin' || await arquivo(linhas[0], req.usuario.id, 'ler'));
    });
    return { usuario, pastaGuard, arquivoGuard, destino, criarPasta, compartilhamento, permissaoValida, download, pasta };
};
