"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const dotenv_1 = __importDefault(require("dotenv"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const helmet_1 = __importDefault(require("helmet"));
const auth_1 = require("./modules/auth");
const users_1 = require("./modules/users");
const cursantes_1 = require("./modules/cursantes");
const dashboard_1 = require("./modules/dashboard");
const distritos_1 = require("./modules/distritos");
const formularios_1 = require("./modules/formularios");
const institutos_1 = require("./modules/institutos");
const inscriptos_1 = require("./modules/inscriptos");
const postitulos_1 = require("./modules/postitulos");
const public_1 = require("./modules/public");
const aulas_1 = require("./modules/aulas");
const cohortes_1 = require("./modules/cohortes");
const errorMiddleware_1 = require("./middlewares/errorMiddleware");
const cors_2 = require("./shared/http/cors");
const eventos_1 = require("./modules/auditoria/eventos");
const auditoria_routes_1 = require("./modules/auditoria/auditoria.routes");
dotenv_1.default.config();
const app = (0, express_1.default)();
const trustedProxies = process.env.TRUSTED_PROXIES?.split(',').map(value => value.trim()).filter(Boolean);
if (trustedProxies?.length)
    app.set('trust proxy', trustedProxies);
const PORT = process.env.PORT || 4000;
// --- Middlewares ---
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)((0, cors_2.buildCorsOptions)()));
app.use(express_1.default.json({ limit: '1mb' }));
app.use((0, cookie_parser_1.default)());
app.use(eventos_1.auditMiddleware);
// --- Rutas ---
app.get('/', (_, res) => res.send('API Postitulos funcionando'));
app.use('/api/public', public_1.publicRoutes);
app.use('/api/auth', auth_1.authRoutes);
app.use('/api/auditoria', auditoria_routes_1.auditoriaRoutes);
app.use('/api/users', users_1.userRoutes);
app.use('/api/institutos', institutos_1.institutoRoutes);
app.use('/api/distritos', distritos_1.distritoRoutes);
app.use('/api/postitulos', postitulos_1.postituloRoutes);
app.use('/api/aulas', aulas_1.aulaRoutes);
app.use('/api/cursantes', cursantes_1.cursanteRoutes);
app.use('/api/cohortes', cohortes_1.cohorteRoutes);
app.use('/api/formularios', formularios_1.formularioRoutes);
app.use('/api/inscripciones', inscriptos_1.inscriptoRoutes);
app.use('/api/dashboard', dashboard_1.dashboardRoutes);
app.use(errorMiddleware_1.notFoundMiddleware);
app.use(errorMiddleware_1.errorMiddleware);
// --- Servidor ---
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
