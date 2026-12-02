import heroCollage from "@/assets/hero-collage.jpg";
import mechKeyboard from "@/assets/products/mech-keyboard.jpg";
import ancHeadphones from "@/assets/products/anc-headphones.jpg";
import powerBank from "@/assets/products/power-bank.jpg";
import usbcHub from "@/assets/products/usbc-hub.jpg";
import ergoMouse from "@/assets/products/ergo-mouse.jpg";
import miniSpeaker from "@/assets/products/mini-speaker.jpg";
import webcam4k from "@/assets/products/webcam-4k.jpg";
import ganCharger from "@/assets/products/gan-charger.jpg";
import espressoMaker from "@/assets/products/espresso-maker.jpg";
import deskOrganizer from "@/assets/products/desk-organizer.jpg";
import deskClock from "@/assets/products/desk-clock.jpg";
import insulatedTumbler from "@/assets/products/insulated-tumbler.jpg";
import airPurifier from "@/assets/products/air-purifier.jpg";
import monitorLightbar from "@/assets/products/monitor-lightbar.jpg";
import pourOverKettle from "@/assets/products/pour-over-kettle.jpg";
import laptopStand from "@/assets/products/laptop-stand.jpg";

export const HERO_COLLAGE_IMAGE = heroCollage;

const PRODUCT_ASSET_MAP: Record<string, string> = {
  "mech-keyboard": mechKeyboard,
  "anc-headphones": ancHeadphones,
  "power-bank": powerBank,
  "usbc-hub": usbcHub,
  "ergo-mouse": ergoMouse,
  "mini-speaker": miniSpeaker,
  "webcam-4k": webcam4k,
  "gan-charger": ganCharger,
  "espresso-maker": espressoMaker,
  "desk-organizer": deskOrganizer,
  "desk-clock": deskClock,
  "insulated-tumbler": insulatedTumbler,
  "air-purifier": airPurifier,
  "monitor-lightbar": monitorLightbar,
  "pour-over-kettle": pourOverKettle,
  "laptop-stand": laptopStand,
};

export function resolveProductImage(rawUrl: string): string {
  if (rawUrl.startsWith("asset:")) {
    const key = rawUrl.slice("asset:".length);
    return PRODUCT_ASSET_MAP[key] ?? mechKeyboard;
  }
  if (rawUrl.startsWith("storage:")) {
    const storagePath = rawUrl.slice("storage:".length).replace(/^\/+/, "");
    return `/api/public/media/${storagePath}`;
  }
  return rawUrl;
}

export function getProductGallery(primaryImage: string, galleryImages: string[]): string[] {
  const combined = [primaryImage, ...galleryImages].filter((u) => u.trim().length > 0);
  const unique = Array.from(new Set(combined));
  return unique.map(resolveProductImage);
}
