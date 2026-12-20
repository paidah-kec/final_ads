import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: { 50: '#F5F3ED', 100: '#EBEFE8', 200: '#DEE5DD', 300: '#C8D4CA', 400: '#78897F', 500: '#596D61', 600: '#455B50', 700: '#344D42', 800: '#245044', 900: '#163D35' },
        emerald: { 50: '#EAF4EC', 100: '#DDEDE2', 200: '#B9D6C5', 500: '#43876F', 600: '#347A65', 700: '#28634F', 800: '#20513F', 900: '#163D35' },
        forest: '#163D35', jade: '#347A65', sage: '#B9D6C5', ivory: '#F5F3ED', gold: '#D4B483',
      },
    },
  },
  plugins: [],
};

export default config;
