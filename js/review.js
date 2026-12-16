"use strict";

function getWeakWords() { return [...Study.weak]; }
function getWeakWordStats() { return Study.stats; }
function getWordId(entry) { return entry.sourceFile + ":" + entry.number; }
function getWeakQuizEntries(entries, ids) {
    const selected = new Set(ids);
    return entries.filter(entry => selected.has(getWordId(entry)));
}
function removeWeakWord(id) {
    Study.remove(id);
    updateWeakCountDisplay();
}

function getAccuracyText(stat) {
    if (!stat || !stat.tests) return "-";
    return `${Math.round((stat.passed / stat.tests) * 100)}%`;
}

/**
 * 最終学習日を表示用に整形
 * @param {string} isoText - ISO形式の日時
 * @returns {string} 表示用の日付
 */
function formatLastStudiedAt(isoText) {
    if (!isoText) return "-";
    const date = new Date(isoText);
    if (Number.isNaN(date.getTime())) return "-";
    return date.toLocaleDateString("ja-JP", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
}

// ==================== 苦手単語管理 ====================

/**
 * 苦手単語数のバッジ表示更新
 */
function updateWeakCountDisplay() {
    const weakCount = getWeakWords().length;
    const weakCountEl = document.getElementById("weakCount");
    const weakReviewCountEl = document.getElementById("weakReviewCount");
    const weakReviewBtn = document.getElementById("selectWeakReviewBtn");
    
    if (weakCountEl) weakCountEl.textContent = weakCount;
    if (weakReviewCountEl) weakReviewCountEl.textContent = weakCount;
    if (weakReviewBtn) weakReviewBtn.classList.toggle("disabled-mode", weakCount === 0);
}

async function getEntriesForWeakList() {
    return loadVocabEntriesForQuiz("", true);
}
/**
 * 苦手リストから特定のIDを削除
 * @param {number} id - 単語の番号
 */
window.removeWeak = (id) => {
    removeWeakWord(id);
    if (!document.getElementById("weakListModal").classList.contains("hidden")) {
        document.getElementById("openWeakListBtn").onclick();
    }
};

/**
 * 苦手リストモーダルの表示
 */
async function showWeakListModal() {
    const weakIds = getWeakWords();
    const stats = getWeakWordStats();
    const listEl = document.getElementById("fullWeakList");
    listEl.innerHTML = "";
    document.getElementById("weakListModal").classList.remove("hidden");
    document.body.classList.remove("scroll-lock");
    
    if (weakIds.length === 0) {
        listEl.innerHTML = '<li style="padding:10px; color:var(--text-muted); text-align:center;">苦手単語はまだありません</li>';
        return;
    }
    
    listEl.innerHTML = '<li style="padding:10px; color:var(--text-muted); text-align:center;">&#x8aad;&#x307f;&#x8fbc;&#x307f;&#x4e2d;...</li>';
    const visibleEntries = await getEntriesForWeakList();
    listEl.innerHTML = "";
    
    weakIds.forEach(id => {
        const entry = visibleEntries.find(e => getWordId(e) === String(id));
        if (entry) {
            const stat = stats[String(id)];
            const li = document.createElement("li");
            li.style = "padding:10px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; font-size:0.85rem;";
            
            const detail = document.createElement("div");
            detail.innerHTML = `
                <strong>${entry.english}</strong><br>
                <small>${entry.meanings.slice(0, 2).join('/')}</small><br>
                <small>正答率: ${getAccuracyText(stat)} / 連続正解: ${stat ? stat.streak : 0} / 最終学習: ${formatLastStudiedAt(stat ? stat.lastStudiedAt : "")}</small>
            `;
            
            const actions = document.createElement("div");
            const speakBtn = document.createElement("button");
            speakBtn.textContent = "🔊";
            speakBtn.onclick = () => speak(entry.english);
            
            const removeBtn = document.createElement("button");
            removeBtn.textContent = "🗑️";
            removeBtn.onclick = () => removeWeak(id);
            
            actions.appendChild(speakBtn);
            actions.appendChild(removeBtn);
            li.appendChild(detail);
            li.appendChild(actions);
            listEl.appendChild(li);
        }
    });
    
    if (!listEl.children.length) {
        listEl.innerHTML = '<li style="padding:10px; color:var(--text-muted); text-align:center;">教材を読み込めませんでした</li>';
    }
}

/**
 * 苦手リストモーダルを閉じる
 */
function closeWeakListModal() {
    window.speechSynthesis.cancel();
    document.getElementById("weakListModal").classList.add("hidden");
    if (!views.quiz.classList.contains("hidden")) {
        updateScrollLock(true);
    }
}
