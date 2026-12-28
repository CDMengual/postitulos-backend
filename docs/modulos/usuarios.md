# Usuarios y sesión

`src/modules/users` administra cuentas y `src/modules/auth` procesa login y sesión. La contraseña se guarda con bcrypt. El último acceso indica un inicio de sesión exitoso.

- Alta por consola con `npm run user:create`. Elegí ADMIN para la primera cuenta.
- Restablecimiento asistido con `npm run user:reset-password`. Para cambio desde Perfil revisá el [contrato](../api.md).
- Tras modificar permisos o vínculos, probá una sesión anterior y una nueva. Consultá [institutos](institutos.md) y [actividad](auditoria.md).
