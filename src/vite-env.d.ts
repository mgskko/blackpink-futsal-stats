/// <reference types="vite/client" />

// Fontsource ships CSS only (its package root resolves to index.css). Declared so side-effect import
// checks pass; "…/index.css" must not be used: the package's "./*" export maps it to index.css.css.
declare module "@fontsource-variable/big-shoulders-display";
