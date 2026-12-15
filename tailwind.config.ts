import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef5fe", 100: "#dceafd", 200: "#bdd6fb", 300: "#93bbf7",
          400: "#6399ee", 500: "#3f80e6", 600: "#2f6fdb", 700: "#285dba",
          800: "#254e96", 900: "#234277"
        }
      },
      boxShadow: {
        card: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06)"
      }
    }
  },
  plugins: []
};
export default config;
