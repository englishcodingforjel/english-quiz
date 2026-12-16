"use strict";

// ==================== クイズロジック ====================

/**
 * 回答を判定し、UIを更新する
 * @param {number} idx - クリックされたボタンのインデックス (-1は時間切れ)
 */
function handleAnswer(idx) {
    if (answered) return;
    if (shouldUseTypingMode()) {
        handleTypingAnswer(false, false, true);
        return;
    }
    answered = true;
    clearInterval(timerInterval);
    choiceButtons.forEach(b => b.disabled = true);
    
    const entry = quizEntries[currentIndex];
    const dot = document.getElementById(`dot-${currentIndex}`);
    
    if (isGrammarMode) {
        handleGrammarAnswer(idx, entry, dot);
    } else {
        handleVocabAnswer(idx, entry, dot);
    }
    
    topScore.textContent = `正解: ${correctCount}`;
    nextBtn.disabled = false;
}

/**
 * 制限時間タイマーの開始
 */
function startTimer() {
    clearInterval(timerInterval);
    if (timeLimit <= 0) {
        timerBarContainer.classList.add("hidden");
        return;
    }
    
    timerBarContainer.classList.remove("hidden");
    const startTime = Date.now();
    const duration = timeLimit * 1000;
    
    timerInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        timerBar.style.width = Math.max(0, 100 - (elapsed / duration) * 100) + "%";
        if (elapsed >= duration) {
            clearInterval(timerInterval);
            handleAnswer(-1);
        }
    }, TIMER_UPDATE_INTERVAL);
}

/**
 * 選択肢ボタンをリセット
 */
function resetChoiceButtons() {
    choiceButtons.forEach(btn => {
        btn.className = "choice";
        btn.disabled = true;
        btn.textContent = "";
        btn.onclick = null;
        btn.style.backgroundColor = "";
        btn.style.borderColor = "";
        btn.style.color = "";
        btn.style.transform = "";
        btn.style.boxShadow = "";
        btn.style.willChange = "";
    });
}

/**
 * 選択肢を完全にリセットする関数
 */
function resetChoicesCompletely() {
    choicesGrid.classList.remove("hidden");
    choicesGrid.style.visibility = "hidden";
    choicesGrid.style.opacity = "0";
    resetChoiceButtons();
    questionContainer.classList.remove("ja-to-en-mode");
    typingAnswerArea.classList.add("hidden");
    typingAnswerArea.classList.remove("correct", "wrong", "near");
    typingSlots.innerHTML = "";
    typingCorrectAnswer.textContent = "";
    typingCorrectAnswer.classList.add("hidden");
    typingCorrectAnswer.classList.remove("near");
    typingAnswerInput.value = "";
    typingAnswerInput.disabled = false;
    
    questionWord.textContent = "";
    questionSource.textContent = "";
    questionSource.style.display = "none";
    hideExplanation();
}

/**
 * 進捗表示を更新
 */
function updateProgress() {
    document.querySelectorAll(".dot").forEach(d => d.classList.remove("current"));
    const dot = document.getElementById(`dot-${currentIndex}`);
    if (dot) dot.classList.add("current");
    progressText.textContent = `Q ${currentIndex + 1} / ${quizEntries.length}`;
}

/**
 * 問題を表示し、音声合成とタイマーを開始する
 */
function loadQuestion() {
    if (reviewQueue) {
        const {mode} = reviewQueue.items[currentIndex];
        isGrammarMode = mode === "grammar";
        vocabDirection = mode === "enToJa" ? "enToJa" : "jaToEn";
        answerMode = mode === "typing" ? "typing" : "choice";
        resetChoicesCompletely();
        updateTitle("quiz");
        updateScrollLock(false);
    }
    el("quizDetail").hidden=true;
    Study.begin();
    answered = false;
    nextBtn.disabled = true;
    const entry = quizEntries[currentIndex];
    
    hideExplanation();
    choicesGrid.style.visibility = "hidden";
    choicesGrid.style.opacity = "0";
    resetChoiceButtons();
    
    questionWord.textContent = "";
    questionSource.textContent = "";
    questionSource.style.display = "none";
    updateProgress();
    
    if (isGrammarMode) {
        loadGrammarQuestion(entry);
    } else {
        loadVocabQuestion(entry);
    }
    
    if (!shouldUseTypingMode()) {
        choicesGrid.classList.remove("hidden");
        choicesGrid.style.visibility = "visible";
        choicesGrid.style.opacity = "1";
    }
}

/**
 * 進捗ドットを生成
 */
function createProgressDots() {
    dotContainer.innerHTML = "";
    quizEntries.forEach((_, i) => {
        const d = document.createElement("div");
        d.className = "dot";
        d.id = `dot-${i}`;
        dotContainer.appendChild(d);
    });
}

/**
 * クイズを初期化
 */
function initQuiz(log=[]) {
    sessionLog = log;
    currentIndex = log.length;
    correctCount = log.filter(a=>a.ok).length;
    Continuity.quiz();
    graduatedWeakWords = [];
    createProgressDots();
    log.forEach((a,i)=>el("dot-"+i).classList.add(a.ok?"correct":"wrong"));
    showView("quiz");
    topScore.textContent=log.length?"正解: "+correctCount:"";
    resetChoicesCompletely();
    questionWord.textContent = "";
    progressText.textContent = "";
    loadQuestion();
}

// ==================== 結果表示 ====================

/**
 * 結果画面を表示
 */
function showResult() {
    window.speechSynthesis.cancel();
    showView("result");
    
    document.getElementById("finalScore").textContent = `結果: ${correctCount} / ${quizEntries.length}`;
    
    if (correctCount === quizEntries.length && quizEntries.length > 0) {
        window.confetti?.({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        document.getElementById("resultTitle").textContent = "✨全問正解✨";
    } else {
        document.getElementById("resultTitle").textContent = "結果";
    }
    
    document.getElementById("restartBtn").textContent = Mastery.active ? "習得率マップへ" : reviewQueue ? "ホームへ" : isGrammarMode ? "文法設定へ" : "単語設定へ";
    document.getElementById("resultHome").hidden = !!reviewQueue;
    document.getElementById("reviewSection").classList.remove("hidden");
    drawAnswers(document.getElementById("wrongList"),sessionLog);
    for (const word of graduatedWeakWords) {
        const li = document.createElement("li");
        li.textContent = word.english + " を苦手単語から卒業しました";
        document.getElementById("wrongList").append(li);
    }
}
