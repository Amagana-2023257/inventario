// src/bootstrap/ensure-admin.js
import User from '../user/user.model.js';


const ADMIN_ROLES = ['ADMIN', 'INVENTARIO']; // ← sin DIRECTOR
const MIN_PWD = 8;

function validDefaultPassword() {
  const fromEnv = process.env.DEFAULT_ADMIN_PASSWORD || '';
  if (fromEnv.length >= MIN_PWD) return fromEnv;
  return 'Admin#' + Math.random().toString(36).slice(2, 10) + '2025';
}

export async function ensureDefaultAdmin() {
  const email  = process.env.DEFAULT_ADMIN_EMAIL || 'admin@example.com';
  const nombre = process.env.DEFAULT_ADMIN_NAME  || 'Administrador';
  const cargo  = 'Administrador';

  const resetPassword =
    String(process.env.RESET_DEFAULT_ADMIN_PASSWORD || 'false').toLowerCase() === 'true';
  const password = validDefaultPassword();

  let user = await User.findOne({ email }).select('+password');
  if (!user) {
    user = new User({
      email,
      password,
      nombre,
      cargo,
      roles: ADMIN_ROLES, // ← solo ADMIN e INVENTARIO
      isActive: true,
    });
    await user.save();
    console.log(`[Auth] ADMIN por defecto creado: ${email}`);
    return;
  }

  // Normaliza roles existentes
  const set = new Set((user.roles || []).map(r => String(r).toUpperCase()));
  ADMIN_ROLES.forEach(r => set.add(r));
  set.delete('DIRECTOR'); // ← limpia si quedó
  user.roles = Array.from(set);
  if (!user.isActive) user.isActive = true;
  if (!user.cargo) user.cargo = cargo;

  if (resetPassword && (process.env.DEFAULT_ADMIN_PASSWORD || '').length >= MIN_PWD) {
    await user.setPassword(process.env.DEFAULT_ADMIN_PASSWORD);
  }

  await user.save();
  console.log(`[Auth] ADMIN por defecto verificado/normalizado: ${email}`);
}
