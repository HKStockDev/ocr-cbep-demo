/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        warehouse: {
          bg: "#0f1419",
          panel: "#1a2332",
          border: "#2d3a4f",
          accent: "#3d9e6f",
          warn: "#d4a017",
          danger: "#c44b4b",
          muted: "#8b9bb4",
          text: "#e8eef7",
        },
      },
    },
  },
  plugins: [],
};
