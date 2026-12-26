/*
  LA FIN website settings
  -----------------------
  This is the only file you need to edit for prices, text and contact details.
  Change the words or numbers between the quote marks, save, and refresh the page.

  PRICE:  price: { 20: null, 50: null }   shows "Price on WhatsApp"
          price: { 20: 499, 50: 999 }     shows both prices and adds up the bag total
  MRP:    mrp: { 20: 699, 50: 1499 }      shows a crossed-out MRP next to each price (leave null to hide it)
  STOCK:  inStock: false  turns the button into "Sold out"
  NOTES:  fill top, heart and base, for example  top: "Bergamot, sea salt"
          The notes stay hidden until you fill them.
  TIME:   wear and when are the words shown, hours is the part of the day used by
          "Find your hour" (24-hour clock, so [17, 20.5] is 5 pm to 8:30 pm)
*/
window.LAFIN = {
  name: "LA FIN Perfume",

  // Default price for all perfumes (in ₹), by bottle size in ml.
  // Change these two numbers to update all four perfumes at once.
  // Set either value to null to show "Price on WhatsApp" instead.
  price: { 20: 499, 50: 999 },
  mrp: { 20: null, 50: null },

  // Optional: paste your real UPI ID (for example "name@okaxis") and/or replace upiQrImage with your real QR photo.
  upiId: "",
  upiName: "LA FIN Perfume",
  upiQrImage: "img/upi-qr-sample.svg",

  // Bottle sizes offered when adding a perfume to the bag (in ml).
  sizes: [20, 50],

  // Number that receives the orders. Country code first, no + and no spaces.
  whatsapp: "917567703054",

  phones: ["+91 75677 03054", "+91 96647 24402"],
  address: ["Radhika Park Street No. 2,", "Nr. St Mery School, Morbi Road,", "Rajkot - 360003"],
  gst: "24FPXPA3562N1ZA",

  // Paste full links here and the icons appear in the footer.
  instagram: "",
  facebook: "",
  youtube: "",

  // A line of text here adds a slim bar at the very top, for example "Free delivery this week".
  announcement: "",

  perfumes: [
    {
      id: "aura-x",
      name: "Aura X",
      big: ["AURA", "X"],
      image: "aura",
      wear: "Morning",
      when: "For the morning",
      hours: [5, 11],
      // Uses the shared price/mrp above. Set numbers here only to override this perfume.
      price: { 20: null, 50: null },
      mrp: { 20: null, 50: null },
      inStock: true,
      text: "Cool, clean and bright, like first light on the sea. For early starts and white shirts.",
      notes: { top: "", heart: "", base: "" },
      colour: { juice: "#93dde0", mix: 0.5, deep: "#0a5560", lit: "#d5f6f4", tone: "light" }
    },
    {
      id: "victoria-sector",
      name: "Victoria Sector",
      big: ["VICTORIA", "SECTOR"],
      image: "victoria",
      wear: "Afternoon",
      when: "For the afternoon",
      hours: [11, 17],
      price: { 20: null, 50: null },
      mrp: { 20: null, 50: null },
      inStock: true,
      text: "Warm and golden, like late sun through old glass. For long lunches and full rooms.",
      notes: { top: "", heart: "", base: "" },
      colour: { juice: "#f6bd3a", mix: 0.52, deep: "#7a4300", lit: "#ffe7a6", tone: "light" }
    },
    {
      id: "purple-oud",
      name: "Purple Oud",
      big: ["PURPLE", "OUD"],
      image: "purple",
      wear: "Dusk",
      when: "For dusk",
      hours: [17, 20.5],
      price: { 20: null, 50: null },
      mrp: { 20: null, 50: null },
      inStock: true,
      text: "Deep, woody and slow, with smoke at the edges. For evenings that start outdoors.",
      notes: { top: "", heart: "", base: "" },
      colour: { juice: "#43206f", mix: 0.56, deep: "#2a1148", lit: "#a47ad6", tone: "dark" }
    },
    {
      id: "choco-elixir",
      name: "Choco Elixir",
      big: ["CHOCO", "ELIXIR"],
      image: "choco",
      wear: "Night",
      when: "For the night",
      hours: [20.5, 29],
      price: { 20: null, 50: null },
      mrp: { 20: null, 50: null },
      inStock: true,
      text: "Dark and rich, like good chocolate. For late tables and the ride home.",
      notes: { top: "", heart: "", base: "" },
      colour: { juice: "#4a1607", mix: 0.58, deep: "#260a03", lit: "#d9722c", tone: "dark" }
    }
  ]
};
