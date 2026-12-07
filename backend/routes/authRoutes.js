const express = require('express')
const bcrypt = require('bcrypt')
const crypto = require('crypto')
const { OAuth2Client } = require('google-auth-library')
const { rateLimit } = require('express-rate-limit')
const { gerarToken, authMiddleware } = require('../middleware/auth')

module.exports = function criarRotasAuth(pool) {
    const router = express.Router()
    const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

    const limitar = (limit) => rateLimit({
        windowMs: 15 * 60 * 1000,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            error: 'Muitas tentativas. Aguarde alguns minutos.'
        }
    })

    const respostaRecuperacao = {
        message: 'Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha.'
    }

    const gerarHash = (token) =>
        crypto.createHash('sha256').update(token).digest('hex')

    router.post('/auth/google', limitar(15), async (req, res) => {
        const { credential } = req.body || {}

        if (typeof credential !== 'string' || !credential) {
            return res.status(400).json({
                error: 'Credencial do Google não fornecida.'
            })
        }

        let dados

        try {
            const ticket = await google.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID
            })

            dados = ticket.getPayload()
        } catch {
            return res.status(401).json({
                error: 'Não foi possível validar sua conta Google.'
            })
        }

        if (!dados?.sub || !dados.email || !dados.email_verified) {
            return res.status(401).json({
                error: 'Conta Google não verificada.'
            })
        }

        try {
            const email = dados.email.trim().toLowerCase()

            const [vinculados] = await pool.query(
                'SELECT * FROM usuarios WHERE google_id = ?',
                [dados.sub]
            )

            let usuario = vinculados[0]
            let novoCadastro = false

            if (!usuario) {
                const [existentes] = await pool.query(
                    'SELECT id FROM usuarios WHERE email = ?',
                    [email]
                )

                if (existentes.length) {
                    return res.status(409).json({
                        error: 'Este e-mail já possui uma conta. Entre com sua senha ou utilize a recuperação de senha.'
                    })
                }

                const nome = dados.name || email.split('@')[0]
                const senhaAleatoria = crypto.randomBytes(32).toString('hex')
                const senha = await bcrypt.hash(senhaAleatoria, 12)

                const [resultado] = await pool.query(
                    'INSERT INTO usuarios (nome, email, senha, google_id) VALUES (?, ?, ?, ?)',
                    [nome, email, senha, dados.sub]
                )

                usuario = {
                    id: resultado.insertId,
                    nome,
                    email,
                    tipo: 'user',
                    status: 'ativo',
                    versao_sessao: 0
                }

                novoCadastro = true
            }

            if (usuario.status === 'inativo') {
                return res.status(403).json({
                    error: 'Conta inativada. Entre em contato com o administrador.'
                })
            }

            const dadosUsuario = {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email,
                tipo: usuario.tipo
            }

            const token = gerarToken(usuario)

            return res.status(novoCadastro ? 201 : 200).json({
                message: novoCadastro
                    ? 'Cadastro realizado com Google.'
                    : 'Login realizado com Google.',
                token,
                usuario: dadosUsuario,
                novoCadastro
            })
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    error: 'Conta já cadastrada. Tente entrar novamente.'
                })
            }

            console.error('Erro na autenticação Google:', error.code || error.name)

            return res.status(500).json({
                error: 'Não foi possível autenticar com Google.'
            })
        }
    })

    router.post('/auth/recuperar-senha', limitar(5), async (req, res) => {
        const { email } = req.body || {}

        if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return res.status(400).json({
                error: 'Informe um e-mail válido.'
            })
        }

        try {
            const [usuarios] = await pool.query(
                'SELECT id, email FROM usuarios WHERE email = ? AND status = ?',
                [email.trim().toLowerCase(), 'ativo']
            )

            if (!usuarios.length) {
                return res.json(respostaRecuperacao)
            }

            const usuario = usuarios[0]
            const token = crypto.randomBytes(32).toString('hex')
            const hash = gerarHash(token)

            await pool.query(
                'UPDATE usuarios SET recuperacao_token = ?, recuperacao_expiracao = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?',
                [hash, usuario.id]
            )

            const link = new URL('/redefinir-senha', process.env.FRONTEND_URL)
            link.searchParams.set('token', token)

            const resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
                method: 'POST',
                headers: {
                    'api-key': process.env.BREVO_API_KEY,
                    'Content-Type': 'application/json',
                    accept: 'application/json'
                },
                signal: AbortSignal.timeout(10000),
                body: JSON.stringify({
                    sender: {
                        name: process.env.BREVO_SENDER_NAME,
                        email: process.env.BREVO_SENDER_EMAIL
                    },
                    to: [{ email: usuario.email }],
                    subject: 'Recuperação de senha | Organizador de Arquivos',
                    htmlContent: `
                        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:32px;color:#1e293b">
                            <h2>Organizador de Arquivos</h2>
                            <hr style="border:0;border-top:1px solid #e2e8f0">
                            <h3>Recuperação de senha</h3>
                            <p>Recebemos uma solicitação para redefinir a senha da sua conta.</p>
                            <p>Clique no botão abaixo para cadastrar uma nova senha.</p>
                            <a href="${link.toString()}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:14px 24px;border-radius:8px;text-decoration:none">
                                Redefinir minha senha
                            </a>
                            <p>Este link é válido por 15 minutos.</p>
                            <p>Caso não tenha solicitado a recuperação, ignore este e-mail.</p>
                        </div>
                    `
                })
            })

            if (!resposta.ok) {
                await pool.query(
                    'UPDATE usuarios SET recuperacao_token = NULL, recuperacao_expiracao = NULL WHERE id = ? AND recuperacao_token = ?',
                    [usuario.id, hash]
                )

                console.error('Falha no envio pela Brevo:', resposta.status)
            }

            return res.json(respostaRecuperacao)
        } catch (error) {
            console.error('Erro na recuperação de senha:', error.code || error.name)

            return res.json(respostaRecuperacao)
        }
    })

    router.post('/auth/validar-recuperacao', limitar(20), async (req, res) => {
        const { token } = req.body || {}

        if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
            return res.status(400).json({
                error: 'Link inválido ou expirado.'
            })
        }

        try {
            const [usuarios] = await pool.query(
                'SELECT id FROM usuarios WHERE recuperacao_token = ? AND recuperacao_expiracao > NOW() AND status = ?',
                [gerarHash(token), 'ativo']
            )

            if (!usuarios.length) {
                return res.status(400).json({
                    error: 'Link inválido ou expirado.'
                })
            }

            return res.json({ valido: true })
        } catch {
            return res.status(500).json({
                error: 'Não foi possível validar o link.'
            })
        }
    })

    router.post('/auth/redefinir-senha', limitar(10), async (req, res) => {
        const { token, senha } = req.body || {}

        if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
            return res.status(400).json({
                error: 'Link inválido ou expirado.'
            })
        }

        if (typeof senha !== 'string' || senha.length < 6 || Buffer.byteLength(senha, 'utf8') > 72) {
            return res.status(400).json({
                error: 'A senha deve possuir pelo menos 6 caracteres e no máximo 72 bytes.'
            })
        }

        try {
            const senhaCriptografada = await bcrypt.hash(senha, 12)

            const [resultado] = await pool.query(
                'UPDATE usuarios SET senha = ?, recuperacao_token = NULL, recuperacao_expiracao = NULL, versao_sessao = versao_sessao + 1 WHERE recuperacao_token = ? AND recuperacao_expiracao > NOW() AND status = ?',
                [senhaCriptografada, gerarHash(token), 'ativo']
            )

            if (!resultado.affectedRows) {
                return res.status(400).json({
                    error: 'Link inválido ou expirado.'
                })
            }

            return res.json({
                message: 'Senha redefinida com sucesso.'
            })
        } catch (error) {
            console.error('Erro ao redefinir senha:', error.code || error.name)

            return res.status(500).json({
                error: 'Não foi possível redefinir a senha.'
            })
        }
    })

    router.get('/perfil/google', authMiddleware, async (req, res) => {
        try {
            const [usuarios] = await pool.query(
                'SELECT google_id FROM usuarios WHERE id = ?',
                [req.usuario.id]
            )

            return res.json({
                vinculado: Boolean(usuarios[0]?.google_id)
            })
        } catch {
            return res.status(500).json({
                error: 'Não foi possível consultar a vinculação.'
            })
        }
    })

    router.post('/perfil/google', authMiddleware, limitar(10), async (req, res) => {
        const { credential, senha } = req.body || {}

        if (
            typeof credential !== 'string' ||
            !credential ||
            typeof senha !== 'string' ||
            !senha
        ) {
            return res.status(400).json({
                error: 'Informe sua senha atual e selecione sua conta Google.'
            })
        }

        let dados

        try {
            const ticket = await google.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID
            })

            dados = ticket.getPayload()
        } catch {
            return res.status(400).json({
                error: 'Não foi possível validar a conta Google.'
            })
        }

        if (!dados?.sub || !dados.email || !dados.email_verified) {
            return res.status(400).json({
                error: 'Conta Google não verificada.'
            })
        }

        try {
            const [usuarios] = await pool.query(
                'SELECT id, email, senha, google_id FROM usuarios WHERE id = ? AND status = ?',
                [req.usuario.id, 'ativo']
            )

            const usuario = usuarios[0]

            if (!usuario) {
                return res.status(404).json({
                    error: 'Usuário não encontrado.'
                })
            }

            if (!(await bcrypt.compare(senha, usuario.senha))) {
                return res.status(403).json({
                    error: 'Senha atual incorreta.'
                })
            }

            if (usuario.email.trim().toLowerCase() !== dados.email.trim().toLowerCase()) {
                return res.status(400).json({
                    error: 'O e-mail da conta Google deve ser igual ao do seu cadastro.'
                })
            }

            if (usuario.google_id && usuario.google_id !== dados.sub) {
                return res.status(409).json({
                    error: 'Você já possui uma conta Google vinculada.'
                })
            }

            const [resultado] = await pool.query(
                'UPDATE usuarios SET google_id = ? WHERE id = ? AND senha = ? AND email = ? AND status = ? AND versao_sessao = ? AND (google_id IS NULL OR google_id = ?)',
                [
                    dados.sub,
                    usuario.id,
                    usuario.senha,
                    usuario.email,
                    'ativo',
                    req.usuario.versao_sessao,
                    dados.sub
                ]
            )

            if (!resultado.affectedRows) {
                return res.status(409).json({
                    error: 'O cadastro foi alterado. Tente novamente.'
                })
            }

            return res.json({
                vinculado: true,
                message: 'Conta Google vinculada com sucesso.'
            })
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    error: 'Esta conta Google já está vinculada a outro usuário.'
                })
            }

            return res.status(500).json({
                error: 'Não foi possível vincular a conta Google.'
            })
        }
    })

    router.delete('/perfil/google', authMiddleware, limitar(10), async (req, res) => {
        const { senha } = req.body || {}

        if (typeof senha !== 'string' || !senha) {
            return res.status(400).json({
                error: 'Confirme sua senha atual para desvincular.'
            })
        }

        try {
            const [usuarios] = await pool.query(
                'SELECT senha, google_id FROM usuarios WHERE id = ? AND status = ?',
                [req.usuario.id, 'ativo']
            )

            const usuario = usuarios[0]

            if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
                return res.status(403).json({
                    error: 'Senha incorreta. Defina uma senha no perfil antes de desvincular.'
                })
            }

            const [resultado] = await pool.query(
                'UPDATE usuarios SET google_id = NULL WHERE id = ? AND senha = ? AND status = ? AND versao_sessao = ?',
                [
                    req.usuario.id,
                    usuario.senha,
                    'ativo',
                    req.usuario.versao_sessao
                ]
            )

            if (!resultado.affectedRows) {
                return res.status(409).json({
                    error: 'O cadastro foi alterado. Tente novamente.'
                })
            }

            return res.json({
                vinculado: false,
                message: 'Conta Google desvinculada com sucesso.'
            })
        } catch {
            return res.status(500).json({
                error: 'Não foi possível desvincular a conta Google.'
            })
        }
    })

    return router
}
