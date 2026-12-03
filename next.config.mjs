// transpilePackages: compile Motion down to the browserslist targets in package.json, so older in-app browsers
// (WhatsApp / X / Instagram webviews on older phones) can still run the story.
export default { devIndicators: false, transpilePackages: ["motion", "framer-motion", "motion-dom", "motion-utils"] };
