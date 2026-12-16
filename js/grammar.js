"use strict";

function handleGrammarAnswer(idx, entry, dot) {
    const correctAnswer = entry.correct;
    const selectedAnswer = idx !== -1 ? currentChoicesData[idx] : null;
    
    Study.quiz(entry, selectedAnswer === correctAnswer, idx, false, idx === -1);
    if (idx !== -1 && selectedAnswer === correctAnswer) {
        choiceButtons[idx].classList.add("correct");
        correctCount++;
        if (dot) dot.classList.add("correct");
    } else {
        if (idx !== -1) choiceButtons[idx].classList.add("wrong");
        const correctIdx = currentChoicesData.findIndex(c => c === correctAnswer);
        if (correctIdx !== -1) choiceButtons[correctIdx].classList.add("correct");
        if (dot) dot.classList.add("wrong");
    }
    
    showExplanation(entry.explanation);
}

/**
 * 解説を表示する
 * @param {string} explanation - 解説テキスト
 */
function showExplanation(explanation) {
    const explanationBox = document.getElementById("explanationBox");
    const explanationText = document.getElementById("explanationText");
    
    if (explanation && explanation.trim()) {
        explanationText.textContent = explanation;
        explanationBox.classList.remove("hidden");
    } else {
        hideExplanation();
    }
}

/**
 * 解説を非表示にする
 */
function hideExplanation() {
    const explanationBox = document.getElementById("explanationBox");
    explanationBox.classList.add("hidden");
}

/**
 * 文法問題を表示
 * @param {Object} entry - 問題エントリ
 */
function loadGrammarQuestion(entry) {
    questionContainer.classList.add("grammar-mode");
    questionContainer.classList.remove("ja-to-en-mode");
    questionWord.textContent = entry.question;
    
    if (entry.source && entry.source.trim()) {
        questionSource.textContent = `(${entry.source})`;
        questionSource.style.display = "block";
    } else {
        questionSource.style.display = "none";
    }
    
    currentChoicesData = shuffleArray([...entry.choices]);
    choiceButtons.forEach((btn, i) => {
        btn.textContent = currentChoicesData[i];
        btn.className = "choice";
        btn.disabled = false;
        btn.onclick = () => handleAnswer(i);
    });
    
    timerBarContainer.classList.add("hidden");
}

/**
 * 文法問題の開始処理
 */
async function startGrammarQuiz() {
    const btn = document.getElementById("grammarStartBtn");
    if (btn.disabled) return;
    
    const originalText = btn.textContent;
    try {
        saveGrammarSettings();
        timeLimit=0;
        btn.disabled = true;
        btn.textContent = "読み込み中...";
        window.speechSynthesis.cancel();
        clearInterval(timerInterval);
        
        currentGrammarDifficulty = document.getElementById("grammarDifficultySelect").value;
        const fileName = `grammar_${currentGrammarCategory}_fill.csv`;
        
        allEntries = await loadCsv(fileName);
        let data = allEntries;
        
        // 難易度フィルタ
        const targetDifficulty = DIFFICULTY_MAP[currentGrammarDifficulty];
        if (targetDifficulty) {
            data = data.filter(item => item.difficulty === targetDifficulty);
        }
        
        if (data.length === 0) {
            throw new Error("選択した難易度の問題が見つかりませんでした。");
        }
        
        const countInput = parseInt(document.getElementById("grammarCountInput").value);
        const count = isNaN(countInput) ? DEFAULT_QUESTION_COUNT : countInput;
        quizEntries = shuffleArray(data).slice(0, count);
        
        if (quizEntries.length === 0) {
            throw new Error("問題が見つかりませんでした。");
        }
        
        initQuiz();
        btn.disabled = false;
        btn.textContent = originalText;
    } catch (e) {
        alert(e.message || "問題の読み込みに失敗しました。");
        btn.disabled = false;
        btn.textContent = originalText;
    }
}

async function openGrammarCategory(category) {
    const entries = await loadCsv("grammar_" + category + "_fill.csv");
    currentGrammarCategory = category;
    const select = document.getElementById("grammarDifficultySelect");
    for (const option of select.options) {
        const count = entries.filter(e => e.difficulty === DIFFICULTY_MAP[option.value]).length;
        option.disabled = !count;
        option.textContent = option.dataset.label + "（" + count + "問）";
    }
    if (select.selectedOptions[0].disabled) select.value = select.querySelector("option:enabled").value;
    showView("grammarMenu");
}
