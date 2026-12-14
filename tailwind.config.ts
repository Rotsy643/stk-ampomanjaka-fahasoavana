import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff", 100: "#dfe9ff", 200: "#c5d6ff", 300: "#a2baff",
          400: "#7d94fc", 500: "#5e6ef5", 600: "#4749e8", 700: "#3b3bcd",
          800: "#3233a5", 900: "#2e3082"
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
