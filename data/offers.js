/*
  OLD ROAD IN-STORE OFFERS — edit this file to change the offers on the homepage.

  Where offers appear:
    - In-store offers page (offers.html) shows every live offer, in this order.
    - Homepage shows the first two live offers.

  How to update when Mark texts a new offer:
    1. Put the product photo in assets/img/ (WebP or JPG, about 600px wide is plenty).
    2. Change the fields below. Put the two you most want on the homepage first.
       Three offers fill one row on the offers page; up to six works well.
    3. Set "ends" to the last day of the offer (YYYY-MM-DD). The offer hides itself
       the day after. Leave it as "" for no end date.
    4. Commit and push. GitHub Pages updates within a minute or two.

  Fields:
    title     — product name, e.g. "White matt emulsion"
    detail    — size or small print shown under the title, e.g. "5 litre tin" (optional)
    price     — the price exactly as it should appear, e.g. "£19.99". Leave "" to show "Call for price"
    unit      — shown under the price, e.g. "per roll" (optional)
    image     — path to the photo, relative to the site root
    alt       — short description of the photo for screen readers
    ends      — last day of the offer, YYYY-MM-DD, or ""

  "example: true" keeps the "Example offers" label on the section. Set it to false
  only once Mark has confirmed the offers and prices are real.
*/
window.OLD_ROAD_OFFERS = {
  example: true,
  offers: [
    {
      title: "Dulux Trade Vinyl Matt",
      detail: "Pure Brilliant White, 7.5L",
      price: "",
      unit: "",
      image: "assets/img/offer-vinyl.webp",
      alt: "A tub of Dulux Trade Vinyl Matt in Pure Brilliant White",
      ends: ""
    },
    {
      title: "Dulux Trade Weathershield",
      detail: "Smooth masonry, white, 7.5L",
      price: "",
      unit: "",
      image: "assets/img/offer-weather.webp",
      alt: "A tub of Dulux Trade Weathershield smooth masonry paint in Pure Brilliant White",
      ends: ""
    },
    {
      title: "Armstead Contract Matt",
      detail: "White, 10L",
      price: "",
      unit: "",
      image: "assets/img/offer-armstead.webp",
      alt: "A tub of Armstead Trade Contract Matt in White",
      ends: ""
    }
  ]
};
