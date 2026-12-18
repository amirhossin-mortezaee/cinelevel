/// <reference types="vite/client" />

declare module '*.wasm?url' {
  const src: string;
  export default src;
}

declare module '*.ttf' {
  const src: string;
  export default src;
}

interface Window {
  /** Injected only by the Android WebView shell (android/…/MainActivity.java). */
  CineLevelAndroid?: {
    saveBackup(filename: string, base64: string): void;
  };
}
