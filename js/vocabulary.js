"use strict";

/**
 * 単語問題の回答処理
 * @param {number} idx - 選択されたインデックス
 * @param {Object} entry - 問題エントリ
 * @param {HTMLElement} dot - 進捗ドット要素
 */
function handleVocabAnswer(idx, entry, dot) {
    const correctIdx = currentChoicesData.findIndex(c => c.entry === entry);
    const isCorrect = idx !== -1 && currentChoicesData[idx].entry === entry;
    Study.quiz(entry, isCorrect, idx, false, idx === -1);
    
    if (isCorrect) {
        choiceButtons[idx].classList.add("correct");
        correctCount++;
        if (dot) dot.classList.add("correct");
    } else {
        if (idx !== -1) choiceButtons[idx].classList.add("wrong");
        choiceButtons[correctIdx].classList.add("correct");

        if (dot) dot.classList.add("wrong");
    }
}

/**
 * 単語の日本語訳を問題文・レビュー用に整形
 * @param {Object} entry - 単語エントリ
 * @returns {string} 表示用の日本語訳
 */
function formatMeaning(entry) {
    const parts = entry.meanings.join('、').split('、').filter(s => s.trim());
    return parts.length > 1 ? `${parts[0]} / ${parts[1]}` : parts[0];
}

// The books have no shared POS tags. Infer a broad class from the first gloss.
const choicePools = new WeakMap();
function choiceProfile(entry) {
    const display=formatMeaning(entry);
    const senses=entry.meanings.flatMap(s=>s.normalize("NFKC").split(/[、／/;；]/))
        .map(s=>s.replace(/\([^)]*\)|【[^】]*】|[~〜…・\s]/g,"").replace(/^(?:を|に|が|と|の)/,""))
        .filter(Boolean);
    const first=senses[0]||display;
    const word=normalizeTypingAnswer(entry.english);
    const kind=/(に|く|と)$/.test(first)&&/ly$/.test(word) ? "adv" : /(する|れる|せる|じる|える|める|[くぐすつぬぶむるう])$/.test(first) ? "verb" :
        /(な|い|的な|的|の)$/.test(first) ? "adj" :
        /(に|く|と)$/.test(first)||/ly$/.test(word) ? "adv" : "other";
    return {entry,word,display,senses,kind,phrase:/\s/.test(entry.english)};
}
function choicePool(rows) {
    if(!choicePools.has(rows)) {
        const list=rows.map(choiceProfile);
        choicePools.set(rows,{list,byEntry:new Map(list.map((x,i)=>[x.entry,i])),
            byId:new Map(list.map(x=>[x.entry.sourceFile+":"+x.entry.number,x]))});
    }
    return choicePools.get(rows);
}
function buildChoices(entry, rows=allEntries, direction=vocabDirection, exclude=null) {
    const {list,byEntry,byId}=choicePool(rows);
    const index=byEntry.get(entry);
    const target=list[index];
    const picks=[target];
    function add(candidate) {
        if(!candidate || exclude?.(candidate.entry) || picks.some(p=>p.word===candidate.word || p.display===candidate.display ||
            p.senses.some(s=>candidate.senses.some(t=>s===t ||
                (Math.min(s.length,t.length)>=3 && (t.includes(s)||s.includes(t))))))) return;
        picks.push(candidate);
    }
    const pool=new Set(list.slice(Math.max(index-40,0),index+41));
    for(let n=0;n<64;n++) pool.add(list[Math.floor(Math.random()*list.length)]);
    const last=typeof Study==="undefined" ? null : Study.cards.get(direction+":"+getWordId(entry))?.last;
    const previous=byId.get(last?.wrongId);
    if(previous) pool.add(previous);
    const ranked=Array.from(pool,c=>{
        const score=(c.kind===target.kind?6:0)+(c.phrase===target.phrase?4:0)
            +(c.entry.sourceFile===entry.sourceFile?2:0)+(c===previous?5:0)
            +(c.word[0]===target.word[0]?1:0)+(Math.abs(c.word.length-target.word.length)<=2?1:0)
            +Math.random()*4;
        return {c,score};
    }).sort((a,b)=>b.score-a.score);
    for(const {c} of ranked) {
        add(c);
        if(picks.length===4) break;
    }
    if(picks.length<4) for(const c of list) {
        add(c);
        if(picks.length===4) break;
    }
    if(picks.length!==4) throw Error("異なる選択肢が4つ必要です");
    return shuffleArray(picks);
}
/**
 * 単語問題を表示
 * @param {Object} entry - 問題エントリ
 */
function loadVocabQuestion(entry) {
    questionContainer.classList.remove("grammar-mode");
    questionContainer.classList.toggle("ja-to-en-mode", vocabDirection === "jaToEn");
    questionWord.textContent = vocabDirection === "jaToEn" ? formatMeaning(entry) : entry.english;
    questionSource.style.display = "none";
    
    if (shouldUseTypingMode()) {
        loadTypingQuestion(entry);
        startTimer();
        return;
    }
    
    currentChoicesData = buildChoices(entry);
    choiceButtons.forEach((btn, i) => {
        btn.textContent = vocabDirection === "jaToEn" ? currentChoicesData[i].entry.english : currentChoicesData[i].display;
        btn.className = "choice";
        btn.disabled = false;
        btn.onclick = () => handleAnswer(i);
    });
    
    if (vocabDirection === "enToJa") {
        speak(entry.english);
    }
    startTimer();
}

// ==================== クイズ開始処理 ====================

/**
 * 単語問題の開始処理
 */
async function startVocabQuiz() {
    const btn = document.getElementById("startBtn");
    if (btn.disabled) return;
    
    const originalText = btn.textContent;
    try {
        saveVocabSettings();
        const file = document.getElementById("difficultySelect").value;
        const useWeakMode = document.getElementById("weakModeCheck").checked;
        if (!file && !useWeakMode) {
            throw new Error("教材を選択してください。");
        }
        
        resetChoicesCompletely();
        btn.disabled = true;
        btn.textContent = "読み込み中...";
        window.speechSynthesis.cancel();
        clearInterval(timerInterval);
        
        timeLimit = parseInt(document.getElementById("timerSelect").value);
        allEntries = await loadVocabEntriesForQuiz(file, useWeakMode && (!file || isWeakReviewSettings));
        let data = allEntries;
        
        // 苦手モードフィルタ
        if (useWeakMode) {
            vocabDirection = "enToJa";
            answerMode = "choice";
            previewStorage.setItem(VOCAB_DIRECTION_KEY, vocabDirection);
            previewStorage.setItem(ANSWER_MODE_KEY, answerMode);
            const weakIds = getWeakWords();
            data = getWeakQuizEntries(data, weakIds);
            if (!data.length) throw new Error("苦手単語がありません。");
        } else {
            // 範囲フィルタ
            const start = parseInt(document.getElementById("rangeStart").value);
            const end = parseInt(document.getElementById("rangeEnd").value);
            if (!isNaN(start)) data = data.filter(item => item.number >= start);
            if (!isNaN(end)) data = data.filter(item => item.number <= end);
        }
        
        const countInput = parseInt(document.getElementById("countInput").value);
        const count = isNaN(countInput) ? DEFAULT_QUESTION_COUNT : countInput;
        quizEntries = shuffleArray(data).slice(0, count);
        
        if (quizEntries.length === 0) {
            throw new Error("単語が見つかりませんでした。範囲設定を確認してください。");
        }
        
        initQuiz();
        btn.disabled = false;
        btn.textContent = originalText;
    } catch (e) {
        alert(e.message);
        btn.disabled = false;
        btn.textContent = originalText;
    }
}
