/**
 * Shared motion tokens and variants.
 * Keep timing short and consistent so every surface feels like one product.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1];
export const EASE_SOFT = [0.16, 1, 0.3, 1];

export const VIEWPORT_ONCE = { once: true, amount: 0.2 };
export const VIEWPORT_SOFT = { once: true, amount: 0.12 };

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.45, ease: EASE_OUT },
  },
};

export const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: EASE_OUT },
  },
};

export const fadeUpSmall = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: EASE_OUT },
  },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.97 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.42, ease: EASE_OUT },
  },
};

export const staggerContainer = (stagger = 0.07, delay = 0) => ({
  hidden: {},
  visible: {
    transition: { staggerChildren: stagger, delayChildren: delay },
  },
});

export const staggerItem = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: EASE_OUT },
  },
};

export const staggerCard = {
  hidden: { opacity: 0, y: 16, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.45, ease: EASE_OUT },
  },
};

export const hoverLift = {
  y: -4,
  transition: { type: 'spring', stiffness: 320, damping: 26 },
};

export const hoverLiftSmall = {
  y: -2,
  transition: { type: 'spring', stiffness: 360, damping: 28 },
};

export const pressScale = {
  scale: 0.98,
  transition: { type: 'spring', stiffness: 420, damping: 30 },
};

export const dialogSpring = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.9,
};
