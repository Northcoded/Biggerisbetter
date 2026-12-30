// Burning rules, adapted from Havoc (github.com/nickmackenzie1/havoc, MIT): each material has a
// temperature it catches at, an amount of fuel, and how readily it burns. Water puts it out.
export const MATERIALS = {
  timber: { ignite: 300, fuel: 14, burn: 0.55 },
  thatch: { ignite: 190, fuel: 9, burn: 0.85 },
  leaves: { ignite: 160, fuel: 8, burn: 0.9 },
  cloth: { ignite: 150, fuel: 7, burn: 0.95 },
  plastic: { ignite: 260, fuel: 8, burn: 0.5 },
  powder: { ignite: 60, fuel: 5, burn: 1 },
};
