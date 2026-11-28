import type { UserRole } from '../types';

export function getHomeRouteForRole(role: UserRole) {
  if (role === 'Admin') return '/admin/dashboard';
  if (role === 'Maintenance Staff') return '/staff/requests';
  return '/dashboard';
}
