export const ROLES = [
  'super_admin',
  'admin',
  'interior_designer',
  'technician',
  'customer_support',
  'customer',
] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: Role[] = ['super_admin', 'admin', 'interior_designer', 'technician', 'customer_support'];
export const ADMIN_ROLES: Role[] = ['super_admin', 'admin'];
export const isStaff = (role?: string) => STAFF_ROLES.includes(role as Role);
export const isAdmin = (role?: string) => ADMIN_ROLES.includes(role as Role);
