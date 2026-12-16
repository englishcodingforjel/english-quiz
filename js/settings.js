"use strict";

/**
 * ボイス設定がオンかどうか
 * @returns {boolean} ボイスが有効かどうか
 */
function isVoiceEnabled() {
    return previewStorage.getItem(VOICE_ENABLED_KEY) !== "false";
}

/**
 * ボイス設定の初期化
 */
function initVoiceToggle() {
    const voiceToggle = document.getElementById("voiceToggleCheck");
    if (!voiceToggle) return;
    const voiceLabel = document.querySelector(".voice-label");
    const updateVoiceLabel = () => {
        if (voiceLabel) voiceLabel.textContent = voiceToggle.checked ? "ボイスON" : "ボイスOFF";
    };
    
    voiceToggle.checked = isVoiceEnabled();
    updateVoiceLabel();
    voiceToggle.onchange = () => {
        previewStorage.setItem(VOICE_ENABLED_KEY, voiceToggle.checked ? "true" : "false");
        updateVoiceLabel();
        if (!voiceToggle.checked && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
    };
}

/**
 * 単語クイズの出題方向・回答形式UIを初期化
 */
function initVocabModeControls() {
    const directionButtons = Array.from(document.querySelectorAll("[data-vocab-direction]"));
    const answerButtons = Array.from(document.querySelectorAll("[data-answer-mode]"));
    const answerModeArea = document.getElementById("answerModeArea");
    const weakModeCheck = document.getElementById("weakModeCheck");
    
    const forceEnglishToJapanese = () => {
        vocabDirection = "enToJa";
        answerMode = "choice";
        previewStorage.setItem(VOCAB_DIRECTION_KEY, vocabDirection);
        previewStorage.setItem(ANSWER_MODE_KEY, answerMode);
    };
    
    const render = () => {
        if (weakModeCheck && weakModeCheck.checked) {
            forceEnglishToJapanese();
        }
        directionButtons.forEach(btn => {
            btn.classList.toggle("active", btn.dataset.vocabDirection === vocabDirection);
            btn.disabled = weakModeCheck && weakModeCheck.checked;
        });
        answerButtons.forEach(btn => {
            btn.classList.toggle("active", btn.dataset.answerMode === answerMode);
        });
        if (answerModeArea) {
            answerModeArea.classList.toggle("hidden", vocabDirection !== "jaToEn");
        }
    };
    
    directionButtons.forEach(btn => {
        btn.onclick = () => {
            vocabDirection = btn.dataset.vocabDirection;
            previewStorage.setItem(VOCAB_DIRECTION_KEY, vocabDirection);
            if (vocabDirection === "enToJa") {
                answerMode = "choice";
                previewStorage.setItem(ANSWER_MODE_KEY, answerMode);
            }
            render();
        };
    });
    
    answerButtons.forEach(btn => {
        btn.onclick = () => {
            answerMode = btn.dataset.answerMode;
            previewStorage.setItem(ANSWER_MODE_KEY, answerMode);
            render();
        };
    });
    
    if (vocabDirection === "enToJa") {
        answerMode = "choice";
        previewStorage.setItem(ANSWER_MODE_KEY, answerMode);
    }
    if (weakModeCheck) {
        weakModeCheck.onchange = render;
    }
    render();
}

function readStoredObject(key) {
    try {
        const value = JSON.parse(previewStorage.getItem(key) || "{}");
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch (e) {
        return {};
    }
}

function setControlValue(id, value) {
    const el = document.getElementById(id);
    if (!el || value === undefined || value === null || value === "") return;
    
    if (el.tagName === "SELECT") {
        const hasOption = Array.from(el.options).some(option => option.value === String(value));
        if (!hasOption) return;
    }
    el.value = value;
}

function saveVocabSettings() {
    const previous = readStoredObject(VOCAB_SETTINGS_KEY);
    const difficulty = document.getElementById("difficultySelect").value || previous.difficulty || "";
    const settings = {
        difficulty,
        rangeStart: document.getElementById("rangeStart").value,
        rangeEnd: document.getElementById("rangeEnd").value,
        count: document.getElementById("countInput").value,
        timer: document.getElementById("timerSelect").value
    };
    previewStorage.setItem(VOCAB_SETTINGS_KEY, JSON.stringify(settings));
}

function saveGrammarSettings() {
    const settings = {
        difficulty: document.getElementById("grammarDifficultySelect").value,
        count: document.getElementById("grammarCountInput").value
    };
    previewStorage.setItem(GRAMMAR_SETTINGS_KEY, JSON.stringify(settings));
}

function initSavedQuizSettings() {
    const vocabSettings = readStoredObject(VOCAB_SETTINGS_KEY);
    setControlValue("difficultySelect", vocabSettings.difficulty);
    setControlValue("rangeStart", vocabSettings.rangeStart);
    setControlValue("rangeEnd", vocabSettings.rangeEnd);
    setControlValue("countInput", vocabSettings.count);
    setControlValue("timerSelect", vocabSettings.timer);
    
    const grammarSettings = readStoredObject(GRAMMAR_SETTINGS_KEY);
    setControlValue("grammarDifficultySelect", grammarSettings.difficulty);
    setControlValue("grammarCountInput", grammarSettings.count);
    
    ["difficultySelect", "rangeStart", "rangeEnd", "countInput", "timerSelect"].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const eventName = el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(eventName, saveVocabSettings);
    });
    
    ["grammarDifficultySelect", "grammarCountInput"].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("change", saveGrammarSettings);
    });
}

// ==================== テーマ管理 ====================

/**
 * ダークモードの初期化と切り替え
 */
function initTheme() {
    const themeToggle = document.getElementById("themeToggle");
    const isDark = previewStorage.getItem("theme") === "dark";
    
    if (isDark) {
        document.body.classList.add("dark-mode");
        themeToggle.textContent = "☀️";
    }
    
    themeToggle.onclick = () => {
        document.body.classList.toggle("dark-mode");
        const isDarkMode = document.body.classList.contains("dark-mode");
        themeToggle.textContent = isDarkMode ? "☀️" : "🌙";
        previewStorage.setItem("theme", isDarkMode ? "dark" : "light");
    };
}

// ==================== 音声合成 ====================

/**
 * 英語の読み上げを行う
 * @param {string} text - 読み上げる文字列
 */
let speechTimer;
function speak(text, explicit=false) {
    if (!explicit && !isVoiceEnabled()) return;
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    clearTimeout(speechTimer);
    speechTimer=setTimeout(() => {
        const uttr = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const usVoice = voices.find(v => v.lang.startsWith('en-US') && v.name.includes('Samantha')) || 
                        voices.find(v => v.lang.startsWith('en-US'));
        if (usVoice) uttr.voice = usVoice;
        uttr.lang = 'en-US';
        uttr.rate = 1.0;
        window.speechSynthesis.speak(uttr);
    }, SPEECH_DELAY);
}
