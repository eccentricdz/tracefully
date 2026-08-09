/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ground: "var(--ground)",
        ink: "var(--ink)",
        "ink-muted": "var(--ink-muted)",
        rule: "var(--rule)",
        "tint-weak": "var(--tint-weak)",
        tint: "var(--tint)",
        "tint-strong": "var(--tint-strong)",
        fail: "var(--error)",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
      },
      borderRadius: { sm: "2px", DEFAULT: "3px" },
    },
  },
  plugins: [],
};
