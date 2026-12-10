# Fairtaler Translate

A private translator with extra help for Japanese — in your browser and on Android.

> ℹ️ The programs I publish are always free and open source. I generate them with AI for no other reason than that I need and use the app myself. I publish them so anyone who wants to can use them too. Because I don't know anything about programming, I probably won't accept merge requests, but feel free to fork the project and make something beautiful out of it.

## Get started

### 💻 On your computer: in the browser
**Open → https://fabian42069.codeberg.page/fairtaler-translate/**

Nothing to install, works in any modern browser. The first start takes a little longer, because the offline translator and the voices are downloaded once.

### 📱 On Android
1. On your phone, download the APK of the **[latest release](../../releases/latest)** (or install it from [Fabians App Store](https://fabian42069.codeberg.page/fabians-app-store/)).
2. Open the downloaded file and tap **Install**. If your phone asks, allow installing apps from this source.

## Screenshots
<p>
  <img src="docs/screenshots/desktop.jpg" alt="Fairtaler in the browser, with Ask AI open under the translation" width="560">
</p>
<p>
  <img src="docs/screenshots/phone-ask-ai.jpg" alt="Fairtaler on a phone, with Ask AI open" width="220">
  <img src="docs/screenshots/phone-ai-model.jpg" alt="Choosing the AI model" width="220">
</p>

## What it does
- **Translate offline** (Mozilla's translator, your text never leaves your device), or choose an online source: Google, Google via a privacy proxy, DuckDuckGo, MyMemory, Apertium, LibreTranslate or Ollama.
- **Japanese and Chinese help:** readings and romaji, type in romaji to write Japanese, draw kanji/kana by hand, and a 漢字 button that shows the meaning of every kanji or Chinese character (with pinyin), in your text and in the translation.
- **Ask AI:** chat about your translation when the machine translator misses context, or let it check what you wrote to practise your grammar. Choose Ollama on your own computer or server (default), a small model that runs right in your browser (no account, nothing leaves your device), Mistral AI, Claude or ChatGPT; online services use your own API key, kept only on your device.
- **Listen** with natural offline voices.

<details>
<summary>For developers: build it yourself</summary>

```
npm install
npm run build      # the website, in dist/
npm run web        # publish the website to Codeberg Pages
npm run apk        # Android APK
npm run appimage   # Linux AppImage
```
</details>

## License
GPL-3.0-or-later
