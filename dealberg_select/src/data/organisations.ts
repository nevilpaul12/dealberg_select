// Partner organisations whose members shop on DealBerg Select (demo data).
// Membership is recognised from the email domain.

export type Organisation = { domain: string; name: string };

export const organisations: Organisation[] = [
  { domain: "ibm.com", name: "IBM" },
  { domain: "google.com", name: "Google" },
  { domain: "cisco.com", name: "Cisco" },
  { domain: "wipro.com", name: "Wipro" },
  { domain: "infosys.com", name: "Infosys" },
];

export function organisationFor(email: string | undefined): Organisation | undefined {
  const domain = email?.split("@")[1]?.toLowerCase();
  return domain ? organisations.find((o) => o.domain === domain) : undefined;
}
