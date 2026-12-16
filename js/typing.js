"use strict";

function handleTypingAnswer(isCorrect, isNearMiss = false, timeout = false) {
    if (answered) return;
    answered = true;
    clearInterval(timerInterval);
    
    const entry = quizEntries[currentIndex];
    const dot = document.getElementById(`dot-${currentIndex}`);
    
    Study.quiz(entry, isCorrect, -1, isNearMiss, timeout);
    
    if (isCorrect) {
        correctCount++;
        typingAnswerArea.classList.add("correct");
        if (dot) dot.classList.add("correct");
    } else if (isNearMiss) {
        typingAnswerArea.classList.add("near");
        if (dot) dot.classList.add("wrong");
    } else {
        typingAnswerArea.classList.add("wrong");
        if (dot) dot.classList.add("wrong");
    }
    
    typingCorrectAnswer.textContent = isNearMiss ? `惜しい！ ${entry.english}` : entry.english;
    typingCorrectAnswer.classList.toggle("near", isNearMiss);
    typingCorrectAnswer.classList.remove("hidden");
    typingAnswerInput.disabled = true;
    topScore.textContent = `正解: ${correctCount}`;
    nextBtn.disabled = false;
}

function shouldUseTypingMode() {
    return !isGrammarMode && vocabDirection === "jaToEn" && answerMode === "typing";
}

function normalizeTypingAnswer(text) {
    return text
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function getTypingTarget(entry) {
    return normalizeTypingAnswer(entry.english);
}

function getEditDistance(a, b) {
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    
    for (let i = 0; i <= a.length; i++) dp[i][0] = i;
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            );
        }
    }
    
    return dp[a.length][b.length];
}

function isNearTypingMiss(typed, target) {
    return typed !== target && getEditDistance(typed, target) === 1;
}

function focusTypingInput() {
    if (!typingAnswerInput || typingAnswerInput.disabled) return;
    typingAnswerInput.focus({ preventScroll: true });
    typingAnswerInput.click();
}

function renderTypingSlots(entry, inputText = "") {
    const typed = normalizeTypingAnswer(inputText);
    const chars = Array.from(entry.english);
    const itemCount = Math.max(chars.length, 1);
    let typedIndex = 0;
    typingSlots.innerHTML = "";
    typingSlots.style.gridTemplateColumns = `repeat(${itemCount}, minmax(0, 1fr))`;
    typingSlots.style.maxWidth = `${itemCount * 30}px`;
    typingSlots.style.setProperty("--slot-gap", itemCount > 24 ? "2px" : itemCount > 16 ? "3px" : "6px");
    typingSlots.style.setProperty("--slot-font-size", itemCount > 24 ? "0.8rem" : itemCount > 16 ? "0.95rem" : "1.25rem");
    typingSlots.style.setProperty("--slot-height", itemCount > 24 ? "28px" : itemCount > 16 ? "31px" : "34px");
    
    chars.forEach(char => {
        if (/[a-z0-9]/i.test(char.normalize("NFKD"))) {
            const slot = document.createElement("span");
            slot.className = "typing-slot";
            const value = typed[typedIndex] || "";
            if (value) {
                slot.textContent = value;
                slot.classList.add("filled");
            }
            typingSlots.appendChild(slot);
            typedIndex++;
        } else if (char.trim()) {
            const separator = document.createElement("span");
            separator.className = "typing-separator";
            separator.textContent = char;
            typingSlots.appendChild(separator);
        } else {
            const separator = document.createElement("span");
            separator.className = "typing-separator";
            separator.textContent = "";
            typingSlots.appendChild(separator);
        }
    });
}

function loadTypingQuestion(entry) {
    choicesGrid.classList.add("hidden");
    choicesGrid.style.visibility = "hidden";
    choicesGrid.style.opacity = "0";
    typingAnswerArea.classList.remove("hidden", "correct", "wrong", "near");
    typingCorrectAnswer.textContent = "";
    typingCorrectAnswer.classList.add("hidden");
    typingCorrectAnswer.classList.remove("near");
    typingAnswerInput.value = "";
    typingAnswerInput.disabled = false;
    typingAnswerInput.maxLength = getTypingTarget(entry).length + 20;
    renderTypingSlots(entry);
    
    typingAnswerArea.onclick = focusTypingInput;
    pronounceHintBtn.onclick = event => {
        event.stopPropagation();
        Study.markHint();
        speak(entry.english);
        focusTypingInput();
    };
    typingAnswerInput.oninput = () => {
        const target = getTypingTarget(entry);
        const typed = normalizeTypingAnswer(typingAnswerInput.value);
        renderTypingSlots(entry, typed);
        
        if (typed.length >= target.length) {
            handleTypingAnswer(typed === target, isNearTypingMiss(typed, target));
        }
    };
    typingAnswerInput.onkeydown = event => {
        if (event.key !== "Enter") return;
        const target = getTypingTarget(entry);
        const typed = normalizeTypingAnswer(typingAnswerInput.value);
        if (typed.length === 0) return;
        handleTypingAnswer(typed === target, isNearTypingMiss(typed, target));
    };
    
    focusTypingInput();
    requestAnimationFrame(focusTypingInput);
    setTimeout(focusTypingInput, 150);
}
