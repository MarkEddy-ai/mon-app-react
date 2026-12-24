import { internalMutation } from "../_generated/server";

const UNITE_PILOTE = {
  codeUnite: "UNITE_TIPAZA",
  nomUnite: "Unité de Tipaza",
  region: "Centre",
  wilayaSiege: "Tipaza",
};

const PORTS_PILOTES = [
  { codePort: "KHEMISTI", nomPort: "Port de Khemisti", wilaya: "Tipaza", prefixeMaritime: "KH" },
  { codePort: "BOUHAROUN", nomPort: "Port de Bouharoun", wilaya: "Tipaza", prefixeMaritime: "BOU" },
  { codePort: "TIPAZA", nomPort: "Port de Tipaza", wilaya: "Tipaza", prefixeMaritime: "TIP" },
  { codePort: "CHERCHELL", nomPort: "Port de Cherchell", wilaya: "Tipaza", prefixeMaritime: "CH" },
  { codePort: "GOURAYA", nomPort: "Port de Gouraya", wilaya: "Tipaza", prefixeMaritime: "GOU" },
];

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    let unite = await ctx.db
      .query("unites")
      .withIndex("by_codeUnite", (q) => q.eq("codeUnite", UNITE_PILOTE.codeUnite))
      .unique();

    let uniteCreated = false;
    let uniteId = unite?._id;

    if (!uniteId) {
      uniteId = await ctx.db.insert("unites", {
        ...UNITE_PILOTE,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      uniteCreated = true;
    }

    let portsCreated = 0;
    let portsExisting = 0;

    for (const port of PORTS_PILOTES) {
      const existing = await ctx.db
        .query("ports")
        .withIndex("by_codePort", (q) => q.eq("codePort", port.codePort))
        .unique();

      if (existing) {
        portsExisting += 1;
      } else {
        await ctx.db.insert("ports", {
          codePort: port.codePort,
          nomPort: port.nomPort,
          uniteId,
          wilaya: port.wilaya,
          prefixeMaritime: port.prefixeMaritime,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        portsCreated += 1;
      }
    }

    return {
      uniteCode: UNITE_PILOTE.codeUnite,
      uniteCreated,
      portsCreated,
      portsExisting,
    };
  },
});
