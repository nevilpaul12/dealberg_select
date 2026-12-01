// Dummy accounts for one-click login while OTP/JWT auth is commented out.
// Covers all three roles so storefront, org admin (/organisation), and super admin APIs
// can be tested immediately without OTP email delivery.

export type DemoUser = {
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  role: "EMPLOYEE" | "ORG_ADMIN" | "SUPER_ADMIN";
  label: string;
};

export const DUMMY_ORG = {
  name: "DealBerg Demo Org",
  domain: "demo.dealberg.com",
} as const;

export const demoUsers: DemoUser[] = [
  {
    email: "employee@demo.dealberg.com",
    firstName: "Aarav",
    lastName: "Mehta",
    name: "Aarav Mehta",
    role: "EMPLOYEE",
    label: "Employee",
  },
  {
    email: "orgadmin@demo.dealberg.com",
    firstName: "Priya",
    lastName: "Nair",
    name: "Priya Nair",
    role: "ORG_ADMIN",
    label: "Org Admin",
  },
  {
    email: "admin@dealberg.com",
    firstName: "DealBerg",
    lastName: "Admin",
    name: "DealBerg Admin",
    role: "SUPER_ADMIN",
    label: "Super Admin",
  },
];
