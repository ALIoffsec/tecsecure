/** Pictures made for the site themes, each used in one place: public/theme. */
export const staticPictures = {
  kit: { src: "/theme/installer-kit.webp", width: 640, height: 400 },
  gift: { src: "/theme/first-purchase-gift.webp", width: 640, height: 520 },
  phone: { src: "/theme/ip-phone.webp", width: 448, height: 320 },
  bag: { src: "/theme/tool-bag.webp", width: 560, height: 560 }
} as const;
export type StaticPicture = keyof typeof staticPictures;
