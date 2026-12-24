import type { AuthConfig } from "convex/server";

const domain = process.env.CONVEX_AUTH_DOMAIN;
if (!domain) {
  throw new Error("Missing CONVEX_AUTH_DOMAIN for Convex auth configuration.");
}

const authConfig: AuthConfig = {
  providers: [
    {
      domain,
      applicationID: "convex",
    },
  ],
};

export default authConfig;
