const languages = [
  ["en", "English"],
  ["hi", "Hindi"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["it", "Italian"],
  ["pt", "Portuguese"],
  ["ru", "Russian"],
  ["ja", "Japanese"],
  ["ko", "Korean"],
  ["zh-CN", "Chinese (Simplified)"],
  ["ar", "Arabic"],
  ["bn", "Bengali"],
  ["ta", "Tamil"],
  ["te", "Telugu"],
  ["mr", "Marathi"],
  ["gu", "Gujarati"],
  ["pa", "Punjabi"],
  ["ur", "Urdu"],
  ["tr", "Turkish"],
  ["nl", "Dutch"],
  ["pl", "Polish"],
  ["sv", "Swedish"],
  ["vi", "Vietnamese"],
  ["th", "Thai"],
  ["id", "Indonesian"],
  ["fa", "Persian"],
  ["he", "Hebrew"],
  ["uk", "Ukrainian"],
  ["el", "Greek"]
];

const sourceLang = document.querySelector("#sourceLang");
const targetLang = document.querySelector("#targetLang");
const sourceText = document.querySelector("#sourceText");
const translatedText = document.querySelector("#translatedText");
const translateButton = document.querySelector("#translateButton");
const clearInput = document.querySelector("#clearInput");
const charCount = document.querySelector("#charCount");
const statusLine = document.querySelector("#statusLine");
const copyButton = document.querySelector("#copyButton");
const speakButton = document.querySelector("#speakButton");
const swapLanguages = document.querySelector("#swapLanguages");
const themeToggle = document.querySelector("#themeToggle");
const apiKeyInput = document.querySelector("#apiKeyInput");
const regionInput = document.querySelector("#regionInput");
const saveApiKey = document.querySelector("#saveApiKey");
const providerInputs = document.querySelectorAll('input[name="provider"]');
const providerCards = document.querySelectorAll("[data-provider-card]");

const storagePrefix = "translang-ai";
const savedTheme = localStorage.getItem(`${storagePrefix}-theme`);
const savedApiKey = localStorage.getItem(`${storagePrefix}-microsoft-translator-key`);
const savedRegion = localStorage.getItem(`${storagePrefix}-microsoft-translator-region`);
const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
setTheme(savedTheme || (preferredDark ? "dark" : "light"));
apiKeyInput.value = savedApiKey || "";
regionInput.value = savedRegion || "";

function fillLanguageSelects() {
  sourceLang.innerHTML = languages
    .map(([code, name]) => `<option value="${code}">${name}</option>`)
    .join("");

  targetLang.innerHTML = languages
    .map(([code, name]) => `<option value="${code}">${name}</option>`)
    .join("");

  sourceLang.value = "en";
  targetLang.value = "hi";
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(`${storagePrefix}-theme`, theme);
  themeToggle.querySelector(".theme-icon").textContent = theme === "dark" ? "☀" : "☾";
  themeToggle.querySelector(".theme-label").textContent = theme === "dark" ? "Light" : "Dark";
}

function updateCount() {
  charCount.textContent = `${sourceText.value.length} / ${sourceText.maxLength}`;
}

function setLoading(isLoading) {
  translateButton.disabled = isLoading;
  translateButton.classList.toggle("is-loading", isLoading);
}

function showToast(message) {
  const oldToast = document.querySelector(".toast");
  if (oldToast) oldToast.remove();

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 2200);
}

async function translateText() {
  const text = sourceText.value.trim();
  const apiKey = apiKeyInput.value.trim();
  const region = regionInput.value.trim();
  const provider = getSelectedProvider();
  if (!text) {
    statusLine.textContent = "Enter some text first.";
    sourceText.focus();
    return;
  }

  if (provider === "microsoft" && !apiKey) {
    statusLine.textContent = "Add your Microsoft Translator key first.";
    apiKeyInput.focus();
    return;
  }

  setLoading(true);
  statusLine.textContent = "Translating...";
  translatedText.textContent = "";

  try {
    const translated = provider === "microsoft"
      ? await translateWithMicrosoft(text, apiKey, region)
      : await translateWithLibre(text);
    if (!translated) throw new Error("No translation returned.");

    translatedText.textContent = decodeHtml(translated);
    statusLine.textContent = "Translation complete.";
  } catch (error) {
    translatedText.textContent = "Translation failed. Check your internet connection or try again in a moment.";
    statusLine.textContent = error.message;
  } finally {
    setLoading(false);
  }
}

function getSelectedProvider() {
  return document.querySelector('input[name="provider"]:checked')?.value || "libre";
}

async function translateWithLibre(text) {
  const response = await fetch("https://translate.fedilab.app/translate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      q: text,
      source: sourceLang.value,
      target: targetLang.value,
      format: "text"
    })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || "LibreTranslate backend did not respond.");
  }

  return data?.translatedText;
}

async function translateWithMicrosoft(text, apiKey, region) {
  const params = new URLSearchParams({
    "api-version": "3.0",
    from: sourceLang.value,
    to: targetLang.value,
    textType: "plain"
  });
  const endpoint = `https://api.cognitive.microsofttranslator.com/translate?${params.toString()}`;
  const headers = {
    "Content-Type": "application/json",
    "Ocp-Apim-Subscription-Key": apiKey
  };
  if (region) {
    headers["Ocp-Apim-Subscription-Region"] = region;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify([{ Text: text }])
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "Microsoft Translator did not respond.");
  }

  return data?.[0]?.translations?.[0]?.text;
}

function decodeHtml(value) {
  const parser = new DOMParser();
  return parser.parseFromString(value, "text/html").documentElement.textContent;
}

function copyTranslation() {
  const text = translatedText.textContent.trim();
  if (!text || text === "Your translated text will appear here.") {
    showToast("Nothing to copy yet.");
    return;
  }

  navigator.clipboard.writeText(text).then(
    () => showToast("Translation copied."),
    () => showToast("Copy failed.")
  );
}

function speakTranslation() {
  const text = translatedText.textContent.trim();
  if (!("speechSynthesis" in window)) {
    showToast("Speech is not supported in this browser.");
    return;
  }

  if (!text || text === "Your translated text will appear here.") {
    showToast("Translate something first.");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = targetLang.value;
  window.speechSynthesis.speak(utterance);
}

function swapSelectedLanguages() {
  const oldSource = sourceLang.value;
  sourceLang.value = targetLang.value;
  targetLang.value = oldSource;

  const currentTranslation = translatedText.textContent.trim();
  if (currentTranslation && currentTranslation !== "Your translated text will appear here.") {
    sourceText.value = currentTranslation;
    translatedText.textContent = "Your translated text will appear here.";
    statusLine.textContent = "Languages swapped.";
    updateCount();
  }
}

fillLanguageSelects();
updateCount();

sourceText.addEventListener("input", updateCount);
translateButton.addEventListener("click", translateText);
copyButton.addEventListener("click", copyTranslation);
speakButton.addEventListener("click", speakTranslation);
swapLanguages.addEventListener("click", swapSelectedLanguages);
saveApiKey.addEventListener("click", () => {
  const apiKey = apiKeyInput.value.trim();
  const region = regionInput.value.trim();
  if (!apiKey) {
    localStorage.removeItem(`${storagePrefix}-microsoft-translator-key`);
    localStorage.removeItem(`${storagePrefix}-microsoft-translator-region`);
    regionInput.value = "";
    showToast("Translator key removed.");
    return;
  }

  localStorage.setItem(`${storagePrefix}-microsoft-translator-key`, apiKey);
  if (region) {
    localStorage.setItem(`${storagePrefix}-microsoft-translator-region`, region);
  } else {
    localStorage.removeItem(`${storagePrefix}-microsoft-translator-region`);
  }
  showToast("Microsoft Translator settings saved.");
});
providerInputs.forEach((input) => {
  input.addEventListener("change", () => {
    const provider = getSelectedProvider();
    providerCards.forEach((card) => {
      card.classList.toggle("is-selected", card.dataset.providerCard === provider);
    });
    statusLine.textContent = provider === "microsoft"
      ? "Paid Microsoft Translator selected."
      : "Free LibreTranslate selected.";
  });
});
clearInput.addEventListener("click", () => {
  sourceText.value = "";
  translatedText.textContent = "Your translated text will appear here.";
  statusLine.textContent = "Ready when you are.";
  updateCount();
  sourceText.focus();
});

themeToggle.addEventListener("click", () => {
  const currentTheme = document.documentElement.dataset.theme;
  setTheme(currentTheme === "dark" ? "light" : "dark");
});

sourceText.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    translateText();
  }
});
