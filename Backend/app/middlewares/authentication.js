import jwt from 'jsonwebtoken'

// Accepts both "<token>" (what the frontend sends) and "Bearer <token>".
const readToken = (req) => {
    const header = req.headers['authorization']
    if (!header) return null
    return header.startsWith('Bearer ') ? header.slice(7) : header
}

const authenticateUser = (req, res, next) => {
    const token = readToken(req)
    if (!token) {
        return res.status(401).json({ error: 'token is required' })
    }
    try {
        const tokenData = jwt.verify(token, process.env.JWT_SECRET)
        req.userId = tokenData.userId
        req.role = tokenData.role
        next()
    } catch (err) {
        return res.status(401).json({ error: err.message })
    }
}

// Like authenticateUser, but lets anonymous requests through.
// Used by public endpoints that show more to staff/owners.
export const optionalAuth = (req, res, next) => {
    const token = readToken(req)
    if (token) {
        try {
            const tokenData = jwt.verify(token, process.env.JWT_SECRET)
            req.userId = tokenData.userId
            req.role = tokenData.role
        } catch {
            // invalid/expired token: treat as anonymous
        }
    }
    next()
}

export default authenticateUser
