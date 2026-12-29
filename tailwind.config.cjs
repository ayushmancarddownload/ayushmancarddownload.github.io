/** Tailwind ab build ke time banta hai (pehle browser me CDN se banta tha, wo slow tha). */
module.exports = {
  content: ['./src/**/*.{astro,html,js,ts}'],
  theme: {
    extend: {
      colors: {
        // Logo ke rang: pink/magenta (emerald ki jagah) aur orange (teal ki jagah). Poori site isi se badal jati hai.
        emerald: { 50:'#fff1f5',100:'#ffe0ea',200:'#ffc2d6',300:'#ff93b5',400:'#f95a8c',500:'#ec2f6c',600:'#d81b60',700:'#ad1457',800:'#880e4f',900:'#5c0a35',950:'#3b0522' },
        teal: { 50:'#fff7ed',100:'#ffedd5',200:'#fed7aa',300:'#fdba74',400:'#fb923c',500:'#f97316',600:'#ea580c',700:'#c2410c',800:'#9a3412',900:'#7c2d12',950:'#431407' },
      },
    },
  },
  plugins: [],
};
