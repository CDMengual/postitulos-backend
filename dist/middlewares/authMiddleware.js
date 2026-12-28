"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMiddleware = authMiddleware;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const app_error_1 = require("../errors/app-error");
const user_repository_1 = require("../modules/users/user.repository");
const auth_cookie_1 = require("../shared/http/auth-cookie");
async function authMiddleware(req, res, next) {
    const token = req.cookies?.auth_token;
    if (!token)
        return next(new app_error_1.UnauthorizedError('No autorizado'));
    const reject = () => {
        res.clearCookie(auth_cookie_1.AUTH_COOKIE_NAME, (0, auth_cookie_1.getAuthCookieClearOptions)());
        return next(new app_error_1.UnauthorizedError('Token invalido o expirado'));
    };
    let decoded;
    try {
        decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    }
    catch {
        return reject();
    }
    if (typeof decoded === 'string' || !decoded.jti || !decoded.exp || !Number.isSafeInteger(decoded.id) ||
        !Number.isSafeInteger(decoded.sessionVersion))
        return reject();
    const user = await user_repository_1.userRepository.findSession(decoded.id, decoded.jti);
    if (!user?.activo || user.sessionVersion !== decoded.sessionVersion)
        return reject();
    req.user = { id: user.id, email: user.email, rol: user.rol };
    return next();
}
