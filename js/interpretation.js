"use strict";

function showInterpretationPanel(panelId) {
    ["interpretationStageSelect", "syntaxStageView", "pattern1QuestionView"].forEach(id => {
        const panel = document.getElementById(id);
        if (panel) panel.classList.toggle("hidden", id !== panelId);
    });
}

function openSyntaxStage(stageId) {
    activeSyntaxStageId = stageId;
    const stageNumber = stageId === "stage2" ? "2" : "1";
    document.getElementById("syntaxStageTitle").textContent = `ステージ${stageNumber}：文型`;
    document.getElementById("syntaxStageStatus").textContent = "";
    showInterpretationPanel("syntaxStageView");
}

function getPatternSetId(patternNumber) {
    return `${activeSyntaxStageId}Pattern${patternNumber}`;
}

function getActiveInterpretationSet() {
    return INTERPRETATION_QUESTION_SETS[activeInterpretationSetId];
}

function renderInterpretationProgress(set) {
    const progress = document.getElementById("interpretationProgress");
    progress.innerHTML = "";
    progress.className = "interpretation-progress-boxes";
    
    set.questions.forEach((_, index) => {
        const box = document.createElement("div");
        box.className = "interpretation-progress-box";
        box.textContent = String(index + 1);
        if (index < activeInterpretationQuestionIndex || (index === activeInterpretationQuestionIndex && isInterpretationAnswerConfirmed)) {
            box.classList.add("completed");
        } else if (index === activeInterpretationQuestionIndex) {
            box.classList.add("current");
        }
        progress.appendChild(box);
    });
}

function renderInterpretationQuestion() {
    Study.begin();
    const set = getActiveInterpretationSet();
    if (!set) return;
    
    const question = set.questions[activeInterpretationQuestionIndex];
    const sentence = document.getElementById("interpretationSentence");
    const prompt = document.getElementById("interpretationPrompt");
    const feedback = document.getElementById("interpretationFeedback");
    const confirmBtn = document.getElementById("confirmInterpretationBtn");
    const clearResult = document.getElementById("interpretationClearResult");
    
    isInterpretationAnswerConfirmed = false;
    renderInterpretationProgress(set);
    prompt.textContent = question.prompt;
    feedback.textContent = "";
    clearResult.classList.add("hidden");
    clearResult.innerHTML = "";
    confirmBtn.classList.remove("hidden");
    confirmBtn.disabled = false;
    confirmBtn.textContent = "確定";
    
    sentence.innerHTML = "";
    const wordCount = set.sentenceWords.length;
    const columns = wordCount <= 5 ? wordCount : Math.ceil(wordCount / 3);
    sentence.style.setProperty("--word-columns", String(columns));
    sentence.style.setProperty("--word-font-size", wordCount > 10 ? "0.82rem" : wordCount > 8 ? "0.86rem" : "0.9rem");
    sentence.style.setProperty("--word-min-height", wordCount > 8 ? "42px" : "48px");
    sentence.style.setProperty("--word-padding-x", wordCount > 8 ? "4px" : "6px");
    set.sentenceWords.forEach((word, index) => {
        const tile = document.createElement("button");
        tile.className = index === set.sentenceWords.length - 1 && set.punctuation ? "word-tile has-period" : "word-tile";
        tile.type = "button";
        tile.textContent = word;
        tile.dataset.wordIndex = String(index);
        tile.onclick = () => {
            if (isInterpretationAnswerConfirmed) return;
            tile.classList.toggle("selected");
            feedback.textContent = "";
        };
        sentence.appendChild(tile);
    });
}

function startInterpretationQuestionSet(setId,index=0,memory={}) {
    activeInterpretationSetId = setId;
    activeInterpretationQuestionIndex = index;
    isInterpretationAnswerConfirmed = false;
    interpretationAnswerMemory = memory;
    saveReading(index);

    // 選択した文型に合わせてタイトルを更新
    const patternMatch = setId.match(/Pattern(\d+)$/);
    if (patternMatch) {
        const titleEl = document.getElementById("patternViewTitle");
        if (titleEl) titleEl.textContent = `第${patternMatch[1]}文型`;
    }

    renderInterpretationQuestion();
    showInterpretationPanel("pattern1QuestionView");
}

function saveReading(index){
    Continuity.save("reading","英文解釈",index,getActiveInterpretationSet().questions.length,
        {stage:activeSyntaxStageId,id:activeInterpretationSetId,memory:interpretationAnswerMemory});
}
function getSelectedInterpretationIndexes() {
    return Array.from(document.querySelectorAll("#interpretationSentence .word-tile.selected"))
        .map(tile => Number(tile.dataset.wordIndex))
        .sort((a, b) => a - b);
}

function isSameIndexSet(selected, correct) {
    if (selected.length !== correct.length) return false;
    const sortedCorrect = [...correct].sort((a, b) => a - b);
    return selected.every((value, index) => value === sortedCorrect[index]);
}

function isPartialMultiAnswer(selected, correct) {
    if (correct.length <= 1 || selected.length === 0 || selected.length >= correct.length) return false;
    return selected.every(value => correct.includes(value));
}

function getAvailableCorrectOptions(question) {
    if (question.correctOptions) {
        const usedIds = interpretationAnswerMemory[question.rememberKey] || [];
        return question.correctOptions.filter(option => !usedIds.includes(option.id));
    }
    return [{ id: "", indexes: question.correctIndexes }];
}

function findMatchedCorrectOption(selected, question) {
    return getAvailableCorrectOptions(question).find(option => isSameIndexSet(selected, option.indexes));
}

function isPartialAvailableMultiAnswer(selected, question) {
    return getAvailableCorrectOptions(question).some(option => isPartialMultiAnswer(selected, option.indexes));
}

function rememberCorrectOption(question, option) {
    if (!question.rememberKey || !option.id) return;
    const usedIds = interpretationAnswerMemory[question.rememberKey] || [];
    if (!usedIds.includes(option.id)) {
        interpretationAnswerMemory[question.rememberKey] = [...usedIds, option.id];
    }
}

function showInterpretationClearResult() {
    const set = getActiveInterpretationSet();
    const clearResult = document.getElementById("interpretationClearResult");
    if (!set) return;
    if (!set.clearResult) {
        clearResult.innerHTML = '<div class="interpretation-result-section"><div class="interpretation-result-title">リザルト</div><div class="interpretation-translation">リザルトは準備中です。</div></div>';
        clearResult.classList.remove("hidden");
        document.getElementById("confirmInterpretationBtn").classList.add("hidden");
        return;
    }
    
    const tokenHtml = set.clearResult.tokens.map(token => {
        const displayText = token.wrap ? `(${token.text})` : token.text;
        return `
            <span class="interpretation-result-token">
                <span class="interpretation-result-word">${displayText}</span>
                <span class="interpretation-result-label">${token.label}</span>
            </span>
        `;
    }).join("");
    
    clearResult.innerHTML = `
        <div class="interpretation-result-section">
            <div class="interpretation-result-title">英文(解釈つき)</div>
            <div class="interpretation-result-line">${tokenHtml}<span class="interpretation-result-period">.</span></div>
        </div>
        <div class="interpretation-result-section">
            <div class="interpretation-result-title">和訳</div>
            <div class="interpretation-translation">${set.clearResult.translation}</div>
        </div>
    `;
    clearResult.classList.remove("hidden");
    document.getElementById("confirmInterpretationBtn").classList.add("hidden");
}

function confirmInterpretationAnswer() {
    const set = getActiveInterpretationSet();
    if (!set) return;

    if (isInterpretationAnswerConfirmed) {
        if (activeInterpretationQuestionIndex < set.questions.length - 1) {
            activeInterpretationQuestionIndex += 1;
            renderInterpretationQuestion();
        } else {
            showInterpretationClearResult();
        }
        return;
    }
    
    const question = set.questions[activeInterpretationQuestionIndex];
    const feedback = document.getElementById("interpretationFeedback");
    const confirmBtn = document.getElementById("confirmInterpretationBtn");
    const selectedIndexes = getSelectedInterpretationIndexes();
    const matchedOption = findMatchedCorrectOption(selectedIndexes, question);
    
    if (selectedIndexes.length && (matchedOption || !isPartialAvailableMultiAnswer(selectedIndexes, question))) {
        const words = ids => ids.map(i => set.sentenceWords[i]).join(" ");
        const solutions = getAvailableCorrectOptions(question).map(o => words(o.indexes));
        Study.record("reading",activeInterpretationSetId+":"+activeInterpretationQuestionIndex,
            !!matchedOption, set.sentenceWords.join(" ")+" / "+question.prompt,
            solutions.join(" または "),words(selectedIndexes));
        Study.begin();
    }
    if (!matchedOption) {
        feedback.textContent = isPartialAvailableMultiAnswer(selectedIndexes, question) ? "まだあるよ！" : "違うよ！";
        return;
    }
    rememberCorrectOption(question, matchedOption);
    saveReading(activeInterpretationQuestionIndex+1);

    isInterpretationAnswerConfirmed = true;
    renderInterpretationProgress(set);
    document.querySelectorAll("#interpretationSentence .word-tile").forEach(tile => {
        tile.disabled = true;
    });
    document.querySelectorAll("#interpretationSentence .word-tile.selected").forEach(tile => {
        tile.classList.add("correct-answer");
    });

    if (activeInterpretationQuestionIndex < set.questions.length - 1) {
        feedback.textContent = "正解！";
        confirmBtn.textContent = "次へ";
        return;
    }
    
    feedback.textContent = "クリア！";
    confirmBtn.disabled = false;
    confirmBtn.textContent = "クリア";
}
