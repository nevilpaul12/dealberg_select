// Demo shopper accounts — seeded into the database by prisma/seed.ts (shown as shortcuts in the dev login modal).
// Anyone with an email at a partner organisation domain can also sign up.

export type DemoUser = { email: string; name: string };

export const demoUsers: DemoUser[] = [
  { email: "rahul.verma@ibm.com", name: "Rahul Verma" },
  { email: "ananya.iyer@ibm.com", name: "Ananya Iyer" },
  { email: "meera.nair@google.com", name: "Meera Nair" },
  { email: "karthik.rao@google.com", name: "Karthik Rao" },
  { email: "sanjay.menon@cisco.com", name: "Sanjay Menon" },
  { email: "divya.shah@cisco.com", name: "Divya Shah" },
  { email: "aditya.kulkarni@wipro.com", name: "Aditya Kulkarni" },
  { email: "neha.joshi@wipro.com", name: "Neha Joshi" },
  { email: "vikram.reddy@infosys.com", name: "Vikram Reddy" },
  { email: "pooja.sharma@infosys.com", name: "Pooja Sharma" },
];
