"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.canAccess = canAccess;
const prisma_1 = __importDefault(require("../infrastructure/database/prisma"));
const vinculos_1 = require("../modules/institutos/vinculos");
const app_error_1 = require("../errors/app-error");
function canAccess(resource) {
    return async (req, res, next) => {
        try {
            const user = req.user;
            if (!user)
                return next(new app_error_1.UnauthorizedError('No autenticado'));
            switch (resource) {
                case 'aula': {
                    const aulaIdRaw = req.params.aulaId ?? req.params.id;
                    const aulaId = Number(aulaIdRaw);
                    if (!aulaIdRaw || Number.isNaN(aulaId)) {
                        return next(new app_error_1.BadRequestError('aulaId invalido'));
                    }
                    const aula = await prisma_1.default.aula.findUnique({
                        where: { id: aulaId },
                        include: {
                            admins: { select: { id: true } },
                            coordinadores: { select: { id: true } },
                            referentes: { select: { id: true, ...vinculos_1.selectVinculos } },
                            formadores: { select: { id: true } },
                        },
                    });
                    if (!aula)
                        return next(new app_error_1.NotFoundError('Aula no encontrada'));
                    res.locals.canReadDocuments = user.rol === 'ADMIN' ||
                        (user.rol === 'REFERENTE' && aula.referentes.some(person => person.id === user.id && (0, vinculos_1.institutosDe)(person).includes(aula.institutoId)));
                    const pertenece = aula.admins.some((u) => u.id === user.id) ||
                        aula.coordinadores.some((u) => u.id === user.id) ||
                        aula.referentes.some((u) => u.id === user.id) ||
                        aula.formadores.some((u) => u.id === user.id);
                    if (!pertenece && user.rol !== 'ADMIN') {
                        return next(new app_error_1.ForbiddenError('Acceso no permitido'));
                    }
                    return next();
                }
                default:
                    return next(new app_error_1.BadRequestError('Tipo de recurso no soportado'));
            }
        }
        catch (err) {
            return next(err);
        }
    };
}
