export function usePermission() {
  // Public inspection build: expose all navigation modules without a signed-in user.
  const roles = ['SUPER_ADMIN'];
  const hasRole = (...allowed: string[]) =>
    roles.includes('SUPER_ADMIN') || allowed.some((r) => roles.includes(r));
  return { roles, hasRole };
}
