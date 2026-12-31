/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // Finish the <head> before sending the page, for every visitor and crawler
  htmlLimitedBots: /.*/,
};

export default config;
