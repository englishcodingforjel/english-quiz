"use strict";

// Keep v8 settings and review history separate from the original site.
const previewStorage = {
    getItem: key => localStorage.getItem("english-v8:" + key),
    setItem: (key, value) => localStorage.setItem("english-v8:" + key, value),
    removeItem: key => localStorage.removeItem("english-v8:" + key)
};

// ==================== 定数定義 ====================
const PASSWORD = "tkg";
const DEFAULT_QUESTION_COUNT = 20;
const TIMER_UPDATE_INTERVAL = 50;
const SPEECH_DELAY = 50;
const TIMER_UPDATE_TIMEOUT = 5000;
const DIFFICULTY_MAP = { basic: "1", standard: "2", advanced: "3" };
const GRAMMAR_VIEWS = ["grammarModeSelection", "grammarTypeSelection", "grammarFillCategory", "grammarMenu"];
const VOICE_ENABLED_KEY = "voiceEnabled";
const VOCAB_DIRECTION_KEY = "vocabDirection";
const ANSWER_MODE_KEY = "answerMode";
const VOCAB_SETTINGS_KEY = "vocabSettings";
const GRAMMAR_SETTINGS_KEY = "grammarSettings";

// ==================== DOM要素の取得 ====================
const views = {
    mastery: document.getElementById('masteryView'),
    listening: document.getElementById("listeningView"),
    cards: document.getElementById("cardsView"),
    password: document.getElementById("passwordView"),
    modeSelection: document.getElementById("modeSelectionView"),
    vocabStudySelection: document.getElementById("vocabStudySelectionView"),
    menu: document.getElementById("menuView"),
    quiz: document.getElementById("quizView"),
    result: document.getElementById("resultView"),
    interpretationGame: document.getElementById("interpretationGameView"),
    grammarModeSelection: document.getElementById("grammarModeSelectionView"),
    grammarTypeSelection: document.getElementById("grammarTypeSelectionView"),
    grammarFillCategory: document.getElementById("grammarFillCategoryView"),
    grammarMenu: document.getElementById("grammarMenuView")
};

const topScore = document.getElementById("topScore");
const timerBar = document.getElementById("timerBar");
const dotContainer = document.getElementById("dotProgress");
const choiceButtons = Array.from(document.querySelectorAll(".choice"));
const nextBtn = document.getElementById("nextBtn");
const topTitle = document.getElementById("topTitle");
const questionWord = document.getElementById("questionWord");
const questionSource = document.getElementById("questionSource");
const questionContainer = document.getElementById("questionContainer");
const choicesGrid = document.getElementById("choicesGrid");
const progressText = document.getElementById("progressText");
const timerBarContainer = document.getElementById("timerBarContainer");
const progressBarContainer = document.getElementById("progressBarContainer");
const typingAnswerArea = document.getElementById("typingAnswerArea");
const typingSlots = document.getElementById("typingSlots");
const typingCorrectAnswer = document.getElementById("typingCorrectAnswer");
const typingAnswerInput = document.getElementById("typingAnswerInput");
const pronounceHintBtn = document.getElementById("pronounceHintBtn");

// ==================== 状態変数 ====================
let allEntries = [];
let quizEntries = [];
let currentIndex = 0;
let correctCount = 0;
let graduatedWeakWords = [];
let currentChoicesData = [];
let answered = false;
let timerInterval = null;
let timeLimit = 0;
let csvCache = {};
let announcements = [];
let isGrammarMode = false;
let isWeakReviewSettings = false;
let currentGrammarCategory = "";
let currentGrammarDifficulty = "standard";
let vocabDirection = previewStorage.getItem(VOCAB_DIRECTION_KEY) || "enToJa";
let answerMode = previewStorage.getItem(ANSWER_MODE_KEY) || "choice";
let activeInterpretationSetId = "";
let activeInterpretationQuestionIndex = 0;
let isInterpretationAnswerConfirmed = false;
let activeSyntaxStageId = "stage1";
let interpretationAnswerMemory = {};

// 英文解釈ゲームの問題データは interpretation-data.js で定義
const INTERPRETATION_QUESTION_SETS = window.INTERPRETATION_QUESTION_SETS || {};

// ==================== ユーティリティ関数 ====================

/**
 * 配列をFisher-Yatesアルゴリズムでシャッフル（破壊的・均一なランダム化）
 * @param {Array} array - シャッフルする配列
 * @returns {Array} シャッフルされた配列（同一参照）
 */
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}
