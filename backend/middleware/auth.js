const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET
const JWT_EXPIRES_IN = '7d'

let pool

if (!JWT_SECRET) {
    throw new Error('JWT_SECRET não definido no .env')
}

function configurarAuth(banco) {
    pool = banco
}

function gerarToken(usuario) {
    return jwt.sign(
        {
            id: usuario.id,
            email: usuario.email,
            tipo: usuario.tipo,
            versao_sessao: Number(usuario.versao_sessao ?? 0)
        },
        JWT_SECRET,
        {
            expiresIn: JWT_EXPIRES_IN,
            algorithm: 'HS256'
        }
    )
}

function extrairToken(req) {
    const header = req.headers.authorization

    if (!header || !header.startsWith('Bearer ')) {
        return null
    }

    return header.slice(7).trim()
}

function extrairCookieArquivo(req) {
    const item = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('sessao_arquivos='))
    if (!item) return null
    try { return decodeURIComponent(item.slice('sessao_arquivos='.length)) } catch { return null }
}

async function authMiddleware(req, res, next) {
    const token = extrairToken(req) || (req.acessoArquivo ? extrairCookieArquivo(req) : null)

    if (!token) {
        return res.status(401).json({
            error: 'Token não fornecido'
        })
    }

    let payload

    try {
        payload = jwt.verify(token, JWT_SECRET, {
            algorithms: ['HS256']
        })
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                error: 'Token expirado',
                expirado: true
            })
        }

        return res.status(401).json({
            error: 'Token inválido'
        })
    }

    try {
        const [usuarios] = await pool.query(
            'SELECT id, email, tipo, status, versao_sessao FROM usuarios WHERE id = ?',
            [payload.id]
        )

        const usuario = usuarios[0]

        if (
            !usuario ||
            usuario.status !== 'ativo' ||
            Number(usuario.versao_sessao) !== Number(payload.versao_sessao ?? 0)
        ) {
            return res.status(401).json({
                error: 'Sessão encerrada. Entre novamente.',
                expirado: true
            })
        }

        req.usuario = {
            ...payload,
            id: usuario.id,
            email: usuario.email,
            tipo: usuario.tipo,
            versao_sessao: usuario.versao_sessao
        }

        if (!req.acessoArquivo) {
            res.cookie('sessao_arquivos', token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/uploads', maxAge: Math.max(0, payload.exp * 1000 - Date.now()) })
        }
        next()
    } catch (error) {
        console.error('Erro ao validar sessão:', error.code || error.name)

        return res.status(503).json({
            error: 'Não foi possível validar a sessão.'
        })
    }
}

function adminMiddleware(req, res, next) {
    if (!req.usuario) {
        return res.status(401).json({
            error: 'Não autenticado'
        })
    }

    if (req.usuario.tipo !== 'admin') {
        return res.status(403).json({
            error: 'Acesso restrito a administradores'
        })
    }

    next()
}

module.exports = {
    configurarAuth,
    gerarToken,
    authMiddleware,
    adminMiddleware
}
