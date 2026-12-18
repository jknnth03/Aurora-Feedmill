import { useEffect, useMemo, useState } from "react";
import Lottie from "lottie-react";
import defaultAnimation from "../../assets/NoDataFound.json";
import { PALETTES } from "../../utils/paletteUtils";

// How far each orange or yellow of the animation is from white: 0 is the
// palette color itself, higher is lighter.
const RECOLOR = {
  f37925: 0,
  ff9649: 0.25,
  ffc936: 0.45,
  ffdc69: 0.6,
};

const toHex = (rgb) =>
  rgb
    .slice(0, 3)
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const fromHex = (hex) =>
  [0, 2, 4].map(
    (i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255,
  );

const lighten = (rgb, amount) => rgb.map((v) => v + (1 - v) * amount);

const recolor = (rgb, primary) => {
  const amount = RECOLOR[toHex(rgb)];
  return amount === undefined
    ? rgb
    : [...lighten(primary, amount), ...rgb.slice(3)];
};

// Copies the animation with its oranges and yellows in the palette color.
const paintAnimation = (animation, primaryHex) => {
  const primary = fromHex(primaryHex);
  const isColor = (k) =>
    Array.isArray(k) && k.length >= 3 && k.every((v) => typeof v === "number");
  const walk = (node) => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const copy = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === "c" && value && isColor(value.k)) {
        copy.c = { ...value, k: recolor(value.k, primary) };
      } else if (key === "s" && node.e !== undefined && isColor(value)) {
        // A keyframe of an animated color.
        copy.s = recolor(value, primary);
      } else {
        copy[key] = walk(value);
      }
    }
    return copy;
  };
  return walk(animation);
};

const getPaletteId = () =>
  localStorage.getItem("selectedPalette") || "default-orange";

const NoDataAnimation = ({ animationData }) => {
  const [paletteId, setPaletteId] = useState(getPaletteId);

  useEffect(() => {
    const onChange = () => setPaletteId(getPaletteId());
    window.addEventListener("paletteChanged", onChange);
    return () => window.removeEventListener("paletteChanged", onChange);
  }, []);

  // Only the default animation is recolored; Default Orange keeps it as is.
  const data = useMemo(() => {
    if (animationData) return animationData;
    const palette = PALETTES.find((p) => p.id === paletteId);
    if (!palette || palette.id === "default-orange") return defaultAnimation;
    return paintAnimation(defaultAnimation, palette.primary);
  }, [animationData, paletteId]);

  return <Lottie animationData={data} loop autoplay />;
};

export default NoDataAnimation;
