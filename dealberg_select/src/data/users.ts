// Demo shopper accounts (prototype only — real accounts and OTP delivery will come from the backend).
// Anyone can also sign in with any email; new emails are asked for their name once.

export type DemoUser = { email: string; name: string };

/** Every account signs in with this one-time code in the prototype. */
export const DEMO_OTP = "1234";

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
