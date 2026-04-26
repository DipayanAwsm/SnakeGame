import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.neonsnakerush.game",
  appName: "Neon Snake Rush",
  webDir: ".",
  bundledWebRuntime: false,
  android: {
    allowMixedContent: true,
    backgroundColor: "#04070f",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
