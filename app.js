"use strict";

// ==================== イベントリスナー登録 ====================

// パスワードログイン
document.getElementById("passwordBtn").onclick = async () => {
    const passwordInput = document.getElementById("passwordInput");
    const passwordError = document.getElementById("passwordError");
    if (passwordInput.value === PASSWORD) {
        await Study.ready;
        showView("modeSelection");
    } else {
        passwordError.textContent = "パスワードが違います";
    }
};

// モード選択遷移
document.getElementById("selectVocabBtn").onclick = () => {
    isGrammarMode = false;
    showView("vocabStudySelection");
};
document.getElementById("selectNormalVocabBtn").onclick = () => openVocabStudyMenu(false);
document.getElementById("selectWeakReviewBtn").onclick = () => {
    if (getWeakWords().length === 0) {
        alert("苦手単語はまだありません");
        return;
    }
    openVocabStudyMenu(true);
};
document.getElementById("selectGrammarBtn").onclick = () => {
    isGrammarMode = true;
    isWeakReviewSettings = false;
    showView("grammarFillCategory");
};
document.getElementById("selectInterpretationGameBtn").onclick = () => {
    isGrammarMode = false;
    isWeakReviewSettings = false;
    showInterpretationPanel("interpretationStageSelect");
    showView("interpretationGame");
};
document.getElementById("backToModeBtn").onclick = () => {
    isWeakReviewSettings = false;
    showView("modeSelection");
};
document.getElementById("backToVocabStudySelectionBtn").onclick = () => showView("vocabStudySelection");
document.getElementById("backToModeFromVocabStudyBtn").onclick = () => showView("modeSelection");
document.getElementById("backToModeFromInterpretationBtn").onclick = () => {
    isWeakReviewSettings = false;
    showView("modeSelection");
};
document.getElementById("selectSyntaxStageBtn").onclick = () => openSyntaxStage("stage1");
document.getElementById("selectSyntaxStage2Btn").onclick = () => openSyntaxStage("stage2");
document.getElementById("backToInterpretationStagesBtn").onclick = () => showInterpretationPanel("interpretationStageSelect");
document.getElementById("backToSyntaxStageBtn").onclick = () => showInterpretationPanel("syntaxStageView");
document.getElementById("selectPattern1Btn").onclick = () => {
    startInterpretationQuestionSet(getPatternSetId(1));
};
document.getElementById("selectPattern2Btn").onclick = () => {
    const setId = getPatternSetId(2);
    if (INTERPRETATION_QUESTION_SETS[setId]) {
        startInterpretationQuestionSet(setId);
    } else {
        document.getElementById("syntaxStageStatus").textContent = "この文型は準備中です";
    }
};
document.getElementById("selectPattern3Btn").onclick = () => {
    const setId = getPatternSetId(3);
    if (INTERPRETATION_QUESTION_SETS[setId]) {
        startInterpretationQuestionSet(setId);
    } else {
        document.getElementById("syntaxStageStatus").textContent = "この文型は準備中です";
    }
};
document.getElementById("selectPattern4Btn").onclick = () => {
    const setId = getPatternSetId(4);
    if (INTERPRETATION_QUESTION_SETS[setId]) {
        startInterpretationQuestionSet(setId);
    } else {
        document.getElementById("syntaxStageStatus").textContent = "この文型は準備中です";
    }
};
document.getElementById("selectPattern5Btn").onclick = () => {
    const setId = getPatternSetId(5);
    if (INTERPRETATION_QUESTION_SETS[setId]) {
        startInterpretationQuestionSet(setId);
    } else {
        document.getElementById("syntaxStageStatus").textContent = "この文型は準備中です";
    }
};
document.getElementById("confirmInterpretationBtn").onclick = confirmInterpretationAnswer;

// 文法モード選択
document.getElementById("selectGrammarProblemBtn").onclick = () => showView("grammarTypeSelection");
document.getElementById("backToMainModeBtn").onclick = () => {
    isGrammarMode = false;
    showView("modeSelection");
};

// 文法問題タイプ選択
document.getElementById("selectFillBlankBtn").onclick = () => showView("grammarFillCategory");
document.getElementById("backToGrammarModeBtn").onclick = () => showView("grammarModeSelection");

// 空所補充カテゴリ選択
document.querySelectorAll(".grammar-category-btn").forEach(btn => {
    btn.onclick = async () => {
        try { await openGrammarCategory(btn.dataset.category); }
        catch (error) { alert(error.message); }
    };
});
document.getElementById("backToGrammarTypeBtn").onclick = returnHome;
document.getElementById("backToGrammarCategoryBtn").onclick = () => showView("grammarFillCategory");

// クイズ開始ボタン
document.getElementById("startBtn").onclick = startVocabQuiz;
document.getElementById("grammarStartBtn").onclick = startGrammarQuiz;

// ローカル版はビルドした同梱データを使用するため、再取得はWeb配信時のみ。
if (location.protocol === "file:") document.getElementById("forceUpdateBtn").hidden = true;
document.getElementById("forceUpdateBtn").onclick = async function() {
    const btn = this;
    const file = document.getElementById("difficultySelect").value;
    if (btn.disabled) return;
    
    const originalText = "単語データを最新に更新する";
    btn.disabled = true;
    btn.textContent = "更新中...";
    
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), TIMER_UPDATE_TIMEOUT);
        await loadCsv(file, true, controller.signal);
        clearTimeout(timeoutId);
        btn.textContent = "✅ 更新完了！";
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = originalText;
        }, 1500);
    } catch (e) {
        const isTimeout = e.name === "AbortError";
        btn.textContent = isTimeout ? "⏱️ タイムアウト" : "❌ 更新失敗";
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = originalText;
        }, 1500);
    }
};

// 次の問題への遷移、または結果表示
nextBtn.onclick = () => {
    currentIndex++;
    if (currentIndex >= quizEntries.length) {
        showResult();
    } else {
        loadQuestion();
    }
};

// 苦手単語管理
document.getElementById("openWeakListBtn").onclick = showWeakListModal;
document.getElementById("closeWeakListBtn").onclick = closeWeakListModal;
document.getElementById("weakListModal").onclick = event => {
    if (event.target === event.currentTarget) {
        closeWeakListModal();
    }
};
// 問題文タップで再読み上げ（単語問題のみ）
questionWord.onclick = () => {
    if (quizEntries[currentIndex] && !isGrammarMode && vocabDirection === "enToJa") {
        speak(quizEntries[currentIndex].english);
    }
};

// 戻る/リスタート処理
document.getElementById("backBtn").onclick = handleBackToMenu;
document.getElementById("restartBtn").onclick = handleBackToMenu;

// ==================== 初期化 ====================
initTheme();
initVoiceToggle();
initSavedQuizSettings();
initVocabModeControls();
showView("password");
