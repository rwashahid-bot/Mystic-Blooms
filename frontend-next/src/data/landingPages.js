// Pages for what people search on Google. Titles and descriptions for search results are in
// backend/src/lib/seo.js (PAGES) and can be changed in Admin > SEO.
// Only write things here that are true for the shop. Delivery fees come from the store settings.
export const landingPages = [
  {
    path: '/flower-delivery-islamabad',
    link: 'Flower Delivery Islamabad',
    title: 'Flower & Bouquet Delivery in Islamabad',
    subtitle: 'Handmade chenille flowers from our Islamabad studio to your door.',
    text: [
      'Mystic Blooms is based in Islamabad. We make every bouquet, basket and gift box by hand from soft chenille stems, then deliver it in Islamabad, Rawalpindi and the rest of Pakistan.',
      'These are not fresh flowers. They need no water, they do not wilt, and the person you send them to can keep them on a table or shelf long after the day is over.',
      'Sending a surprise? Tick "This is a gift" at checkout, add the recipient’s address and write a message card.',
    ],
    products: { sort: 'featured', limit: 8 },
    productsTitle: 'Flowers to send in Islamabad',
    showDelivery: true,
    faqs: [
      { q: 'How early should I order?', a: 'Made-to-order bouquets and baskets need around two weeks. Ready-made stems need less time. Each product page shows its own preparation time, and checkout only offers dates we can meet.' },
      { q: 'Can I pay cash on delivery?', a: 'The payment methods available for your order, including cash on delivery when it is offered, are shown at checkout.' },
    ],
  },
  {
    path: '/pipe-cleaner-flowers',
    link: 'Pipe Cleaner Flowers',
    title: 'Pipe Cleaner Flowers & Bouquets in Pakistan',
    subtitle: 'Soft, fuzzy, colourful flowers, shaped by hand from chenille stems.',
    text: [
      'Pipe cleaner flowers and chenille flowers are the same thing. A chenille stem is a thin wire covered in soft fibre. We bend, twist and layer the stems into petals and leaves until they become roses, tulips, peonies, sunflowers and daisies.',
      'You can buy a single stem, a wrapped bouquet, a full basket or a gift box. If you have a colour or flower in mind that you cannot see here, send us a custom order request with a reference photo.',
      'To care for them, keep them dry and out of direct sunlight, and dust them gently with a soft brush.',
    ],
    products: { sort: 'popular', limit: 8 },
    productsTitle: 'Pipe cleaner flowers and bouquet prices',
    showPrices: true,
    faqs: [
      { q: 'Do pipe cleaner flowers wilt?', a: 'No. They are made of wire and soft fibre, so they need no water and do not wilt.' },
      { q: 'Can I choose the colours?', a: 'Yes. Many products let you note a colour preference, and a custom order can be made in the colours you want.' },
    ],
  },
  {
    path: '/birthday-flowers',
    link: 'Birthday Flowers',
    title: 'Birthday Flowers & Gifts',
    subtitle: 'A handmade birthday gift they can keep.',
    text: [
      'Send a birthday bouquet that is still there next year. Our chenille flowers are made by hand in Islamabad and delivered across Pakistan.',
      'Pick a pastel bouquet for something soft, a rainbow basket for something bold, or a gift box with a mini bouquet, chocolate and a handwritten card. Add the recipient’s name and your own message when you order.',
      'Birthdays have fixed dates, so please book early. Most bouquets and baskets are made to order and need around two weeks.',
    ],
    products: { occasion: 'Birthday', limit: 8 },
    productsTitle: 'Birthday bouquets and gifts',
    faqs: [{ q: 'Can you deliver straight to the birthday person?', a: 'Yes. Tick "This is a gift" at checkout and enter their details. We can hide the prices on the packing slip.' }],
  },
  {
    path: '/anniversary-flowers',
    link: 'Anniversary Flowers',
    title: 'Anniversary Flowers & Roses',
    subtitle: 'Handmade roses for a love that lasts.',
    text: [
      'Roses are the classic anniversary flower. Ours are shaped by hand from chenille stems, so they never wilt and can be kept as a reminder of the day.',
      'Choose a full bouquet of deep red and blush roses, a single red rose, or a gift box with a handwritten card. You can add a message to your order.',
      'For your own colours, or a design based on your wedding flowers, send us a custom order request.',
    ],
    products: { occasion: 'Anniversary', limit: 8 },
    productsTitle: 'Anniversary roses and gifts',
    faqs: [{ q: 'Can you copy my wedding bouquet?', a: 'Send us a photo through the custom order form. We will tell you what is possible in chenille and give you a quote.' }],
  },
];
