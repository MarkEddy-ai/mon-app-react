import { v } from "convex/values";
import { internalMutation } from "../_generated/server";

const UNITE_APP = {
  codeUnite: "UNITE_TIPAZA",
  nomUnite: "Unité de Tipaza",
  region: "Centre",
  wilayaSiege: "Tipaza",
};

const PORTS_APP = [
  {
    codePort: "KHEMISTI",
    nomPort: "Port de Khemisti",
    wilaya: "Tipaza",
    prefixeMaritime: "KH",
  },
  {
    codePort: "BOUHAROUN",
    nomPort: "Port de Bouharoun",
    wilaya: "Tipaza",
    prefixeMaritime: "BOU",
  },
  {
    codePort: "TIPAZA",
    nomPort: "Port de Tipaza",
    wilaya: "Tipaza",
    prefixeMaritime: "TIP",
  },
  {
    codePort: "CHERCHELL",
    nomPort: "Port de Cherchell",
    wilaya: "Tipaza",
    prefixeMaritime: "CH",
  },
  {
    codePort: "GOURAYA",
    nomPort: "Port de Gouraya",
    wilaya: "Tipaza",
    prefixeMaritime: "GOU",
  },
];

export const run = internalMutation({
  args: {},
  returns: v.object({
    uniteCreated: v.boolean(),
    portsCreated: v.number(),
    portsAlreadyPresent: v.number(),
  }),
  handler: async (ctx) => {
    const now = Date.now();
    const existingUnite = await ctx.db
      .query("unites")
      .withIndex("by_codeUnite", (q) =>
        q.eq("codeUnite", UNITE_APP.codeUnite),
      )
      .unique();

    let uniteCreated = false;
    const uniteId =
      existingUnite?._id ??
      (await ctx.db.insert("unites", {
        ...UNITE_APP,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      }));

    if (!existingUnite) {
      uniteCreated = true;
    }

    let portsCreated = 0;
    let portsAlreadyPresent = 0;

    for (const port of PORTS_APP) {
      const existingPort = await ctx.db
        .query("ports")
        .withIndex("by_codePort", (q) => q.eq("codePort", port.codePort))
        .unique();

      if (existingPort) {
        portsAlreadyPresent += 1;
        continue;
      }

      await ctx.db.insert("ports", {
        ...port,
        uniteId,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      portsCreated += 1;
    }

    return { uniteCreated, portsCreated, portsAlreadyPresent };
  },
});
